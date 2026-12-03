"use client";

import React, { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  BookOpen,
  HeartHandshake,
  DoorOpen,
  ListChecks,
  UsersRound,
  Calendar,
  BookOpenCheck,
  Award,
  ArrowLeft,
  LogOut,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useAuthStore } from "@/src/stores/auth-store";

const PAGE_HEADERS: Record<string, { title: string; subtitle: string }> = {
  "/leadership/overview": {
    title: "Brotherhood Oversight",
    subtitle: "Pastoral care, small group health, and brother follow-up tracking.",
  },
  "/leadership/manage/circles": {
    title: "Small Group Circles",
    subtitle: "Create brotherhood circles, assign circle leaders, and place members.",
  },
  "/leadership/manage/devotions": {
    title: "Reading Plans & Devotions",
    subtitle: "Publish reading tracks and write daily Scripture devotion entries.",
  },
  "/leadership/manage/events": {
    title: "Fellowship Gatherings",
    subtitle: "Schedule prayer meetings, huddles, and brotherhood gatherings.",
  },
  "/leadership/manage/levels": {
    title: "Formation Levels & Reviews",
    subtitle: "Refine level requirements and approve brothers for the next stage.",
  },
  "/leadership/configurations": {
    title: "System Configurations",
    subtitle: "Choose a section below or from the menu to adjust how the fellowship runs.",
  },
  "/leadership/configurations/growth": {
    title: "Growth & Follow-Up",
    subtitle: "Set how prayer, Scripture, gatherings, serving, and accountability are weighed.",
  },
  "/leadership/configurations/rhythm": {
    title: "Weekly Rhythm & Circles",
    subtitle: "Shape when check-ins open, default sharing choices, and small group limits.",
  },
  "/leadership/configurations/care": {
    title: "Care & Trust",
    subtitle: "Set how long care notes are kept, leader check-in prompts, and safety response goals.",
  },
  "/leadership/configurations/portal": {
    title: "Joining & Portal",
    subtitle: "Control how new men join, sign-in length, featured Scripture, and announcements.",
  },
  "/leadership/configurations/lists": {
    title: "Brotherhood Lists",
    subtitle: "Manage the roles, growth steps, circle roles, review outcomes, and attendance marks.",
  },
};

const CONFIG_SUB_NAVS = [
  { href: "/leadership/configurations/growth", label: "Growth & Follow-Up", icon: Sparkles },
  { href: "/leadership/configurations/rhythm", label: "Weekly Rhythm", icon: BookOpen },
  { href: "/leadership/configurations/care", label: "Care & Trust", icon: HeartHandshake },
  { href: "/leadership/configurations/portal", label: "Joining & Portal", icon: DoorOpen },
  { href: "/leadership/configurations/lists", label: "Brotherhood Lists", icon: ListChecks },
];

