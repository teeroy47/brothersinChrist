import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { db } from "@/src/lib/db";
import { getSessionUserFromRequest } from "@/src/lib/auth-session";
import { ensureDefaultSystemConfigs } from "@/src/lib/system-config";

const LOOKUP_TABLES = [
  "roles",
  "journeyStages",
  "groupRoles",
  "reviewStatuses",
  "attendanceStatuses",
] as const;

type LookupTableName = (typeof LOOKUP_TABLES)[number];

const UpdateConfigSchema = z.object({
  updates: z
    .array(
      z.object({
        key: z.string().min(1),
        value: z.union([z.string(), z.number(), z.boolean()]),
      })
    )
    .optional(),
  lookup: z
    .object({
      table: z.enum(LOOKUP_TABLES),
      id: z.number().int().positive(),
      label: z.string().min(1).max(80),
      sortOrder: z.number().int().min(0).max(9999),
      isActive: z.boolean(),
    })
    .optional(),
});

const CreateLookupSchema = z.object({
  table: z.enum(LOOKUP_TABLES),
  id: z.number().int().min(1).max(9999).optional(),
  code: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[A-Z0-9_]+$/, "Code must be UPPER_SNAKE_CASE")
    .optional(),
  label: z.string().min(1).max(80),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

async function requireAdmin(req: Request) {
  const sessionUser = await getSessionUserFromRequest(req);
  if (!sessionUser) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (sessionUser.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { error: "Forbidden: System Administrator privileges required." },
        { status: 403 }
      ),
    };
  }
  return { sessionUser };
}

async function fetchAllLookups() {
  const [roles, journeyStages, groupRoles, reviewStatuses, attendanceStatuses] = await Promise.all([
    db.role.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.journeyStage.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.groupRole.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.reviewStatus.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    db.attendanceStatus.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);

  return { roles, journeyStages, groupRoles, reviewStatuses, attendanceStatuses };
}

function getLookupDelegate(table: LookupTableName) {
  switch (table) {
    case "roles":
      return db.role;
    case "journeyStages":
      return db.journeyStage;
    case "groupRoles":
      return db.groupRole;
    case "reviewStatuses":
      return db.reviewStatus;
    case "attendanceStatuses":
      return db.attendanceStatus;
  }
}

export async function GET(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    await ensureDefaultSystemConfigs();

    const [configurations, lookups] = await Promise.all([
      db.systemConfiguration.findMany({
        orderBy: [{ category: "asc" }, { key: "asc" }],
      }),
      fetchAllLookups(),
    ]);

    return NextResponse.json({ configurations, lookups });
  } catch (error) {
    console.error("Failed to load system configurations:", error);
    return NextResponse.json({ error: "Failed to load system configurations." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = UpdateConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid configuration payload." },
        { status: 400 }
      );
    }

    const { updates, lookup } = parsed.data;

    if (updates && updates.length > 0) {
      await db.$transaction(
        updates.map((item) =>
          db.systemConfiguration.update({
            where: { key: item.key },
            data: {
              value: item.value as Prisma.InputJsonValue,
              updatedBy: auth.sessionUser.email,
            },
          })
        )
      );
    }

    if (lookup) {
      const delegate = getLookupDelegate(lookup.table);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (delegate as any).update({
        where: { id: lookup.id },
        data: {
          label: lookup.label.trim(),
          sortOrder: lookup.sortOrder,
          isActive: lookup.isActive,
        },
      });
    }

    const [configurations, lookups] = await Promise.all([
      db.systemConfiguration.findMany({
        orderBy: [{ category: "asc" }, { key: "asc" }],
      }),
      fetchAllLookups(),
    ]);

    return NextResponse.json({ configurations, lookups });
  } catch (error) {
    console.error("Failed to update system configurations:", error);
    return NextResponse.json({ error: "Failed to save configuration changes." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAdmin(req);
    if (auth.error) return auth.error;

    const body = await req.json();
    const parsed = CreateLookupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid lookup entry." },
        { status: 400 }
      );
    }

    const { table, label } = parsed.data;
    const delegate = getLookupDelegate(table);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const existingRows: { id: number; sortOrder: number }[] = await (delegate as any).findMany({
      select: { id: true, sortOrder: true },
    });
    const maxId = existingRows.reduce((m, r) => Math.max(m, r.id), 0);
    const maxSort = existingRows.reduce((m, r) => Math.max(m, r.sortOrder), 0);

    const nextId = parsed.data.id ?? maxId + 10;
    const nextSort = parsed.data.sortOrder ?? maxSort + 10;
    const generatedCode =
      parsed.data.code ??
      label
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (delegate as any).create({
      data: {
        id: nextId,
        code: generatedCode || `ITEM_${nextId}`,
        label: label.trim(),
        sortOrder: nextSort,
        isActive: true,
      },
    });

    const lookups = await fetchAllLookups();
    return NextResponse.json({ lookups }, { status: 201 });
  } catch (error) {
    console.error("Failed to create lookup entry:", error);
    return NextResponse.json(
      { error: "Failed to create lookup entry. Ensure ID and code are unique." },
      { status: 400 }
    );
  }
}
