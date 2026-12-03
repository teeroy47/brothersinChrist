import { Prisma } from "@prisma/client";
import { db } from "@/src/lib/db";

export type ConfigCategory = "GROWTH" | "DISCIPLESHIP" | "PRIVACY" | "SECURITY";
export type ConfigValueType = "NUMBER" | "BOOLEAN" | "STRING" | "SELECT";

export interface DefaultSystemConfig {
  key: string;
  category: ConfigCategory;
  label: string;
  description: string;
  value: Prisma.InputJsonValue;
  valueType: ConfigValueType;
  options?: string[];
}

export const DEFAULT_SYSTEM_CONFIGS: DefaultSystemConfig[] = [
  // 1. GROWTH & FOLLOW-UP
  {
    key: "growth.weight.prayer",
    category: "GROWTH",
    label: "Prayer consistency",
    description: "How much daily and weekly prayer counts toward a brother's overall growth.",
    value: 25,
    valueType: "NUMBER",
  },
  {
    key: "growth.weight.bible",
    category: "GROWTH",
    label: "Bible reading",
    description: "How much regular Scripture reading counts toward a brother's overall growth.",
    value: 25,
    valueType: "NUMBER",
  },
  {
    key: "growth.weight.attendance",
    category: "GROWTH",
    label: "Gathering attendance",
    description: "How much showing up to fellowship and circle meetings counts toward overall growth.",
    value: 20,
    valueType: "NUMBER",
  },
  {
    key: "growth.weight.serving",
    category: "GROWTH",
    label: "Serving others",
    description: "How much active serving in the brotherhood counts toward overall growth.",
    value: 15,
    valueType: "NUMBER",
  },
  {
    key: "growth.weight.accountability",
    category: "GROWTH",
    label: "Accountability check-ins",
    description: "How much meeting with an accountability partner counts toward overall growth.",
    value: 15,
    valueType: "NUMBER",
  },
  {
    key: "growth.rolling_window_days",
    category: "GROWTH",
    label: "Review period (days)",
    description: "How many recent days are included when measuring a brother's consistency.",
    value: 30,
    valueType: "NUMBER",
  },
  {
    key: "growth.weekly_prayer_target",
    category: "GROWTH",
    label: "Weekly prayer goal (days)",
    description: "How many days of prayer per week count as a full week.",
    value: 5,
    valueType: "NUMBER",
  },
  {
    key: "growth.weekly_bible_target",
    category: "GROWTH",
    label: "Weekly Bible reading goal (days)",
    description: "How many days of Bible reading per week count as a full week.",
    value: 5,
    valueType: "NUMBER",
  },
  {
    key: "growth.flag_consistency_threshold",
    category: "GROWTH",
    label: "Follow-up alert level (%)",
    description: "Highlight a brother for pastoral follow-up when his consistency falls below this percentage.",
    value: 65,
    valueType: "NUMBER",
  },
  {
    key: "growth.flag_missed_checkins",
    category: "GROWTH",
    label: "Missed check-ins before alert",
    description: "Number of missed weekly check-ins in a row before a brother is flagged for a call.",
    value: 2,
    valueType: "NUMBER",
  },

  // 2. WEEKLY RHYTHM & CIRCLES
  {
    key: "discipleship.checkin_reset_day",
    category: "DISCIPLESHIP",
    label: "Weekly check-in opening day",
    description: "The day of the week when a new check-in opens for all brothers.",
    value: "Sunday",
    valueType: "SELECT",
    options: ["Sunday", "Monday", "Saturday"],
  },
  {
    key: "discipleship.allow_late_checkins",
    category: "DISCIPLESHIP",
    label: "Allow late check-ins",
    description: "Let brothers submit or update a check-in even after the week has closed.",
    value: true,
    valueType: "BOOLEAN",
  },
  {
    key: "discipleship.default_struggles_visibility",
    category: "DISCIPLESHIP",
    label: "Default sharing for personal struggles",
    description: "Who can see a brother's shared struggles by default unless he chooses otherwise.",
    value: "PRIVATE",
    valueType: "SELECT",
    options: ["PRIVATE", "PARTNER_ONLY", "LEADER_DISCLOSED", "CIRCLE_SHARED"],
  },
  {
    key: "discipleship.max_group_size",
    category: "DISCIPLESHIP",
    label: "Maximum circle size",
    description: "Recommended number of brothers in one small group before starting a new circle.",
    value: 12,
    valueType: "NUMBER",
  },
  {
    key: "discipleship.allow_group_self_join",
    category: "DISCIPLESHIP",
    label: "Let brothers join circles on their own",
    description: "Allow members to pick an open circle themselves instead of waiting for a leader to place them.",
    value: false,
    valueType: "BOOLEAN",
  },
  {
    key: "discipleship.auto_advance_journey_stages",
    category: "DISCIPLESHIP",
    label: "Automatic step progression",
    description: "Move a brother forward automatically when he completes his profile or first check-in.",
    value: true,
    valueType: "BOOLEAN",
  },
  {
    key: "discipleship.min_level_tenure_weeks",
    category: "DISCIPLESHIP",
    label: "Minimum weeks at a level",
    description: "How many weeks a brother spends in his current level before a leader reviews him for the next.",
    value: 8,
    valueType: "NUMBER",
  },

  // 3. CARE & TRUST
  {
    key: "privacy.policy_version",
    category: "PRIVACY",
    label: "Brotherhood agreement version",
    description: "Update this label (for example, 2026.2) whenever you want brothers to re-confirm their sharing choices.",
    value: "2026.1",
    valueType: "STRING",
  },
  {
    key: "privacy.require_access_reason",
    category: "PRIVACY",
    label: "Ask leaders for a reason when viewing private notes",
    description: "Require leaders to note why they opened a brother's private check-in or personal details.",
    value: true,
    valueType: "BOOLEAN",
  },
  {
    key: "privacy.audit_retention_days",
    category: "PRIVACY",
    label: "Keep care & access history (days)",
    description: "How many days to keep records of when leaders viewed sensitive member notes.",
    value: 365,
    valueType: "NUMBER",
  },
  {
    key: "privacy.abuse_report_sla_hours",
    category: "PRIVACY",
    label: "Safety concern response goal (hours)",
    description: "Target time in hours for leaders to review and respond to a safety concern.",
    value: 24,
    valueType: "NUMBER",
  },

  // 4. JOINING & PORTAL
  {
    key: "security.registration_mode",
    category: "SECURITY",
    label: "How new brothers join",
    description: "Choose whether new men can sign up right away, wait for leader approval, or join by invite.",
    value: "OPEN_SIGNUP",
    valueType: "SELECT",
    options: ["OPEN_SIGNUP", "LEADER_APPROVAL", "INVITE_ONLY"],
  },
  {
    key: "security.session_timeout_days",
    category: "SECURITY",
    label: "Keep brothers signed in (days)",
    description: "How many days a brother stays signed in before being asked to sign in again.",
    value: 7,
    valueType: "NUMBER",
  },
  {
    key: "security.require_leader_mfa",
    category: "SECURITY",
    label: "Extra sign-in check for leaders",
    description: "Require an extra verification step when leaders or admins sign in.",
    value: false,
    valueType: "BOOLEAN",
  },
  {
    key: "portal.scripture_anchor",
    category: "SECURITY",
    label: "Featured Scripture verse",
    description: "The verse shown across the member portal as the fellowship's anchor.",
    value: "As iron sharpens iron, so one man sharpens another. — Proverbs 27:17",
    valueType: "STRING",
  },
  {
    key: "portal.announcement_banner",
    category: "SECURITY",
    label: "Fellowship announcement",
    description: "An optional notice shown to all brothers when they sign in. Leave blank to hide.",
    value: "",
    valueType: "STRING",
  },
];

