import { NextResponse } from "next/server";
import { checkInSchema } from "@/src/lib/validation/checkin.schema";
import { db } from "@/src/lib/db";
import { authorizeAndFilterCheckIn } from "@/src/lib/rbac/checkin-policy";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { encryptConfession } from "@/src/lib/crypto-fields";
import { advanceJourneyStage, getSystemConfigMap } from "@/src/lib/system-config";

/**
 * Handles creation and updates of check-ins with identity binding and AES-256-GCM encryption.
 * Remediates SEC-01, SEC-02, SEC-08, and conforms to ASVS v5.0.0-8.2.1 & ASVS v5.0.0-11.2.1.
 */
export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const json = await req.json();
    const parsed = checkInSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // INVARIANT: Encrypt sensitive spiritual confessions (Ring 0) at rest using AES-256-GCM
    const encryptedStruggles = data.strugglesAndNeeds
      ? encryptConfession(data.strugglesAndNeeds)
      : null;

    // INVARIANT: Overwrite client-supplied userId with authenticated session userId
    const created = await db.checkIn.upsert({
      where: {
        userId_weekLabel: {
          userId: sessionUser.id,
          weekLabel: data.weekLabel,
        },
      },
      update: {
        prayerDays: data.prayerDays,
        bibleDays: data.bibleDays,
        attendedMeeting: data.attendedMeeting,
        metAccountability: data.metAccountability,
        servingContribution: data.servingContribution,
        strugglesAndNeeds: encryptedStruggles,
        strugglesVisibility: data.strugglesVisibility,
        praiseReport: data.praiseReport,
        praiseVisibility: data.praiseVisibility,
        flags: data.flags,
        flagsVisibility: data.flagsVisibility,
      },
      create: {
        userId: sessionUser.id,
        weekLabel: data.weekLabel,
        weekStartDate: new Date(),
        prayerDays: data.prayerDays,
        bibleDays: data.bibleDays,
        attendedMeeting: data.attendedMeeting,
        metAccountability: data.metAccountability,
        servingContribution: data.servingContribution,
        strugglesAndNeeds: encryptedStruggles,
        strugglesVisibility: data.strugglesVisibility,
        praiseReport: data.praiseReport,
        praiseVisibility: data.praiseVisibility,
        flags: data.flags,
        flagsVisibility: data.flagsVisibility,
      },
    });

    // Update Growth Score in PostgreSQL using configured SystemConfiguration weights & goals
    const cfg = await getSystemConfigMap();
    const wPrayer = Number(cfg["growth.weight.prayer"] ?? 25);
    const wBible = Number(cfg["growth.weight.bible"] ?? 25);
    const wAttendance = Number(cfg["growth.weight.attendance"] ?? 20);
    const wServing = Number(cfg["growth.weight.serving"] ?? 15);
    const wAccountability = Number(cfg["growth.weight.accountability"] ?? 15);
    const prayerTarget = Math.max(1, Number(cfg["growth.weekly_prayer_target"] ?? 5));
    const bibleTarget = Math.max(1, Number(cfg["growth.weekly_bible_target"] ?? 5));

    const prayerRatio = Math.min(1, data.prayerDays / prayerTarget);
    const bibleRatio = Math.min(1, data.bibleDays / bibleTarget);
    const attendanceRatio = data.attendedMeeting ? 1 : 0;
    const servingRatio = data.servingContribution?.trim() ? 1 : 0;
    const accountabilityRatio = data.metAccountability ? 1 : 0;

    const totalWeight = wPrayer + wBible + wAttendance + wServing + wAccountability || 100;
    const consistency = Math.round(
      ((prayerRatio * wPrayer +
        bibleRatio * wBible +
        attendanceRatio * wAttendance +
        servingRatio * wServing +
        accountabilityRatio * wAccountability) /
        totalWeight) *
        100
    );

    await db.growthScore.upsert({
      where: { userId: sessionUser.id },
      update: {
        overallConsistency: consistency,
        prayerScore: data.prayerDays,
        bibleScore: data.bibleDays,
        attendanceScore: data.attendedMeeting ? 10 : 0,
        servingScore: servingRatio ? 10 : 0,
        accountabilityScore: data.metAccountability ? 10 : 0,
        recentActivity: `Submitted check-in for ${data.weekLabel}.`,
      },
      create: {
        userId: sessionUser.id,
        overallConsistency: consistency,
        prayerScore: data.prayerDays,
        bibleScore: data.bibleDays,
        attendanceScore: data.attendedMeeting ? 10 : 0,
        servingScore: servingRatio ? 10 : 0,
        accountabilityScore: data.metAccountability ? 10 : 0,
        recentActivity: `Submitted check-in for ${data.weekLabel}.`,
      },
    });

    if (cfg["discipleship.auto_advance_journey_stages"] !== false) {
      await advanceJourneyStage(sessionUser.id, 80, `Submitted weekly check-in (${data.weekLabel})`);
    }

    return NextResponse.json({ success: true, checkIn: created }, { status: 201 });
  } catch (error) {
    // ASVS v5.0.0-16.2.1 Negative Logging: Redact confession text and PII from server logs
    console.error("Check-in submission failed (telemetry redacted)");
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

/**
 * Retrieves check-ins scoped strictly through ReBAC authorization.
 * Remediates SEC-01 BOLA / IDOR vulnerability.
 */
export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetUserId = searchParams.get("userId") || sessionUser.id;
    const withConfig = searchParams.get("withConfig") === "1";

    // If requesting another user's check-ins, verify relationship first
    if (targetUserId !== sessionUser.id) {
      const isPartner = await db.accountabilityPartner.findFirst({
        where: {
          status: "active",
          OR: [
            { user1Id: sessionUser.id, user2Id: targetUserId },
            { user1Id: targetUserId, user2Id: sessionUser.id },
          ],
        },
      });

      const isLeader = await db.groupMember.findFirst({
        where: {
          userId: targetUserId,
          group: { leaderId: sessionUser.id },
        },
      });

      const isAdmin = sessionUser.role === "ADMIN";

      if (!isPartner && !isLeader && !isAdmin) {
        return NextResponse.json(
          { error: "Forbidden: Not authorized to access this member's check-ins" },
          { status: 403 }
        );
      }
    }

    // Fetch records for the authorized target user
    const checkIns = await db.checkIn.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: "desc" },
    });

    const authorizedList = [];
    for (const chk of checkIns) {
      const filtered = await authorizeAndFilterCheckIn(sessionUser.id, sessionUser.role, chk);
      if (filtered) {
        authorizedList.push(filtered);
      }
    }

    if (withConfig) {
      const cfg = await getSystemConfigMap();
      return NextResponse.json({
        checkIns: authorizedList,
        defaults: {
          defaultStrugglesVisibility: String(
            cfg["discipleship.default_struggles_visibility"] ?? "PRIVATE"
          ),
          allowLateCheckins: cfg["discipleship.allow_late_checkins"] !== false,
          resetDay: String(cfg["discipleship.checkin_reset_day"] ?? "Sunday"),
        },
      });
    }

    return NextResponse.json(authorizedList);
  } catch {
    console.error("Check-in query failed (telemetry redacted)");
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
