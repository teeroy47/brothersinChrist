"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Save,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Lock,
  ArrowLeft,
  Plus,
} from "lucide-react";
import { SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";

export type ConfigCategory = "GROWTH" | "DISCIPLESHIP" | "PRIVACY" | "SECURITY";
export type LookupTableName =
  | "roles"
  | "journeyStages"
  | "groupRoles"
  | "reviewStatuses"
  | "attendanceStatuses";

export interface SystemConfigItem {
  id: string;
  key: string;
  category: ConfigCategory;
  label: string;
  description: string;
  value: string | number | boolean;
  valueType: "NUMBER" | "BOOLEAN" | "STRING" | "SELECT";
  options: string[];
  updatedBy: string | null;
  updatedAt: string;
}

export interface LookupItem {
  id: number;
  code: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export type LookupsMap = Record<LookupTableName, LookupItem[]>;

const OPTION_LABELS: Record<string, string> = {
  PRIVATE: "Private to the brother",
  PARTNER_ONLY: "Shared with accountability partner",
  LEADER_DISCLOSED: "Shared with group leader",
  CIRCLE_SHARED: "Shared with the whole circle",
  OPEN_SIGNUP: "Open to new brothers",
  LEADER_APPROVAL: "Leader approves first",
  INVITE_ONLY: "By invitation only",
};

export function formatConfigValue(value: string | number | boolean, valueType: string): string {
  if (valueType === "BOOLEAN") {
    return value ? "On" : "Off";
  }
  const str = String(value ?? "");
  if (str === "") return "Not set";
  return OPTION_LABELS[str] ?? str;
}

export function CategoryConfigEditor({
  category,
  sectionTitle,
  sectionDescription,
}: {
  category: ConfigCategory;
  sectionTitle: string;
  sectionDescription: string;
}) {
  const { currentUser, isAdmin } = useAuthStore();
  const [configs, setConfigs] = useState<SystemConfigItem[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string | number | boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadConfigurations = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/configurations");
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Could not load these settings." });
        return;
      }
      const filtered = (data.configurations as SystemConfigItem[]).filter(
        (c) => c.category === category
      );
      setConfigs(filtered);
      const initial: Record<string, string | number | boolean> = {};
      for (const cfg of filtered) {
        initial[cfg.key] = cfg.value;
      }
      setDraftValues(initial);
    } catch {
      setBanner({ type: "error", text: "Unable to reach the server. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin()) {
      loadConfigurations();
    } else {
      setLoading(false);
    }
  }, [currentUser, category]);

  const dirtyKeys = useMemo(
    () => configs.filter((c) => draftValues[c.key] !== c.value).map((c) => c.key),
    [configs, draftValues]
  );

  const growthWeightSum = useMemo(() => {
    if (category !== "GROWTH") return 100;
    const keys = [
      "growth.weight.prayer",
      "growth.weight.bible",
      "growth.weight.attendance",
      "growth.weight.serving",
      "growth.weight.accountability",
    ];
    return keys.reduce((sum, key) => sum + Number(draftValues[key] ?? 0), 0);
  }, [category, draftValues]);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const handleSave = async () => {
    if (dirtyKeys.length === 0) return;

    if (category === "GROWTH" && growthWeightSum !== 100) {
      showBanner(
        "error",
        `The five growth areas currently add up to ${growthWeightSum}%. Please adjust them so they total 100%.`
      );
      return;
    }

    try {
      setSaving(true);
      const updates = dirtyKeys.map((key) => ({
        key,
        value: draftValues[key],
      }));

      const res = await fetch("/api/admin/configurations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not save your changes.");
        return;
      }
      const filtered = (data.configurations as SystemConfigItem[]).filter(
        (c) => c.category === category
      );
      setConfigs(filtered);
      showBanner("success", `Saved ${updates.length} change${updates.length > 1 ? "s" : ""}.`);
    } catch {
      showBanner("error", "Unable to save right now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin()) {
    return (
      <div className="card stack" style={{ padding: 28, maxWidth: 520 }}>
        <div className="row" style={{ gap: 10 }}>
          <Lock size={20} style={{ color: "var(--gold)" }} />
          <h2 className="heading-md" style={{ margin: 0 }}>Admin Access Required</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Only brotherhood administrators can change these settings.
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
    <div className="section-flat stack" style={{ gap: 18 }}>
      <div
        className="space-between"
        style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, flexWrap: "wrap", gap: 10 }}
      >
        <div>
          <h2 className="heading-md" style={{ margin: 0 }}>{sectionTitle}</h2>
          <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
            {sectionDescription}
          </p>
        </div>
        <button
          type="button"
          onClick={loadConfigurations}
          className="button-secondary"
          style={{ fontSize: "0.82rem", padding: "7px 14px" }}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? "spin" : ""} style={{ marginRight: 6 }} />
          Refresh
        </button>
      </div>

      {banner && (
        <div
          className="row"
          style={{
            background: banner.type === "success" ? "rgba(31, 122, 104, 0.12)" : "rgba(197, 48, 48, 0.12)",
            border: `1px solid ${banner.type === "success" ? "var(--accent)" : "#c53030"}`,
            color: banner.type === "success" ? "var(--accent)" : "#c53030",
            padding: "12px 18px",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: "0.88rem",
            gap: 10,
          }}
        >
          {banner.type === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{banner.text}</span>
        </div>
      )}

      {category === "GROWTH" && !loading && (
        <div
          className="space-between"
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: growthWeightSum === 100 ? "rgba(31, 122, 104, 0.08)" : "rgba(197, 48, 48, 0.08)",
            border: `1px solid ${growthWeightSum === 100 ? "var(--accent)" : "#c53030"}`,
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>
            Five growth areas total: <strong>{growthWeightSum}%</strong> (must equal 100%)
          </span>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            Prayer + Bible + Gatherings + Serving + Accountability
          </span>
        </div>
      )}

      {loading ? (
        <p className="muted">Loading settings...</p>
      ) : (
        <div className="grid-2" style={{ gap: 14 }}>
          {configs.map((cfg) => {
            const val = draftValues[cfg.key] ?? cfg.value;
            const isDirty = val !== cfg.value;
            return (
              <SubCard
                key={cfg.key}
                style={{
                  padding: 16,
                  border: isDirty ? "1px solid var(--gold)" : undefined,
                }}
              >
                <div className="space-between" style={{ gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>{cfg.label}</span>
                  {isDirty && (
                    <span
                      className="pill"
                      style={{
                        fontSize: "0.72rem",
                        background: "var(--gold)",
                        color: "#000",
                        padding: "2px 10px",
                        minHeight: 22,
                      }}
                    >
                      Unsaved
                    </span>
                  )}
                </div>
                <p className="muted" style={{ margin: "4px 0 12px", fontSize: "0.84rem", lineHeight: 1.5 }}>
                  {cfg.description}
                </p>

                {cfg.valueType === "BOOLEAN" ? (
                  <label className="row" style={{ gap: 10, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) =>
                        setDraftValues((prev) => ({ ...prev, [cfg.key]: e.target.checked }))
                      }
                      style={{ width: 18, height: 18, accentColor: "var(--gold)" }}
                    />
                    <span style={{ fontWeight: 600, fontSize: "0.86rem" }}>
                      {Boolean(val) ? "Enabled" : "Disabled"}
                    </span>
                  </label>
                ) : cfg.valueType === "SELECT" ? (
                  <select
                    value={String(val)}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                    }
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    {cfg.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {OPTION_LABELS[opt] ?? opt}
                      </option>
                    ))}
                  </select>
                ) : cfg.valueType === "NUMBER" ? (
                  <input
                    type="number"
                    value={Number(val)}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [cfg.key]: Number(e.target.value) }))
                    }
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  />
                ) : (
                  <input
                    type="text"
                    value={String(val)}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [cfg.key]: e.target.value }))
                    }
                    style={{
                      width: "100%",
                      padding: "9px 12px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  />
                )}
              </SubCard>
            );
          })}
        </div>
      )}

      <div className="space-between" style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <span className="muted" style={{ fontSize: "0.84rem" }}>
          {dirtyKeys.length > 0
            ? `${dirtyKeys.length} unsaved change${dirtyKeys.length > 1 ? "s" : ""}`
            : "All settings are up to date"}
        </span>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || dirtyKeys.length === 0}
          className="button"
          style={{
            background: dirtyKeys.length > 0 ? "var(--gold)" : undefined,
            color: dirtyKeys.length > 0 ? "#000" : undefined,
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Save size={15} />
          <span>{saving ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>
    </div>
  );
}

const LOOKUP_META: { table: LookupTableName; title: string; description: string }[] = [
  { table: "roles", title: "Member Roles", description: "Roles assigned to brothers across the fellowship." },
  { table: "journeyStages", title: "Growth Steps", description: "Milestones a brother walks through from first visit to full engagement." },
  { table: "groupRoles", title: "Circle Roles", description: "Responsibilities within a small group circle." },
  { table: "reviewStatuses", title: "Level Review Outcomes", description: "Outcomes when a leader reviews a brother for the next level." },
  { table: "attendanceStatuses", title: "Attendance Marks", description: "Options used when marking gathering attendance." },
];

export function BrotherhoodListsEditor() {
  const { currentUser, isAdmin } = useAuthStore();
  const [lookups, setLookups] = useState<LookupsMap | null>(null);
  const [selectedLookup, setSelectedLookup] = useState<LookupTableName>("journeyStages");
  const [newLabel, setNewLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadLookups = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/configurations");
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error || "Could not load brotherhood lists." });
        return;
      }
      setLookups(data.lookups);
    } catch {
      setBanner({ type: "error", text: "Unable to reach the server." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin()) {
      loadLookups();
    } else {
      setLoading(false);
    }
  }, [currentUser]);

  const showBanner = (type: "success" | "error", text: string) => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const handleUpdate = async (item: LookupItem) => {
    try {
      setSaving(true);
      const res = await fetch("/api/admin/configurations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lookup: {
            table: selectedLookup,
            id: item.id,
            label: item.label,
            sortOrder: Number(item.sortOrder),
            isActive: item.isActive,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not update item.");
        return;
      }
      setLookups(data.lookups);
      showBanner("success", `Saved "${item.label}".`);
    } catch {
      showBanner("error", "Unable to save right now.");
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    try {
      setSaving(true);
      const res = await fetch("/api/admin/configurations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          table: selectedLookup,
          label: newLabel.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showBanner("error", data.error || "Could not add item.");
        return;
      }
      setLookups(data.lookups);
      setNewLabel("");
      showBanner("success", `Added "${newLabel.trim()}".`);
    } catch {
      showBanner("error", "Unable to add item right now.");
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin()) {
    return (
      <div className="card stack" style={{ padding: 28, maxWidth: 520 }}>
        <div className="row" style={{ gap: 10 }}>
          <Lock size={20} style={{ color: "var(--gold)" }} />
          <h2 className="heading-md" style={{ margin: 0 }}>Admin Access Required</h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Only brotherhood administrators can edit these lists.
        </p>
      </div>
    );
  }

  const activeMeta = LOOKUP_META.find((m) => m.table === selectedLookup)!;

  return (
    <div className="section-flat stack" style={{ gap: 18 }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {LOOKUP_META.map((meta) => {
          const active = selectedLookup === meta.table;
          return (
            <button
              key={meta.table}
              type="button"
              onClick={() => setSelectedLookup(meta.table)}
              className={active ? "button" : "button-secondary"}
              style={{
                padding: "7px 14px",
                fontSize: "0.84rem",
                background: active ? "var(--gold)" : undefined,
                color: active ? "#000" : undefined,
                fontWeight: active ? 700 : 600,
              }}
            >
              {meta.title}
            </button>
          );
        })}
      </div>

      {banner && (
        <div
          className="row"
          style={{
            background: banner.type === "success" ? "rgba(31, 122, 104, 0.12)" : "rgba(197, 48, 48, 0.12)",
            border: `1px solid ${banner.type === "success" ? "var(--accent)" : "#c53030"}`,
            color: banner.type === "success" ? "var(--accent)" : "#c53030",
            padding: "12px 18px",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: "0.88rem",
            gap: 10,
          }}
        >
          {banner.type === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{banner.text}</span>
        </div>
      )}

      <div>
        <h2 className="heading-md" style={{ margin: 0 }}>{activeMeta.title}</h2>
        <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.86rem" }}>
          {activeMeta.description}
        </p>
      </div>

      {loading || !lookups ? (
        <p className="muted">Loading list...</p>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {lookups[selectedLookup].map((item) => (
            <SubCard
              key={item.id}
              style={{
                padding: "12px 16px",
                display: "grid",
                gridTemplateColumns: "1fr 90px 100px 84px",
                gap: 12,
                alignItems: "center",
              }}
            >
              <input
                type="text"
                value={item.label}
                aria-label="Display name"
                onChange={(e) => {
                  const val = e.target.value;
                  setLookups((prev) =>
                    prev
                      ? {
                          ...prev,
                          [selectedLookup]: prev[selectedLookup].map((x) =>
                            x.id === item.id ? { ...x, label: val } : x
                          ),
                        }
                      : prev
                  );
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              />
              <input
                type="number"
                value={item.sortOrder}
                aria-label="Order"
                title="Display order"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setLookups((prev) =>
                    prev
                      ? {
                          ...prev,
                          [selectedLookup]: prev[selectedLookup].map((x) =>
                            x.id === item.id ? { ...x, sortOrder: val } : x
                          ),
                        }
                      : prev
                  );
                }}
                style={{
                  padding: "7px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              />
              <label className="row" style={{ gap: 6, cursor: "pointer", fontSize: "0.84rem" }}>
                <input
                  type="checkbox"
                  checked={item.isActive}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setLookups((prev) =>
                      prev
                        ? {
                            ...prev,
                            [selectedLookup]: prev[selectedLookup].map((x) =>
                              x.id === item.id ? { ...x, isActive: checked } : x
                            ),
                          }
                        : prev
                    );
                  }}
                />
                <span>{item.isActive ? "Active" : "Hidden"}</span>
              </label>
              <button
                type="button"
                onClick={() => handleUpdate(item)}
                className="button-secondary"
                style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                disabled={saving}
              >
                Save
              </button>
            </SubCard>
          ))}

          <form
            onSubmit={handleAdd}
            className="row"
            style={{
              gap: 10,
              marginTop: 8,
              padding: 14,
              borderRadius: 12,
              border: "1px dashed var(--border-strong)",
              background: "var(--surface-muted)",
            }}
          >
            <Plus size={16} style={{ color: "var(--gold)", flexShrink: 0 }} />
            <input
              type="text"
              required
              placeholder={`Add a new item to ${activeMeta.title.toLowerCase()}...`}
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--surface)",
              }}
            />
            <button
              type="submit"
              className="button"
              disabled={saving || !newLabel.trim()}
              style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
            >
              Add Item
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
