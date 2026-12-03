import { NextResponse } from "next/server";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { getSystemConfigMap } from "@/src/lib/system-config";

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const [user, recentPractices, latestCheckIn, recentAttendances, nextEvent, activePlan, cfg] =
      await Promise.all([
        db.user.findUnique({
          where: { id: sessionUser.id },
          include: {
            profile: true,
            currentLevel: true,
            growthScore: true,
            memberships: {
              include: {
                group: {
                  include: {
                    leader: { include: { profile: true } },
                    prayers: {
                      where: { isHidden: false },
                      orderBy: { createdAt: "desc" },
                      take: 1,
                    },
                  },
                },
              },
            },
            partnersAsUser1: {
              where: { status: "active" },
              include: {
                user2: { include: { profile: true, growthScore: true } },
              },
            },
            partnersAsUser2: {
              where: { status: "active" },
              include: {
                user1: { include: { profile: true, growthScore: true } },
              },
            },
          },
        }),
        db.dailyPractice.findMany({
          where: {
            userId: sessionUser.id,
            practiceDate: { gte: sevenDaysAgo },
          },
        }),
        db.checkIn.findFirst({
          where: { userId: sessionUser.id },
          orderBy: { createdAt: "desc" },
        }),
        db.attendance.findMany({
          where: {
            userId: sessionUser.id,
            createdAt: { gte: ninetyDaysAgo },
          },
          include: { attendanceStatus: true },
        }),
        db.event.findFirst({
          where: { dateTime: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) } },
          orderBy: { dateTime: "asc" },
        }),
        db.readingPlan.findFirst({
          where: { isActive: true },
          select: { title: true },
        }),
        getSystemConfigMap(),
      ]);

    const prayerDays =
      recentPractices.length > 0
        ? recentPractices.filter((p) => p.prayed).length
        : latestCheckIn?.prayerDays ?? 0;

    const bibleDays =
      recentPractices.length > 0
        ? recentPractices.filter((p) => p.readBible).length
        : latestCheckIn?.bibleDays ?? 0;

    const totalAtt = recentAttendances.length;
    const presentAtt = recentAttendances.filter((a) =>
      ["PRESENT", "LATE"].includes(a.attendanceStatus.code)
    ).length;
    const attendanceRate = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

    const membership = user?.memberships[0];
    const group = membership?.group ?? null;

    const partnerUser =
      user?.partnersAsUser1[0]?.user2 ?? user?.partnersAsUser2[0]?.user1 ?? null;

    return NextResponse.json({
      consistencyScore: user?.growthScore?.overallConsistency ?? 100,
      prayerDays,
      bibleDays,
      prayerTarget: Number(cfg["growth.weekly_prayer_target"] ?? 5),
      bibleTarget: Number(cfg["growth.weekly_bible_target"] ?? 5),
      attendanceRate,
      attendanceCount: totalAtt,
      readingPlanTitle: activePlan?.title ?? "Proverbs 30-Day Plan",
      scriptureAnchor: String(
        cfg["portal.scripture_anchor"] ??
          "As iron sharpens iron, so one man sharpens another. — Proverbs 27:17"
      ),
      announcementBanner: String(cfg["portal.announcement_banner"] ?? ""),
      circle: group
        ? {
            id: group.id,
            name: group.name,
            leaderName: group.leader.profile?.fullName ?? "Group Leader",
            leaderOccupation: group.leader.profile?.occupation ?? "Circle Leader",
            prayerFocus: group.prayers[0]?.request ?? group.prayerRequests[0] ?? group.summary,
            prayerUpdatedAt: group.prayers[0]?.createdAt ?? group.updatedAt,
          }
        : null,
      partner: partnerUser
        ? {
            name: partnerUser.profile?.fullName ?? partnerUser.email,
            occupation: partnerUser.profile?.occupation ?? "Brother",
            phone: partnerUser.profile?.phone ?? null,
            consistencyScore: partnerUser.growthScore?.overallConsistency ?? 100,
          }
        : null,
      nextEvent: nextEvent
        ? {
            id: nextEvent.id,
            title: nextEvent.title,
            category: nextEvent.category,
            location: nextEvent.location,
            dateTime: nextEvent.dateTime,
          }
        : null,
    });
  } catch (error) {
    console.error("Dashboard load error:", error);
    return NextResponse.json({ error: "Could not load dashboard." }, { status: 500 });
  }
}
