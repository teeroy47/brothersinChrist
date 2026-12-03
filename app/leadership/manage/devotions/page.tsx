"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2, AlertTriangle } from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

interface DevotionRow {
  id: string;
  dayNumber: number;
  title: string;
  scriptureReference: string;
  passageText: string;
  reflection: string;
  prayerFocus: string;
}

interface PlanRow {
  id: string;
  title: string;
  description: string;
  daysTotal: number;
  isActive: boolean;
  devotions: DevotionRow[];
}

export default function ManageDevotionsPage() {
  const { isAdmin } = useAuthStore();
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [newPlan, setNewPlan] = useState({ title: "", description: "", daysTotal: 30 });
  const [devotionForm, setDevotionForm] = useState({
    dayNumber: 1,
    title: "",
    scriptureReference: "",
    passageText: "",
    reflection: "",
    prayerFocus: "",
  });

  const loadPlans = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/devotions?all=1");
      if (res.ok) {
        const data = await res.json();
        const list: PlanRow[] = data.plans ?? (data.activePlan ? [data.activePlan] : []);
        setPlans(list);
        if (!selectedPlanId && list[0]) {
          setSelectedPlanId(list[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/devotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "plan", ...newPlan, isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not create reading plan.");
        return;
      }
      setNewPlan({ title: "", description: "", daysTotal: 30 });
      showBanner("success", "Reading plan created and set as active.");
      await loadPlans();
      if (data.plan?.id) setSelectedPlanId(data.plan.id);
    } finally {
      setSaving(false);
    }
  };

  const handleActivatePlan = async (planId: string) => {
    const res = await fetch("/api/devotions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ activatePlanId: planId }),
    });
    if (res.ok) {
      showBanner("success", "Active reading plan updated.");
      await loadPlans();
    }
  };

  const handleSaveDevotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setSaving(true);
    try {
      const res = await fetch("/api/devotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "devotion",
          planId: selectedPlan.id,
          ...devotionForm,
          dayNumber: Number(devotionForm.dayNumber),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not save devotion.");
        return;
      }
      setDevotionForm({
        dayNumber: (selectedPlan.devotions.length || 0) + 2,
        title: "",
        scriptureReference: "",
        passageText: "",
        reflection: "",
        prayerFocus: "",
      });
      showBanner("success", "Devotion entry saved.");
      await loadPlans();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDevotion = async (id: string) => {
    const res = await fetch(`/api/devotions?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showBanner("success", "Devotion removed.");
      await loadPlans();
    }
  };

  return (
    <div className="stack" style={{ gap: 24 }}>
      {banner && (
        <div
          className="row"
          style={{
            background: banner.type === "success" ? "rgba(31, 122, 104, 0.12)" : "rgba(197, 48, 48, 0.12)",
            border: `1px solid ${banner.type === "success" ? "var(--accent)" : "#c53030"}`,
            color: banner.type === "success" ? "var(--accent)" : "#c53030",
            padding: "12px 16px",
            borderRadius: 12,
            fontWeight: 600,
            fontSize: "0.86rem",
            gap: 8,
          }}
        >
          {banner.type === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Reading Plans Selector */}
      <section className="section-flat stack" style={{ gap: 12 }}>
        <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>Reading Plans</h2>
        </div>

        {loading ? (
          <p className="muted">Loading reading plans...</p>
        ) : (
          <div className="grid-2" style={{ gap: 12 }}>
            {plans.map((p) => (
              <SubCard
                key={p.id}
                style={{
                  padding: 16,
                  border: selectedPlan?.id === p.id ? "1.5px solid var(--gold)" : undefined,
                }}
              >
                <div className="space-between" style={{ gap: 8 }}>
                  <strong>{p.title}</strong>
                  {p.isActive && (
                    <span className="pill" style={{ fontSize: "0.72rem", color: "var(--accent)", borderColor: "var(--accent)", minHeight: 22, padding: "2px 8px" }}>
                      Active
                    </span>
                  )}
                </div>
                <p className="muted" style={{ margin: "4px 0 8px", fontSize: "0.82rem" }}>{p.description}</p>
                <div className="row" style={{ gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setSelectedPlanId(p.id)}
                    className="button-secondary"
                    style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                  >
                    View Entries ({p.devotions.length})
                  </button>
                  {isAdmin() && !p.isActive && (
                    <button
                      type="button"
                      onClick={() => handleActivatePlan(p.id)}
                      className="button-secondary"
                      style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                    >
                      Set Active
                    </button>
                  )}
                </div>
              </SubCard>
            ))}
          </div>
        )}
      </section>

      {/* Entries for Selected Plan */}
      {selectedPlan && (
        <section className="section-flat stack" style={{ gap: 12 }}>
          <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
            <h2 className="heading-md" style={{ margin: 0 }}>
              Entries in {selectedPlan.title}
            </h2>
          </div>

          <div className="stack-sm" style={{ gap: 8 }}>
            {selectedPlan.devotions.map((d) => (
              <SubCard key={d.id} style={{ padding: 14 }}>
                <div className="space-between" style={{ gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <strong style={{ fontSize: "0.92rem" }}>
                      Day {d.dayNumber}: {d.title}
                    </strong>
                    <div className="muted" style={{ fontSize: "0.8rem" }}>{d.scriptureReference}</div>
                  </div>
                  {isAdmin() && (
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setDevotionForm({
                            dayNumber: d.dayNumber,
                            title: d.title,
                            scriptureReference: d.scriptureReference,
                            passageText: d.passageText,
                            reflection: d.reflection,
                            prayerFocus: d.prayerFocus,
                          })
                        }
                        className="button-secondary"
                        style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDevotion(d.id)}
                        className="button-secondary"
                        style={{ fontSize: "0.78rem", padding: "5px 12px", color: "#c53030" }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </SubCard>
            ))}
          </div>
        </section>
      )}

      {/* Admin Forms */}
      {isAdmin() && (
        <div className="grid-2" style={{ gap: 20, alignItems: "start" }}>
          {selectedPlan && (
            <form onSubmit={handleSaveDevotion} className="card stack" style={{ padding: 20, gap: 12 }}>
              <div className="row" style={{ gap: 8 }}>
                <Plus size={16} style={{ color: "var(--gold)" }} />
                <strong style={{ fontSize: "0.96rem" }}>Add or Update Daily Devotion</strong>
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <label className="field">
                  <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Day Number</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={devotionForm.dayNumber}
                    onChange={(e) => setDevotionForm({ ...devotionForm, dayNumber: Number(e.target.value) })}
                  />
                </label>
                <label className="field">
                  <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Scripture Reference</span>
                  <input
                    type="text"
                    required
                    placeholder="Proverbs 1:7"
                    value={devotionForm.scriptureReference}
                    onChange={(e) => setDevotionForm({ ...devotionForm, scriptureReference: e.target.value })}
                  />
                </label>
              </div>
              <label className="field">
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Title</span>
                <input
                  type="text"
                  required
                  value={devotionForm.title}
                  onChange={(e) => setDevotionForm({ ...devotionForm, title: e.target.value })}
                />
              </label>
              <label className="field">
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Passage Text</span>
                <textarea
                  rows={2}
                  required
                  value={devotionForm.passageText}
                  onChange={(e) => setDevotionForm({ ...devotionForm, passageText: e.target.value })}
                />
              </label>
              <label className="field">
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Reflection</span>
                <textarea
                  rows={3}
                  required
                  value={devotionForm.reflection}
                  onChange={(e) => setDevotionForm({ ...devotionForm, reflection: e.target.value })}
                />
              </label>
              <label className="field">
                <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Prayer Focus</span>
                <textarea
                  rows={2}
                  required
                  value={devotionForm.prayerFocus}
                  onChange={(e) => setDevotionForm({ ...devotionForm, prayerFocus: e.target.value })}
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="button"
                style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
              >
                {saving ? "Saving..." : "Save Devotion Entry"}
              </button>
            </form>
          )}

          <form onSubmit={handleCreatePlan} className="card stack" style={{ padding: 20, gap: 12 }}>
            <div className="row" style={{ gap: 8 }}>
              <Plus size={16} style={{ color: "var(--gold)" }} />
              <strong style={{ fontSize: "0.96rem" }}>Create New Reading Plan</strong>
            </div>
            <label className="field">
              <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Plan Title</span>
              <input
                type="text"
                required
                placeholder="e.g. James Practical Faith"
                value={newPlan.title}
                onChange={(e) => setNewPlan({ ...newPlan, title: e.target.value })}
              />
            </label>
            <label className="field">
              <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Description</span>
              <textarea
                rows={2}
                required
                value={newPlan.description}
                onChange={(e) => setNewPlan({ ...newPlan, description: e.target.value })}
              />
            </label>
            <label className="field">
              <span style={{ fontSize: "0.82rem", fontWeight: 600 }}>Total Days</span>
              <input
                type="number"
                min={1}
                max={365}
                value={newPlan.daysTotal}
                onChange={(e) => setNewPlan({ ...newPlan, daysTotal: Number(e.target.value) })}
              />
            </label>
            <button
              type="submit"
              disabled={saving}
              className="button-secondary"
              style={{ fontWeight: 700 }}
            >
              Create & Set Active Plan
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
