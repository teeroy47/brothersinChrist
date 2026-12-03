import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const AttendanceSchema = z.object({
  eventId: z.string().uuid(),
  statusCode: z.enum(["PRESENT", "LATE", "EXCUSED", "ABSENT"]),
});

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = AttendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid attendance selection." }, { status: 400 });
    }

    const statusRow = await db.attendanceStatus.findUnique({
      where: { code: parsed.data.statusCode },
    });
    if (!statusRow) {
      return NextResponse.json({ error: "Attendance status not found." }, { status: 400 });
    }

    await db.attendance.upsert({
      where: {
        userId_eventId: {
          userId: sessionUser.id,
          eventId: parsed.data.eventId,
        },
      },
      update: { attendanceStatusId: statusRow.id },
      create: {
        userId: sessionUser.id,
        eventId: parsed.data.eventId,
        attendanceStatusId: statusRow.id,
      },
    });

    // Recalculate 90-day reliability
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const recent = await db.attendance.findMany({
      where: { userId: sessionUser.id, createdAt: { gte: ninetyDaysAgo } },
      include: { attendanceStatus: true },
    });
    const presentCount = recent.filter((a) =>
      ["PRESENT", "LATE"].includes(a.attendanceStatus.code)
    ).length;
    const reliabilityPercent =
      recent.length > 0 ? Math.round((presentCount / recent.length) * 100) : 100;

    return NextResponse.json({
      success: true,
      statusCode: parsed.data.statusCode,
      reliabilityPercent,
    });
  } catch (error) {
    console.error("Failed to record attendance:", error);
    return NextResponse.json({ error: "Could not save attendance." }, { status: 500 });
  }
}
