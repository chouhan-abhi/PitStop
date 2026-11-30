import React from "react";
import { Link } from "react-router-dom";
import { Activity, Radio, Flag, ChevronRight } from "lucide-react";
import { useAdaptiveLiveState } from "../../hooks/useAdaptiveLiveState";

export const LiveSessionBanner = ({ currentMeetingKey }) => {
  const { isLive, activeSession, nextSession } = useAdaptiveLiveState(currentMeetingKey);

  if (isLive && activeSession) {
    return (
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 px-4 rounded-[var(--shape-md)] rounded-l-none bg-[var(--md-surface-container)] border border-[rgba(239,68,68,0.25)] relative"
        style={{
          borderLeft: "3.5px solid #ef4444",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="flex h-2.5 w-2.5 relative shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
          </span>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-[11px] text-red-400 tracking-wider uppercase">
                LIVE ON TRACK
              </span>
              <span className="text-white/30">·</span>
              <span className="font-mono text-xs font-bold text-white uppercase">
                {activeSession.session_name}
              </span>
            </div>
            <div className="text-[10px] font-mono text-[var(--md-on-surface-variant)]">
              Live telemetry and sector delta feeds active
            </div>
          </div>
        </div>

        <Link
          to={`/event/${currentMeetingKey}`}
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[var(--shape-xs)] bg-red-600 hover:bg-red-500 text-white font-mono font-bold text-xs uppercase tracking-wider transition-colors self-stretch sm:self-auto shrink-0"
        >
          <Activity size={13} />
          <span>Launch Telemetry</span>
          <ChevronRight size={13} />
        </Link>
      </div>
    );
  }

  return null;
};

export default LiveSessionBanner;
