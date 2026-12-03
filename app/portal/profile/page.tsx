"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Save,
  CheckCircle2,
  AlertTriangle,
  Plus,
  X,
  ShieldCheck,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";
import { useAuthStore } from "@/src/stores/auth-store";

interface AccountSummary {
  id: string;
  email: string;
  roleLabel: string;
  joinedAt: string;
  levelNumber: number;
  levelTitle: string;
  groupName: string;
  groupLeader: string | null;
  partnerName: string | null;
  consistencyScore: number;
}

interface ProfileData {
  fullName: string;
  phone: string;
  city: string;
  church: string;
  occupation: string;
  maritalStatus: string;
  testimony: string;
  spiritualGoals: string[];
  fitnessGoals: string[];
}

const EMPTY_PROFILE: ProfileData = {
  fullName: "",
  phone: "",
  city: "",
  church: "",
  occupation: "",
  maritalStatus: "",
  testimony: "",
  spiritualGoals: [],
  fitnessGoals: [],
};

export default function MemberProfilePage() {
  const { currentUser, setCurrentUser } = useAuthStore();
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [profile, setProfile] = useState<ProfileData>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newSpiritualGoal, setNewSpiritualGoal] = useState("");
  const [newFitnessGoal, setNewFitnessGoal] = useState("");
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/user/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAccount(data.account);
        setProfile(data.profile);
      })
      .catch(() => {
        if (active) {
          setStatus({ type: "error", text: "Could not load your profile. Refresh to try again." });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSaving(true);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "error", text: data.error || "Could not save your changes." });
        return;
      }

      setProfile(data.profile);
      if (currentUser) {
        setCurrentUser({
          ...currentUser,
          name: data.profile.fullName,
          firstName: data.profile.fullName.split(/\s+/)[0] || currentUser.firstName,
          church: data.profile.church || currentUser.church,
        });
      }
      setStatus({ type: "success", text: "Profile changes saved." });
      setTimeout(() => setStatus(null), 3500);
    } catch {
      setStatus({ type: "error", text: "Unable to reach the server. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const addGoal = (field: "spiritualGoals" | "fitnessGoals", value: string, clear: () => void) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setProfile((prev) => ({
      ...prev,
      [field]: [...prev[field], trimmed],
    }));
    clear();
  };

  const removeGoal = (field: "spiritualGoals" | "fitnessGoals", index: number) => {
    setProfile((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  };

  const displayName = profile.fullName || currentUser?.name || "Brother";
  const initialLetter = displayName.trim()[0]?.toUpperCase() ?? "B";
  const joinedFormatted = account?.joinedAt
    ? new Date(account.joinedAt).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      })
    : null;

  return (
    <PortalShell
      title="My Profile"
      subtitle="Manage your personal details, fellowship background, testimony, and goals."
    >
      <form onSubmit={handleSave} className="stack" style={{ gap: 28 }}>
        {/* Status Toast / Banner */}
        {status && (
          <div
            className="row"
            style={{
              background: status.type === "success" ? "rgba(31, 122, 104, 0.12)" : "rgba(197, 48, 48, 0.12)",
              border: `1px solid ${status.type === "success" ? "var(--accent)" : "#c53030"}`,
              color: status.type === "success" ? "var(--accent)" : "#c53030",
              padding: "12px 16px",
              borderRadius: 12,
              fontWeight: 600,
              fontSize: "0.88rem",
              gap: 10,
            }}
          >
            {status.type === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{status.text}</span>
          </div>
        )}

        {/* Identity Header */}
        <div
          className="card space-between"
          style={{ padding: "20px 24px", flexWrap: "wrap", gap: 16 }}
        >
          <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
            <div
              aria-hidden="true"
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "var(--surface-strong)",
                color: "#ffffff",
                fontWeight: 700,
                fontSize: "1.4rem",
                display: "grid",
                placeItems: "center",
                border: "2px solid var(--gold)",
                flexShrink: 0,
              }}
            >
              {initialLetter}
            </div>
            <div className="stack-sm" style={{ gap: 4 }}>
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700 }}>{displayName}</h2>
                <span
                  className="pill"
                  style={{
                    fontSize: "0.76rem",
                    fontWeight: 600,
                    padding: "2px 10px",
                    minHeight: 24,
                    color: "var(--accent)",
                  }}
                >
                  {account?.roleLabel ?? "Member"}
                </span>
              </div>
              <span className="muted" style={{ fontSize: "0.86rem" }}>
                {account?.email ?? currentUser?.email ?? ""}
                {joinedFormatted ? ` · Member since ${joinedFormatted}` : ""}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || saving}
            className="button"
            style={{
              background: "var(--gold)",
              color: "#000",
              fontWeight: 700,
              padding: "9px 20px",
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
            }}
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>

        {/* Account & Fellowship Placement (Read-only summary) */}
        <section className="section-flat stack" style={{ gap: 12 }}>
          <h3 className="heading-md" style={{ margin: 0, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
            Fellowship Placement
          </h3>
          <div className="grid-4" style={{ gap: 12 }}>
            <div className="sub-card stack-sm" style={{ padding: 14, gap: 4 }}>
              <span className="muted" style={{ fontSize: "0.78rem" }}>Formation Level</span>
              <strong style={{ fontSize: "0.95rem" }}>
                {account?.levelTitle ?? currentUser?.levelTitle ?? "Level 1: New Believers"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                Stage {account?.levelNumber ?? currentUser?.levelNumber ?? 1} of 5
              </span>
            </div>

            <div className="sub-card stack-sm" style={{ padding: 14, gap: 4 }}>
              <span className="muted" style={{ fontSize: "0.78rem" }}>Small Group</span>
              <strong style={{ fontSize: "0.95rem" }}>
                {account?.groupName ?? currentUser?.groupName ?? "Not assigned yet"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                {account?.groupLeader ? `Led by ${account.groupLeader}` : "Assigned by leadership"}
              </span>
            </div>

            <div className="sub-card stack-sm" style={{ padding: 14, gap: 4 }}>
              <span className="muted" style={{ fontSize: "0.78rem" }}>Accountability Partner</span>
              <strong style={{ fontSize: "0.95rem" }}>
                {account?.partnerName ?? "Not paired yet"}
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                {account?.partnerName ? "Active pairing" : "Pending pairing"}
              </span>
            </div>

            <div className="sub-card stack-sm" style={{ padding: 14, gap: 4 }}>
              <span className="muted" style={{ fontSize: "0.78rem" }}>Consistency</span>
              <strong style={{ fontSize: "0.95rem", color: "var(--accent)" }}>
                {account?.consistencyScore ?? currentUser?.consistencyScore ?? 100}%
              </strong>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                Current rhythm score
              </span>
            </div>
          </div>
        </section>

        {/* Personal & Contact Details */}
        <section className="section-flat stack" style={{ gap: 16 }}>
          <h3 className="heading-md" style={{ margin: 0, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
            Personal Details
          </h3>

          {loading ? (
            <p className="muted">Loading your details...</p>
          ) : (
            <div className="grid-2" style={{ gap: 16 }}>
              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Full Name</span>
                <input
                  type="text"
                  required
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  placeholder="Your full name"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Email Address</span>
                <input
                  type="email"
                  value={account?.email ?? currentUser?.email ?? ""}
                  disabled
                  style={{ opacity: 0.7, cursor: "not-allowed" }}
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Phone Number</span>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+263 77 000 0000"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>City</span>
                <input
                  type="text"
                  value={profile.city}
                  onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                  placeholder="e.g. Harare"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Home Church</span>
                <input
                  type="text"
                  value={profile.church}
                  onChange={(e) => setProfile({ ...profile, church: e.target.value })}
                  placeholder="Your local church"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Occupation</span>
                <input
                  type="text"
                  value={profile.occupation}
                  onChange={(e) => setProfile({ ...profile, occupation: e.target.value })}
                  placeholder="What you do"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>Marital Status</span>
                <select
                  value={profile.maritalStatus}
                  onChange={(e) => setProfile({ ...profile, maritalStatus: e.target.value })}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                  }}
                >
                  <option value="">Prefer not to say</option>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Engaged">Engaged</option>
                  <option value="Widowed">Widowed</option>
                </select>
              </label>
            </div>
          )}
        </section>

        {/* Personal Testimony */}
        <section className="section-flat stack" style={{ gap: 12 }}>
          <h3 className="heading-md" style={{ margin: 0, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
            Personal Testimony
          </h3>
          <div className="field" style={{ maxWidth: "72ch" }}>
            <textarea
              rows={4}
              value={profile.testimony}
              onChange={(e) => setProfile({ ...profile, testimony: e.target.value })}
              placeholder="Share your walk with Christ and what brought you to Brothers In Christ..."
            />
          </div>
        </section>

        {/* Spiritual & Physical Goals */}
        <div className="grid-2" style={{ gap: 24 }}>
          <section className="section-flat stack" style={{ gap: 12 }}>
            <h3 className="heading-md" style={{ margin: 0, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
              Spiritual Goals
            </h3>
            <div className="stack-sm" style={{ gap: 8 }}>
              {profile.spiritualGoals.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                  No spiritual goals added yet. Add one below to keep it in front of you.
                </p>
              ) : (
                profile.spiritualGoals.map((goal, idx) => (
                  <div
                    key={idx}
                    className="sub-card space-between"
                    style={{ padding: "10px 12px", gap: 10 }}
                  >
                    <span style={{ fontSize: "0.88rem" }}>{goal}</span>
                    <button
                      type="button"
                      onClick={() => removeGoal("spiritualGoals", idx)}
                      aria-label={`Remove ${goal}`}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--muted)",
                        padding: 4,
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))
              )}

              <div className="row" style={{ gap: 8, marginTop: 4 }}>
                <input
                  type="text"
                  value={newSpiritualGoal}
                  onChange={(e) => setNewSpiritualGoal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addGoal("spiritualGoals", newSpiritualGoal, () => setNewSpiritualGoal(""));
                    }
                  }}
                  placeholder="Add a spiritual goal..."
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={() =>
                    addGoal("spiritualGoals", newSpiritualGoal, () => setNewSpiritualGoal(""))
                  }
                  className="button-secondary"
                  style={{ padding: "8px 12px", display: "inline-flex", alignItems: "center", gap: 4 }}
                >
                  <Plus size={15} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </section>

          <section className="section-flat stack" style={{ gap: 12 }}>
            <h3 className="heading-md" style={{ margin: 0, paddingBottom: 8, borderBottom: "1px solid var(--border)" }}>
              Physical & Discipline Goals
            </h3>
            <div className="stack-sm" style={{ gap: 8 }}>
              {profile.fitnessGoals.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                  No physical goals added yet. Add one below to track your stewardship.
                </p>
              ) : (
                profile.fitnessGoals.map((goal, idx) => (
                  <div
                    key={idx}
                    className="sub-card space-between"
                    style={{ padding: "10px 12px", gap: 10 }}
                  >
                    <span style={{ fontSize: "0.88rem" }}>{goal}</span>
                    <button
                      type="button"
                      onClick={() => removeGoal("fitnessGoals", idx)}
                      aria-label={`Remove ${goal}`}
                      style={{
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--muted)",
                        padding: 4,
                      }}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))
              )}

              <div className="row" style={{ gap: 8, marginTop: 4 }}>
                <input
                  type="text"
                  value={newFitnessGoal}
                  onChange={(e) => setNewFitnessGoal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addGoal("fitnessGoals", newFitnessGoal, () => setNewFitnessGoal(""));
                    }
                  }}
                  placeholder="Add a discipline or fitness goal..."
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  onClick={() =>
                    addGoal("fitnessGoals", newFitnessGoal, () => setNewFitnessGoal(""))
                  }
                  className="button-secondary"
                  style={{ padding: "8px 12px", display: "inline-flex", alignItems: "center", gap: 4 }}
                >
                  <Plus size={15} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Account & Privacy Footer */}
        <section
          className="section-flat space-between"
          style={{ paddingTop: 16, borderTop: "1px solid var(--border)", flexWrap: "wrap", gap: 12 }}
        >
          <div className="row" style={{ gap: 10 }}>
            <ShieldCheck size={18} style={{ color: "var(--accent)" }} />
            <span className="muted" style={{ fontSize: "0.86rem" }}>
              Manage your sharing preferences and account data in Privacy Settings.
            </span>
          </div>
          <Link href="/portal/settings/privacy" className="button-secondary" style={{ fontSize: "0.84rem" }}>
            Privacy Settings
          </Link>
        </section>
      </form>
    </PortalShell>
  );
}
