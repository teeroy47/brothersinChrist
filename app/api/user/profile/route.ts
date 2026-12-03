import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { advanceJourneyStage, getSystemConfigMap } from "@/src/lib/system-config";

const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  city: z.string().trim().max(80).optional().nullable(),
  church: z.string().trim().max(120).optional().nullable(),
  occupation: z.string().trim().max(120).optional().nullable(),
  maritalStatus: z.string().trim().max(40).optional().nullable(),
  testimony: z.string().trim().max(4000).optional().nullable(),
  spiritualGoals: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  fitnessGoals: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: sessionUser.id },
      include: {
        role: true,
        profile: true,
        currentLevel: true,
        growthScore: true,
        memberships: {
          include: {
            group: {
              include: {
                leader: { include: { profile: true } },
              },
            },
          },
        },
        partnersAsUser1: {
          where: { status: "active" },
          include: { user2: { include: { profile: true } } },
        },
        partnersAsUser2: {
          where: { status: "active" },
          include: { user1: { include: { profile: true } } },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const activeMembership = user.memberships[0];
    const partnerName =
      user.partnersAsUser1[0]?.user2.profile?.fullName ??
      user.partnersAsUser2[0]?.user1.profile?.fullName ??
      null;

    return NextResponse.json({
      account: {
        id: user.id,
        email: user.email,
        roleLabel: user.role.label,
        joinedAt: user.joinedAt ?? user.createdAt,
        levelNumber: user.currentLevel?.levelNumber ?? 1,
        levelTitle: user.currentLevel?.title ?? "Level 1: New Believers",
        groupName: activeMembership?.group.name ?? "Not assigned yet",
        groupLeader: activeMembership?.group.leader.profile?.fullName ?? null,
        partnerName,
        consistencyScore: user.growthScore?.overallConsistency ?? 100,
      },
      profile: {
        fullName: user.profile?.fullName ?? sessionUser.name,
        phone: user.profile?.phone ?? "",
        city: user.profile?.city ?? "",
        church: user.profile?.church ?? "",
        occupation: user.profile?.occupation ?? "",
        maritalStatus: user.profile?.maritalStatus ?? "",
        testimony: user.profile?.testimony ?? "",
        spiritualGoals: user.profile?.spiritualGoals ?? [],
        fitnessGoals: user.profile?.fitnessGoals ?? [],
      },
    });
  } catch (error) {
    console.error("Failed to load profile:", error);
    return NextResponse.json({ error: "Could not load your profile." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please check your profile details." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const firstName = data.fullName.split(/\s+/)[0] || data.fullName;

    const updated = await db.profile.upsert({
      where: { userId: sessionUser.id },
      update: {
        fullName: data.fullName,
        firstName,
        phone: data.phone || null,
        city: data.city || null,
        church: data.church || null,
        occupation: data.occupation || null,
        maritalStatus: data.maritalStatus || null,
        testimony: data.testimony || null,
        spiritualGoals: data.spiritualGoals ?? [],
        fitnessGoals: data.fitnessGoals ?? [],
      },
      create: {
        userId: sessionUser.id,
        fullName: data.fullName,
        firstName,
        phone: data.phone || null,
        city: data.city || null,
        church: data.church || null,
        occupation: data.occupation || null,
        maritalStatus: data.maritalStatus || null,
        testimony: data.testimony || null,
        spiritualGoals: data.spiritualGoals ?? [],
        fitnessGoals: data.fitnessGoals ?? [],
      },
    });

    const cfg = await getSystemConfigMap();
    if (cfg["discipleship.auto_advance_journey_stages"] !== false) {
      await advanceJourneyStage(sessionUser.id, 20, "Profile completed");
    }

    return NextResponse.json({
      profile: {
        fullName: updated.fullName,
        phone: updated.phone ?? "",
        city: updated.city ?? "",
        church: updated.church ?? "",
        occupation: updated.occupation ?? "",
        maritalStatus: updated.maritalStatus ?? "",
        testimony: updated.testimony ?? "",
        spiritualGoals: updated.spiritualGoals,
        fitnessGoals: updated.fitnessGoals,
      },
    });
  } catch (error) {
    console.error("Failed to save profile:", error);
    return NextResponse.json({ error: "Could not save your profile." }, { status: 500 });
  }
}
