"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CalendarCheck,
  Clock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";
import { MetricCard } from "@/components/cards";

type Status = "PRESENT" | "LATE" | "EXCUSED" | "ABSENT";

interface Gathering {
  id: string;
  title: string;
  category: string;
  dateTime: string;
  location: string;
  myStatus: Status | null;
}

const STATUS_OPTIONS: { value: Status; label: string }[] = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "EXCUSED", label: "Excused" },
  { value: "ABSENT", label: "Absent" },
];

const STATUS_LABEL: Record<Status, string> = {
  PRESENT: "Present",
  LATE: "Late",
  EXCUSED: "Excused",
  ABSENT: "Absent",
};

export default function MemberAttendancePage() {
  const [gatherings, setGatherings] = useState<Gathering[]>([]);
  const [reliabilityPercent, setReliabilityPercent] = useState(100);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/events")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setGatherings(data.events ?? []);
        setReliabilityPercent(data.reliabilityPercent ?? 100);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const setStatus = async (eventId: string, statusCode: Status) => {
    setSavingId(eventId);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventId, statusCode }),
      });
      if (res.ok) {
        const result = await res.json();
        setGatherings((prev) =>
          prev.map((item) => (item.id === eventId ? { ...item, myStatus: statusCode } : item))
        );
        if (typeof result.reliabilityPercent === "number") {
          setReliabilityPercent(result.reliabilityPercent);
        }
      }
    } finally {
      setSavingId(null);
    }
  };

  const presentCount = useMemo(
    () => gatherings.filter((g) => g.myStatus === "PRESENT" || g.myStatus === "LATE").length,
    [gatherings]
  );

  const nextGathering = gatherings[0] ?? null;

  return (
    <PortalShell
      title="Gatherings & Attendance"
      subtitle="Fidelity in showing up. Christian men keep their word and stand shoulder-to-shoulder."
    >
      <div className="stack" style={{ gap: 28 }}>
        {/* 1. Attendance Overview (Summary First) */}
        <section className="section-flat stack" style={{ gap: 14 }}>
          <div className="grid-3" style={{ gap: 16 }}>
            <MetricCard
              label="Last 90 Days"
              value={loading ? "..." : `${reliabilityPercent}%`}
              detail="Faithful presence"
              tone="healthy"
              icon={<ShieldCheck size={18} strokeWidth={1.75} />}
            />
            <MetricCard
              label="Confirmed Upcoming"
              value={loading ? "..." : `${presentCount} of ${gatherings.length}`}
              detail="Gatherings you plan to attend"
              tone="steady"
              icon={<CalendarCheck size={18} strokeWidth={1.75} />}
            />
            <MetricCard
              label="Next Gathering"
              value={
                loading
                  ? "..."
                  : nextGathering
                  ? new Date(nextGathering.dateTime).toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })
                  : "None"
              }
              detail={nextGathering ? nextGathering.title : "No upcoming events"}
              tone="steady"
              icon={<Clock size={18} strokeWidth={1.75} />}
            />
          </div>

          <div className="scripture-lockup">
            <p style={{ fontStyle: "italic", fontSize: "0.9rem", margin: "0 0 4px", color: "var(--foreground)", maxWidth: "72ch" }}>
              &ldquo;Let us not give up meeting together, as some are in the habit of doing, but let us encourage one another.&rdquo;
            </p>
            <span className="muted" style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--gold)" }}>
              Hebrews 10:25
            </span>
          </div>
        </section>

        {/* 2. Upcoming Gatherings (Chronological Action List) */}
        <section className="section-flat stack" style={{ gap: 16 }}>
          <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <CalendarCheck size={20} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
              <h2 className="heading-md" style={{ margin: 0 }}>Upcoming Gatherings</h2>
            </div>
            <p className="muted" style={{ fontSize: "0.86rem", margin: "4px 0 0" }}>
              Confirm your attendance so your circle leader can prepare.
            </p>
          </div>

          {loading ? (
            <p className="muted">Loading gatherings...</p>
          ) : gatherings.length === 0 ? (
            <div className="card stack" style={{ padding: 24 }}>
              <strong style={{ fontWeight: 600 }}>No gatherings scheduled yet</strong>
              <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
                Leaders will post upcoming prayer meetings, huddles, and fellowship outreach here.
              </p>
            </div>
          ) : (
            <div className="stack" style={{ gap: 16 }}>
              {gatherings.map((event) => {
                const isPresent = event.myStatus === "PRESENT";
                const dateFormatted = new Date(event.dateTime).toLocaleString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                });

                return (
                  <div key={event.id} className="card stack" style={{ gap: 14 }}>
                    <div className="space-between" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
                      <div className="stack-sm" style={{ gap: 4 }}>
                        <h3 className="heading-md" style={{ margin: 0 }}>{event.title}</h3>
                        <span className="muted" style={{ fontSize: "0.82rem" }}>{event.category}</span>
                      </div>

                      <span
                        className="pill"
                        style={{
                          fontSize: "0.76rem",
                          padding: "3px 12px",
                          minHeight: 26,
                          background: isPresent ? "rgba(31, 122, 104, 0.12)" : "var(--surface-muted)",
                          color: isPresent ? "var(--accent)" : "var(--muted)",
                          borderColor: isPresent ? "var(--accent)" : "var(--border)",
                          fontWeight: 700,
                        }}
                      >
                        {event.myStatus ? STATUS_LABEL[event.myStatus] : "Not responded"}
                      </span>
                    </div>

                    <div className="row" style={{ gap: 20, flexWrap: "wrap" }}>
                      <div className="row" style={{ gap: 8, fontSize: "0.86rem" }}>
                        <Clock size={15} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                        <span>{dateFormatted}</span>
                      </div>
                      <div className="row" style={{ gap: 8, fontSize: "0.86rem" }}>
                        <MapPin size={15} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                        <span>{event.location}</span>
                      </div>
                    </div>

                    <div
                      className="space-between"
                      style={{
                        paddingTop: 12,
                        borderTop: "1px solid var(--border)",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <span className="muted" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                        {savingId === event.id ? "Saving..." : "Your response"}
                      </span>

                      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                        {STATUS_OPTIONS.map((opt) => {
                          const active = event.myStatus === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={savingId === event.id}
                              onClick={() => setStatus(event.id, opt.value)}
                              className={active ? "button" : "button-secondary"}
                              style={{
                                padding: "6px 16px",
                                minHeight: 34,
                                fontSize: "0.82rem",
                                background: active ? "var(--gold)" : undefined,
                                color: active ? "#000" : undefined,
                                fontWeight: active ? 700 : 600,
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
