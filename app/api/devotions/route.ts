import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const CreatePlanSchema = z.object({
  type: z.literal("plan"),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(500),
  daysTotal: z.number().int().min(1).max(365).default(30),
  isActive: z.boolean().default(true),
});

const CreateDevotionSchema = z.object({
  type: z.literal("devotion"),
  planId: z.string().uuid(),
  dayNumber: z.number().int().min(1).max(365),
  title: z.string().trim().min(2).max(160),
  scriptureReference: z.string().trim().min(2).max(100),
  passageText: z.string().trim().min(5).max(2000),
  reflection: z.string().trim().min(5).max(4000),
  prayerFocus: z.string().trim().min(5).max(2000),
});

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const includeAll = searchParams.get("all") === "1" && ["ADMIN", "LEVEL_LEADER"].includes(sessionUser.role);

    const [plans, completions] = await Promise.all([
      db.readingPlan.findMany({
        where: includeAll ? undefined : { isActive: true },
        include: {
          devotions: { orderBy: { dayNumber: "asc" } },
        },
        orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      }),
      db.devotionCompletion.findMany({
        where: { userId: sessionUser.id },
        select: { devotionId: true },
      }),
    ]);

    let activePlan: (typeof plans)[number] | null =
      plans.find((p) => p.isActive) ?? plans[0] ?? null;
    if (!activePlan && !includeAll) {
      activePlan = await db.readingPlan.findFirst({
        include: { devotions: { orderBy: { dayNumber: "asc" } } },
        orderBy: { createdAt: "asc" },
      });
    }

    return NextResponse.json({
      activePlan,
      plans: includeAll ? plans : undefined,
      completedDevotionIds: completions.map((c) => c.devotionId),
    });
  } catch (error) {
    console.error("Failed to fetch devotions:", error);
    return NextResponse.json({ error: "Could not load devotions." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();

    // Member completion toggle
    if (body?.action === "toggle_complete" && body?.devotionId) {
      const devotionId = String(body.devotionId);
      const existing = await db.devotionCompletion.findUnique({
        where: { userId_devotionId: { userId: sessionUser.id, devotionId } },
      });

      if (existing) {
        await db.devotionCompletion.delete({ where: { id: existing.id } });
        return NextResponse.json({ completed: false });
      }

      await db.devotionCompletion.create({
        data: { userId: sessionUser.id, devotionId },
      });
      return NextResponse.json({ completed: true });
    }

    if (sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    if (body?.type === "plan") {
      const parsed = CreatePlanSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid reading plan." },
          { status: 400 }
        );
      }
      if (parsed.data.isActive) {
        await db.readingPlan.updateMany({ data: { isActive: false } });
      }
      const plan = await db.readingPlan.create({ data: parsed.data });
      return NextResponse.json({ plan }, { status: 201 });
    }

    const parsed = CreateDevotionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid devotion entry." },
        { status: 400 }
      );
    }

    const { type: _t, ...devotionData } = parsed.data;
    const devotion = await db.devotion.upsert({
      where: {
        planId_dayNumber: {
          planId: devotionData.planId,
          dayNumber: devotionData.dayNumber,
        },
      },
      update: {
        title: devotionData.title,
        scriptureReference: devotionData.scriptureReference,
        passageText: devotionData.passageText,
        reflection: devotionData.reflection,
        prayerFocus: devotionData.prayerFocus,
      },
      create: devotionData,
    });

    return NextResponse.json({ devotion }, { status: 201 });
  } catch (error) {
    console.error("Failed in devotions POST:", error);
    return NextResponse.json({ error: "Could not save devotion." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser || sessionUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
    }

    const body = await req.json();
    if (body?.activatePlanId) {
      await db.$transaction([
        db.readingPlan.updateMany({ data: { isActive: false } }),
        db.readingPlan.update({
          where: { id: String(body.activatePlanId) },
          data: { isActive: true },
        }),
      ]);
      return NextResponse.json({ success: true });
    }

    if (body?.id) {
      const updated = await db.devotion.update({
        where: { id: String(body.id) },
        data: {
          dayNumber: Number(body.dayNumber),
          title: String(body.title).trim(),
          scriptureReference: String(body.scriptureReference).trim(),
          passageText: String(body.passageText).trim(),
          reflection: String(body.reflection).trim(),
          prayerFocus: String(body.prayerFocus).trim(),
        },
      });
      return NextResponse.json({ devotion: updated });
    }

    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  } catch (error) {
    console.error("Failed to update devotion:", error);
    return NextResponse.json({ error: "Could not update devotion." }, { status: 500 });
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
    if (!id) return NextResponse.json({ error: "Devotion ID required." }, { status: 400 });

    await db.devotion.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete devotion:", error);
    return NextResponse.json({ error: "Could not delete devotion." }, { status: 500 });
  }
}
