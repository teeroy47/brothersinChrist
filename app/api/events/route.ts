import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const EventSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2, "Event title is required.").max(140),
  category: z.string().trim().min(2).max(80),
  audience: z.string().trim().min(1).max(80).default("all"),
  location: z.string().trim().min(2, "Location is required.").max(140),
  dateTime: z.string().min(4),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const [events, myAttendances] = await Promise.all([
      db.event.findMany({
        orderBy: { dateTime: "asc" },
      }),
      db.attendance.findMany({
        where: { userId: sessionUser.id },
        include: { attendanceStatus: true },
      }),
    ]);

    const statusByEvent = new Map(
      myAttendances.map((a) => [a.eventId, a.attendanceStatus.code])
    );

    const recentAttendances = myAttendances.filter((a) => a.createdAt >= ninetyDaysAgo);
    const presentCount = recentAttendances.filter((a) =>
      ["PRESENT", "LATE"].includes(a.attendanceStatus.code)
    ).length;
    const reliabilityPercent =
      recentAttendances.length > 0
        ? Math.round((presentCount / recentAttendances.length) * 100)
        : 100;

    return NextResponse.json({
      events: events.map((ev) => ({
        id: ev.id,
        title: ev.title,
        category: ev.category,
        audience: ev.audience,
        location: ev.location,
        dateTime: ev.dateTime,
        myStatus: statusByEvent.get(ev.id) ?? null,
      })),
      reliabilityPercent,
      recordedCount: recentAttendances.length,
    });
  } catch (error) {
    console.error("Failed to fetch events:", error);
    return NextResponse.json({ error: "Could not load gatherings." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "GROUP_LEADER", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = EventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid gathering details." },
        { status: 400 }
      );
    }

    const created = await db.event.create({
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        audience: parsed.data.audience,
        location: parsed.data.location,
        dateTime: new Date(parsed.data.dateTime),
      },
    });

    return NextResponse.json({ event: created }, { status: 201 });
  } catch (error) {
    console.error("Failed to create event:", error);
    return NextResponse.json({ error: "Could not create gathering." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "GROUP_LEADER", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = EventSchema.extend({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid gathering update." },
        { status: 400 }
      );
    }

    const updated = await db.event.update({
      where: { id: parsed.data.id },
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        audience: parsed.data.audience,
        location: parsed.data.location,
        dateTime: new Date(parsed.data.dateTime),
      },
    });

    return NextResponse.json({ event: updated });
  } catch (error) {
    console.error("Failed to update event:", error);
    return NextResponse.json({ error: "Could not update gathering." }, { status: 500 });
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
    if (!id) return NextResponse.json({ error: "Event ID required." }, { status: 400 });

    await db.event.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete event:", error);
    return NextResponse.json({ error: "Could not delete gathering." }, { status: 500 });
  }
}
