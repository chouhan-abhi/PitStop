import React, { useState } from "react";
import { Shield, Sparkles, ChevronRight, Users, Bell } from "lucide-react";
import { usePersonalization } from "../../common/storage/personalizationStore";
import TeamSelectorModal from "./TeamSelectorModal";

export const MyTeamHeroCard = ({ className = "" }) => {
  const { favoriteTeam, favoriteTeamObj } = usePersonalization();
  const [isModalOpen, setIsModalOpen] = useState(false);

  if (!favoriteTeam || !favoriteTeamObj) {
    return (
      <>
        <div
          className={`relative overflow-hidden p-4 sm:p-4.5 rounded-[var(--shape-md)] bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] shadow-sm ${className}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-[var(--shape-xs)] bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <Shield size={16} className="text-[var(--md-primary)]" />
              </div>
              <div>
                <h3 className="text-xs font-bold font-mono tracking-wider text-white uppercase">
                  Personalize Command Center
                </h3>
                <p className="text-[11px] text-[var(--md-on-surface-variant)] mt-0.5">
                  Select a constructor to customize news feeds, telemetry deltas, and standings.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="px-3 py-1.5 rounded-[var(--shape-xs)] bg-[var(--md-primary)] hover:brightness-110 text-black font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 self-start sm:self-auto transition-colors shadow-sm shrink-0 cursor-pointer"
            >
              <Shield size={13} />
              Choose Team
            </button>
          </div>
        </div>

        <TeamSelectorModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
      </>
    );
  }

  const team = favoriteTeamObj;

  return (
    <>
      <div
        className={`relative overflow-hidden p-4 sm:p-4.5 rounded-[var(--shape-md)] rounded-l-none bg-[var(--md-surface-container)] border border-[var(--md-outline-variant)] transition-colors ${className}`}
        style={{
          borderLeftWidth: "3.5px",
          borderLeftColor: team.color,
        }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-[var(--shape-xs)] flex items-center justify-center font-mono font-black text-xs text-white shrink-0 border"
              style={{
                backgroundColor: `${team.color}18`,
                borderColor: `${team.color}45`,
                color: team.color,
              }}
            >
              {team.code}
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-mono font-bold tracking-widest uppercase text-[var(--md-on-surface-variant)]">
                  ACTIVE CONSTRUCTOR
                </span>
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: team.color }} />
              </div>
              <h3 className="text-sm font-bold text-white font-display tracking-wide">
                {team.name}
              </h3>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] font-mono text-[var(--md-on-surface-variant)]">
                <Users size={12} />
                <span>{team.drivers.map((d) => `#${d.number} ${d.name}`).join("  ·  ")}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-3 py-1.5 rounded-[var(--shape-xs)] bg-white/5 border border-white/10 text-white font-mono text-[11px] hover:bg-white/10 transition-colors cursor-pointer"
            >
              Switch Team
            </button>
          </div>
        </div>
      </div>

      <TeamSelectorModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
};

export default MyTeamHeroCard;
