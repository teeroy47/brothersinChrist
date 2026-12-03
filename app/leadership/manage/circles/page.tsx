"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, CheckCircle2, AlertTriangle } from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

interface MemberOption {
  id: string;
  name: string;
  role: string;
}

interface CircleItem {
  id: string;
  name: string;
  summary: string;
  leaderId: string;
  leaderName: string;
  meetingSchedule: string;
  location: string;
  membersCount: number;
  members: { id: string; name: string }[];
}

export default function ManageCirclesPage() {
  const { isAdmin } = useAuthStore();
  const [circles, setCircles] = useState<CircleItem[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    summary: "",
    leaderId: "",
    meetingSchedule: "Thursdays · 18:30 CAT",
    location: "Harare Central Sanctuary & Online",
    memberIds: [] as string[],
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [grpRes, memRes] = await Promise.all([
        fetch("/api/groups"),
        fetch("/api/members"),
      ]);
      if (grpRes.ok) {
        const gData = await grpRes.json();
        setCircles(gData.groups ?? []);
      }
      if (memRes.ok) {
        const mData = await memRes.json();
        setMembers(mData ?? []);
        if (!form.leaderId && mData?.[0]?.id) {
          setForm((prev) => ({ ...prev, leaderId: mData[0].id }));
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

  const resetForm = () => {
    setEditingId(null);
    setForm({
      name: "",
      summary: "",
      leaderId: members[0]?.id ?? "",
      meetingSchedule: "Thursdays · 18:30 CAT",
      location: "Harare Central Sanctuary & Online",
      memberIds: [],
    });
  };

  const startEdit = (circle: CircleItem) => {
    setEditingId(circle.id);
    setForm({
      name: circle.name,
      summary: circle.summary,
      leaderId: circle.leaderId,
      meetingSchedule: circle.meetingSchedule,
      location: circle.location,
      memberIds: circle.members.map((m) => m.id),
    });
  };

  const toggleMember = (uid: string) => {
    setForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(uid)
        ? prev.memberIds.filter((id) => id !== uid)
        : [...prev.memberIds, uid],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const method = editingId ? "PATCH" : "POST";
      const payload = editingId ? { id: editingId, ...form } : form;
      const res = await fetch("/api/groups", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not save circle.");
        return;
      }
      showBanner("success", editingId ? "Circle updated." : "Circle created.");
      resetForm();
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const res = await fetch(`/api/groups?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showBanner("success", `Removed "${name}".`);
      if (editingId === id) resetForm();
      await loadData();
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

      {/* Existing Circles */}
      <section className="section-flat stack" style={{ gap: 12 }}>
        <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>Active Circles ({circles.length})</h2>
        </div>

        {loading ? (
          <p className="muted">Loading circles...</p>
        ) : circles.length === 0 ? (
          <p className="muted">No circles created yet. Create the first one below.</p>
        ) : (
          <div className="grid-2" style={{ gap: 12 }}>
            {circles.map((c) => (
              <SubCard key={c.id} style={{ padding: 16 }}>
                <div className="space-between" style={{ gap: 8 }}>
                  <strong style={{ fontSize: "0.98rem" }}>{c.name}</strong>
                  <span className="pill" style={{ fontSize: "0.74rem", minHeight: 22, padding: "2px 8px" }}>
                    {c.membersCount} brothers
                  </span>
                </div>
                <p className="muted" style={{ margin: "4px 0 8px", fontSize: "0.82rem" }}>
                  {c.summary}
                </p>
                <div className="muted" style={{ fontSize: "0.78rem" }}>
                  Leader: <strong>{c.leaderName}</strong> · {c.meetingSchedule} · {c.location}
                </div>
                {isAdmin() && (
                  <div className="row" style={{ gap: 8, marginTop: 10 }}>
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="button-secondary"
                      style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                    >
                      <Pencil size={13} style={{ marginRight: 4 }} />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id, c.name)}
                      className="button-secondary"
                      style={{ fontSize: "0.78rem", padding: "5px 12px", color: "#c53030" }}
                    >
                      <Trash2 size={13} style={{ marginRight: 4 }} />
                      Remove
                    </button>
                  </div>
                )}
              </SubCard>
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit Circle Form (ADMIN only) */}
      {isAdmin() && (
        <section className="section-flat stack" style={{ gap: 14 }}>
          <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <Plus size={18} style={{ color: "var(--gold)" }} />
              <h2 className="heading-md" style={{ margin: 0 }}>
                {editingId ? "Edit Circle" : "Create New Circle"}
              </h2>
            </div>
            {editingId && (
              <button type="button" onClick={resetForm} className="button-secondary" style={{ fontSize: "0.8rem" }}>
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="card stack" style={{ padding: 20, gap: 14 }}>
            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Circle Name</span>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Harare Central Men"
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Circle Leader</span>
                <select
                  required
                  value={form.leaderId}
                  onChange={(e) => setForm({ ...form, leaderId: e.target.value })}
                  style={{
                    width: "100%",
                    padding: "10px",
                    borderRadius: 10,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                  }}
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid-2" style={{ gap: 12 }}>
              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Meeting Schedule</span>
                <input
                  type="text"
                  value={form.meetingSchedule}
                  onChange={(e) => setForm({ ...form, meetingSchedule: e.target.value })}
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Location</span>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                />
              </label>
            </div>

            <label className="field">
              <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Summary</span>
              <textarea
                rows={2}
                required
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Describe this circle's focus and fellowship rhythm..."
              />
            </label>

            <div className="stack-sm" style={{ gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Members in this Circle</span>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                {members.map((m) => {
                  const checked = form.memberIds.includes(m.id) || m.id === form.leaderId;
                  return (
                    <label
                      key={m.id}
                      className="pill"
                      style={{
                        cursor: "pointer",
                        padding: "6px 12px",
                        minHeight: 32,
                        borderColor: checked ? "var(--gold)" : "var(--border)",
                        background: checked ? "rgba(182, 139, 53, 0.12)" : "var(--surface)",
                        gap: 6,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={m.id === form.leaderId}
                        onChange={() => toggleMember(m.id)}
                      />
                      <span style={{ fontSize: "0.82rem" }}>{m.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={saving}
                className="button"
                style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
              >
                {saving ? "Saving..." : editingId ? "Save Circle Changes" : "Create Circle"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
