import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { hashPassword } from "@/src/lib/auth-server";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const AdminUpdateMemberSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
  email: z.string().trim().email("Please enter a valid email address."),
  roleId: z.number().int().positive(),
  levelNumber: z.number().int().min(1).max(20),
  journeyStageId: z.number().int().positive(),
  groupId: z.string().uuid().nullable().optional(),
  partnerId: z.string().uuid().nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  church: z.string().trim().max(120).nullable().optional(),
  occupation: z.string().trim().max(120).nullable().optional(),
  newPassword: z.string().optional(),
});

async function requireAdmin(req: Request) {
  const sessionUser = await getSessionUserFromRequest(req);
  if (!sessionUser) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (sessionUser.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Administrator privileges required." },
        { status: 403 }
      ),
    };
  }
  return { sessionUser };
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
    }

    const [user, roles, levels, journeyStages, groups, allUsers] = await Promise.all([
      db.user.findUnique({
        where: { id },
        include: {
          role: true,
          profile: true,
          currentLevel: true,
          journeyStage: true,
          memberships: { include: { group: true } },
          partnersAsUser1: { where: { status: "active" } },
          partnersAsUser2: { where: { status: "active" } },
        },
      }),
      db.role.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
      db.level.findMany({ orderBy: { levelNumber: "asc" } }),
      db.journeyStage.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
      db.group.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
      db.user.findMany({
        where: { id: { not: id } },
        include: { profile: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    if (!user) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const partnerId =
      user.partnersAsUser1[0]?.user2Id ?? user.partnersAsUser2[0]?.user1Id ?? null;

    return NextResponse.json({
      member: {
        id: user.id,
        email: user.email,
        fullName: user.profile?.fullName ?? user.email,
        phone: user.profile?.phone ?? "",
        city: user.profile?.city ?? "",
        church: user.profile?.church ?? "",
        occupation: user.profile?.occupation ?? "",
        roleId: user.roleId,
        levelNumber: user.currentLevel?.levelNumber ?? 1,
        journeyStageId: user.journeyStageId,
        groupId: user.memberships[0]?.groupId ?? null,
        partnerId,
      },
      options: {
        roles: roles.map((r) => ({ id: r.id, code: r.code, label: r.label })),
        levels: levels.map((l) => ({ levelNumber: l.levelNumber, title: l.title })),
        journeyStages: journeyStages.map((s) => ({ id: s.id, label: s.label })),
        groups,
        partners: allUsers.map((u) => ({
          id: u.id,
          name: u.profile?.fullName ?? u.email,
        })),
      },
    });
  } catch (error) {
    console.error("Failed to fetch member details:", error);
    return NextResponse.json({ error: "Could not load member details." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const { id } = await context.params;
    if (!UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
    }

    const body = await req.json();
    const parsed = AdminUpdateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please check the member details." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedEmail = data.email.toLowerCase().trim();

    if (data.newPassword && data.newPassword.length > 0 && data.newPassword.length < 12) {
      return NextResponse.json(
        { error: "New password must be at least 12 characters." },
        { status: 400 }
      );
    }

    const existingUser = await db.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!existingUser) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const targetRole = await db.role.findUnique({ where: { id: data.roleId } });
    if (!targetRole) {
      return NextResponse.json({ error: "Selected role does not exist." }, { status: 400 });
    }

    // Prevent an admin from accidentally locking themselves out by removing their own Admin role
    if (id === auth.sessionUser.id && targetRole.code !== "ADMIN") {
      return NextResponse.json(
        { error: "You cannot remove your own Administrator role while signed in." },
        { status: 400 }
      );
    }

    if (normalizedEmail !== existingUser.email) {
      const emailTaken = await db.user.findUnique({ where: { email: normalizedEmail } });
      if (emailTaken) {
        return NextResponse.json(
          { error: "Another account already uses this email address." },
          { status: 400 }
        );
      }
    }

    const targetLevel = await db.level.findUnique({
      where: { levelNumber: data.levelNumber },
    });
    if (!targetLevel) {
      return NextResponse.json({ error: "Selected formation level was not found." }, { status: 400 });
    }

    const targetStage = await db.journeyStage.findUnique({
      where: { id: data.journeyStageId },
    });
    if (!targetStage) {
      return NextResponse.json({ error: "Selected growth step was not found." }, { status: 400 });
    }

    if (data.partnerId && data.partnerId === id) {
      return NextResponse.json(
        { error: "A brother cannot be paired with himself." },
        { status: 400 }
      );
    }

    const firstName = data.fullName.split(/\s+/)[0] || data.fullName;
    const passwordUpdate =
      data.newPassword && data.newPassword.length >= 12
        ? { passwordHash: hashPassword(data.newPassword) }
        : {};

    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          email: normalizedEmail,
          roleId: targetRole.id,
          currentLevelId: targetLevel.id,
          journeyStageId: targetStage.id,
          joinedAt:
            targetStage.id >= 30 && !existingUser.joinedAt ? new Date() : existingUser.joinedAt,
          ...passwordUpdate,
        },
      });

      await tx.profile.upsert({
        where: { userId: id },
        update: {
          fullName: data.fullName,
          firstName,
          phone: data.phone || null,
          city: data.city || null,
          church: data.church || null,
          occupation: data.occupation || null,
        },
        create: {
          userId: id,
          fullName: data.fullName,
          firstName,
          phone: data.phone || null,
          city: data.city || null,
          church: data.church || null,
          occupation: data.occupation || null,
        },
      });

      if (targetStage.id !== existingUser.journeyStageId) {
        await tx.journeyStageHistory.create({
          data: {
            userId: id,
            stageId: targetStage.id,
            notes: `Updated by admin (${auth.sessionUser.email})`,
          },
        });
      }

      if (data.groupId !== undefined) {
        await tx.groupMember.deleteMany({ where: { userId: id } });
        if (data.groupId) {
          await tx.groupMember.create({
            data: {
              userId: id,
              groupId: data.groupId,
              groupRoleId: 10,
            },
          });
        }
      }

      if (data.partnerId !== undefined) {
        await tx.accountabilityPartner.deleteMany({
          where: {
            OR: [{ user1Id: id }, { user2Id: id }],
          },
        });
        if (data.partnerId) {
          await tx.accountabilityPartner.create({
            data: {
              user1Id: id,
              user2Id: data.partnerId,
              status: "active",
            },
          });
        }
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Update member error (redacted):", error);
    return NextResponse.json({ error: "Failed to save member changes." }, { status: 500 });
  }
}
