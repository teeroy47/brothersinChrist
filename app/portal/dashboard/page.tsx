"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Users,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Clock,
  PhoneCall,
  Megaphone,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";
import { DailyTracker } from "@/src/components/portal/DailyTracker";
import { MetricCard, SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

interface DashboardPayload {
  consistencyScore: number;
  prayerDays: number;
  bibleDays: number;
  prayerTarget: number;
  bibleTarget: number;
  attendanceRate: number;
  attendanceCount: number;
  readingPlanTitle: string;
  scriptureAnchor: string;
  announcementBanner: string;
  circle: {
    id: string;
    name: string;
    leaderName: string;
    leaderOccupation: string;
    prayerFocus: string;
    prayerUpdatedAt: string;
  } | null;
  partner: {
    name: string;
    occupation: string;
    phone: string | null;
    consistencyScore: number;
  } | null;
  nextEvent: {
    id: string;
    title: string;
    category: string;
    location: string;
    dateTime: string;
  } | null;
}

export default function MemberDashboardPage() {
  const { currentUser } = useAuthStore();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/portal/dashboard")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (active && payload) setData(payload);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const consistencyScore = data?.consistencyScore ?? currentUser?.consistencyScore ?? 100;
  const prayerDays = data?.prayerDays ?? 0;
  const prayerTarget = data?.prayerTarget ?? 5;
  const bibleDays = data?.bibleDays ?? 0;
  const bibleTarget = data?.bibleTarget ?? 5;
  const attendanceRate = data?.attendanceRate ?? 100;

  const scriptureParts = (
    data?.scriptureAnchor ??
    "As iron sharpens iron, so one man sharpens another. — Proverbs 27:17"
  ).split("—");
  const scriptureQuote = scriptureParts[0]?.trim();
  const scriptureRef = scriptureParts[1]?.trim() || "Proverbs 27:17";

  const nextEventDate = data?.nextEvent
    ? new Date(data.nextEvent.dateTime).toLocaleString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <PortalShell
      title="Brotherhood Dashboard"
      subtitle="Stay grounded in prayer, Scripture, and accountable brotherhood"
    >
      <div className="stack" style={{ gap: 24 }}>
        {/* System-wide Fellowship Announcement (if configured by Admin) */}
        {data?.announcementBanner && (
          <div
            className="card row"
            style={{
              padding: "12px 18px",
              gap: 12,
              borderColor: "var(--gold)",
              background: "rgba(182, 139, 53, 0.08)",
            }}
          >
            <Megaphone size={18} strokeWidth={1.75} style={{ color: "var(--gold)", flexShrink: 0 }} />
            <span style={{ fontSize: "0.9rem", fontWeight: 500 }}>{data.announcementBanner}</span>
          </div>
        )}

        {/* Daily Scripture Anchor */}
        <div className="section-flat-dark stack" style={{ gap: 16 }}>
          <div className="space-between" style={{ alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
            <div className="stack-sm" style={{ maxWidth: 640, gap: 8 }}>
              <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                {scriptureRef}
              </span>
              <h2 className="heading-lg" style={{ color: "#ffffff", margin: 0, fontWeight: 600 }}>
                &ldquo;{scriptureQuote}&rdquo;
              </h2>
              <p style={{ color: "rgba(255, 255, 255, 0.82)", margin: 0, fontSize: "0.95rem", lineHeight: 1.6 }}>
                Discipleship is not solitary. God forms kingdom men through honest brotherhood, daily surrender, and mutual strengthening.
              </p>
            </div>

            <div className="row" style={{ gap: 12, alignSelf: "flex-start", marginTop: 4 }}>
              <Link
                href="/portal/check-in"
                className="button"
                style={{ background: "var(--gold)", color: "#000", fontWeight: 600 }}
              >
                <span>Weekly Check-in</span>
                <ArrowRight size={16} strokeWidth={1.75} />
              </Link>
              <Link
                href="/portal/devotions"
                className="button-secondary"
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "#ffffff",
                  borderColor: "rgba(255, 255, 255, 0.2)",
                }}
              >
                <BookOpen size={16} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                <span>Today&apos;s Devotion</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Discipleship Indicators */}
        <div className="grid-4" style={{ gap: 16 }}>
          <MetricCard
            label="Consistency"
            value={loading ? "..." : `${consistencyScore}%`}
            badge={consistencyScore >= 70 ? "Steady" : "Needs care"}
            progress={consistencyScore}
            detail="Active rhythm across disciplines"
            tone={consistencyScore >= 70 ? "healthy" : "warning"}
          />
          <MetricCard
            label="Prayer Rhythm"
            value={loading ? "..." : `${prayerDays} / ${prayerTarget} days`}
            progress={Math.min(100, Math.round((prayerDays / Math.max(1, prayerTarget)) * 100))}
            detail={`Weekly goal: ${prayerTarget} days`}
            icon={<CheckCircle2 size={18} strokeWidth={1.75} />}
            tone="healthy"
          />
          <MetricCard
            label="Scripture Study"
            value={loading ? "..." : `${bibleDays} / ${bibleTarget} days`}
            progress={Math.min(100, Math.round((bibleDays / Math.max(1, bibleTarget)) * 100))}
            detail={data?.readingPlanTitle ?? "Proverbs 30-Day Plan"}
            icon={<BookOpen size={18} strokeWidth={1.75} />}
            tone="healthy"
          />
          <MetricCard
            label="Attendance"
            value={loading ? "..." : `${attendanceRate}%`}
            progress={attendanceRate}
            detail={
              data?.attendanceCount
                ? `${data.attendanceCount} gatherings recorded`
                : "No gatherings recorded yet"
            }
            icon={<Users size={18} strokeWidth={1.75} />}
            tone="healthy"
          />
        </div>

        {/* 4-Pillar Daily Practices Tracker */}
        <DailyTracker />

        {/* My Brotherhood Circle & Next Gathering */}
        <div className="grid-2" style={{ gap: 20 }}>
          <div className="card stack" style={{ gap: 16 }}>
            <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
              <div>
                <h3 className="heading-md" style={{ margin: 0 }}>
                  {data?.circle?.name ?? currentUser?.groupName ?? "Discipleship Circle"}
                </h3>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  {data?.circle ? "My discipleship circle" : "Not assigned to a circle yet"}
                </span>
              </div>
              <Link href="/portal/circle" className="pill" style={{ fontSize: "0.8rem", minHeight: 32 }}>
                <span>Circle Wall</span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </Link>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <SubCard
                label="Circle Leader"
                title={data?.circle?.leaderName ?? "Pending assignment"}
                detail={data?.circle?.leaderOccupation ?? "Assigned by leadership"}
              />
              <SubCard
                label="Accountability Brother"
                title={data?.partner?.name ?? "Not paired yet"}
                detail={data?.partner ? data.partner.occupation : "Ask a leader to pair you"}
                status={
                  data?.partner
                    ? `${data.partner.consistencyScore}% rhythm`
                    : undefined
                }
              >
                {data?.partner?.phone && (
                  <div style={{ paddingTop: 4 }}>
                    <a
                      href={`tel:${data.partner.phone}`}
                      className="pill"
                      style={{
                        fontSize: "0.76rem",
                        minHeight: 28,
                        padding: "4px 10px",
                        fontWeight: 600,
                        color: "var(--foreground)",
                        borderColor: "var(--border-strong)",
                      }}
                    >
                      <PhoneCall size={13} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                      <span>Call Brother</span>
                    </a>
                  </div>
                )}
              </SubCard>
            </div>

            <div className="scripture-lockup" style={{ padding: 16 }}>
              <div className="space-between">
                <span style={{ color: "var(--gold)", fontSize: "0.8rem", fontWeight: 600 }}>
                  Circle Prayer Focus
                </span>
              </div>
              <p style={{ margin: "8px 0 0", fontSize: "0.9rem", color: "var(--foreground)", lineHeight: 1.55 }}>
                {data?.circle?.prayerFocus ??
                  "Join or share a prayer focus on your Circle Wall so brothers can stand with you."}
              </p>
            </div>
          </div>

          <div className="card stack" style={{ justifyContent: "space-between", gap: 16 }}>
            <div className="stack" style={{ gap: 16 }}>
              <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
                <h3 className="heading-md" style={{ margin: 0 }}>
                  {data?.nextEvent?.title ?? "No Upcoming Gatherings"}
                </h3>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  {data?.nextEvent ? data.nextEvent.category : "Next gathering"}
                </span>
              </div>

              {data?.nextEvent ? (
                <div className="stack-sm" style={{ gap: 12 }}>
                  <div className="row" style={{ alignItems: "flex-start", gap: 12 }}>
                    <Calendar size={18} strokeWidth={1.75} style={{ color: "var(--gold)", marginTop: 2 }} />
                    <div>
                      <strong style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                        {nextEventDate}
                      </strong>
                      <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
                        Scheduled gathering
                      </p>
                    </div>
                  </div>
                  <div className="row" style={{ alignItems: "flex-start", gap: 12 }}>
                    <Clock size={18} strokeWidth={1.75} style={{ color: "var(--gold)", marginTop: 2 }} />
                    <div>
                      <strong style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                        {data.nextEvent.location}
                      </strong>
                      <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
                        Confirm your presence ahead of time
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
                  Leaders haven&apos;t posted the next gathering yet. Check the Gatherings page for updates.
                </p>
              )}
            </div>

            <Link href="/portal/attendance" className="button" style={{ width: "100%" }}>
              {data?.nextEvent ? "Confirm Attendance" : "View Gatherings"}
            </Link>
          </div>
        </div>
      </div>
    </PortalShell>
  );
}
