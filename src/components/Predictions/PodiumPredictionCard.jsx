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
    <div className="cockpit-surface p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-zinc-400 block">
            {isCompleted ? "Race Rating" : "Podium Prediction"}
          </span>
          <h3 className="text-base font-semibold text-white">
            {eventName || "Next Grand Prix"}
          </h3>
        </div>

        {score && (
          <div className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-medium text-emerald-400">
            Score: {score.points}/{score.maxPoints} pts
          </div>
        )}
      </div>

      {/* Pre-Race P1/P2/P3 Picker */}
      {!isCompleted && (
        <form onSubmit={handleSavePick} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { label: "P1 · Winner", value: p1, setter: setP1, accent: "#fbbf24" },
              { label: "P2 · Second", value: p2, setter: setP2, accent: "#cbd5e1" },
              { label: "P3 · Third", value: p3, setter: setP3, accent: "#f59e0b" },
            ].map((slot) => (
              <div key={slot.label} className="bg-white/[0.03] p-2.5 rounded-lg border border-white/[0.07]">
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: slot.accent }}
                >
                  {slot.label}
                </label>
                <select
                  value={slot.value}
                  onChange={(e) => slot.setter(e.target.value)}
                  className="w-full bg-[#0c0d10] border border-white/10 rounded-md px-2.5 py-2 text-xs text-white min-h-[40px]"
                >
                  <option value="">Select driver</option>
                  {ALL_DRIVERS.map((d) => (
                    <option key={d.acronym} value={d.acronym}>
                      {d.acronym} — {d.name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs text-zinc-500">
              Exact = 3 pts · Podium = 1 pt
            </span>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white text-xs font-semibold transition-colors cursor-pointer min-h-[40px]"
            >
              {savedToast ? <CheckCircle2 size={14} /> : <Trophy size={14} />}
              <span>{savedToast ? "Saved" : "Save Picks"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Post-Race 1-5 Star Rating & Tag */}
      {isCompleted && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-400 mr-1">Rate race:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= savedRating.stars;
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => saveRating(eventKey, { stars: star, tag: savedRating.tag })}
                    className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      size={18}
                      fill={active ? "#fbbf24" : "none"}
                      color={active ? "#fbbf24" : "#52525b"}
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
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer min-h-[34px] ${
                    active
                      ? "bg-white text-black"
                      : "bg-white/[0.04] text-zinc-400 border border-white/[0.08] hover:text-white"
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
