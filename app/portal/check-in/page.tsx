"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Shield,
  Lock,
  AlertTriangle,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";
import { useCheckInStore, VisibilityTier, deriveAutoFlags } from "@/src/stores/checkin-store";

const STEPS = [
  { step: 1, label: "Daily Rhythms" },
  { step: 2, label: "Group & Partner" },
  { step: 3, label: "Serving & Sharing" },
  { step: 4, label: "Reflection & Needs" },
];

function computeCurrentWeekLabel(resetDay: string): string {
  const dayMap: Record<string, number> = { Sunday: 0, Monday: 1, Saturday: 6 };
  const targetDay = dayMap[resetDay] ?? 0;
  const now = new Date();
  const diff = (now.getDay() - targetDay + 7) % 7;
  const start = new Date(now);
  start.setDate(now.getDate() - diff);
  const formatted = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `Week of ${formatted}`;
}

export default function MemberCheckInPage() {
  const { currentUser } = useAuthStore();
  const brotherName = currentUser?.firstName || currentUser?.name?.split(" ")[0] || "Brother";
  const {
    currentStep,
    formData,
    isSubmitting,
    submitSuccess,
    setStep,
    nextStep,
    prevStep,
    updateField,
    toggleFlag,
    setSubmitting,
    setSuccess,
  } = useCheckInStore();

  const [weekLabel, setWeekLabel] = useState(() => computeCurrentWeekLabel("Sunday"));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{
      id: string;
      weekLabel: string;
      prayerDays: number;
      bibleDays: number;
      flags: string[];
      submittedAt: string;
    }>
  >([]);

  useEffect(() => {
    async function loadPastCheckIns() {
      try {
        const res = await fetch("/api/check-ins?withConfig=1");
        if (res.ok) {
          const payload = await res.json();
          const list = Array.isArray(payload) ? payload : payload.checkIns ?? [];
          setHistory(
            list.map((item: any) => ({
              id: item.id,
              weekLabel: item.weekLabel,
              prayerDays: item.prayerDays,
              bibleDays: item.bibleDays,
              flags: item.flags || [],
              submittedAt: new Date(
                item.weekStartDate || item.createdAt || Date.now()
              ).toLocaleDateString(),
            }))
          );
          if (payload.defaults?.resetDay) {
            setWeekLabel(computeCurrentWeekLabel(payload.defaults.resetDay));
          }
          if (payload.defaults?.defaultStrugglesVisibility) {
            updateField(
              "strugglesVisibility",
              payload.defaults.defaultStrugglesVisibility as VisibilityTier
            );
          }
        }
      } catch {
        // Ignore initial load error
      }
    }
    loadPastCheckIns();
  }, [updateField]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    const combinedFlags = deriveAutoFlags(formData);

    try {
      const res = await fetch("/api/check-ins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekLabel,
          ...formData,
          flags: combinedFlags,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not save your check-in. Please try again.");
        return;
      }

      setHistory((prev) => [
        {
          id: data.checkIn?.id ?? `chk-${Date.now()}`,
          weekLabel,
          prayerDays: formData.prayerDays,
          bibleDays: formData.bibleDays,
          flags: combinedFlags,
          submittedAt: "Just now",
        },
        ...prev.filter((h) => h.weekLabel !== weekLabel),
      ]);
      setSuccess(true);
    } catch {
      setSubmitError("Network error while saving your check-in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const visibilityOptions: Array<{ id: VisibilityTier; label: string; desc: string }> = [
    { id: "PRIVATE", label: "Only Me", desc: "Private to you" },
    { id: "PARTNER_ONLY", label: "My Partner", desc: "Shared with your partner" },
    { id: "LEADER_DISCLOSED", label: "Leader Care", desc: "Shared with your group leader" },
  ];

  return (
    <PortalShell
      title="Weekly Check-in"
      subtitle="A weekly reflection on your prayer habits, Scripture reading, connections, and personal needs"
    >
      <div className="stack" style={{ gap: 24 }}>
        {/* Top Horizontal Stepper */}
        {!submitSuccess && (
          <nav
            aria-label="Check-in steps"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 8,
            }}
          >
            {STEPS.map((item) => {
              const active = currentStep === item.step;
              const done = currentStep > item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setStep(item.step)}
                  className="row"
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: active ? "1.5px solid var(--gold)" : "1px solid var(--border)",
                    background: active ? "var(--surface)" : "var(--surface-muted)",
                    cursor: "pointer",
                    gap: 10,
                    textAlign: "left",
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      fontVariantNumeric: "tabular-nums",
                      background: active
                        ? "var(--gold)"
                        : done
                        ? "rgba(31, 122, 104, 0.14)"
                        : "var(--surface)",
                      color: active ? "#000" : done ? "var(--accent)" : "var(--muted)",
                      flexShrink: 0,
                    }}
                  >
                    {item.step}
                  </span>
                  <span
                    style={{
                      fontSize: "0.84rem",
                      fontWeight: active ? 600 : 500,
                      color: active ? "var(--foreground)" : "var(--muted)",
                    }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Asymmetric Split: Wide Form Workspace + Compact History Rail */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))",
            gap: 24,
            alignItems: "start",
          }}
        >
          {/* Primary Form Workspace (spans wider on desktop via flex/grid) */}
          <div style={{ gridColumn: "span 1" }}>
            {submitSuccess ? (
              <div className="card-floating stack" style={{ textAlign: "center", padding: 32, alignItems: "center" }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    background: "rgba(31, 122, 104, 0.12)",
                    color: "var(--accent)",
                    display: "grid",
                    placeItems: "center",
                    margin: "0 auto",
                  }}
                >
                  <CheckCircle2 size={28} strokeWidth={1.75} />
                </div>
                <h2 className="heading-md" style={{ margin: 0 }}>Check-in saved</h2>
                <p className="muted" style={{ maxWidth: "52ch", margin: 0, fontSize: "0.94rem", lineHeight: 1.6 }}>
                  Thank you, {brotherName}. Your check-in is saved securely and your private notes remain encrypted according to your sharing preference.
                </p>
                <div className="row" style={{ marginTop: 12, gap: 12 }}>
                  <Link href="/portal/dashboard" className="button">
                    Return to Dashboard
                  </Link>
                  <Link href="/portal/circle" className="button-secondary">
                    View Circle Wall
                  </Link>
                </div>
              </div>
            ) : (
              <div className="card-floating stack" style={{ gap: 20 }}>
                <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
                  <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                    Step {currentStep} of 4 · {weekLabel}
                  </span>
                  <h2 className="heading-md" style={{ margin: "4px 0 0" }}>
                    {STEPS.find((s) => s.step === currentStep)?.label}
                  </h2>
                </div>

                {submitError && (
                  <div
                    className="row"
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "rgba(197, 48, 48, 0.1)",
                      border: "1px solid rgba(197, 48, 48, 0.3)",
                      color: "#c53030",
                      fontSize: "0.84rem",
                      gap: 8,
                    }}
                  >
                    <AlertTriangle size={16} strokeWidth={1.75} />
                    <span>{submitError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="stack" style={{ gap: 20 }}>
                  {currentStep === 1 && (
                    <div className="stack" style={{ gap: 20 }}>
                      <div className="stack-sm">
                        <div className="space-between">
                          <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                            How many days did you pray intentionally this week?
                          </label>
                          <span className="pill" style={{ minHeight: 28, padding: "2px 10px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                            {formData.prayerDays} / 7 days
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={7}
                          value={formData.prayerDays}
                          onChange={(e) => updateField("prayerDays", parseInt(e.target.value))}
                          style={{ width: "100%", accentColor: "var(--gold)", cursor: "pointer", height: 6 }}
                        />
                        <span className="muted" style={{ fontSize: "0.8rem" }}>Aim for uninterrupted morning prayer.</span>
                      </div>

                      <div className="stack-sm" style={{ paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                        <div className="space-between">
                          <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                            How many days did you read and meditate on Scripture?
                          </label>
                          <span className="pill" style={{ minHeight: 28, padding: "2px 10px", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                            {formData.bibleDays} / 7 days
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={7}
                          value={formData.bibleDays}
                          onChange={(e) => updateField("bibleDays", parseInt(e.target.value))}
                          style={{ width: "100%", accentColor: "var(--gold)", cursor: "pointer", height: 6 }}
                        />
                        <span className="muted" style={{ fontSize: "0.8rem" }}>Following the 30-day Proverbs reading plan.</span>
                      </div>
                    </div>
                  )}

                  {currentStep === 2 && (
                    <div className="stack" style={{ gap: 16 }}>
                      <div className="stack-sm" style={{ padding: 16, border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", background: "var(--surface-muted)" }}>
                        <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                          Did you attend your weekly small group gathering?
                        </label>
                        <div className="row" style={{ gap: 12 }}>
                          <button
                            type="button"
                            onClick={() => updateField("attendedMeeting", true)}
                            className={formData.attendedMeeting ? "button" : "button-secondary"}
                            style={{ flex: 1 }}
                          >
                            Yes, Present
                          </button>
                          <button
                            type="button"
                            onClick={() => updateField("attendedMeeting", false)}
                            className={!formData.attendedMeeting ? "button" : "button-secondary"}
                            style={{ flex: 1 }}
                          >
                            No, Missed
                          </button>
                        </div>
                      </div>

                      <div className="stack-sm" style={{ padding: 16, border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", background: "var(--surface-muted)" }}>
                        <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                          Did you connect honestly with your accountability partner?
                        </label>
                        <div className="row" style={{ gap: 12 }}>
                          <button
                            type="button"
                            onClick={() => updateField("metAccountability", true)}
                            className={formData.metAccountability ? "button" : "button-secondary"}
                            style={{ flex: 1 }}
                          >
                            Yes, We connected
                          </button>
                          <button
                            type="button"
                            onClick={() => updateField("metAccountability", false)}
                            className={!formData.metAccountability ? "button" : "button-secondary"}
                            style={{ flex: 1 }}
                          >
                            No connection
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep === 3 && (
                    <div className="stack" style={{ gap: 20 }}>
                      <div className="field">
                        <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                          How did you serve God&apos;s Kingdom or your brothers this week?
                        </label>
                        <textarea
                          rows={3}
                          value={formData.servingContribution}
                          onChange={(e) => updateField("servingContribution", e.target.value)}
                          placeholder="e.g., Set up chairs for prayer, visited a sick brother, helped with church media..."
                        />
                        <span className="muted" style={{ fontSize: "0.8rem" }}>
                          Even small, hidden acts of servant leadership strengthen the brotherhood.
                        </span>
                      </div>

                      <div
                        className="stack-sm"
                        style={{
                          padding: 16,
                          borderRadius: "var(--radius-sm)",
                          border: "1px solid var(--border)",
                          background: "var(--surface-muted)",
                        }}
                      >
                        <div className="space-between">
                          <div className="row" style={{ gap: 8 }}>
                            <Shield size={16} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                            <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                              Who can see your reflection notes
                            </label>
                          </div>
                          <span
                            className="pill"
                            style={{
                              color: "var(--accent)",
                              borderColor: "var(--accent)",
                              background: "rgba(31, 122, 104, 0.08)",
                              fontSize: "0.74rem",
                              fontWeight: 600,
                              gap: 4,
                            }}
                          >
                            <Lock size={12} strokeWidth={1.75} />
                            <span>Encrypted</span>
                          </span>
                        </div>

                        <p className="muted" style={{ fontSize: "0.82rem", margin: "4px 0 8px" }}>
                          Choose who has access to your reflection notes and prayer requests in the next step:
                        </p>

                        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                          {visibilityOptions.map((opt) => {
                            const isSelected = formData.strugglesVisibility === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => updateField("strugglesVisibility", opt.id)}
                                className="pill"
                                style={{
                                  padding: "8px 14px",
                                  minHeight: 36,
                                  cursor: "pointer",
                                  fontWeight: 600,
                                  fontSize: "0.82rem",
                                  borderColor: isSelected ? "var(--gold)" : "var(--border)",
                                  background: isSelected ? "rgba(182, 139, 53, 0.14)" : "var(--surface)",
                                  color: isSelected ? "var(--foreground)" : "inherit",
                                }}
                              >
                                <span>{opt.label}</span>
                                <span style={{ fontSize: "0.74rem", opacity: 0.75, marginLeft: 6, fontWeight: 400 }}>
                                  · {opt.desc}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {currentStep === 4 && (
                    <div className="stack" style={{ gap: 16 }}>
                      <div className="field">
                        <div className="space-between" style={{ marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
                          <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                            Personal struggles and prayer needs
                          </label>
                          <span
                            className="pill"
                            style={{
                              fontSize: "0.74rem",
                              fontWeight: 600,
                              color: "var(--gold)",
                              borderColor: "var(--gold)",
                              gap: 4,
                            }}
                          >
                            <Lock size={12} strokeWidth={1.75} />
                            <span>
                              Visible to: {visibilityOptions.find((o) => o.id === formData.strugglesVisibility)?.label || "Only Me"}
                            </span>
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={formData.strugglesAndNeeds}
                          onChange={(e) => updateField("strugglesAndNeeds", e.target.value)}
                          placeholder="What are you facing right now? (e.g., temptation, stress, relationships, work...)"
                        />
                      </div>

                      <div className="field">
                        <label style={{ fontSize: "0.92rem", fontWeight: 600 }}>
                          Praise report or testimony
                        </label>
                        <input
                          type="text"
                          value={formData.praiseReport}
                          onChange={(e) => updateField("praiseReport", e.target.value)}
                          placeholder="Where did you see God work in your life this week?"
                        />
                      </div>

                      <div className="stack-sm" style={{ paddingTop: 4 }}>
                        <span className="muted" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                          Quick flags (select any that apply)
                        </span>
                        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                          {["Need a call from Leader", "Severe Temptation", "Family Hardship", "Financial Strain", "Physical Slump"].map((flag) => {
                            const active = formData.flags.includes(flag);
                            return (
                              <button
                                key={flag}
                                type="button"
                                onClick={() => toggleFlag(flag)}
                                className={active ? "button" : "pill"}
                                style={{
                                  padding: "6px 12px",
                                  minHeight: 32,
                                  fontSize: "0.78rem",
                                  background: active ? "var(--surface-strong)" : undefined,
                                  color: active ? "#fff" : undefined,
                                }}
                              >
                                {flag}
                              </button>
                            );
                          })}
                        </div>

                        {deriveAutoFlags(formData).length > 0 && (
                          <div
                            className="stack-sm"
                            style={{
                              marginTop: 8,
                              padding: "12px 14px",
                              borderRadius: "var(--radius-sm)",
                              background: "rgba(182, 139, 53, 0.08)",
                              border: "1px solid rgba(182, 139, 53, 0.25)",
                            }}
                          >
                            <span style={{ color: "var(--gold)", fontSize: "0.78rem", fontWeight: 600 }}>
                              Pastoral care flags included on submit
                            </span>
                            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                              {deriveAutoFlags(formData).map((flag) => (
                                <span
                                  key={flag}
                                  className="pill"
                                  style={{
                                    padding: "2px 10px",
                                    minHeight: 22,
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                    color: "var(--foreground)",
                                  }}
                                >
                                  {flag}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-between" style={{ paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                    {currentStep > 1 ? (
                      <button
                        type="button"
                        onClick={prevStep}
                        className="button-secondary"
                        style={{ gap: 6 }}
                      >
                        <ArrowLeft size={16} strokeWidth={1.75} /> Back
                      </button>
                    ) : <div />}

                    {currentStep < 4 ? (
                      <button
                        type="button"
                        onClick={nextStep}
                        className="button"
                        style={{ gap: 6 }}
                      >
                        Continue <ArrowRight size={16} strokeWidth={1.75} />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="button"
                        style={{ gap: 6 }}
                      >
                        {isSubmitting ? "Submitting..." : "Submit Check-in"}
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Right Context Rail: Past Reflections + Encouragement */}
          <aside className="stack" style={{ gap: 20 }}>
            <div className="section-flat stack" style={{ gap: 12 }}>
              <h3 className="heading-md" style={{ margin: 0, paddingBottom: 10, borderBottom: "1px solid var(--border)" }}>
                Past Reflections
              </h3>

              <div className="stack-sm" style={{ gap: 10 }}>
                {history.map((item) => (
                  <SubCard key={item.id} style={{ padding: 14 }}>
                    <div className="space-between">
                      <strong style={{ fontWeight: 600 }}>{item.weekLabel}</strong>
                      <span className="muted" style={{ fontSize: "0.78rem" }}>{item.submittedAt}</span>
                    </div>
                    <div className="row" style={{ gap: 12, fontSize: "0.82rem", fontVariantNumeric: "tabular-nums" }}>
                      <span className="muted">Prayer: <strong>{item.prayerDays}d</strong></span>
                      <span className="muted">Scripture: <strong>{item.bibleDays}d</strong></span>
                    </div>
                    {item.flags.length > 0 && (
                      <div className="row" style={{ gap: 6, paddingTop: 4, flexWrap: "wrap" }}>
                        {item.flags.map((flag) => (
                          <span key={flag} className="pill" style={{ padding: "2px 8px", minHeight: 22, fontSize: "0.72rem" }}>
                            {flag}
                          </span>
                        ))}
                      </div>
                    )}
                  </SubCard>
                ))}
              </div>
            </div>

            <div className="scripture-lockup">
              <span style={{ color: "#5b4610", fontSize: "0.82rem", fontWeight: 600 }}>
                Why check-ins matter
              </span>
              <p style={{ fontStyle: "italic", fontSize: "0.88rem", margin: "8px 0 6px", color: "#2d3748" }}>
                &ldquo;Therefore encourage one another and build each other up, just as in fact you are doing.&rdquo; — 1 Thessalonians 5:11
              </p>
              <p className="muted" style={{ fontSize: "0.82rem", margin: 0 }}>
                Check-ins are never a scorecard. They are a simple way to stay honest and invite brothers to stand with you in prayer.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </PortalShell>
  );
}
