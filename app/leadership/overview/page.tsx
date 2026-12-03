"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Users,
  CheckCircle2,
  AlertTriangle,
  PhoneCall,
  UserPlus,
  RefreshCw,
  Sparkles,
  X,
  Calendar,
  Mail,
  MapPin,
  Shield,
  Layers,
  SlidersHorizontal,
  ArrowRight,
  Pencil,
} from "lucide-react";
import { MetricCard, SubCard } from "@/components/cards";
import { useAuthStore } from "@/src/stores/auth-store";
import { formatConfigValue, type SystemConfigItem } from "@/src/components/leadership/config-editor";

const CATEGORY_ROUTE: Record<string, { href: string; area: string }> = {
  GROWTH: { href: "/leadership/configurations/growth", area: "Growth & Follow-Up" },
  DISCIPLESHIP: { href: "/leadership/configurations/rhythm", area: "Weekly Rhythm" },
  PRIVACY: { href: "/leadership/configurations/care", area: "Care & Trust" },
  SECURITY: { href: "/leadership/configurations/portal", area: "Joining & Portal" },
};

interface BrotherRecord {
  id: string;
  email: string;
  name: string;
  firstName: string;
  role: string;
  roleId?: number;
  roleLabel?: string;
  levelNumber: number;
  levelTitle: string;
  journeyStageId?: number;
  journeyStageLabel?: string;
  groupId?: string | null;
  groupName: string;
  partnerId?: string | null;
  partnerName?: string | null;
  church?: string;
  occupation?: string;
  phone?: string;
  city?: string;
  consistencyScore: number;
  createdAt: string;
}

interface EditMemberPayload {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  city: string;
  church: string;
  occupation: string;
  roleId: number;
  levelNumber: number;
  journeyStageId: number;
  groupId: string | null;
  partnerId: string | null;
  newPassword: string;
}

interface EditMemberOptions {
  roles: { id: number; code: string; label: string }[];
  levels: { levelNumber: number; title: string }[];
  journeyStages: { id: number; label: string }[];
  groups: { id: string; name: string }[];
  partners: { id: string; name: string }[];
}

interface FollowUpBrother {
  id: string;
  name: string;
  circle: string;
  flag: string;
  submitted: string;
  consistency: string;
  phone: string | null;
}

interface SafetyReportRow {
  id: string;
  reporterName: string;
  reportedName: string | null;
  contextType: string;
  details: string;
  status: string;
  resolutionNotes: string;
  createdAt: string;
}

