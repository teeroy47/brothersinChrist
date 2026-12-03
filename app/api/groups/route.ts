import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { advanceJourneyStage, getSystemConfigMap } from "@/src/lib/system-config";

const GroupSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Circle name is required.").max(120),
  summary: z.string().trim().min(5, "Summary is required.").max(1000),
  leaderId: z.string().uuid("Please select a circle leader."),
  meetingSchedule: z.string().trim().max(120).optional().nullable(),
  location: z.string().trim().max(120).optional().nullable(),
  memberIds: z.array(z.string().uuid()).optional(),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isLeaderOrAdmin = ["ADMIN", "GROUP_LEADER", "LEVEL_LEADER"].includes(sessionUser.role);
    const cfg = await getSystemConfigMap();
    const allowSelfJoin = Boolean(cfg["discipleship.allow_group_self_join"]);
    const maxGroupSize = Number(cfg["discipleship.max_group_size"] ?? 12);

    const groups = await db.group.findMany({
      include: {
        leader: { include: { profile: true } },
        members: {
          include: {
            user: { include: { profile: true, currentLevel: true } },
            groupRole: true,
          },
        },
        prayers: {
          where: { isHidden: false },
          include: { author: { include: { profile: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { name: "asc" },
    });

    const sanitized = groups.map((g) => ({
      id: g.id,
      name: g.name,
      summary: g.summary,
      leaderId: g.leaderId,
      leaderName: g.leader?.profile?.fullName ?? "Group Leader",
      meetingSchedule: g.meetingSchedule ?? "Thursdays · 18:30",
      location: g.location ?? "Central Sanctuary & Online",
      membersCount: g.members.length,
      isMember: g.members.some((m) => m.userId === sessionUser.id) || g.leaderId === sessionUser.id,
      members: g.members.map((m) => ({
        id: m.userId,
        name: isLeaderOrAdmin
          ? m.user?.profile?.fullName ?? m.user?.email
          : m.user?.profile?.fullName ?? m.user?.profile?.firstName ?? "Brother",
        firstName: m.user?.profile?.firstName ?? "Brother",
        levelNumber: m.user?.currentLevel?.levelNumber ?? 1,
        role: m.groupRole?.label ?? "Member",
        isLeader: m.userId === g.leaderId || m.groupRole?.code === "LEADER",
      })),
      prayers: g.prayers.map((p) => ({
        id: p.id,
        author: p.author.profile?.fullName ?? "Brother",
        request: p.request,
        prayedCount: p.prayedByIds.length,
        hasPrayed: p.prayedByIds.includes(sessionUser.id),
        createdAt: p.createdAt,
      })),
    }));

    return NextResponse.json({
      groups: sanitized,
      allowSelfJoin,
      maxGroupSize,
    });
  } catch (error) {
    console.error("Groups query failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    // Allow members to self-join if SystemConfiguration permits it
    if (body?.action === "self_join" && body?.groupId) {
      const cfg = await getSystemConfigMap();
      if (!cfg["discipleship.allow_group_self_join"]) {
        return NextResponse.json(
          { error: "Self-joining circles is currently disabled. Please ask a leader to place you." },
          { status: 403 }
        );
      }

      const targetGroup = await db.group.findUnique({
        where: { id: String(body.groupId) },
        include: { members: true },
      });
      if (!targetGroup) {
        return NextResponse.json({ error: "Circle not found." }, { status: 404 });
      }
      const maxSize = Number(cfg["discipleship.max_group_size"] ?? 12);
      if (targetGroup.members.length >= maxSize) {
        return NextResponse.json(
          { error: `This circle has reached the limit of ${maxSize} brothers.` },
          { status: 400 }
        );
      }

      await db.groupMember.upsert({
        where: { groupId_userId: { groupId: targetGroup.id, userId: sessionUser.id } },
        update: {},
        create: { groupId: targetGroup.id, userId: sessionUser.id, groupRoleId: 10 },
      });
      await advanceJourneyStage(sessionUser.id, 50, `Joined circle ${targetGroup.name}`);
      return NextResponse.json({ success: true });
    }

    if (sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    const parsed = GroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid circle details." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const memberIds = Array.from(new Set([...(data.memberIds ?? []), data.leaderId]));

    const created = await db.group.create({
      data: {
        name: data.name,
        summary: data.summary,
        leaderId: data.leaderId,
        meetingSchedule: data.meetingSchedule || null,
        location: data.location || null,
        members: {
          create: memberIds.map((uid) => ({
            userId: uid,
            groupRoleId: uid === data.leaderId ? 30 : 10,
          })),
        },
      },
    });

    for (const uid of memberIds) {
      await advanceJourneyStage(uid, 50, `Assigned to circle ${data.name}`);
    }

    return NextResponse.json({ group: created }, { status: 201 });
  } catch (error) {
    console.error("Failed to create group:", error);
    return NextResponse.json({ error: "Could not create circle." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = GroupSchema.extend({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid circle update." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const memberIds = Array.from(new Set([...(data.memberIds ?? []), data.leaderId]));

    await db.$transaction(async (tx) => {
      await tx.group.update({
        where: { id: data.id },
        data: {
          name: data.name,
          summary: data.summary,
          leaderId: data.leaderId,
          meetingSchedule: data.meetingSchedule || null,
          location: data.location || null,
        },
      });

      await tx.groupMember.deleteMany({ where: { groupId: data.id } });
      await tx.groupMember.createMany({
        data: memberIds.map((uid) => ({
          groupId: data.id,
          userId: uid,
          groupRoleId: uid === data.leaderId ? 30 : 10,
        })),
      });
    });

    for (const uid of memberIds) {
      await advanceJourneyStage(uid, 50, `Assigned to circle ${data.name}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to update group:", error);
    return NextResponse.json({ error: "Could not update circle." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Circle ID is required." }, { status: 400 });
    }

    await db.group.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete group:", error);
    return NextResponse.json({ error: "Could not delete circle." }, { status: 500 });
  }
}
