// src/components/LastRaceSummary.jsx
import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Zap, Gauge, ArrowUpRight, Award, ChevronRight } from "lucide-react";

import DriverAvatar from "./Common/DriverAvatar";
import { useLaps } from "./Common/useLaps";
import { requestJson } from "../common/api/httpClient";
import { getTeamColorBorder } from "../common/utils/colors";

const OPENF1 = "https://api.openf1.org/v1";

const formatLapTime = (secs) => {
  if (!secs || !Number.isFinite(secs)) return "—";
  const m = Math.floor(secs / 60);
  const s = (secs % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
};

const PodiumColumn = ({ driver, place, heightClass }) => {
  if (!driver) {
    return (
      <div className="flex flex-col items-center justify-end flex-1">
        <div className={`w-full ${heightClass} rounded-t-xl bg-white/[0.03] flex items-center justify-center text-xs text-zinc-600`}>
          P{place}
        </div>
      </div>
    );
  }

  const teamColor = getTeamColorBorder(driver.team_colour);

  return (
    <div className="flex flex-col items-center justify-end flex-1 min-w-0">
      {/* Driver identity above block */}
      <div className="flex flex-col items-center text-center mb-2.5 px-1">
        <div
          className="rounded-full p-0.5 mb-1.5"
          style={{ backgroundColor: teamColor }}
        >
          <DriverAvatar
            driver={driver}
            size={place === 1 ? 48 : 40}
            className="rounded-full bg-black"
          />
        </div>
        <span className="text-xs sm:text-sm font-bold text-white truncate max-w-full">
          {driver.name_acronym || driver.full_name}
        </span>
        <span className="text-[11px] text-zinc-500 truncate max-w-full">
          {driver.team_name}
        </span>
      </div>

      {/* Stepped Podium Block */}
      <div
        className={`w-full ${heightClass} rounded-t-xl flex flex-col items-center justify-between py-2.5 px-2 transition-all`}
        style={{
          background: `linear-gradient(180deg, ${teamColor}33 0%, ${teamColor}0D 100%)`,
          borderTop: `3px solid ${teamColor}`,
        }}
      >
        <span
          className="font-mono text-lg sm:text-2xl font-black leading-none"
          style={{ color: place === 1 ? "#ffffff" : "#d4d4d8" }}
        >
          {place}
        </span>
        <span className="font-mono text-[10px] text-zinc-400">
          #{driver.driver_number}
        </span>
      </div>
    </div>
  );
};

const StatTile = ({ icon: Icon, label, driver, value, subValue }) => {
  const teamColor = driver ? getTeamColorBorder(driver.team_colour) : "#52525b";
  return (
    <div className="p-3.5 rounded-xl bg-white/[0.03] flex flex-col justify-between gap-2">
      <div className="flex items-center justify-between text-xs text-zinc-400">
        <span className="flex items-center gap-1.5 font-medium">
          <Icon size={13} className="text-zinc-500" />
          {label}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-1 h-5 rounded-full shrink-0"
            style={{ backgroundColor: teamColor }}
          />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {driver ? (driver.full_name || driver.name_acronym) : "—"}
            </div>
            {subValue && (
              <div className="text-[11px] text-zinc-500 truncate">{subValue}</div>
            )}
          </div>
        </div>
        <span className="font-mono text-sm font-bold text-white shrink-0 tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
};

export const LastRaceSummary = ({
  event,
  sessionKey,
  driversWithPositions = [],
  rawPositions = [],
}) => {
  const { data: lapsData = [] } = useLaps(sessionKey);

  // Fetch real OpenF1 overtakes when an OpenF1 numeric sessionKey exists
  const { data: overtakesData = [] } = useQuery({
    queryKey: ["last-race-overtakes", sessionKey],
    queryFn: async () => {
      if (!sessionKey) return [];
      try {
        const res = await requestJson(
          `${OPENF1}/overtakes?session_key=${encodeURIComponent(sessionKey)}`,
          { source: "openf1", maxRetries: 1 }
        );
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },
    enabled: Boolean(sessionKey),
    staleTime: 30 * 60 * 1000,
  });

  const driverMap = useMemo(() => {
    const map = new Map();
    driversWithPositions.forEach((d) => map.set(Number(d.driver_number), d));
    return map;
  }, [driversWithPositions]);

  const podium = useMemo(() => driversWithPositions.slice(0, 3), [driversWithPositions]);

  // 1. Fastest Lap
  const fastestLapStat = useMemo(() => {
    let best = null;
    for (const lap of lapsData) {
      if (!lap.lap_duration || lap.lap_duration <= 40 || lap.is_pit_out_lap) continue;
      if (!best || lap.lap_duration < best.lap_duration) {
        best = lap;
      }
    }
    if (!best) return null;
    return {
      driver: driverMap.get(Number(best.driver_number)),
      value: formatLapTime(best.lap_duration),
      subValue: `Lap ${best.lap_number}`,
    };
  }, [lapsData, driverMap]);

  // 2. Highest Speed Measured
  const topSpeedStat = useMemo(() => {
    let best = null;
    let maxSpd = 0;
    for (const lap of lapsData) {
      const spd = Math.max(lap.st_speed || 0, lap.i2_speed || 0, lap.i1_speed || 0);
      if (spd > maxSpd && spd < 400) {
        maxSpd = spd;
        best = lap;
      }
    }
    if (!best) return null;
    return {
      driver: driverMap.get(Number(best.driver_number)),
      value: `${Math.round(maxSpd)} km/h`,
      subValue: `Lap ${best.lap_number} Speed Trap`,
    };
  }, [lapsData, driverMap]);

  // 3. Most Overtakes (OpenF1 /overtakes, fallback to net positions gained)
  const mostOvertakesStat = useMemo(() => {
    if (overtakesData.length > 0) {
      const counts = new Map();
      for (const ov of overtakesData) {
        const num = Number(ov.overtaking_driver_number);
        if (!num) continue;
        counts.set(num, (counts.get(num) || 0) + 1);
      }
      let topNum = null;
      let topCount = 0;
      for (const [num, cnt] of counts.entries()) {
        if (cnt > topCount) {
          topCount = cnt;
          topNum = num;
        }
      }
      if (topNum) {
        return {
          driver: driverMap.get(topNum),
          value: `${topCount}`,
          subValue: "On-track passes",
        };
      }
    }

    // Fallback: net positions gained from grid / first recorded position
    const firstPos = new Map();
    const lastPos = new Map();
    for (const p of rawPositions) {
      const num = Number(p.driver_number);
      if (!num) continue;
      const start = p.startingPosition || p.starting_grid_position;
      if (start && !firstPos.has(num)) firstPos.set(num, Number(start));
      else if (p.position && !firstPos.has(num)) firstPos.set(num, Number(p.position));
      if (p.finalPosition || p.position) lastPos.set(num, Number(p.finalPosition || p.position));
    }

    let bestNum = null;
    let bestGain = -99;
    for (const [num, endP] of lastPos.entries()) {
      const startP = firstPos.get(num);
      if (!startP) continue;
      const gain = startP - endP;
      if (gain > bestGain) {
        bestGain = gain;
        bestNum = num;
      }
    }

    if (bestNum && bestGain > 0) {
      return {
        driver: driverMap.get(bestNum),
        value: `+${bestGain}`,
        subValue: "Positions gained",
      };
    }

    return podium[0]
      ? { driver: podium[0], value: "P1", subValue: "Race Winner" }
      : null;
  }, [overtakesData, rawPositions, driverMap, podium]);

  // 4. Driver of the Day (composite: positions gained + podium + fastest lap)
  const dotdStat = useMemo(() => {
    if (!driversWithPositions.length) return null;
    const startMap = new Map();
    for (const p of rawPositions) {
      const num = Number(p.driver_number);
      const start = p.startingPosition || p.starting_grid_position || p.position;
      if (num && start && !startMap.has(num)) startMap.set(num, Number(start));
    }

    let bestDriver = podium[0] || driversWithPositions[0];
    let bestScore = -999;
    let bestReason = "Race Standout";

    for (const d of driversWithPositions) {
      const num = Number(d.driver_number);
      const finish = Number(d.position || 20);
      const start = startMap.get(num) || finish;
      const gain = start - finish;
      const podiumBonus = finish === 1 ? 5 : finish === 2 ? 3 : finish === 3 ? 2 : 0;
      const flBonus = fastestLapStat?.driver?.driver_number === num ? 2 : 0;
      const score = gain * 1.4 + podiumBonus + flBonus;

      if (score > bestScore) {
        bestScore = score;
        bestDriver = d;
        if (gain >= 3) bestReason = `+${gain} places to P${finish}`;
        else if (finish === 1 && flBonus) bestReason = "Win & Fastest Lap";
        else bestReason = `Finished P${finish}`;
      }
    }

    return {
      driver: bestDriver,
      value: bestDriver?.name_acronym || "—",
      subValue: bestReason,
    };
  }, [driversWithPositions, rawPositions, podium, fastestLapStat]);

  const [templateKey, setTemplateKey] = useState("brief");

  const summaryTemplates = useMemo(() => {
    const p1 = podium[0];
    const p2 = podium[1];
    const p3 = podium[2];
    const gpName = event?.meeting_name || "the Grand Prix";
    const circuit = event?.circuit_short_name || event?.location || "the circuit";

    const p1Name = p1?.full_name || p1?.name_acronym || "The race winner";
    const p1Team = p1?.team_name || "their team";
    const p2Name = p2?.full_name || p2?.name_acronym || "P2";
    const p3Name = p3?.full_name || p3?.name_acronym || "P3";

    const flName = fastestLapStat?.driver?.full_name || fastestLapStat?.driver?.name_acronym;
    const flTime = fastestLapStat?.value;
    const spdName = topSpeedStat?.driver?.full_name || topSpeedStat?.driver?.name_acronym;
    const spdVal = topSpeedStat?.value;
    const ovName = mostOvertakesStat?.driver?.full_name || mostOvertakesStat?.driver?.name_acronym;
    const ovVal = mostOvertakesStat?.value;
    const dotdName = dotdStat?.driver?.full_name || dotdStat?.driver?.name_acronym;
    const dotdSub = dotdStat?.subValue;

    if (!p1) {
      return {
        brief: `Classification and telemetry for ${gpName} at ${circuit} are syncing.`,
        pace: `Lap times and speed trap records for ${gpName} will appear once telemetry loads.`,
        headlines: `${gpName} weekend summary is updating.`,
      };
    }

    const brief = `${p1Name} (${p1Team}) claimed victory at ${gpName}, leading ${p2Name} and ${p3Name} onto the podium at ${circuit}.${
      dotdName ? ` ${dotdName} earned Driver of the Day honors (${dotdSub}).` : ""
    }${flName && flTime ? ` ${flName} clocked the fastest lap at ${flTime}.` : ""}`;

    const pace = `${
      flName && flTime
        ? `${flName} set the benchmark race pace with a ${flTime} fastest lap.`
        : `${p1Name} controlled the pace at the front for ${p1Team}.`
    }${
      spdName && spdVal
        ? ` ${spdName} topped the speed trap at ${spdVal}.`
        : ""
    }${
      ovName && ovVal && ovVal !== "P1"
        ? ` In the pack, ${ovName} led the charge with ${ovVal} (${mostOvertakesStat?.subValue?.toLowerCase()}).`
        : ""
    }`;

    const headlines = `${p1Team} celebrate at ${circuit} as ${p1Name} takes P1 ahead of ${p2Name} and ${p3Name}.${
      flName === p1Name && flTime
        ? ` A dominant outing capped by the ${flTime} fastest lap.`
        : dotdName && dotdName !== p1Name
          ? ` Meanwhile, ${dotdName} stole the spotlight with a standout ${dotdSub?.toLowerCase()} drive.`
          : ""
    }`;

    return { brief, pace, headlines };
  }, [event, podium, fastestLapStat, topSpeedStat, mostOvertakesStat, dotdStat]);

  if (!event) return null;

  return (
    <section className="cockpit-surface p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs text-zinc-500 block">Last Race Summary</span>
          <h2 className="text-lg font-bold text-white">{event.meeting_name}</h2>
        </div>
        {event.meeting_key && (
          <Link
            to={`/event/${event.meeting_key}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
          >
            <span>Full telemetry</span>
            <ChevronRight size={14} />
          </Link>
        )}
      </div>

      {/* Multi-Template Race Recap */}
      <div className="p-4 rounded-xl bg-white/[0.03] space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: "brief", label: "Race Brief" },
            { key: "pace", label: "Pace & Speed" },
            { key: "headlines", label: "Headlines" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTemplateKey(t.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                templateKey === t.key
                  ? "bg-[#e10600] text-white"
                  : "bg-white/[0.04] text-zinc-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-zinc-200 leading-relaxed">
          {summaryTemplates[templateKey]}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-6 items-end">
        {/* Graphical Stepped Podium (P2 | P1 | P3) */}
        <div className="flex items-end gap-2.5 sm:gap-3 pt-4 px-2">
          <PodiumColumn driver={podium[1]} place={2} heightClass="h-24 sm:h-28" />
          <PodiumColumn driver={podium[0]} place={1} heightClass="h-32 sm:h-36" />
          <PodiumColumn driver={podium[2]} place={3} heightClass="h-20 sm:h-24" />
        </div>

        {/* 4 Key Race Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <StatTile
            icon={Zap}
            label="Fastest Lap"
            driver={fastestLapStat?.driver}
            value={fastestLapStat?.value || "—"}
            subValue={fastestLapStat?.subValue}
          />
          <StatTile
            icon={Gauge}
            label="Highest Speed"
            driver={topSpeedStat?.driver}
            value={topSpeedStat?.value || "—"}
            subValue={topSpeedStat?.subValue}
          />
          <StatTile
            icon={ArrowUpRight}
            label="Most Overtakes"
            driver={mostOvertakesStat?.driver}
            value={mostOvertakesStat?.value || "—"}
            subValue={mostOvertakesStat?.subValue}
          />
          <StatTile
            icon={Award}
            label="Driver of the Day"
            driver={dotdStat?.driver}
            value={dotdStat?.value || "—"}
            subValue={dotdStat?.subValue}
          />
        </div>
      </div>
    </section>
  );
};

export default LastRaceSummary;
