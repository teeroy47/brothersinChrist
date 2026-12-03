"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";

export type HabitPillar = "god" | "mind" | "body" | "life";

export interface DailyHabitItem {
  id: string;
  pillar: HabitPillar;
  title: string;
  description: string;
}

const STANDARD_HABITS: DailyHabitItem[] = [
  {
    id: "h-god-prayer",
    pillar: "god",
    title: "Morning Prayer",
    description: "15+ minutes of uninterrupted prayer",
  },
  {
    id: "h-god-word",
    pillar: "god",
    title: "Scripture Reading",
    description: "Read today's chapter or devotion",
  },
  {
    id: "h-mind-wisdom",
    pillar: "mind",
    title: "Wisdom & Stewardship",
    description: "Reading or reviewing personal finances",
  },
  {
    id: "h-body-gym",
    pillar: "body",
    title: "Physical Discipline",
    description: "Workout, run, or fasting commitment",
  },
  {
    id: "h-life-character",
    pillar: "life",
    title: "Character & Integrity",
    description: "Patience, honesty, and keeping your word",
  },
];

const PILLAR_LABELS: Record<HabitPillar, string> = {
  god: "God",
  mind: "Mind",
  body: "Body",
  life: "Life",
};

export function DailyTracker() {
  const [completed, setCompleted] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/daily-practices")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.completedHabits) {
          setCompleted(data.completedHabits);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleHabit = async (id: string) => {
    const previous = completed;
    const next = completed.includes(id)
      ? completed.filter((item) => item !== id)
      : [...completed, id];
    setCompleted(next);
    setSaving(true);

    try {
      const res = await fetch("/api/daily-practices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedHabits: next }),
      });
      if (!res.ok) {
        setCompleted(previous);
      }
    } catch {
      setCompleted(previous);
    } finally {
      setSaving(false);
    }
  };

  const percentage = Math.round(
    (completed.length / STANDARD_HABITS.length) * 100
  );

  return (
    <div className="card stack" style={{ gap: 16 }}>
      <div className="space-between" style={{ flexWrap: "wrap", gap: 12 }}>
        <div>
          <h3 className="heading-md" style={{ margin: 0 }}>
            Daily Practices
          </h3>
          <span className="muted" style={{ fontSize: "0.84rem" }}>
            {saving ? "Saving progress..." : "Four pillars of daily discipline"}
          </span>
        </div>

        <span
          className="pill"
          style={{
            padding: "4px 12px",
            minHeight: 28,
            fontSize: "0.78rem",
            fontWeight: 600,
            fontVariantNumeric: "tabular-nums",
            color: percentage >= 60 ? "var(--accent)" : "var(--muted)",
            borderColor: percentage >= 60 ? "var(--accent)" : "var(--border)",
          }}
        >
          {loading ? "..." : `${percentage}% today`}
        </span>
      </div>

      <div className="progress">
        <span style={{ width: `${percentage}%` }} />
      </div>

      <div className="stack-sm" style={{ gap: 8 }}>
        {STANDARD_HABITS.map((habit) => {
          const isDone = completed.includes(habit.id);

          return (
            <button
              key={habit.id}
              type="button"
              onClick={() => toggleHabit(habit.id)}
              disabled={loading}
              aria-pressed={isDone}
              className="space-between"
              style={{
                width: "100%",
                textAlign: "left",
                cursor: loading ? "wait" : "pointer",
                padding: "12px 16px",
                borderRadius: "var(--radius-sm)",
                background: isDone ? "rgba(31, 122, 104, 0.08)" : "var(--surface-muted)",
                border: isDone
                  ? "1px solid rgba(31, 122, 104, 0.28)"
                  : "1px solid var(--border)",
                transition: "background-color 150ms ease, border-color 150ms ease",
              }}
            >
              <div className="stack-sm" style={{ gap: 4 }}>
                <div className="row" style={{ gap: 8, alignItems: "center" }}>
                  <span
                    className="muted"
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: "var(--gold)",
                      minWidth: 36,
                    }}
                  >
                    {PILLAR_LABELS[habit.pillar]}
                  </span>
                  <strong style={{ fontSize: "0.92rem", fontWeight: 600, color: "var(--foreground)" }}>
                    {habit.title}
                  </strong>
                </div>
                <span className="muted" style={{ fontSize: "0.82rem", paddingLeft: 44 }}>
                  {habit.description}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", flexShrink: 0, marginLeft: 12 }}>
                {isDone ? (
                  <CheckCircle2 size={18} strokeWidth={1.75} style={{ color: "var(--accent)" }} />
                ) : (
                  <Circle size={18} strokeWidth={1.75} style={{ color: "var(--muted)" }} />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
