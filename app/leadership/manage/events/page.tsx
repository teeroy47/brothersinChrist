"use client";

import React, { useEffect, useState } from "react";
import { Plus, Trash2, CheckCircle2, AlertTriangle } from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

interface EventRow {
  id: string;
  title: string;
  category: string;
  audience: string;
  location: string;
  dateTime: string;
}

export default function ManageEventsPage() {
  const { isAdmin } = useAuthStore();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({
    title: "",
    category: "Thursday Meeting",
    audience: "all",
    location: "Harare Central Sanctuary / Online",
    dateTime: "",
  });

  const loadEvents = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/events");
      if (res.ok) {
        const data = await res.json();
        setEvents(data.events ?? []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4000);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not schedule gathering.");
        return;
      }
      setForm({
        title: "",
        category: "Thursday Meeting",
        audience: "all",
        location: "Harare Central Sanctuary / Online",
        dateTime: "",
      });
      showBanner("success", "Gathering scheduled.");
      await loadEvents();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/events?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showBanner("success", "Gathering removed.");
      await loadEvents();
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

      <section className="section-flat stack" style={{ gap: 12 }}>
        <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>Scheduled Gatherings ({events.length})</h2>
        </div>

        {loading ? (
          <p className="muted">Loading gatherings...</p>
        ) : events.length === 0 ? (
          <p className="muted">No gatherings scheduled yet.</p>
        ) : (
          <div className="stack-sm" style={{ gap: 10 }}>
            {events.map((ev) => (
              <SubCard key={ev.id} style={{ padding: 14 }}>
                <div className="space-between" style={{ flexWrap: "wrap", gap: 10 }}>
                  <div>
                    <strong>{ev.title}</strong>
                    <div className="muted" style={{ fontSize: "0.82rem" }}>
                      {ev.category} · {new Date(ev.dateTime).toLocaleString()} · {ev.location}
                    </div>
                  </div>
                  {isAdmin() && (
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      className="button-secondary"
                      style={{ fontSize: "0.78rem", padding: "5px 12px", color: "#c53030" }}
                    >
                      <Trash2 size={13} style={{ marginRight: 4 }} />
                      Remove
                    </button>
                  )}
                </div>
              </SubCard>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={handleCreate} className="card stack" style={{ padding: 20, gap: 14 }}>
        <div className="row" style={{ gap: 8 }}>
          <Plus size={18} style={{ color: "var(--gold)" }} />
          <h2 className="heading-md" style={{ margin: 0 }}>Schedule New Gathering</h2>
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Title</span>
            <input
              type="text"
              required
              placeholder="e.g. Thursday Prayer & Iron Circle"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </label>

          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Category</span>
            <input
              type="text"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </label>
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Location</span>
            <input
              type="text"
              required
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            />
          </label>

          <label className="field">
            <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Date & Time</span>
            <input
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
            />
          </label>
        </div>

        <div>
          <button
            type="submit"
            disabled={saving}
            className="button"
            style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
          >
            {saving ? "Scheduling..." : "Publish Gathering"}
          </button>
        </div>
      </form>
    </div>
  );
}
