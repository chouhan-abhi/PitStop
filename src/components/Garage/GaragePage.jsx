// src/components/Garage/GaragePage.jsx
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { Star, Users, Check, Sliders, MapPin } from "lucide-react";

import { F1_TEAMS, usePersonalization } from "../../common/storage/personalizationStore";
import { useDriverRegistry } from "../../common/drivers/useDriverRegistry";
import { useDriverStandings } from "../ScoreCard/useDriverStandings";
import DriverAvatar from "../Common/DriverAvatar";

const TEAM_DETAILS = {
  mclaren: {
    chassis: "MCL39",
    powerUnit: "Mercedes-AMG M16",
    base: "Woking, United Kingdom",
    principal: "Andrea Stella",
    championships: "8 Constructors · 12 Drivers",
  },
  ferrari: {
    chassis: "SF-25",
    powerUnit: "Ferrari 066/12",
    base: "Maranello, Italy",
    principal: "Frédéric Vasseur",
    championships: "16 Constructors · 15 Drivers",
  },
  red_bull: {
    chassis: "RB21",
    powerUnit: "Honda RBPT 003",
    base: "Milton Keynes, United Kingdom",
    principal: "Christian Horner",
    championships: "6 Constructors · 7 Drivers",
  },
  mercedes: {
    chassis: "F1 W16",
    powerUnit: "Mercedes-AMG M16",
    base: "Brackley, United Kingdom",
    principal: "Toto Wolff",
    championships: "8 Constructors · 9 Drivers",
  },
  aston_martin: {
    chassis: "AMR25",
    powerUnit: "Mercedes-AMG M16",
    base: "Silverstone, United Kingdom",
    principal: "Andy Cowell",
    championships: "0 Constructors",
  },
  alpine: {
    chassis: "A525",
    powerUnit: "Renault E-Tech RE25",
    base: "Enstone, United Kingdom",
    principal: "Oliver Oakes",
    championships: "2 Constructors · 2 Drivers",
  },
  williams: {
    chassis: "FW47",
    powerUnit: "Mercedes-AMG M16",
    base: "Grove, United Kingdom",
    principal: "James Vowles",
    championships: "9 Constructors · 7 Drivers",
  },
  racing_bulls: {
    chassis: "VCARB 02",
    powerUnit: "Honda RBPT 003",
    base: "Faenza, Italy",
    principal: "Laurent Mekies",
    championships: "0 Constructors",
  },
  haas: {
    chassis: "VF-25",
    powerUnit: "Ferrari 066/12",
    base: "Kannapolis, United States",
    principal: "Ayao Komatsu",
    championships: "0 Constructors",
  },
  sauber: {
    chassis: "C45",
    powerUnit: "Ferrari 066/12",
    base: "Hinwil, Switzerland",
    principal: "Mattia Binotto",
    championships: "0 Constructors",
  },
};