export async function ensureDefaultSystemConfigs(): Promise<void> {
  await db.systemConfiguration.createMany({
    data: DEFAULT_SYSTEM_CONFIGS.map((cfg) => ({
      key: cfg.key,
      category: cfg.category,
      label: cfg.label,
      description: cfg.description,
      value: cfg.value,
      valueType: cfg.valueType,
      options: cfg.options ?? [],
      updatedBy: "system",
    })),
    skipDuplicates: true,
  });
}

export async function syncDefaultConfigCopy(): Promise<void> {
  await db.$transaction(
    DEFAULT_SYSTEM_CONFIGS.map((cfg) =>
      db.systemConfiguration.upsert({
        where: { key: cfg.key },
        update: {
          label: cfg.label,
          description: cfg.description,
          options: cfg.options ?? [],
        },
        create: {
          key: cfg.key,
          category: cfg.category,
          label: cfg.label,
          description: cfg.description,
          value: cfg.value,
          valueType: cfg.valueType,
          options: cfg.options ?? [],
          updatedBy: "system",
        },
      })
    )
  );
}

export async function getSystemConfigMap(): Promise<Record<string, unknown>> {
  const map: Record<string, unknown> = {};
  for (const cfg of DEFAULT_SYSTEM_CONFIGS) {
    map[cfg.key] = cfg.value;
  }

  try {
    const rows = await db.systemConfiguration.findMany({
      select: { key: true, value: true },
    });
    for (const row of rows) {
      map[row.key] = row.value;
    }
  } catch {
    // Fallback to defaults if config table is temporarily unavailable
  }

  return map;
}

export async function advanceJourneyStage(
  userId: string,
  targetStageId: number,
  notes?: string
): Promise<void> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { journeyStageId: true },
    });
    if (!user || user.journeyStageId >= targetStageId) return;

    await db.$transaction([
      db.user.update({
        where: { id: userId },
        data: { journeyStageId: targetStageId },
      }),
      db.journeyStageHistory.create({
        data: {
          userId,
          stageId: targetStageId,
          notes: notes ?? "Automatically advanced on milestone completion",
        },
      }),
    ]);
  } catch {
    // Non-blocking stage log
  }
}
