import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { advanceJourneyStage } from "@/src/lib/system-config";

const UpdateLevelSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(1000),
  requirements: z.array(z.string().trim().min(1)).default([]),
  expectations: z.array(z.string().trim().min(1)).default([]),
  curriculum: z.array(z.string().trim().min(1)).default([]),
  growthMarkers: z.array(z.string().trim().min(1)).default([]),
});

const LevelReviewSchema = z.object({
  userId: z.string().uuid(),
  targetLevelId: z.string().uuid(),
  reviewStatusCode: z.enum(["PENDING", "NEEDS_FOLLOW_UP", "APPROVED"]),
  feedback: z.string().trim().min(3).max(2000),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [levels, myUser, reviews] = await Promise.all([
      db.level.findMany({ orderBy: { levelNumber: "asc" } }),
      db.user.findUnique({
        where: { id: sessionUser.id },
        include: { currentLevel: true },
      }),
      ["ADMIN", "LEVEL_LEADER"].includes(sessionUser.role)
        ? db.levelReview.findMany({
            include: {
              user: { include: { profile: true } },
              reviewer: { include: { profile: true } },
              targetLevel: true,
              reviewStatus: true,
            },
            orderBy: { createdAt: "desc" },
            take: 25,
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      levels,
      currentLevelNumber: myUser?.currentLevel?.levelNumber ?? 1,
      reviews: reviews.map((r) => ({
        id: r.id,
        userId: r.userId,
        memberName: r.user.profile?.fullName ?? r.user.email,
        reviewerName: r.reviewer.profile?.fullName ?? r.reviewer.email,
        targetLevelTitle: r.targetLevel.title,
        statusCode: r.reviewStatus.code,
        statusLabel: r.reviewStatus.label,
        feedback: r.feedback,
        createdAt: r.createdAt,
      })),
    });
  } catch (error) {
    console.error("Failed to fetch levels:", error);
    return NextResponse.json({ error: "Could not load formation levels." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateLevelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid level update." },
        { status: 400 }
      );
    }

    const updated = await db.level.update({
      where: { id: parsed.data.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        requirements: parsed.data.requirements,
        expectations: parsed.data.expectations,
        curriculum: parsed.data.curriculum,
        growthMarkers: parsed.data.growthMarkers,
      },
    });

    return NextResponse.json({ level: updated });
  } catch (error) {
    console.error("Failed to update level:", error);
    return NextResponse.json({ error: "Could not update formation level." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || !["ADMIN", "LEVEL_LEADER"].includes(sessionUser.role)) {
      return NextResponse.json({ error: "Level Leader or Admin access required." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = LevelReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid level review." },
        { status: 400 }
      );
    }

    const statusRow = await db.reviewStatus.findUnique({
      where: { code: parsed.data.reviewStatusCode },
    });
    if (!statusRow) {
      return NextResponse.json({ error: "Review status not found." }, { status: 400 });
    }

    const review = await db.levelReview.create({
      data: {
        userId: parsed.data.userId,
        reviewerId: sessionUser.id,
        targetLevelId: parsed.data.targetLevelId,
        reviewStatusId: statusRow.id,
        feedback: parsed.data.feedback,
      },
    });

    if (parsed.data.reviewStatusCode === "APPROVED") {
      await db.user.update({
        where: { id: parsed.data.userId },
        data: { currentLevelId: parsed.data.targetLevelId },
      });
      await advanceJourneyStage(parsed.data.userId, 90, "Approved in Leader Level Review");
    }

    return NextResponse.json({ review }, { status: 201 });
  } catch (error) {
    console.error("Failed to create level review:", error);
    return NextResponse.json({ error: "Could not record level review." }, { status: 500 });
  }
}
