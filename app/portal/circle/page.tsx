"use client";

import React, { useEffect, useState } from "react";
import {
  Clock,
  MapPin,
  Send,
  Check,
  Flag,
  AlertOctagon,
  EyeOff,
  UserPlus,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";

interface PrayerItem {
  id: string;
  author: string;
  request: string;
  prayedCount: number;
  hasPrayed: boolean;
  createdAt: string;
  isReported?: boolean;
}

interface CircleMember {
  id: string;
  name: string;
  firstName: string;
  levelNumber: number;
  role: string;
  isLeader: boolean;
}

interface GroupRecord {
  id: string;
  name: string;
  summary: string;
  leaderId: string;
  leaderName: string;
  meetingSchedule: string;
  location: string;
  membersCount: number;
  isMember: boolean;
  members: CircleMember[];
  prayers: PrayerItem[];
}

export default function MemberCirclePage() {
  const [groups, setGroups] = useState<GroupRecord[]>([]);
  const [allowSelfJoin, setAllowSelfJoin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [newPrayer, setNewPrayer] = useState("");
  const [postingPrayer, setPostingPrayer] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeReportItem, setActiveReportItem] = useState<PrayerItem | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportCategory, setReportCategory] = useState("PRAYER_REQUEST");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccessMessage, setReportSuccessMessage] = useState<string | null>(null);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/groups");
      if (res.ok) {
        const data = await res.json();
        setGroups(data.groups ?? []);
        setAllowSelfJoin(Boolean(data.allowSelfJoin));
      }
    } catch {
      setErrorMsg("Could not load your brotherhood circle.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const myCircle = groups.find((g) => g.isMember) ?? groups[0] ?? null;

  const togglePrayed = async (prayerId: string) => {
    if (!myCircle) return;
    try {
      const res = await fetch("/api/groups/prayers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prayerId, action: "toggle_pray" }),
      });
      if (res.ok) {
        const result = await res.json();
        setGroups((prev) =>
          prev.map((g) =>
            g.id === myCircle.id
              ? {
                  ...g,
                  prayers: g.prayers.map((p) =>
                    p.id === prayerId
                      ? { ...p, prayedCount: result.prayedCount, hasPrayed: result.hasPrayed }
                      : p
                  ),
                }
              : g
          )
        );
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleAddPrayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrayer.trim() || !myCircle) return;
    setPostingPrayer(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/groups/prayers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: myCircle.id,
          request: newPrayer.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not post prayer request.");
        return;
      }

      setGroups((prev) =>
        prev.map((g) =>
          g.id === myCircle.id
            ? { ...g, prayers: [data.prayer, ...g.prayers] }
            : g
        )
      );
      setNewPrayer("");
    } catch {
      setErrorMsg("Network error while posting prayer request.");
    } finally {
      setPostingPrayer(false);
    }
  };

  const handleSelfJoin = async (groupId: string) => {
    setJoiningId(groupId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "self_join", groupId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not join circle.");
        return;
      }
      await loadGroups();
    } catch {
      setErrorMsg("Network error while joining circle.");
    } finally {
      setJoiningId(null);
    }
  };

  const handleOpenReport = (item: PrayerItem) => {
    setActiveReportItem(item);
    setReportReason("");
    setReportCategory("PRAYER_REQUEST");
    setReportSuccessMessage(null);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReportItem || !reportReason.trim() || !myCircle) return;

    setReportSubmitting(true);
    try {
      const res = await fetch("/api/abuse-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contextType: reportCategory,
          details: `[Item ${activeReportItem.id} by ${activeReportItem.author}]: ${reportReason.trim()}`,
        }),
      });

      await fetch("/api/groups/prayers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prayerId: activeReportItem.id, action: "hide" }),
      });

      if (res.ok) {
        setGroups((prev) =>
          prev.map((g) =>
            g.id === myCircle.id
              ? {
                  ...g,
                  prayers: g.prayers.map((p) =>
                    p.id === activeReportItem.id ? { ...p, isReported: true } : p
                  ),
                }
              : g
          )
        );
        setReportSuccessMessage("Thank you. Your report was submitted and the content has been hidden.");
        setTimeout(() => {
          setActiveReportItem(null);
          setReportSuccessMessage(null);
        }, 1500);
      }
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <PortalShell
      title="Brotherhood Circle"
      subtitle="Your trusted circle of Christian brothers walking in accountable discipleship"
    >
      {errorMsg && (
        <div
          style={{
            marginBottom: 16,
            padding: "10px 14px",
            borderRadius: 12,
            background: "rgba(197, 48, 48, 0.1)",
            border: "1px solid rgba(197, 48, 48, 0.3)",
            color: "#c53030",
            fontSize: "0.86rem",
          }}
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p className="muted">Loading your circle...</p>
      ) : !myCircle ? (
        <div className="card stack" style={{ padding: 28 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>No Brotherhood Circles Yet</h2>
          <p className="muted" style={{ margin: 0, maxWidth: "60ch" }}>
            Small group circles are created by fellowship leadership. Once a circle is set up, you will see your brothers and prayer wall here.
          </p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 24 }}>
          {/* Full-Width Circle Header Band */}
          <section className="section-flat-dark stack" style={{ gap: 16 }}>
            <div className="space-between" style={{ flexWrap: "wrap", gap: 12 }}>
              <div>
                <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                  {myCircle.isMember ? "Your small group" : "Fellowship small group"}
                </span>
                <h2 className="heading-lg" style={{ color: "#ffffff", margin: "4px 0 0" }}>
                  {myCircle.name}
                </h2>
              </div>

              {!myCircle.isMember && allowSelfJoin ? (
                <button
                  type="button"
                  onClick={() => handleSelfJoin(myCircle.id)}
                  disabled={joiningId === myCircle.id}
                  className="button"
                  style={{ background: "var(--gold)", color: "#000", fontWeight: 600 }}
                >
                  <UserPlus size={15} strokeWidth={1.75} style={{ marginRight: 6 }} />
                  <span>{joiningId === myCircle.id ? "Joining..." : "Join this Circle"}</span>
                </button>
              ) : (
                <span className="pill pill-dark" style={{ color: "var(--gold)", borderColor: "rgba(182, 139, 53, 0.35)" }}>
                  Led by {myCircle.leaderName}
                </span>
              )}
            </div>

            <p style={{ color: "rgba(255,255,255,0.82)", margin: 0, fontSize: "0.94rem", lineHeight: 1.6, maxWidth: "68ch" }}>
              {myCircle.summary}
            </p>

            <div className="row" style={{ gap: 20, flexWrap: "wrap", paddingTop: 4 }}>
              <div className="row" style={{ gap: 8, color: "#fff", fontSize: "0.88rem" }}>
                <Clock size={16} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                <span>{myCircle.meetingSchedule}</span>
              </div>
              <div className="row" style={{ gap: 8, color: "#fff", fontSize: "0.88rem" }}>
                <MapPin size={16} strokeWidth={1.75} style={{ color: "var(--gold)" }} />
                <span>{myCircle.location}</span>
              </div>
            </div>
          </section>

          {/* Prayer Wall + Roster */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
              gap: 24,
              alignItems: "start",
            }}
          >
            {/* Main Column: Prayer Wall */}
            <section className="section-flat stack" style={{ gap: 16 }}>
              <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
                <h3 className="heading-md" style={{ margin: 0 }}>Circle Prayer Wall</h3>
                <p className="muted" style={{ fontSize: "0.84rem", margin: "4px 0 0" }}>
                  Bear one another&apos;s burdens, and so fulfill the law of Christ. — Galatians 6:2
                </p>
              </div>

              <form onSubmit={handleAddPrayer} className="field">
                <div className="row" style={{ gap: 12 }}>
                  <input
                    type="text"
                    value={newPrayer}
                    onChange={(e) => setNewPrayer(e.target.value)}
                    placeholder="Share a prayer need with your circle..."
                    style={{ flex: 1 }}
                  />
                  <button
                    type="submit"
                    disabled={postingPrayer || !newPrayer.trim()}
                    className="button"
                    style={{ background: "var(--gold)", color: "#000", fontWeight: 600 }}
                  >
                    <Send size={14} strokeWidth={1.75} style={{ marginRight: 6 }} />
                    <span>{postingPrayer ? "Posting..." : "Post"}</span>
                  </button>
                </div>
              </form>

              {myCircle.prayers.length === 0 ? (
                <p className="muted" style={{ fontSize: "0.86rem" }}>
                  No prayer requests posted yet. Share the first one above.
                </p>
              ) : (
                <div className="stack-sm" style={{ gap: 12 }}>
                  {myCircle.prayers.map((item) => {
                    if (item.isReported) {
                      return (
                        <div
                          key={item.id}
                          className="card"
                          style={{
                            padding: 16,
                            background: "var(--surface-muted)",
                            border: "1px dashed var(--border)",
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            color: "var(--muted)",
                            fontSize: "0.85rem",
                          }}
                        >
                          <EyeOff size={16} strokeWidth={1.75} />
                          <span>This prayer request has been hidden for review by the team.</span>
                        </div>
                      );
                    }

                    const dateLabel = new Date(item.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    });

                    return (
                      <div key={item.id} className="card stack-sm" style={{ padding: 16 }}>
                        <div className="space-between">
                          <strong style={{ fontWeight: 600 }}>{item.author}</strong>
                          <div className="row" style={{ gap: 12 }}>
                            <span className="muted" style={{ fontSize: "0.78rem" }}>{dateLabel}</span>
                            <button
                              type="button"
                              onClick={() => handleOpenReport(item)}
                              title="Report concern confidentially"
                              style={{
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                padding: "2px 6px",
                                color: "var(--muted)",
                                display: "flex",
                                alignItems: "center",
                                gap: 4,
                                fontSize: "0.76rem",
                                borderRadius: 4,
                              }}
                            >
                              <Flag size={12} strokeWidth={1.75} />
                              <span>Report</span>
                            </button>
                          </div>
                        </div>
                        <p style={{ margin: "4px 0 8px", fontSize: "0.92rem", lineHeight: 1.55, maxWidth: "65ch" }}>
                          {item.request}
                        </p>
                        <div className="space-between" style={{ paddingTop: 8, borderTop: "1px solid var(--border)" }}>
                          <span className="muted" style={{ fontSize: "0.8rem", fontVariantNumeric: "tabular-nums" }}>
                            {item.prayedCount} praying
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePrayed(item.id)}
                            className={item.hasPrayed ? "button" : "button-secondary"}
                            style={{
                              padding: "4px 12px",
                              minHeight: 30,
                              fontSize: "0.78rem",
                              background: item.hasPrayed ? "var(--accent)" : undefined,
                              color: item.hasPrayed ? "#fff" : undefined,
                            }}
                          >
                            <Check size={13} strokeWidth={1.75} style={{ marginRight: 4 }} />
                            <span>{item.hasPrayed ? "I Prayed" : "Stand in Prayer"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Side Column: Compact Circle Roster */}
            <aside className="section-flat stack" style={{ gap: 12 }}>
              <div className="space-between" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
                <h3 className="heading-md" style={{ margin: 0 }}>Brothers in this Circle</h3>
                <span className="muted" style={{ fontSize: "0.8rem", fontVariantNumeric: "tabular-nums" }}>
                  {myCircle.members.length}
                </span>
              </div>

              <div className="stack-sm" style={{ gap: 8 }}>
                {myCircle.members.map((member) => (
                  <div
                    key={member.id}
                    className="sub-card space-between"
                    style={{
                      padding: "12px 14px",
                      borderColor: member.isLeader ? "rgba(182, 139, 53, 0.35)" : undefined,
                    }}
                  >
                    <div>
                      <strong style={{ fontWeight: 600, fontSize: "0.9rem" }}>{member.name}</strong>
                      <p className="muted" style={{ margin: 0, fontSize: "0.78rem" }}>
                        Stage {member.levelNumber}
                      </p>
                    </div>
                    <span
                      className="pill"
                      style={{
                        fontSize: "0.72rem",
                        padding: "2px 10px",
                        minHeight: 22,
                        borderColor: member.isLeader ? "var(--gold)" : undefined,
                        color: member.isLeader ? "var(--gold)" : undefined,
                      }}
                    >
                      {member.role}
                    </span>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </div>
      )}

      {/* Community Safety & Abuse Reporting Modal */}
      {activeReportItem && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: 20,
          }}
        >
          <div className="card stack" style={{ maxWidth: 480, padding: 24, background: "var(--surface)" }}>
            <div className="row" style={{ gap: 10, color: "var(--gold)" }}>
              <AlertOctagon size={22} strokeWidth={1.75} />
              <h3 className="heading-md" style={{ margin: 0 }}>Report a concern</h3>
            </div>

            <p className="muted" style={{ fontSize: "0.85rem", margin: 0 }}>
              If this message is inappropriate, harmful, or needs immediate attention, let our support team know. Your report is confidential and the post will be hidden right away.
            </p>

            <form onSubmit={handleSubmitReport} className="stack-sm" style={{ gap: 12 }}>
              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Category</span>
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  style={{
                    padding: "8px 12px",
                    borderRadius: "var(--radius-sm)",
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                  }}
                >
                  <option value="PRAYER_REQUEST">Concerning or inappropriate message</option>
                  <option value="DIRECT_HARASSMENT">Harassment or unwelcome message</option>
                  <option value="CRISIS_FLAG">Urgent safety or crisis need</option>
                  <option value="OTHER">Other</option>
                </select>
              </label>

              <label className="field">
                <span style={{ fontWeight: 600, fontSize: "0.85rem" }}>Details</span>
                <textarea
                  rows={3}
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Help us understand the issue..."
                />
              </label>

              {reportSuccessMessage && (
                <p style={{ fontSize: "0.82rem", color: "var(--accent)", margin: 0, fontWeight: 600 }}>
                  {reportSuccessMessage}
                </p>
              )}

              <div className="row" style={{ gap: 12, justifyContent: "flex-end", marginTop: 8 }}>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={reportSubmitting}
                  onClick={() => setActiveReportItem(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reportSubmitting || !reportReason.trim()}
                  className="button"
                  style={{ background: "#c53030", borderColor: "#c53030", color: "#fff" }}
                >
                  {reportSubmitting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
