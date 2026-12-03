import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { advanceJourneyStage, getSystemConfigMap } from "@/src/lib/system-config";

const SaveDailyPracticeSchema = z.object({
  completedHabits: z.array(z.string().min(1)).max(20),
  notes: z.string().max(1000).optional(),
});

function getTodayUtcDate(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function GET(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const today = getTodayUtcDate();
    const record = await db.dailyPractice.findUnique({
      where: {
        userId_practiceDate: {
          userId: sessionUser.id,
          practiceDate: today,
        },
      },
    });

    return NextResponse.json({
      practiceDate: today.toISOString().slice(0, 10),
      completedHabits: record?.completedHabits ?? [],
      notes: record?.notes ?? "",
    });
  } catch (error) {
    console.error("Failed to fetch daily practices:", error);
    return NextResponse.json({ error: "Could not load daily practices." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = SaveDailyPracticeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid habit payload." },
        { status: 400 }
      );
    }

    const today = getTodayUtcDate();
    const habits = Array.from(new Set(parsed.data.completedHabits));
    const prayed = habits.includes("h-god-prayer");
    const readBible = habits.includes("h-god-word");

    const saved = await db.dailyPractice.upsert({
      where: {
        userId_practiceDate: {
          userId: sessionUser.id,
          practiceDate: today,
        },
      },
      update: {
        completedHabits: habits,
        prayed,
        readBible,
        notes: parsed.data.notes ?? undefined,
      },
      create: {
        userId: sessionUser.id,
        practiceDate: today,
        completedHabits: habits,
        prayed,
        readBible,
        notes: parsed.data.notes ?? null,
      },
    });

    if (habits.length > 0) {
      const cfg = await getSystemConfigMap();
      if (cfg["discipleship.auto_advance_journey_stages"] !== false) {
        await advanceJourneyStage(sessionUser.id, 70, "Logged daily practices");
      }
    }

    return NextResponse.json({
      completedHabits: saved.completedHabits,
      prayed: saved.prayed,
      readBible: saved.readBible,
    });
  } catch (error) {
    console.error("Failed to save daily practices:", error);
    return NextResponse.json({ error: "Could not save daily practices." }, { status: 500 });
  }
}