export default function LeadershipOverviewPage() {
  const { currentUser } = useAuthStore();
  const [members, setMembers] = useState<BrotherRecord[]>([]);
  const [configItems, setConfigItems] = useState<SystemConfigItem[]>([]);
  const [followUpBrothers, setFollowUpBrothers] = useState<FollowUpBrother[]>([]);
  const [safetyReports, setSafetyReports] = useState<SafetyReportRow[]>([]);
  const [flagThreshold, setFlagThreshold] = useState(65);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [calledSet, setCalledSet] = useState<Record<string, boolean>>({});

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "bic2026Pass" + Math.floor(1000 + Math.random() * 9000),
    role: "MEMBER",
    levelNumber: 1,
    phone: "",
    city: "Harare",
    church: "Brothers In Christ",
    occupation: "Brother",
  });

  // Edit Brother Modal State (ADMIN only)
  const [editingMember, setEditingMember] = useState<EditMemberPayload | null>(null);
  const [editOptions, setEditOptions] = useState<EditMemberOptions | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const openEditModal = async (memberId: string) => {
    setEditError(null);
    setEditLoading(true);
    setEditingMember({
      id: memberId,
      email: "",
      fullName: "",
      phone: "",
      city: "",
      church: "",
      occupation: "",
      roleId: 10,
      levelNumber: 1,
      journeyStageId: 10,
      groupId: null,
      partnerId: null,
      newPassword: "",
    });

    try {
      const res = await fetch(`/api/members/${memberId}`);
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Could not load brother details.");
        return;
      }
      setEditingMember({ ...data.member, newPassword: "" });
      setEditOptions(data.options);
    } catch {
      setEditError("Network error while loading brother details.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleUpdateBrother = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setEditError(null);
    setEditSubmitting(true);

    try {
      const res = await fetch(`/api/members/${editingMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: editingMember.fullName,
          email: editingMember.email,
          phone: editingMember.phone || null,
          city: editingMember.city || null,
          church: editingMember.church || null,
          occupation: editingMember.occupation || null,
          roleId: Number(editingMember.roleId),
          levelNumber: Number(editingMember.levelNumber),
          journeyStageId: Number(editingMember.journeyStageId),
          groupId: editingMember.groupId || null,
          partnerId: editingMember.partnerId || null,
          newPassword: editingMember.newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Could not save changes.");
        return;
      }

      const savedName = editingMember.fullName;
      setEditingMember(null);
      setActionSuccess(`Updated ${savedName}.`);
      setTimeout(() => setActionSuccess(null), 4000);
      fetchMembers();
    } catch {
      setEditError("Network error while saving changes.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/members");
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }
    } catch (err) {
      console.error("Failed to fetch members:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchOversight = async () => {
    try {
      const res = await fetch("/api/leadership/overview");
      if (res.ok) {
        const data = await res.json();
        setFollowUpBrothers(data.followUpBrothers ?? []);
        setSafetyReports(data.abuseReports ?? []);
        if (typeof data.flagThreshold === "number") {
          setFlagThreshold(data.flagThreshold);
        }
      }
    } catch {
      // Ignore transient oversight load error
    }
  };

  useEffect(() => {
    fetchMembers();
    fetchOversight();
  }, []);

  useEffect(() => {
    if (currentUser?.role !== "ADMIN") return;
    fetch("/api/admin/configurations")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.configurations) {
          setConfigItems(data.configurations);
        }
      })
      .catch(() => {});
  }, [currentUser?.role]);

  const handleCreateBrother = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        setModalError(data.error || "Failed to create brother.");
        setIsSubmitting(false);
        return;
      }

      // Success: Close modal, reset form, refresh list
      setIsModalOpen(false);
      setFormData({
        fullName: "",
        email: "",
        password: "bic2026Pass" + Math.floor(1000 + Math.random() * 9000),
        role: "MEMBER",
        levelNumber: 1,
        phone: "",
        city: "Harare",
        church: "Brothers In Christ",
        occupation: "Brother",
      });
      setActionSuccess(`Brother ${data.name || formData.fullName} added successfully.`);
      setTimeout(() => setActionSuccess(null), 4000);
      fetchMembers();
    } catch {
      setModalError("Network error while creating brother.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleCalled = (id: string) => {
    setCalledSet((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Derived metrics
  const totalBrothers = members.length;
  const leadersCount = members.filter((m) => m.role !== "MEMBER").length;
  const newBelieversCount = members.filter((m) => m.levelNumber === 1).length;
  const avgConsistency = totalBrothers > 0
    ? Math.round(members.reduce((acc, m) => acc + (m.consistencyScore || 100), 0) / totalBrothers)
    : 100;

  const handleResolveReport = async (id: string, status: "UNDER_REVIEW" | "RESOLVED" | "DISMISSED") => {
    const res = await fetch("/api/abuse-reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setSafetyReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      setActionSuccess("Safety report updated.");
      setTimeout(() => setActionSuccess(null), 3500);
    }
  };

  return (
    <div className="stack" style={{ gap: 28 }}>
      {/* Action Notification Banner */}
      {actionSuccess && (
        <div
          className="row"
          style={{
            background: "rgba(31, 122, 104, 0.12)",
            border: "1px solid var(--accent)",
            color: "var(--accent)",
            padding: "12px 18px",
            borderRadius: 14,
            fontWeight: 700,
            fontSize: "0.9rem",
            gap: 10,
          }}
        >
          <CheckCircle2 size={18} />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 1. Real Database Overview Metrics                                  */}
      {/* ------------------------------------------------------------------ */}
      <div className="grid-4">
        <MetricCard
          label="Registered Brothers"
          value={loading ? "..." : totalBrothers}
          icon={<Users size={18} />}
          detail="Active accounts"
          tone="healthy"
        />
        <MetricCard
          label="Leaders & Admins"
          value={loading ? "..." : leadersCount}
          icon={<Shield size={18} />}
          detail="Shepherding brotherhood"
          tone="steady"
        />
        <MetricCard
          label="New Believers"
          value={loading ? "..." : newBelieversCount}
          icon={<Layers size={18} />}
          detail="Level 1 formation stage"
          tone="steady"
        />
        <MetricCard
          label="Avg Consistency"
          value={loading ? "..." : `${avgConsistency}%`}
          icon={<Sparkles size={18} />}
          detail="Discipline rhythm"
          tone="healthy"
        />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 2. Registered Brothers Directory (Live Database Roster)             */}
      {/* ------------------------------------------------------------------ */}
      <div className="section-flat stack">
        <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, flexWrap: "wrap", gap: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <Users size={20} style={{ color: "var(--gold)" }} />
            <div>
              <h2 className="heading-md" style={{ margin: 0, fontSize: "1.15rem" }}>
                Brotherhood Directory ({members.length})
              </h2>
              <span className="muted" style={{ fontSize: "0.78rem" }}>
                All registered brothers in the fellowship
              </span>
            </div>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <button
              type="button"
              onClick={fetchMembers}
              className="button-secondary"
              style={{ fontSize: "0.8rem", padding: "6px 12px" }}
              title="Refresh roster from database"
            >
              <RefreshCw size={14} className={loading ? "spin" : ""} style={{ marginRight: 6 }} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="button"
              style={{
                fontSize: "0.82rem",
                padding: "8px 16px",
                background: "var(--gold)",
                color: "#000",
                fontWeight: 800,
              }}
            >
              <UserPlus size={15} style={{ marginRight: 6 }} />
              <span>+ Add Brother</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: "32px 0", textAlign: "center" }} className="muted">
            Loading brotherhood records from PostgreSQL...
          </div>
        ) : members.length === 0 ? (
          <div style={{ padding: "32px 16px", textAlign: "center" }} className="card stack-sm">
            <strong>No Registered Brothers Found</strong>
            <p className="muted" style={{ margin: 0, fontSize: "0.88rem" }}>
              The database has no registered brothers. Click <strong>"+ Add Brother"</strong> above to provision an account, or share the registration link.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border)" }}>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Brother</th>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Role</th>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Formation Level</th>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Circle / Church</th>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Score</th>
                  <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700 }}>Joined</th>
                  {currentUser?.role === "ADMIN" && (
                    <th style={{ padding: "10px 12px", color: "var(--muted)", fontWeight: 700, textAlign: "right" }}>Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const roleBadgeColor =
                    m.role === "ADMIN"
                      ? "var(--gold)"
                      : m.role.includes("LEADER")
                        ? "var(--accent)"
                        : "var(--muted)";

                  const formattedDate = new Date(m.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <tr key={m.id} style={{ borderBottom: "1px solid rgba(119, 132, 154, 0.15)" }}>
                      <td style={{ padding: "12px" }}>
                        <div className="row" style={{ gap: 10 }}>
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: "50%",
                              background: "rgba(182, 139, 53, 0.15)",
                              color: "var(--gold)",
                              fontWeight: 800,
                              fontSize: "0.85rem",
                              display: "grid",
                              placeItems: "center",
                              flexShrink: 0,
                            }}
                          >
                            {m.firstName?.[0] || m.name?.[0] || "B"}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: "var(--foreground)" }}>{m.name}</div>
                            <div className="muted" style={{ fontSize: "0.75rem" }}>{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span
                          className="pill"
                          style={{
                            fontSize: "0.68rem",
                            padding: "2px 8px",
                            minHeight: 22,
                            borderColor: roleBadgeColor,
                            color: roleBadgeColor,
                            fontWeight: 700,
                          }}
                        >
                          {m.roleLabel || m.role.replace("_", " ")}
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div style={{ fontWeight: 600 }}>{m.levelTitle}</div>
                        <span className="muted" style={{ fontSize: "0.74rem" }}>Stage {m.levelNumber}</span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div>{m.groupName || "Unassigned"}</div>
                        <span className="muted" style={{ fontSize: "0.74rem" }}>
                          {[m.church, m.city].filter(Boolean).join(" · ") || "No church listed"}
                        </span>
                      </td>
                      <td style={{ padding: "12px", fontWeight: 700, color: "var(--accent)" }}>
                        {m.consistencyScore}%
                      </td>
                      <td style={{ padding: "12px", color: "var(--muted)", fontSize: "0.78rem" }}>
                        {formattedDate}
                      </td>
                      {currentUser?.role === "ADMIN" && (
                        <td style={{ padding: "12px", textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => openEditModal(m.id)}
                            className="button-secondary"
                            style={{
                              padding: "5px 12px",
                              minHeight: 30,
                              fontSize: "0.78rem",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <Pencil size={13} strokeWidth={1.75} />
                            <span>Edit</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* 3. Brothers Needing Pastoral Follow-Up                             */}
      {/* ------------------------------------------------------------------ */}
      <div className="section-flat stack">
        <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
          <div className="row" style={{ gap: 8 }}>
            <AlertTriangle size={20} style={{ color: "var(--gold)" }} />
            <h2 className="heading-md" style={{ margin: 0, fontSize: "1.1rem" }}>
              Brothers Requesting Prayer / Pastoral Care ({followUpBrothers.length})
            </h2>
          </div>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            Alert threshold: below {flagThreshold}% or flagged check-in
          </span>
        </div>

        {followUpBrothers.length === 0 ? (
          <SubCard style={{ padding: 16 }}>
            <span className="muted" style={{ fontSize: "0.86rem" }}>
              No brothers are currently flagged for follow-up. All active members are above {flagThreshold}% consistency with no open check-in flags.
            </span>
          </SubCard>
        ) : (
          <div className="stack-sm" style={{ gap: 12 }}>
            {followUpBrothers.map((brother) => (
              <SubCard
                key={brother.id}
                style={{
                  padding: 16,
                  border: "1px solid rgba(197, 48, 48, 0.25)",
                }}
              >
                <div className="space-between" style={{ flexWrap: "wrap", gap: 12 }}>
                  <div className="stack-sm" style={{ gap: 2 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <strong>{brother.name}</strong>
                      <span className="pill" style={{ fontSize: "0.7rem", padding: "2px 8px", minHeight: 22 }}>
                        {brother.circle}
                      </span>
                    </div>
                    <p style={{ margin: "2px 0 0", fontSize: "0.88rem", color: "#c53030", fontWeight: 700 }}>
                      {brother.flag}
                    </p>
                    <span className="muted" style={{ fontSize: "0.75rem" }}>
                      {brother.submitted} · {brother.consistency}
                    </span>
                  </div>

                  <div className="row" style={{ gap: 8 }}>
                    {brother.phone && (
                      <a
                        href={`tel:${brother.phone}`}
                        className="button-secondary"
                        style={{ fontSize: "0.78rem", padding: "6px 14px" }}
                      >
                        <PhoneCall size={14} style={{ marginRight: 6, color: "var(--gold)" }} />
                        <span>Call Brother</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleCalled(brother.id)}
                      className="button"
                      style={{
                        fontSize: "0.78rem",
                        padding: "6px 16px",
                        background: calledSet[brother.id] ? "var(--accent)" : "var(--gold)",
                        color: calledSet[brother.id] ? "#fff" : "#000",
                        fontWeight: 800,
                      }}
                    >
                      {calledSet[brother.id] ? "Contacted" : "Mark Contacted"}
                    </button>
                  </div>
                </div>
              </SubCard>
            ))}
          </div>
        )}
      </div>

      {/* Safety & Concern Reports Queue */}
      {safetyReports.length > 0 && (
        <div className="section-flat stack" style={{ gap: 12 }}>
          <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
            <h2 className="heading-md" style={{ margin: 0, fontSize: "1.1rem" }}>
              Safety & Concern Reports ({safetyReports.length})
            </h2>
          </div>
          <div className="stack-sm" style={{ gap: 10 }}>
            {safetyReports.map((report) => (
              <SubCard key={report.id} style={{ padding: 14 }}>
                <div className="space-between" style={{ flexWrap: "wrap", gap: 10 }}>
                  <div className="stack-sm" style={{ gap: 2 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <strong>Reported by {report.reporterName}</strong>
                      <span className="pill" style={{ fontSize: "0.72rem", padding: "2px 8px", minHeight: 22 }}>
                        {report.status}
                      </span>
                    </div>
                    <p style={{ margin: "2px 0 0", fontSize: "0.86rem" }}>{report.details}</p>
                  </div>
                  {report.status !== "RESOLVED" && (
                    <div className="row" style={{ gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(report.id, "RESOLVED")}
                        className="button-secondary"
                        style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                      >
                        Mark Resolved
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(report.id, "DISMISSED")}
                        className="button-secondary"
                        style={{ fontSize: "0.78rem", padding: "5px 12px" }}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </SubCard>
            ))}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 3B. Configurable Items List (ADMIN only)                           */}
      {/* ------------------------------------------------------------------ */}
      {currentUser?.role === "ADMIN" && (
        <div className="section-flat stack" style={{ gap: 14 }}>
          <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, flexWrap: "wrap", gap: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <SlidersHorizontal size={20} style={{ color: "var(--gold)" }} />
              <div>
                <h2 className="heading-md" style={{ margin: 0, fontSize: "1.15rem" }}>
                  What You Can Configure
                </h2>
                <span className="muted" style={{ fontSize: "0.82rem" }}>
                  Settings that shape how the fellowship runs — select any item to adjust it
                </span>
              </div>
            </div>

            <Link
              href="/leadership/configurations"
              className="button"
              style={{
                fontSize: "0.82rem",
                padding: "8px 16px",
                background: "var(--gold)",
                color: "#000",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>All Settings</span>
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="stack" style={{ gap: 8 }}>
            {configItems.map((item) => {
              const target = CATEGORY_ROUTE[item.category] ?? {
                href: "/leadership/configurations",
                area: "System Configs",
              };
              return (
                <Link
                  key={item.key}
                  href={target.href}
                  className="sub-card space-between"
                  style={{
                    padding: "12px 16px",
                    gap: 12,
                    flexWrap: "wrap",
                    textDecoration: "none",
                  }}
                >
                  <div className="stack-sm" style={{ gap: 2, minWidth: 220, flex: 1 }}>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "0.92rem" }}>{item.label}</strong>
                      <span className="muted" style={{ fontSize: "0.78rem" }}>
                        · {target.area}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: "0.8rem" }}>
                      {item.description}
                    </span>
                  </div>

                  <div className="row" style={{ gap: 12 }}>
                    <span
                      className="pill"
                      style={{
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        padding: "3px 10px",
                        minHeight: 24,
                      }}
                    >
                      {formatConfigValue(item.value, item.valueType)}
                    </span>
                    <span style={{ color: "var(--gold)", fontWeight: 700, fontSize: "0.82rem" }}>
                      Adjust →
                    </span>
                  </div>
                </Link>
              );
            })}

            <Link
              href="/leadership/configurations/lists"
              className="sub-card space-between"
              style={{
                padding: "12px 16px",
                gap: 12,
                flexWrap: "wrap",
                textDecoration: "none",
              }}
            >
              <div className="stack-sm" style={{ gap: 2, minWidth: 220, flex: 1 }}>
                <div className="row" style={{ gap: 8 }}>
                  <strong style={{ fontSize: "0.92rem" }}>Brotherhood Lists</strong>
                  <span className="muted" style={{ fontSize: "0.78rem" }}>· Lists & Labels</span>
                </div>
                <span className="muted" style={{ fontSize: "0.8rem" }}>
                  Edit the options for Member Roles, Growth Steps, Circle Roles, Review Outcomes, and Attendance Marks.
                </span>
              </div>
              <span style={{ color: "var(--gold)", fontWeight: 700, fontSize: "0.82rem" }}>
                Manage Lists →
              </span>
            </Link>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 4. Modal: Add / Provision New Brother                              */}
      {/* ------------------------------------------------------------------ */}
      {isModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10, 16, 26, 0.65)",
            backdropFilter: "blur(6px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 9999,
          }}
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="card stack"
            style={{
              maxWidth: 540,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--surface)",
              boxShadow: "0 20px 45px rgba(0,0,0,0.3)",
              padding: 24,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
              <div className="row" style={{ gap: 8 }}>
                <UserPlus size={20} style={{ color: "var(--gold)" }} />
                <h3 className="heading-md" style={{ margin: 0 }}>Provision New Brother</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {modalError && (
              <div
                style={{
                  background: "rgba(197, 48, 48, 0.1)",
                  border: "1px solid rgba(197, 48, 48, 0.3)",
                  color: "#c53030",
                  padding: "10px 14px",
                  borderRadius: 10,
                  fontSize: "0.85rem",
                }}
              >
                {modalError}
              </div>
            )}

            <form className="stack" onSubmit={handleCreateBrother} style={{ gap: 14 }}>
              <label className="field">
                <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Full Name *</span>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tendai Mupfumi"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Email Address *</span>
                <input
                  type="email"
                  required
                  placeholder="tendai@bic.app"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </label>

              <label className="field">
                <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Temporary Password</span>
                <input
                  type="text"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <span className="muted" style={{ fontSize: "0.74rem" }}>
                  Brother can change this later from their profile.
                </span>
              </label>

              <div className="grid-2" style={{ gap: 12 }}>
                <label className="field">
                  <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Role</span>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "10px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="GROUP_LEADER">Group Leader</option>
                    <option value="LEVEL_LEADER">Level Leader</option>
                    <option value="ADMIN">Super Admin</option>
                  </select>
                </label>

                <label className="field">
                  <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Formation Level</span>
                  <select
                    value={formData.levelNumber}
                    onChange={(e) => setFormData({ ...formData, levelNumber: Number(e.target.value) })}
                    style={{
                      width: "100%",
                      padding: "10px",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                      background: "var(--surface)",
                    }}
                  >
                    <option value={1}>Level 1: New Believers</option>
                    <option value={2}>Level 2: Disciples</option>
                    <option value={3}>Level 3: Disciplers</option>
                    <option value={4}>Level 4: Shepherds</option>
                    <option value={5}>Level 5: Leaders</option>
                  </select>
                </label>
              </div>

              <div className="grid-2" style={{ gap: 12 }}>
                <label className="field">
                  <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>Phone</span>
                  <input
                    type="tel"
                    placeholder="+263 77 000 0000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  />
                </label>

                <label className="field">
                  <span style={{ fontWeight: 700, fontSize: "0.85rem" }}>City</span>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  />
                </label>
              </div>

              <div className="space-between" style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="button-secondary"
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button"
                  disabled={isSubmitting}
                  style={{ background: "var(--gold)", color: "#000", fontWeight: 800 }}
                >
                  {isSubmitting ? "Creating..." : "Save & Provision Brother"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* 5. Modal: Edit Existing Brother (ADMIN only)                       */}
      {/* ------------------------------------------------------------------ */}
      {editingMember && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10, 16, 26, 0.65)",
            backdropFilter: "blur(6px)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 9999,
          }}
          onClick={() => setEditingMember(null)}
        >
          <div
            className="card stack"
            style={{
              maxWidth: 580,
              width: "100%",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--surface)",
              boxShadow: "0 20px 45px rgba(0,0,0,0.3)",
              padding: 24,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
              <div className="row" style={{ gap: 8 }}>
                <Pencil size={18} style={{ color: "var(--gold)" }} />
                <h3 className="heading-md" style={{ margin: 0 }}>Edit Brother</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)" }}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {editError && (
              <div
                style={{
                  background: "rgba(197, 48, 48, 0.1)",
                  border: "1px solid rgba(197, 48, 48, 0.3)",
                  color: "#c53030",
                  padding: "10px 14px",
                  borderRadius: 10,
                  fontSize: "0.85rem",
                }}
              >
                {editError}
              </div>
            )}

            {editLoading || !editOptions ? (
              <p className="muted" style={{ padding: "16px 0" }}>Loading brother details...</p>
            ) : (
              <form className="stack" onSubmit={handleUpdateBrother} style={{ gap: 14 }}>
                <div className="grid-2" style={{ gap: 12 }}>
                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Full Name</span>
                    <input
                      type="text"
                      required
                      value={editingMember.fullName}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, fullName: e.target.value })
                      }
                    />
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Email Address</span>
                    <input
                      type="email"
                      required
                      value={editingMember.email}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, email: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Role</span>
                    <select
                      value={editingMember.roleId}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, roleId: Number(e.target.value) })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                      }}
                    >
                      {editOptions.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Formation Level</span>
                    <select
                      value={editingMember.levelNumber}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, levelNumber: Number(e.target.value) })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                      }}
                    >
                      {editOptions.levels.map((l) => (
                        <option key={l.levelNumber} value={l.levelNumber}>
                          {l.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Growth Step</span>
                    <select
                      value={editingMember.journeyStageId}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          journeyStageId: Number(e.target.value),
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                      }}
                    >
                      {editOptions.journeyStages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Small Group Circle</span>
                    <select
                      value={editingMember.groupId ?? ""}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          groupId: e.target.value || null,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                      }}
                    >
                      <option value="">Unassigned</option>
                      {editOptions.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid-2" style={{ gap: 12 }}>
                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Accountability Partner</span>
                    <select
                      value={editingMember.partnerId ?? ""}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          partnerId: e.target.value || null,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "10px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                      }}
                    >
                      <option value="">None</option>
                      {editOptions.partners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Phone</span>
                    <input
                      type="tel"
                      value={editingMember.phone}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, phone: e.target.value })
                      }
                      placeholder="+263 77 000 0000"
                    />
                  </label>
                </div>

                <div className="grid-3" style={{ gap: 12 }}>
                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>City</span>
                    <input
                      type="text"
                      value={editingMember.city}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, city: e.target.value })
                      }
                    />
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Home Church</span>
                    <input
                      type="text"
                      value={editingMember.church}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, church: e.target.value })
                      }
                    />
                  </label>

                  <label className="field">
                    <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Occupation</span>
                    <input
                      type="text"
                      value={editingMember.occupation}
                      onChange={(e) =>
                        setEditingMember({ ...editingMember, occupation: e.target.value })
                      }
                    />
                  </label>
                </div>

                <label className="field">
                  <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>
                    Reset Password (optional)
                  </span>
                  <input
                    type="text"
                    value={editingMember.newPassword}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, newPassword: e.target.value })
                    }
                    placeholder="Leave blank to keep current password (min 12 chars if set)"
                  />
                </label>

                <div className="space-between" style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className="button-secondary"
                    disabled={editSubmitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button"
                    disabled={editSubmitting}
                    style={{ background: "var(--gold)", color: "#000", fontWeight: 700 }}
                  >
                    {editSubmitting ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
