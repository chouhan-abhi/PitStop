// src/components/Predictions/PodiumPredictionCard.jsx
import React, { useState, useMemo } from "react";
import { Trophy, Star, CheckCircle2, Sparkles } from "lucide-react";

import { F1_TEAMS } from "../../common/storage/personalizationStore";
import {
  usePredictionsStore,
  scorePrediction,
  RACE_RATING_TAGS,
} from "../../common/storage/predictionsStore";

const ALL_DRIVERS = F1_TEAMS.flatMap((team) =>
  team.drivers.map((d) => ({
    ...d,
    teamName: team.shortName,
    teamColor: team.color,
  }))
);

export const PodiumPredictionCard = ({
  eventKey,
  eventName,
  isCompleted = false,
  actualTop3 = [], // array of 3-letter acronyms e.g. ["VER", "NOR", "LEC"]
}) => {
  const { predictions, ratings, savePrediction, saveRating } = usePredictionsStore();
  const savedPick = predictions[String(eventKey)] || { p1: "", p2: "", p3: "" };
  const savedRating = ratings[String(eventKey)] || { stars: 0, tag: "" };

  const [p1, setP1] = useState(savedPick.p1 || "");
  const [p2, setP2] = useState(savedPick.p2 || "");
  const [p3, setP3] = useState(savedPick.p3 || "");
  const [savedToast, setSavedToast] = useState(false);

  const score = useMemo(
    () => (isCompleted ? scorePrediction(savedPick, actualTop3) : null),
    [isCompleted, savedPick, actualTop3]
  );

  const handleSavePick = (e) => {
    e.preventDefault();
    if (!eventKey) return;
    savePrediction(eventKey, { p1, p2, p3 });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="cockpit-surface rounded-lg p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] font-bold tracking-widest text-[#00e5c8] uppercase block">
            {isCompleted ? "RACE VERDICT & RATING" : "PRE-RACE PODIUM PICK"}
          </span>
          <h3 className="font-mono text-sm sm:text-base font-bold text-white">
            {eventName || "Next Grand Prix"}
          </h3>
        </div>

        {score && (
          <div className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/30 font-mono text-xs font-bold text-emerald-400">
            PREDICTION SCORE: {score.points}/{score.maxPoints} PTS
          </div>
        )}
      </div>

      {/* Pre-Race P1/P2/P3 Picker */}
      {!isCompleted && (
        <form onSubmit={handleSavePick} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { label: "P1 · WINNER", value: p1, setter: setP1, accent: "#ffd000" },
              { label: "P2 · SECOND", value: p2, setter: setP2, accent: "#cbd5e1" },
              { label: "P3 · THIRD", value: p3, setter: setP3, accent: "#d97706" },
            ].map((slot) => (
              <div key={slot.label} className="bg-black/40 p-2.5 rounded border border-white/10">
                <label
                  className="block font-mono text-[10px] font-bold mb-1"
                  style={{ color: slot.accent }}
                >
                  {slot.label}
                </label>
                <select
                  value={slot.value}
                  onChange={(e) => slot.setter(e.target.value)}
                  className="w-full bg-[#0c0e15] border border-white/10 rounded px-2 py-2 font-mono text-xs text-white min-h-[40px]"
                >
                  <option value="">Select driver...</option>
                  {ALL_DRIVERS.map((d) => (
                    <option key={d.acronym} value={d.acronym}>
                      {d.acronym} — {d.name} ({d.teamName})
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-zinc-400">
              Exact pos = 3 pts · On podium = 1 pt
            </span>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded bg-[#e10600] hover:bg-[#c80500] text-white font-mono text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
            >
              {savedToast ? <CheckCircle2 size={14} /> : <Trophy size={14} />}
              <span>{savedToast ? "PICKS LOCKED" : "SAVE PODIUM PICK"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Post-Race 1-5 Star Rating & Tag */}
      {isCompleted && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-zinc-400 mr-1">RATE THIS RACE:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= savedRating.stars;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => saveRating(eventKey, { stars: star, tag: savedRating.tag })}
                    className="p-1.5 rounded hover:bg-white/10 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      size={18}
                      fill={active ? "#ffd000" : "none"}
                      color={active ? "#ffd000" : "#6b7590"}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {RACE_RATING_TAGS.map((tag) => {
              const active = savedRating.tag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    saveRating(eventKey, {
                      stars: savedRating.stars || 4,
                      tag: active ? "" : tag,
                    })
                  }
                  className={`px-2.5 py-1.5 rounded font-mono text-[11px] font-bold transition-colors cursor-pointer min-h-[36px] ${
                    active
                      ? "bg-[#00e5c8]/20 text-[#00e5c8] border border-[#00e5c8]/40"
                      : "bg-black/40 text-zinc-400 border border-white/10 hover:text-white"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PodiumPredictionCard;
