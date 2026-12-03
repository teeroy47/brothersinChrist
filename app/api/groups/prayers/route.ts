import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";

const CreatePrayerSchema = z.object({
  groupId: z.string().uuid(),
  request: z.string().trim().min(3, "Please enter a prayer request.").max(1000),
});

const PatchPrayerSchema = z.object({
  prayerId: z.string().uuid(),
  action: z.enum(["toggle_pray", "hide"]),
});

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = CreatePrayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid prayer request." },
        { status: 400 }
      );
    }

    const prayer = await db.circlePrayerRequest.create({
      data: {
        groupId: parsed.data.groupId,
        authorId: sessionUser.id,
        request: parsed.data.request,
        prayedByIds: [sessionUser.id],
      },
      include: { author: { include: { profile: true } } },
    });

    return NextResponse.json(
      {
        prayer: {
          id: prayer.id,
          author: prayer.author.profile?.fullName ?? "Brother",
          request: prayer.request,
          prayedCount: prayer.prayedByIds.length,
          hasPrayed: true,
          createdAt: prayer.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to post prayer:", error);
    return NextResponse.json({ error: "Could not post prayer request." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(req);
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = PatchPrayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    const existing = await db.circlePrayerRequest.findUnique({
      where: { id: parsed.data.prayerId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Prayer request not found." }, { status: 404 });
    }

    if (parsed.data.action === "hide") {
      await db.circlePrayerRequest.update({
        where: { id: existing.id },
        data: { isHidden: true },
      });
      return NextResponse.json({ success: true });
    }

    const alreadyPrayed = existing.prayedByIds.includes(sessionUser.id);
    const nextIds = alreadyPrayed
      ? existing.prayedByIds.filter((id) => id !== sessionUser.id)
      : [...existing.prayedByIds, sessionUser.id];

    const updated = await db.circlePrayerRequest.update({
      where: { id: existing.id },
      data: { prayedByIds: nextIds },
    });

    return NextResponse.json({
      prayedCount: updated.prayedByIds.length,
      hasPrayed: !alreadyPrayed,
    });
  } catch (error) {
    console.error("Failed to update prayer:", error);
    return NextResponse.json({ error: "Could not update prayer." }, { status: 500 });
  }
}
