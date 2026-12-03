"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  BookOpen,
  HeartHandshake,
  DoorOpen,
  ListChecks,
  ArrowRight,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";
import {
  formatConfigValue,
  type ConfigCategory,
  type SystemConfigItem,
} from "@/src/components/leadership/config-editor";

const AREAS: {
  category: ConfigCategory;
  href: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    category: "GROWTH",
    href: "/leadership/configurations/growth",
    title: "Growth & Follow-Up",
    description: "Prayer, Bible reading, gatherings, serving, accountability, and when to reach out to a brother.",
    icon: <Sparkles size={18} style={{ color: "var(--gold)" }} />,
  },
  {
    category: "DISCIPLESHIP",
    href: "/leadership/configurations/rhythm",
    title: "Weekly Rhythm & Circles",
    description: "When weekly check-ins open, sharing defaults, small group size, and level pacing.",
    icon: <BookOpen size={18} style={{ color: "var(--gold)" }} />,
  },
  {
    category: "PRIVACY",
    href: "/leadership/configurations/care",
    title: "Care & Trust",
    description: "Brotherhood agreement version, leader access notes, history retention, and safety response goals.",
    icon: <HeartHandshake size={18} style={{ color: "var(--gold)" }} />,
  },
  {
    category: "SECURITY",
    href: "/leadership/configurations/portal",
    title: "Joining & Portal",
    description: "How new men join, sign-in duration, featured Scripture verse, and fellowship notices.",
    icon: <DoorOpen size={18} style={{ color: "var(--gold)" }} />,
  },
];

export default function ConfigurationsIndexPage() {
  const { currentUser, isAdmin } = useAuthStore();
  const [configs, setConfigs] = useState<SystemConfigItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAdmin()) {
      setLoading(false);
      return;
    }
    fetch("/api/admin/configurations")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.configurations) {
          setConfigs(data.configurations);
        }
      })
      .finally(() => setLoading(false));
  }, [currentUser]);

  if (!isAdmin()) {
    return (
      <div className="card stack" style={{ padding: 28, maxWidth: 520 }}>
        <div className="row" style={{ gap: 10 }}>
          <Lock size={20} style={{ color: "var(--gold)" }} />
          <h2 className="heading-md" style={{ margin: 0 }}>Admin Access Required</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Only brotherhood administrators can view or change these settings.
        </p>
        <div>
          <Link href="/leadership/overview" className="button-secondary">
            <ArrowLeft size={15} style={{ marginRight: 6 }} />
            Back to Oversight
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: 28 }}>
      {AREAS.map((area) => {
        const items = configs.filter((c) => c.category === area.category);
        return (
          <section key={area.category} className="section-flat stack" style={{ gap: 12 }}>
            <div
              className="space-between"
              style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, flexWrap: "wrap", gap: 10 }}
            >
              <div className="row" style={{ gap: 8 }}>
                {area.icon}
                <div>
                  <h2 className="heading-md" style={{ margin: 0 }}>{area.title}</h2>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.84rem" }}>
                    {area.description}
                  </p>
                </div>
              </div>
              <Link
                href={area.href}
                className="button-secondary"
                style={{ fontSize: "0.82rem", padding: "7px 14px", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <span>Open {area.title}</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            {loading ? (
              <p className="muted" style={{ fontSize: "0.85rem" }}>Loading settings...</p>
            ) : (
              <div className="grid-2" style={{ gap: 10 }}>
                {items.map((item) => (
                  <Link
                    key={item.key}
                    href={area.href}
                    className="sub-card space-between"
                    style={{ padding: "12px 14px", gap: 10, textDecoration: "none" }}
                  >
                    <div className="stack-sm" style={{ gap: 2 }}>
                      <strong style={{ fontSize: "0.9rem" }}>{item.label}</strong>
                      <span className="muted" style={{ fontSize: "0.78rem" }}>{item.description}</span>
                    </div>
                    <span
                      className="pill"
                      style={{ fontSize: "0.76rem", fontWeight: 600, padding: "2px 10px", minHeight: 24, flexShrink: 0 }}
                    >
                      {formatConfigValue(item.value, item.valueType)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );
      })}

      {/* Brotherhood Lists Entry */}
      <section className="section-flat stack" style={{ gap: 12 }}>
        <div
          className="space-between"
          style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10, flexWrap: "wrap", gap: 10 }}
        >
          <div className="row" style={{ gap: 8 }}>
            <ListChecks size={18} style={{ color: "var(--gold)" }} />
            <div>
              <h2 className="heading-md" style={{ margin: 0 }}>Brotherhood Lists</h2>
              <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.84rem" }}>
                Edit the options used across the platform for roles, growth steps, circles, reviews, and attendance.
              </p>
            </div>
          </div>
          <Link
            href="/leadership/configurations/lists"
            className="button-secondary"
            style={{ fontSize: "0.82rem", padding: "7px 14px", display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span>Open Brotherhood Lists</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        <SubCard style={{ padding: "12px 16px" }}>
          <span className="muted" style={{ fontSize: "0.84rem" }}>
            Manage <strong>Member Roles</strong>, <strong>Growth Steps</strong>, <strong>Circle Roles</strong>,{" "}
            <strong>Level Review Outcomes</strong>, and <strong>Attendance Marks</strong>.
          </span>
        </SubCard>
      </section>
    </div>
  );
}
