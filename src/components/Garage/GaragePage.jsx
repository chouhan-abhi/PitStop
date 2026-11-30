// src/components/Garage/GaragePage.jsx
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Star, Users, Check, Sliders, MapPin } from "lucide-react";

import { F1_TEAMS, usePersonalization } from "../../common/storage/personalizationStore";

const TEAM_DETAILS = {
  mclaren: {
    chassis: "MCL39",
    powerUnit: "Mercedes-AMG M16",
    base: "Woking, United Kingdom",
    principal: "Andrea Stella",
    championships: "8 Constructors · 12 Drivers",
    driversData: [
      { number: 4, name: "Lando Norris", acronym: "NOR", wins: 4, podiums: 28, poles: 8, nationality: "British" },
      { number: 81, name: "Oscar Piastri", acronym: "PIA", wins: 2, podiums: 10, poles: 1, nationality: "Australian" },
    ],
  },
  ferrari: {
    chassis: "SF-25",
    powerUnit: "Ferrari 066/12",
    base: "Maranello, Italy",
    principal: "Frédéric Vasseur",
    championships: "16 Constructors · 15 Drivers",
    driversData: [
      { number: 16, name: "Charles Leclerc", acronym: "LEC", wins: 8, podiums: 43, poles: 26, nationality: "Monegasque" },
      { number: 55, name: "Carlos Sainz", acronym: "SAI", wins: 4, podiums: 25, poles: 6, nationality: "Spanish" },
    ],
  },
  red_bull: {
    chassis: "RB21",
    powerUnit: "Honda RBPT 003",
    base: "Milton Keynes, United Kingdom",
    principal: "Christian Horner",
    championships: "6 Constructors · 7 Drivers",
    driversData: [
      { number: 1, name: "Max Verstappen", acronym: "VER", wins: 63, podiums: 111, poles: 40, nationality: "Dutch" },
      { number: 11, name: "Sergio Perez", acronym: "PER", wins: 6, podiums: 39, poles: 3, nationality: "Mexican" },
    ],
  },
  mercedes: {
    chassis: "F1 W16",
    powerUnit: "Mercedes-AMG M16",
    base: "Brackley, United Kingdom",
    principal: "Toto Wolff",
    championships: "8 Constructors · 9 Drivers",
    driversData: [
      { number: 44, name: "Lewis Hamilton", acronym: "HAM", wins: 105, podiums: 201, poles: 104, nationality: "British" },
      { number: 63, name: "George Russell", acronym: "RUS", wins: 2, podiums: 14, poles: 3, nationality: "British" },
    ],
  },
  aston_martin: {
    chassis: "AMR25",
    powerUnit: "Mercedes-AMG M16",
    base: "Silverstone, United Kingdom",
    principal: "Mike Krack",
    championships: "0 Constructors",
    driversData: [
      { number: 14, name: "Fernando Alonso", acronym: "ALO", wins: 32, podiums: 106, poles: 22, nationality: "Spanish" },
      { number: 18, name: "Lance Stroll", acronym: "STR", wins: 0, podiums: 3, poles: 1, nationality: "Canadian" },
    ],
  },
  alpine: {
    chassis: "A525",
    powerUnit: "Renault E-Tech RE25",
    base: "Enstone, United Kingdom",
    principal: "Oliver Oakes",
    championships: "2 Constructors · 2 Drivers",
    driversData: [
      { number: 10, name: "Pierre Gasly", acronym: "GAS", wins: 1, podiums: 4, poles: 0, nationality: "French" },
      { number: 31, name: "Esteban Ocon", acronym: "OCO", wins: 1, podiums: 4, poles: 0, nationality: "French" },
    ],
  },
  williams: {
    chassis: "FW47",
    powerUnit: "Mercedes-AMG M16",
    base: "Grove, United Kingdom",
    principal: "James Vowles",
    championships: "9 Constructors · 7 Drivers",
    driversData: [
      { number: 23, name: "Alexander Albon", acronym: "ALB", wins: 0, podiums: 2, poles: 0, nationality: "Thai" },
      { number: 43, name: "Franco Colapinto", acronym: "COL", wins: 0, podiums: 0, poles: 0, nationality: "Argentine" },
    ],
  },
  racing_bulls: {
    chassis: "VCARB 02",
    powerUnit: "Honda RBPT 003",
    base: "Faenza, Italy",
    principal: "Laurent Mekies",
    championships: "0 Constructors",
    driversData: [
      { number: 22, name: "Yuki Tsunoda", acronym: "TSU", wins: 0, podiums: 0, poles: 0, nationality: "Japanese" },
      { number: 30, name: "Liam Lawson", acronym: "LAW", wins: 0, podiums: 0, poles: 0, nationality: "New Zealander" },
    ],
  },
  haas: {
    chassis: "VF-25",
    powerUnit: "Ferrari 066/12",
    base: "Kannapolis, United States",
    principal: "Ayao Komatsu",
    championships: "0 Constructors",
    driversData: [
      { number: 27, name: "Nico Hülkenberg", acronym: "HUL", wins: 0, podiums: 0, poles: 1, nationality: "German" },
      { number: 20, name: "Kevin Magnussen", acronym: "MAG", wins: 0, podiums: 1, poles: 1, nationality: "Danish" },
    ],
  },
  sauber: {
    chassis: "C45",
    powerUnit: "Ferrari 066/12",
    base: "Hinwil, Switzerland",
    principal: "Mattia Binotto",
    championships: "0 Constructors",
    driversData: [
      { number: 77, name: "Valtteri Bottas", acronym: "BOT", wins: 10, podiums: 67, poles: 20, nationality: "Finnish" },
      { number: 24, name: "Zhou Guanyu", acronym: "ZHO", wins: 0, podiums: 0, poles: 0, nationality: "Chinese" },
    ],
  },
};

export const GaragePage = () => {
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
                  ? "bg-white text-black font-semibold"
                  : "bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: team.color }}
              />
              <span>{team.shortName}</span>
              {favoriteTeam === team.id && (
                <Star size={11} fill={isCurrent ? "#000" : team.color} color={isCurrent ? "#000" : team.color} />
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

        {/* Technical Spec Row (Borderless tonal cells) */}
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

      {/* ── 3. DRIVER LINEUP ── */}
      <section className="cockpit-surface p-6 space-y-4">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Users size={16} className="text-zinc-400" />
          <span>Driver Lineup</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentDetails.driversData.map((driver) => (
            <div
              key={driver.number}
              className="p-5 rounded-xl bg-white/[0.03] flex flex-col justify-between"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs text-zinc-500 block">{driver.nationality}</span>
                  <h3 className="text-lg font-bold text-white mt-0.5">{driver.name}</h3>
                  <span className="text-xs text-zinc-400">{driver.acronym}</span>
                </div>
                <span
                  className="font-mono text-2xl font-bold"
                  style={{ color: currentTeam.color }}
                >
                  #{driver.number}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-white/[0.06] text-center">
                <div>
                  <span className="text-[11px] text-zinc-500 block">Wins</span>
                  <span className="font-mono text-base font-bold text-white">{driver.wins}</span>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-500 block">Podiums</span>
                  <span className="font-mono text-base font-bold text-white">{driver.podiums}</span>
                </div>
                <div>
                  <span className="text-[11px] text-zinc-500 block">Poles</span>
                  <span className="font-mono text-base font-bold text-white">{driver.poles}</span>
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
