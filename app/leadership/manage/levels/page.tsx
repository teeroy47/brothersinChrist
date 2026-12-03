"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle, Save } from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

interface LevelRow {
  id: string;
  levelNumber: number;
  title: string;
  description: string;
  requirements: string[];
  expectations: string[];
  curriculum: string[];
  growthMarkers: string[];
}

interface ReviewRow {
  id: string;
  memberName: string;
  reviewerName: string;
  targetLevelTitle: string;
  statusLabel: string;
  feedback: string;
  createdAt: string;
}

interface MemberRow {
  id: string;
  name: string;
  levelTitle: string;
}

export default function ManageLevelsPage() {
  const { isAdmin } = useAuthStore();
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [reviewForm, setReviewForm] = useState({
    userId: "",
    targetLevelId: "",
    reviewStatusCode: "APPROVED" as "PENDING" | "NEEDS_FOLLOW_UP" | "APPROVED",
    feedback: "",
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [lvlRes, memRes] = await Promise.all([
        fetch("/api/levels"),
        fetch("/api/members"),
      ]);
      if (lvlRes.ok) {
        const lData = await lvlRes.json();
        const lvls: LevelRow[] = lData.levels ?? [];
        setLevels(lvls);
        setReviews(lData.reviews ?? []);
        if (!selectedLevelId && lvls[0]) setSelectedLevelId(lvls[0].id);
        if (!reviewForm.targetLevelId && lvls[1]) {
          setReviewForm((prev) => ({ ...prev, targetLevelId: lvls[1].id }));
        }
      }
      if (memRes.ok) {
        const mData: MemberRow[] = await memRes.json();
        setMembers(mData);
        if (!reviewForm.userId && mData[0]) {
          setReviewForm((prev) => ({ ...prev, userId: mData[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const activeLevel = levels.find((l) => l.id === selectedLevelId) ?? levels[0] ?? null;

  const handleSaveLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLevel) return;
    setSaving(true);
    try {
      const res = await fetch("/api/levels", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeLevel),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not update level.");
        return;
      }
      showBanner("success", `Updated ${activeLevel.title}.`);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/levels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reviewForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not record level review.");
        return;
      }
      setReviewForm((prev) => ({ ...prev, feedback: "" }));
      showBanner("success", "Level review recorded.");
      await loadData();
    } finally {
      setSaving(false);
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

      {/* Level Review Form */}
      <form onSubmit={handleSubmitReview} className="card stack" style={{ padding: 20, gap: 14 }}>
        <h2 className="heading-md" style={{ margin: 0 }}>Record Brother Level Review</h2>
        <div className="grid-3" style={{ gap: 12 }}>
          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Brother</span>
            <select
              value={reviewForm.userId}
              onChange={(e) => setReviewForm({ ...reviewForm, userId: e.target.value })}
              style={{ width: "100%", padding: "10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)" }}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.levelTitle})
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Target Level</span>
            <select
              value={reviewForm.targetLevelId}
              onChange={(e) => setReviewForm({ ...reviewForm, targetLevelId: e.target.value })}
              style={{ width: "100%", padding: "10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)" }}
            >
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Outcome</span>
            <select
              value={reviewForm.reviewStatusCode}
              onChange={(e) =>
                setReviewForm({
                  ...reviewForm,
                  reviewStatusCode: e.target.value as "PENDING" | "NEEDS_FOLLOW_UP" | "APPROVED",
                })
              }
              style={{ width: "100%", padding: "10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--surface)" }}
            >
              <option value="APPROVED">Approved (Advance Brother)</option>
              <option value="NEEDS_FOLLOW_UP">Needs Follow-Up</option>
              <option value="PENDING">Pending</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Pastoral Feedback</span>
          <textarea
            rows={2}
            required
            placeholder="Share encouragement and observations from this review..."
            value={reviewForm.feedback}
            onChange={(e) => setReviewForm({ ...reviewForm, feedback: e.target.value })}
          />
        </label>

        <div>
          <button
            type="submit"
            disabled={saving}
            className="button"
            style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
          >
            {saving ? "Saving..." : "Submit Level Review"}
          </button>
        </div>
      </form>

      {/* Recent Reviews */}
      {reviews.length > 0 && (
        <section className="section-flat stack" style={{ gap: 10 }}>
          <h3 className="heading-md" style={{ margin: 0 }}>Recent Level Reviews</h3>
          {reviews.map((r) => (
            <SubCard key={r.id} style={{ padding: 14 }}>
              <div className="space-between">
                <strong>{r.memberName} → {r.targetLevelTitle}</strong>
                <span className="pill" style={{ fontSize: "0.74rem", minHeight: 22, padding: "2px 8px" }}>
                  {r.statusLabel}
                </span>
              </div>
              <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.84rem" }}>
                {r.feedback} — reviewed by {r.reviewerName}
              </p>
            </SubCard>
          ))}
        </section>
      )}

      {/* Admin Level Curriculum Editor */}
      {isAdmin() && !loading && activeLevel && (
        <section className="section-flat stack" style={{ gap: 14 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {levels.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedLevelId(l.id)}
                className={activeLevel.id === l.id ? "button" : "button-secondary"}
                style={{
                  padding: "7px 14px",
                  fontSize: "0.82rem",
                  background: activeLevel.id === l.id ? "var(--gold)" : undefined,
                  color: activeLevel.id === l.id ? "#000" : undefined,
                }}
              >
                Stage {l.levelNumber}
              </button>
            ))}
          </div>

          <form onSubmit={handleSaveLevel} className="card stack" style={{ padding: 20, gap: 14 }}>
            <label className="field">
              <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Level Title</span>
              <input
                type="text"
                required
                value={activeLevel.title}
                onChange={(e) =>
                  setLevels((prev) =>
                    prev.map((l) => (l.id === activeLevel.id ? { ...l, title: e.target.value } : l))
                  )
                }
              />
            </label>

            <label className="field">
              <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Description</span>
              <textarea
                rows={2}
                required
                value={activeLevel.description}
                onChange={(e) =>
                  setLevels((prev) =>
                    prev.map((l) =>
                      l.id === activeLevel.id ? { ...l, description: e.target.value } : l
                    )
                  )
                }
              />
            </label>

            <div className="grid-3" style={{ gap: 12 }}>
              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Requirements (one per line)</span>
                <textarea
                  rows={4}
                  value={activeLevel.requirements.join("\n")}
                  onChange={(e) =>
                    setLevels((prev) =>
                      prev.map((l) =>
                        l.id === activeLevel.id
                          ? { ...l, requirements: e.target.value.split("\n").filter(Boolean) }
                          : l
                      )
                    )
                  }
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Curriculum (one per line)</span>
                <textarea
                  rows={4}
                  value={activeLevel.curriculum.join("\n")}
                  onChange={(e) =>
                    setLevels((prev) =>
                      prev.map((l) =>
                        l.id === activeLevel.id
                          ? { ...l, curriculum: e.target.value.split("\n").filter(Boolean) }
                          : l
                      )
                    )
                  }
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.84rem" }}>Growth Markers (one per line)</span>
                <textarea
                  rows={4}
                  value={activeLevel.growthMarkers.join("\n")}
                  onChange={(e) =>
                    setLevels((prev) =>
                      prev.map((l) =>
                        l.id === activeLevel.id
                          ? { ...l, growthMarkers: e.target.value.split("\n").filter(Boolean) }
                          : l
                      )
                    )
                  }
                />
              </label>
            </div>

            <div>
              <button
                type="submit"
                disabled={saving}
                className="button"
                style={{ background: "var(--gold)", color: "#000", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Save size={15} />
                <span>{saving ? "Saving..." : "Save Level Details"}</span>
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
