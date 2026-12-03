import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const UpdateReportSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["PENDING", "UNDER_REVIEW", "RESOLVED", "DISMISSED"]),
  resolutionNotes: z.string().trim().max(2000).optional(),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Safeguarding access required." }, { status: 403 });
    }

    const reports = await db.abuseReport.findMany({
      include: {
        reporter: { include: { profile: true } },
        reportedUser: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ reports });
  } catch (error) {
    console.error("Failed to fetch abuse reports:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { reportedUserId, contextType, details } = await req.json();

    if (!details || String(details).trim().length < 5) {
      return NextResponse.json(
        { error: "Please provide a brief explanation for the report (at least 5 characters)." },
        { status: 400 }
      );
    }

    const report = await db.abuseReport.create({
      data: {
        reporterId: sessionUser.id,
        reportedUserId: reportedUserId || null,
        contextType: contextType || "CIRCLE_MESSAGE",
        details: String(details).trim(),
        status: "PENDING",
      },
    });

    return NextResponse.json(
      {
        success: true,
        reportId: report.id,
        message:
          "Report submitted securely to safeguarding leadership. Thank you for protecting the brotherhood.",
      },
      { status: 201 }
    );
  } catch {
    console.error("Abuse report submission failed (telemetry redacted)");
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Safeguarding access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid report update." }, { status: 400 });
    }

    const updated = await db.abuseReport.update({
      where: { id: parsed.data.id },
      data: {
        status: parsed.data.status,
        resolutionNotes: parsed.data.resolutionNotes ?? null,
      },
    });

    return NextResponse.json({ report: updated });
  } catch (error) {
    console.error("Failed to update abuse report:", error);
    return NextResponse.json({ error: "Could not update report." }, { status: 500 });
  }
}
