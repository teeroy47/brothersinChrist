"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";

interface DevotionEntry {
  id: string;
  dayNumber: number;
  title: string;
  scriptureReference: string;
  passageText: string;
  reflection: string;
  prayerFocus: string;
}

interface ReadingPlanData {
  id: string;
  title: string;
  description: string;
  devotions: DevotionEntry[];
}

export default function MemberDevotionsPage() {
  const [plan, setPlan] = useState<ReadingPlanData | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/devotions")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setPlan(data.activePlan ?? null);
        setCompletedIds(data.completedDevotionIds ?? []);
        const firstDay = data.activePlan?.devotions?.[0]?.dayNumber ?? 1;
        setSelectedDay(firstDay);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const devotions = plan?.devotions ?? [];
  const activeIndex = devotions.findIndex((d) => d.dayNumber === selectedDay);
  const activeDevotion = devotions[activeIndex] ?? devotions[0] ?? null;
  const isCompleted = activeDevotion ? completedIds.includes(activeDevotion.id) : false;

  const toggleComplete = async (devotionId: string) => {
    setToggling(true);
    try {
      const res = await fetch("/api/devotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_complete", devotionId }),
      });
      if (res.ok) {
        const result = await res.json();
        setCompletedIds((prev) =>
          result.completed ? [...prev, devotionId] : prev.filter((id) => id !== devotionId)
        );
      }
    } finally {
      setToggling(false);
    }
  };

  return (
    <PortalShell
      title="Scripture & Daily Devotion"
      subtitle={plan?.description ?? "Daily bread for spiritual formation, anchored in Scripture"}
    >
      {loading ? (
        <p className="muted">Loading reading plan...</p>
      ) : !plan || devotions.length === 0 ? (
        <div className="card stack" style={{ padding: 28, maxWidth: 640 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>No Devotions Published Yet</h2>
          <p className="muted" style={{ margin: 0 }}>
            Fellowship leaders have not published a reading plan yet. Check back soon.
          </p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 24, maxWidth: 820 }}>
          {/* Top Track Strip */}
          <section
            className="section-flat stack"
            style={{ gap: 12, paddingBottom: 16, borderBottom: "1px solid var(--border)" }}
          >
            <div className="space-between" style={{ flexWrap: "wrap", gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                {plan.title}
              </span>
              <span
                className="muted"
                style={{ fontSize: "0.82rem", fontVariantNumeric: "tabular-nums" }}
              >
                {completedIds.filter((id) => devotions.some((d) => d.id === id)).length} of {devotions.length} days completed
              </span>
            </div>

            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              {devotions.map((dev) => {
                const isSelected = dev.dayNumber === selectedDay;
                const isDone = completedIds.includes(dev.id);
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setSelectedDay(dev.dayNumber)}
                    className={isSelected ? "button" : "button-secondary"}
                    style={{
                      padding: "8px 16px",
                      minHeight: 38,
                      fontSize: "0.84rem",
                      fontWeight: 600,
                      background: isSelected ? "var(--gold)" : undefined,
                      color: isSelected ? "#000" : undefined,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span>Day {dev.dayNumber}</span>
                    <span style={{ opacity: isSelected ? 0.85 : 0.7, fontWeight: 400 }}>
                      · {dev.scriptureReference}
                    </span>
                    {isDone && (
                      <CheckCircle2
                        size={15}
                        strokeWidth={1.75}
                        style={{ color: isSelected ? "#000" : "var(--accent)" }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Focused Editorial Reader */}
          {activeDevotion && (
            <article className="section-flat-dark stack" style={{ gap: 24, padding: 28 }}>
              <div
                className="space-between"
                style={{ borderBottom: "1px solid rgba(255,255,255,0.12)", paddingBottom: 16, flexWrap: "wrap", gap: 12 }}
              >
                <div className="stack-sm" style={{ gap: 4 }}>
                  <span style={{ color: "var(--gold)", fontSize: "0.84rem", fontWeight: 600 }}>
                    Day {activeDevotion.dayNumber} · {activeDevotion.scriptureReference}
                  </span>
                  <h2 className="heading-lg" style={{ color: "#ffffff", margin: 0 }}>
                    {activeDevotion.title}
                  </h2>
                </div>

                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => toggleComplete(activeDevotion.id)}
                  className="button"
                  style={{
                    background: isCompleted ? "var(--accent)" : "var(--gold)",
                    color: isCompleted ? "#fff" : "#000",
                    fontWeight: 600,
                    padding: "8px 16px",
                  }}
                >
                  <CheckCircle2 size={16} strokeWidth={1.75} style={{ marginRight: 6 }} />
                  <span>{isCompleted ? "Completed" : "Mark as Completed"}</span>
                </button>
              </div>

              <div className="scripture-lockup" style={{ margin: 0 }}>
                <blockquote
                  style={{
                    fontSize: "1.15rem",
                    fontWeight: 600,
                    margin: "0 0 8px",
                    color: "#17202f",
                    lineHeight: 1.6,
                    maxWidth: "62ch",
                  }}
                >
                  &ldquo;{activeDevotion.passageText}&rdquo;
                </blockquote>
                <span className="muted" style={{ fontSize: "0.84rem", fontWeight: 600 }}>
                  {activeDevotion.scriptureReference}
                </span>
              </div>

              <div className="stack-sm" style={{ gap: 8 }}>
                <h3 style={{ color: "var(--gold)", fontSize: "0.9rem", fontWeight: 600, margin: 0 }}>
                  Reflection
                </h3>
                <p
                  style={{
                    color: "rgba(255,255,255,0.88)",
                    lineHeight: 1.7,
                    fontSize: "0.98rem",
                    margin: 0,
                    maxWidth: "65ch",
                  }}
                >
                  {activeDevotion.reflection}
                </p>
              </div>

              <div
                className="stack-sm"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: "12px",
                  color: "#fff",
                  padding: 20,
                  gap: 8,
                }}
              >
                <h3 style={{ color: "var(--gold)", fontSize: "0.9rem", fontWeight: 600, margin: 0 }}>
                  Prayer
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: "0.94rem",
                    lineHeight: 1.65,
                    color: "rgba(255,255,255,0.9)",
                    maxWidth: "65ch",
                  }}
                >
                  &ldquo;{activeDevotion.prayerFocus}&rdquo;
                </p>
              </div>

              {/* Reader Day Navigation */}
              <div
                className="space-between"
                style={{ paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.12)" }}
              >
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => activeIndex > 0 && setSelectedDay(devotions[activeIndex - 1].dayNumber)}
                  className="button-secondary"
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "#fff",
                    borderColor: "rgba(255,255,255,0.18)",
                    opacity: activeIndex <= 0 ? 0.4 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <ChevronLeft size={16} strokeWidth={1.75} />
                  <span>Previous day</span>
                </button>

                <button
                  type="button"
                  disabled={activeIndex >= devotions.length - 1}
                  onClick={() =>
                    activeIndex < devotions.length - 1 &&
                    setSelectedDay(devotions[activeIndex + 1].dayNumber)
                  }
                  className="button-secondary"
                  style={{
                    background: "rgba(255,255,255,0.08)",
                    color: "#fff",
                    borderColor: "rgba(255,255,255,0.18)",
                    opacity: activeIndex >= devotions.length - 1 ? 0.4 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <span>Next day</span>
                  <ChevronRight size={16} strokeWidth={1.75} />
                </button>
              </div>
            </article>
          )}
        </div>
      )}
    </PortalShell>
  );
}