export const GaragePage = ({ year = "2026" }) => {
  const {
    favoriteTeam,
    spoilerMode,
    setFavoriteTeam,
    clearFavoriteTeam,
    setSpoilerMode,
  } = usePersonalization();

  const [selectedTeamId, setSelectedTeamId] = useState(favoriteTeam || "mclaren");

  useEffect(() => {
    if (favoriteTeam) {
      setSelectedTeamId(favoriteTeam);
    }
  }, [favoriteTeam]);

  const currentTeam = F1_TEAMS.find((t) => t.id === selectedTeamId) || F1_TEAMS[0];
  const currentDetails = TEAM_DETAILS[currentTeam.id] || TEAM_DETAILS.mclaren;
  const isFavorite = favoriteTeam === currentTeam.id;

  // Live driver registry + standings for real headshots, numbers, points, and wins
  const { data: registryDrivers = [] } = useDriverRegistry(null, null, { year });
  const { data: driverStandings = [] } = useDriverStandings(year);

  const standingsByDriver = useMemo(() => {
    const map = new Map();
    driverStandings.forEach((row) => {
      const code = (row?.Driver?.code || "").toUpperCase();
      const num = Number(row?.Driver?.permanentNumber);
      const item = {
        position: Number(row?.position || 0) || null,
        points: Number(row?.points || 0),
        wins: Number(row?.wins || 0),
        nationality: row?.Driver?.nationality || "",
      };
      if (code) map.set(code, item);
      if (Number.isFinite(num)) map.set(num, item);
    });
    return map;
  }, [driverStandings]);

  const teamDrivers = useMemo(() => {
    const teamKey = currentTeam.shortName.toLowerCase();
    const matchedFromRegistry = registryDrivers.filter((d) =>
      (d.team_name || "").toLowerCase().includes(teamKey)
    );

    const baseList =
      matchedFromRegistry.length >= 2
        ? matchedFromRegistry.slice(0, 2)
        : currentTeam.drivers.map((d) => {
            const reg = registryDrivers.find(
              (r) =>
                Number(r.driver_number) === Number(d.number) ||
                (r.name_acronym || "").toUpperCase() === d.acronym
            );
            return (
              reg || {
                driver_number: d.number,
                full_name: d.name,
                name_acronym: d.acronym,
                team_name: currentTeam.name,
                team_colour: currentTeam.color.replace("#", ""),
              }
            );
          });

    return baseList.map((drv) => {
      const acro = (drv.name_acronym || "").toUpperCase();
      const st =
        standingsByDriver.get(acro) ||
        standingsByDriver.get(Number(drv.driver_number)) ||
        null;
      return {
        ...drv,
        team_colour: drv.team_colour || currentTeam.color.replace("#", ""),
        standingsPos: st?.position ?? drv.position ?? "—",
        points: st?.points ?? drv.points ?? 0,
        wins: st?.wins ?? drv.wins ?? 0,
        nationality: st?.nationality || drv.country_code || "",
      };
    });
  }, [currentTeam, registryDrivers, standingsByDriver]);

  const handleSetFavorite = () => {
    if (isFavorite) {
      clearFavoriteTeam();
    } else {
      setFavoriteTeam(currentTeam.id);
    }
  };

  return (
    <div className="app-shell py-5 sm:py-8 space-y-6 max-w-6xl mx-auto">
      {/* ── 1. TEAM SELECTOR PILLS ── */}
      <div className="flex flex-wrap gap-2">
        {F1_TEAMS.map((team) => {
          const isCurrent = team.id === currentTeam.id;
          return (
            <button
              key={team.id}
              type="button"
              onClick={() => setSelectedTeamId(team.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium transition-all cursor-pointer min-h-[38px] ${
                isCurrent
                  ? "bg-[#e10600] text-white font-semibold"
                  : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: team.color }}
              />
              <span>{team.shortName}</span>
              {favoriteTeam === team.id && (
                <Star
                  size={11}
                  fill={isCurrent ? "#000" : team.color}
                  color={isCurrent ? "#000" : team.color}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ── 2. CONSTRUCTOR HERO ── */}
      <section className="cockpit-surface p-6 sm:p-8 relative overflow-hidden">
        <div
          className="absolute top-0 left-0 right-0 h-1 transition-colors duration-300"
          style={{ backgroundColor: currentTeam.color }}
        />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-6">
          <div>
            <div className="flex items-center gap-2.5 text-xs text-zinc-400 mb-2">
              <span>Constructor</span>
              {isFavorite && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{
                    backgroundColor: `${currentTeam.color}22`,
                    color: currentTeam.color,
                  }}
                >
                  <Star size={11} fill={currentTeam.color} />
                  Favorite Team
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {currentTeam.name}
            </h1>
            <p className="text-sm text-zinc-400 mt-1 flex items-center gap-1.5">
              <MapPin size={14} className="text-zinc-500" />
              {currentDetails.base}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSetFavorite}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer min-h-[42px]"
            style={{
              backgroundColor: isFavorite ? "rgba(255, 255, 255, 0.08)" : currentTeam.color,
              color: isFavorite ? "#fff" : "#000",
            }}
          >
            {isFavorite ? (
              <>
                <Check size={14} className="text-emerald-400" />
                <span>My Team (Click to clear)</span>
              </>
            ) : (
              <>
                <Star size={14} fill="#000" />
                <span>Set as My Team</span>
              </>
            )}
          </button>
        </div>

        {/* Technical Spec Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Chassis", val: currentDetails.chassis },
            { label: "Power Unit", val: currentDetails.powerUnit },
            { label: "Team Principal", val: currentDetails.principal },
            { label: "Titles", val: currentDetails.championships },
          ].map((item) => (
            <div key={item.label} className="p-3.5 rounded-xl bg-white/[0.03]">
              <span className="text-xs text-zinc-500 block">{item.label}</span>
              <span className="text-sm font-semibold text-white mt-0.5 block">{item.val}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── 3. LIVE DRIVER LINEUP ── */}
      <section className="cockpit-surface p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Users size={16} className="text-zinc-400" />
          <span>{year} Driver Lineup</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teamDrivers.map((driver) => (
            <div
              key={driver.driver_number || driver.name_acronym}
              className="p-5 rounded-xl bg-white/[0.03] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <DriverAvatar driver={driver} size="lg" variant="circle" />
                  <div className="min-w-0">
                    {driver.nationality && (
                      <span className="text-xs text-zinc-500 block truncate">
                        {driver.nationality}
                      </span>
                    )}
                    <h3 className="text-lg font-bold text-white truncate">
                      {driver.full_name || driver.name_acronym}
                    </h3>
                    <span className="text-xs text-zinc-400">{driver.name_acronym}</span>
                  </div>
                </div>
                <span
                  className="font-mono text-2xl font-bold shrink-0"
                  style={{ color: currentTeam.color }}
                >
                  #{driver.driver_number}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/[0.06] text-center">
                <div>
                  <span className="text-[11px] text-zinc-500 block">Standing</span>
                  <span className="font-mono text-base font-bold text-white">
                    {driver.standingsPos !== "—" ? `P${driver.standingsPos}` : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-500 block">Points</span>
                  <span className="font-mono text-base font-bold text-white">{driver.points}</span>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-500 block">Wins</span>
                  <span className="font-mono text-base font-bold text-white">{driver.wins}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 4. PREFERENCES & PADDOCK LINKS ── */}
      <section className="cockpit-surface p-6 space-y-3">
        <h2 className="text-base font-semibold text-white flex items-center gap-2 mb-2">
          <Sliders size={16} className="text-zinc-400" />
          <span>Preferences</span>
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white/[0.03]">
          <div>
            <span className="text-sm font-medium text-white block">Spoiler Shield</span>
            <span className="text-xs text-zinc-400 block mt-0.5">
              Hide standings and race results until you tap to reveal.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSpoilerMode(!spoilerMode)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer min-h-[38px] ${
              spoilerMode
                ? "bg-emerald-500/20 text-emerald-400"
                : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.1]"
            }`}
          >
            {spoilerMode ? "Active" : "Off"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-white/[0.03]">
          <div>
            <span className="text-sm font-medium text-white block">Paddock News & Team Radio</span>
            <span className="text-xs text-zinc-400 block mt-0.5">
              Browse F1 news or listen to real OpenF1 MP3 team radios in Track Sim.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/feed"
              className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-white text-xs font-medium transition-colors min-h-[38px] flex items-center"
            >
              News Feed
            </Link>
            <Link
              to="/track-sim"
              className="px-4 py-2 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white text-xs font-semibold transition-colors min-h-[38px] flex items-center"
            >
              Track Sim
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default GaragePage;