export default function LeadershipLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, isHydrated, initSession, isLeader, isAdmin, signOut } = useAuthStore();

  React.useEffect(() => {
    initSession();
  }, [initSession]);

  React.useEffect(() => {
    if (isHydrated) {
      if (!currentUser) {
        router.push(`/signin?next=${encodeURIComponent(pathname)}`);
      } else if (!isLeader()) {
        router.push("/portal/dashboard");
      }
    }
  }, [isHydrated, currentUser, isLeader, pathname, router]);

  if (!isHydrated || !currentUser) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--background)" }}>
        <div className="card" style={{ padding: "28px 36px", textAlign: "center", maxWidth: 360 }}>
          <span className="eyebrow" style={{ color: "var(--gold)" }}>Brothers In Christ</span>
          <p className="muted" style={{ margin: "8px 0 0", fontSize: "0.9rem" }}>Verifying leadership access...</p>
        </div>
      </div>
    );
  }

  const header = PAGE_HEADERS[pathname] ?? PAGE_HEADERS["/leadership/overview"];
  const roleLabel = currentUser.role
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  return (
    <div className="nav-shell">
      {/* Sidebar for Leaders */}
      <aside className="sidebar">
        <BrandMark compact />

        <nav className="sidebar-nav" aria-label="Leadership navigation">
          <span className="eyebrow" style={{ padding: "0 14px 6px", display: "block" }}>
            Oversight
          </span>
          <Link
            href="/leadership/overview"
            className="nav-link"
            data-active={pathname === "/leadership/overview" || undefined}
          >
            <span className="nav-link-icon" aria-hidden="true">
              <ShieldAlert size={18} strokeWidth={2.4} />
            </span>
            <span className="nav-link-label">Overview & Alerts</span>
          </Link>

          <div style={{ marginTop: 18 }}>
            <span className="eyebrow" style={{ padding: "0 14px 6px", display: "block" }}>
              Fellowship Content
            </span>
            <Link
              href="/leadership/manage/circles"
              className="nav-link"
              data-active={pathname === "/leadership/manage/circles" || undefined}
            >
              <span className="nav-link-icon" aria-hidden="true">
                <UsersRound size={17} strokeWidth={2} />
              </span>
              <span className="nav-link-label">Circles</span>
            </Link>
            <Link
              href="/leadership/manage/devotions"
              className="nav-link"
              data-active={pathname === "/leadership/manage/devotions" || undefined}
            >
              <span className="nav-link-icon" aria-hidden="true">
                <BookOpenCheck size={17} strokeWidth={2} />
              </span>
              <span className="nav-link-label">Devotions</span>
            </Link>
            <Link
              href="/leadership/manage/events"
              className="nav-link"
              data-active={pathname === "/leadership/manage/events" || undefined}
            >
              <span className="nav-link-icon" aria-hidden="true">
                <Calendar size={17} strokeWidth={2} />
              </span>
              <span className="nav-link-label">Gatherings</span>
            </Link>
            <Link
              href="/leadership/manage/levels"
              className="nav-link"
              data-active={pathname === "/leadership/manage/levels" || undefined}
            >
              <span className="nav-link-icon" aria-hidden="true">
                <Award size={17} strokeWidth={2} />
              </span>
              <span className="nav-link-label">Levels & Reviews</span>
            </Link>
          </div>

          {isAdmin() && (
            <div style={{ marginTop: 18 }}>
              <span className="eyebrow" style={{ padding: "0 14px 6px", display: "block" }}>
                Administration
              </span>
              <Link
                href="/leadership/configurations"
                className="nav-link"
                data-active={pathname === "/leadership/configurations" || undefined}
              >
                <span className="nav-link-icon" aria-hidden="true">
                  <SlidersHorizontal size={18} strokeWidth={2.4} />
                </span>
                <span className="nav-link-label">System Configs</span>
              </Link>

              <div
                className="stack-sm"
                style={{
                  marginTop: 4,
                  marginLeft: 18,
                  paddingLeft: 10,
                  borderLeft: "1px solid var(--border)",
                  gap: 2,
                }}
              >
                {CONFIG_SUB_NAVS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="nav-link"
                      data-active={active || undefined}
                      style={{ padding: "8px 12px", fontSize: "0.86rem" }}
                    >
                      <span className="nav-link-icon" aria-hidden="true">
                        <Icon size={15} strokeWidth={2.2} />
                      </span>
                      <span className="nav-link-label">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
            <Link
              href="/portal/dashboard"
              className="nav-link"
            >
              <span className="nav-link-icon" aria-hidden="true">
                <ArrowLeft size={18} strokeWidth={2} />
              </span>
              <span className="nav-link-label">Member Portal</span>
            </Link>
          </div>
        </nav>

        {/* Authenticated Account */}
        <div className="sidebar-account">
          <div className="sidebar-account-info">
            <strong className="sidebar-account-name">{currentUser.name}</strong>
            <span className="sidebar-account-role">{roleLabel}</span>
          </div>
          <button
            type="button"
            className="sidebar-account-signout"
            onClick={() => {
              signOut();
              router.push("/signin");
            }}
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="app-main">
        <div className="container">
          <header className="topbar">
            <div className="space-between" style={{ alignItems: "flex-start", flexWrap: "wrap", gap: 12 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span className="eyebrow" style={{ color: "var(--gold)" }}>Leadership Console</span>
                  <span className="muted" style={{ fontSize: "0.8rem" }}>·</span>
                  <span className="muted" style={{ fontSize: "0.8rem" }}>{roleLabel}</span>
                </div>
                <h1 className="heading-lg" style={{ margin: 0 }}>{header.title}</h1>
                <p className="muted topbar-subtitle">{header.subtitle}</p>
              </div>

              <div className="row" style={{ gap: 8 }}>
                <Link href="/portal/dashboard" className="pill">
                  Member View
                </Link>
              </div>
            </div>
          </header>

          {children}
        </div>
      </div>
    </div>
  );
}
