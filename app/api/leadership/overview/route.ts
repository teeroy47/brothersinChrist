import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { getSystemConfigMap } from "@/src/lib/system-config";

const LeaderReportSchema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(3000),
  prayerNeeds: z.array(z.string().trim().min(1)).default([]),
  memberIdsNeedingFollowUp: z.array(z.string().uuid()).default([]),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "GROUP_LEADER", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
    }

    const cfg = await getSystemConfigMap();
    const flagThreshold = Number(cfg["growth.flag_consistency_threshold"] ?? 65);

    const [usersWithCheckIns, abuseReports, leaderReports] = await Promise.all([
      db.user.findMany({
        include: {
          profile: true,
          growthScore: true,
          memberships: { include: { group: true } },
          checkIns: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      }),
      db.abuseReport.findMany({
        include: {
          reporter: { include: { profile: true } },
          reportedUser: { include: { profile: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      }),
      db.leaderReport.findMany({
        include: { leader: { include: { profile: true } } },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
    ]);

    const followUpBrothers = usersWithCheckIns
      .filter((u) => {
        const latest = u.checkIns[0];
        const hasFlags = latest && latest.flags.length > 0;
        const lowScore = (u.growthScore?.overallConsistency ?? 100) < flagThreshold;
        return hasFlags || lowScore;
      })
      .map((u) => {
        const latest = u.checkIns[0];
        const score = u.growthScore?.overallConsistency ?? 100;
        const reasons: string[] = [];
        if (latest && latest.flags.length > 0) reasons.push(...latest.flags);
        if (score < flagThreshold) reasons.push(`Consistency ${score}% (below ${flagThreshold}%)`);

        return {
          id: u.id,
          name: u.profile?.fullName ?? u.email,
          circle: u.memberships[0]?.group?.name ?? "Unassigned",
          flag: reasons.join(" · "),
          submitted: latest ? latest.weekLabel : "Needs check-in",
          consistency: `${score}%`,
          phone: u.profile?.phone ?? null,
        };
      });

    return NextResponse.json({
      followUpBrothers,
      flagThreshold,
      abuseReports: abuseReports.map((r) => ({
        id: r.id,
        reporterName: r.reporter.profile?.fullName ?? r.reporter.email,
        reportedName: r.reportedUser?.profile?.fullName ?? null,
        contextType: r.contextType,
        details: r.details,
        status: r.status,
        resolutionNotes: r.resolutionNotes ?? "",
        createdAt: r.createdAt,
      })),
      leaderReports: leaderReports.map((lr) => ({
        id: lr.id,
        title: lr.title,
        summary: lr.summary,
        leaderName: lr.leader.profile?.fullName ?? lr.leader.email,
        prayerNeeds: lr.prayerNeeds,
        createdAt: lr.createdAt,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch leadership overview:", error);
    return NextResponse.json({ error: "Could not load oversight data." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "GROUP_LEADER", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = LeaderReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid leader report." },
        { status: 400 }
      );
    }

    const created = await db.leaderReport.create({
      data: {
        leaderId: sessionUser.id,
        title: parsed.data.title,
        summary: parsed.data.summary,
        prayerNeeds: parsed.data.prayerNeeds,
        memberIdsNeedingFollowUp: parsed.data.memberIdsNeedingFollowUp,
      },
    });

    return NextResponse.json({ report: created }, { status: 201 });
  } catch (error) {
    console.error("Failed to create leader report:", error);
    return NextResponse.json({ error: "Could not submit leader report." }, { status: 500 });
  }
}
