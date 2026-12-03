"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  BookOpen,
  Sparkles,
  Lock,
} from "lucide-react";
import { PortalShell } from "@/src/components/portal/PortalShell";
import { useAuthStore } from "@/src/stores/auth-store";

interface LevelRecord {
  id: string;
  levelNumber: number;
  title: string;
  description: string;
  requirements: string[];
  expectations: string[];
  curriculum: string[];
  growthMarkers: string[];
}

export default function MemberLevelsPage() {
  const { currentUser } = useAuthStore();
  const [levels, setLevels] = useState<LevelRecord[]>([]);
  const [currentLevelNumber, setCurrentLevelNumber] = useState<number>(
    currentUser?.levelNumber ?? 1
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/levels")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setLevels(data.levels ?? []);
        if (typeof data.currentLevelNumber === "number") {
          setCurrentLevelNumber(data.currentLevelNumber);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeLevel =
    levels.find((l) => l.levelNumber === currentLevelNumber) ?? levels[0] ?? null;

  return (
    <PortalShell
      title="Formation Levels"
      subtitle="A clear, structured discipleship journey from new believer to multiplying leader"
    >
      {loading ? (
        <p className="muted">Loading formation pathway...</p>
      ) : !activeLevel ? (
        <div className="card stack" style={{ padding: 24 }}>
          <h2 className="heading-md" style={{ margin: 0 }}>Formation Levels Not Available</h2>
          <p className="muted" style={{ margin: 0 }}>No levels found in the database yet.</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 28 }}>
          {/* Current Level Spotlight */}
          <div className="section-flat-dark stack" style={{ gap: 16 }}>
            <div className="space-between" style={{ flexWrap: "wrap", gap: 12 }}>
              <div className="stack-sm" style={{ gap: 4 }}>
                <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                  Current formation stage
                </span>
                <h2 className="heading-lg" style={{ color: "#ffffff", margin: 0 }}>
                  {activeLevel.title}
                </h2>
              </div>
              <span
                className="pill"
                style={{
                  background: "var(--gold)",
                  color: "#000",
                  fontWeight: 600,
                  borderColor: "transparent",
                }}
              >
                Stage {currentLevelNumber} of {levels.length}
              </span>
            </div>

            <p style={{ color: "rgba(255,255,255,0.84)", margin: 0, fontSize: "0.95rem", lineHeight: 1.6, maxWidth: "68ch" }}>
              {activeLevel.description}
            </p>

            <div className="grid-3" style={{ gap: 16, paddingTop: 8 }}>
              <div className="stack-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", color: "#fff", padding: 16 }}>
                <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                  Requirements
                </span>
                <div className="stack-sm" style={{ gap: 8, fontSize: "0.85rem", color: "rgba(255,255,255,0.85)" }}>
                  {activeLevel.requirements.map((req) => (
                    <div key={req} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                      <CheckCircle2 size={16} strokeWidth={1.75} style={{ color: "var(--gold)", marginTop: 2, flexShrink: 0 }} />
                      <span>{req}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="stack-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", color: "#fff", padding: 16 }}>
                <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                  Curriculum tracks
                </span>
                <div className="stack-sm" style={{ gap: 8, fontSize: "0.85rem", color: "rgba(255,255,255,0.85)" }}>
                  {activeLevel.curriculum.map((topic) => (
                    <div key={topic} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                      <BookOpen size={16} strokeWidth={1.75} style={{ color: "var(--gold)", marginTop: 2, flexShrink: 0 }} />
                      <span>{topic}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="stack-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: "12px", color: "#fff", padding: 16 }}>
                <span style={{ color: "var(--gold)", fontSize: "0.82rem", fontWeight: 600 }}>
                  Growth markers
                </span>
                <div className="stack-sm" style={{ gap: 8, fontSize: "0.85rem", color: "rgba(255,255,255,0.85)" }}>
                  {activeLevel.growthMarkers.map((marker) => (
                    <div key={marker} className="row" style={{ gap: 8, alignItems: "flex-start" }}>
                      <Sparkles size={16} strokeWidth={1.75} style={{ color: "var(--gold)", marginTop: 2, flexShrink: 0 }} />
                      <span>{marker}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Full Formation Roadmap */}
          <div className="stack" style={{ gap: 16 }}>
            <div style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
              <h2 className="heading-md" style={{ margin: 0 }}>Formation Pathway</h2>
              <p className="muted" style={{ fontSize: "0.86rem", margin: "4px 0 0" }}>
                Each stage is intentional, reproducible, and guarded by brotherly accountability.
              </p>
            </div>

            <div className="stack" style={{ gap: 16 }}>
              {levels.map((level) => {
                const isCurrent = level.levelNumber === currentLevelNumber;
                const isCompleted = level.levelNumber < currentLevelNumber;

                return (
                  <div
                    key={level.id}
                    className="card stack"
                    style={{
                      border: isCurrent
                        ? "1.5px solid var(--gold)"
                        : isCompleted
                        ? "1px solid rgba(31, 122, 104, 0.35)"
                        : undefined,
                      padding: 20,
                    }}
                  >
                    <div className="space-between" style={{ flexWrap: "wrap", gap: 12 }}>
                      <div className="stack-sm" style={{ gap: 4 }}>
                        <div className="row" style={{ gap: 8 }}>
                          <span style={{ color: "var(--gold)", fontSize: "0.8rem", fontWeight: 600 }}>
                            Stage {level.levelNumber}
                          </span>
                          {isCompleted && (
                            <span
                              className="pill"
                              style={{
                                fontSize: "0.74rem",
                                padding: "2px 10px",
                                minHeight: 22,
                                color: "var(--accent)",
                                borderColor: "var(--accent)",
                              }}
                            >
                              Completed
                            </span>
                          )}
                          {isCurrent && (
                            <span
                              className="pill"
                              style={{
                                fontSize: "0.74rem",
                                padding: "2px 10px",
                                minHeight: 22,
                                background: "rgba(182, 139, 53, 0.12)",
                                color: "var(--gold)",
                                borderColor: "var(--gold)",
                              }}
                            >
                              Current stage
                            </span>
                          )}
                        </div>
                        <h3 className="heading-md" style={{ margin: "2px 0 0" }}>
                          {level.title}
                        </h3>
                        <p className="muted" style={{ fontSize: "0.86rem", margin: 0, maxWidth: "68ch" }}>
                          {level.description}
                        </p>
                      </div>

                      <div className="row" style={{ gap: 8 }}>
                        {isCompleted ? (
                          <div className="row" style={{ gap: 6, color: "var(--accent)", fontWeight: 600, fontSize: "0.85rem" }}>
                            <CheckCircle2 size={18} strokeWidth={1.75} />
                            <span>Passed review</span>
                          </div>
                        ) : isCurrent ? (
                          <span className="pill" style={{ fontWeight: 600, fontSize: "0.78rem" }}>
                            In progress
                          </span>
                        ) : (
                          <div className="row muted" style={{ gap: 6, fontSize: "0.82rem" }}>
                            <Lock size={15} strokeWidth={1.75} />
                            <span>Upcoming</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
