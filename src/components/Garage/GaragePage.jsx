// src/components/Garage/GaragePage.jsx
import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Shield,
  Star,
  Users,
  Cpu,
  Trophy,
  Check,
  RotateCcw,
  Sliders,
  Sparkles,
  MapPin,
  Calendar,
  Layers,
} from "lucide-react";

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
  const { prefs, setFavoriteTeam, clearFavoriteTeam, toggleSpoilerMode } = usePersonalization();
  const [selectedTeamId, setSelectedTeamId] = useState(prefs.favoriteTeam || "mclaren");

  const currentTeam = F1_TEAMS.find((t) => t.id === selectedTeamId) || F1_TEAMS[0];
  const currentDetails = TEAM_DETAILS[currentTeam.id] || TEAM_DETAILS.mclaren;
  const isFavorite = prefs.favoriteTeam === currentTeam.id;

  const handleSelectTeam = (teamId) => {
    setSelectedTeamId(teamId);
  };

  const handleSetFavorite = () => {
    if (isFavorite) {
      clearFavoriteTeam();
    } else {
      setFavoriteTeam(currentTeam.id);
    }
  };

  return (
    <div className="app-shell py-4 sm:py-6 space-y-6">
      {/* ── 1. CONSTRUCTOR GARAGE HEADER ── */}
      <div className="cockpit-surface p-6 sm:p-8 rounded-xl border border-white/10 relative overflow-hidden">
        <div
          className="absolute top-0 left-0 right-0 h-1.5 transition-colors duration-300"
          style={{ backgroundColor: currentTeam.color }}
        />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className="px-2.5 py-1 rounded bg-white/5 border border-white/10 font-mono text-xs font-bold text-zinc-300">
                FORMULA 1 CONSTRUCTOR
              </span>
              {isFavorite && (
                <span
                  className="flex items-center gap-1 px-2.5 py-1 rounded font-mono text-xs font-black"
                  style={{
                    backgroundColor: `${currentTeam.color}22`,
                    color: currentTeam.color,
                    border: `1px solid ${currentTeam.color}55`,
                  }}
                >
                  <Star size={12} fill={currentTeam.color} />
                  FAVORITE CONSTRUCTOR
                </span>
              )}
            </div>

            <h1 className="font-mono text-3xl sm:text-4xl font-black text-white tracking-tight uppercase">
              {currentTeam.name}
            </h1>
            <p className="font-mono text-xs sm:text-sm text-zinc-400 mt-1 flex items-center gap-2">
              <MapPin size={13} className="text-[#00e5c8]" />
              {currentDetails.base}
            </p>
          </div>

          {/* Set as Favorite Team Action */}
          <button
            onClick={handleSetFavorite}
            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg font-mono text-xs font-black tracking-wide uppercase transition-all cursor-pointer shadow-lg"
            style={{
              backgroundColor: isFavorite ? "rgba(255, 255, 255, 0.1)" : currentTeam.color,
              color: isFavorite ? "#fff" : "#000",
              border: isFavorite ? "1px solid rgba(255, 255, 255, 0.2)" : "none",
            }}
          >
            {isFavorite ? (
              <>
                <Check size={14} className="text-emerald-400" />
                SELECTED AS FAVORITE (CLICK TO REMOVE)
              </>
            ) : (
              <>
                <Star size={14} fill="#000" />
                SET AS FAVORITE CONSTRUCTOR
              </>
            )}
          </button>
        </div>

        {/* Team Car Technical Dossier */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-black/40 p-4 rounded-lg border border-white/5 font-mono text-xs">
          <div>
            <span className="text-[10px] text-zinc-500 block uppercase">CHASSIS</span>
            <span className="font-bold text-white text-sm">{currentDetails.chassis}</span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 block uppercase">POWER UNIT</span>
            <span className="font-bold text-white text-sm">{currentDetails.powerUnit}</span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 block uppercase">TEAM PRINCIPAL</span>
            <span className="font-bold text-white text-sm">{currentDetails.principal}</span>
          </div>
          <div>
            <span className="text-[10px] text-zinc-500 block uppercase">CHAMPIONSHIPS</span>
            <span className="font-bold text-[#ffd000] text-sm">{currentDetails.championships}</span>
          </div>
        </div>
      </div>

      {/* ── 2. 10-TEAM PADDOCK SELECTOR STRIP ── */}
      <div className="cockpit-surface p-4 rounded-xl border border-white/10">
        <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-400 block mb-3 uppercase">
          SELECT CONSTRUCTOR GARAGE
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {F1_TEAMS.map((team) => {
            const isCurrent = team.id === currentTeam.id;
            return (
              <button
                key={team.id}
                onClick={() => handleSelectTeam(team.id)}
                className={`p-3 rounded-lg border text-left font-mono transition-all cursor-pointer ${
                  isCurrent
                    ? "bg-white/10 border-white/40 shadow-md"
                    : "bg-black/30 border-white/5 hover:bg-white/5 hover:border-white/20"
                }`}
                style={{
                  borderLeftWidth: "4px",
                  borderLeftColor: team.color,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-white uppercase">{team.shortName}</span>
                  {prefs.favoriteTeam === team.id && (
                    <Star size={10} fill={team.color} color={team.color} />
                  )}
                </div>
                <span className="text-[10px] text-zinc-500 block mt-1">
                  {team.drivers.map((d) => d.acronym).join(" · ")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 3. DRIVER PERSONNEL LINEUP ── */}
      <div className="cockpit-surface p-6 rounded-xl border border-white/10">
        <h2 className="font-mono text-lg font-bold text-white tracking-wide uppercase mb-4 flex items-center gap-2">
          <Users size={18} className="text-[#00e5c8]" />
          ACTIVE DRIVER LINEUP · {currentTeam.shortName}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentDetails.driversData.map((driver) => (
            <div
              key={driver.number}
              className="p-5 rounded-lg bg-black/40 border border-white/10 flex flex-col justify-between"
              style={{
                borderTop: `3px solid ${currentTeam.color}`,
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-2xl font-black text-white">
                    #{driver.number}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white/5 font-mono text-xs font-bold text-zinc-400">
                    {driver.nationality}
                  </span>
                </div>

                <h3 className="font-mono text-xl font-bold text-white uppercase">
                  {driver.name}
                </h3>
                <span className="font-mono text-xs text-zinc-500 block">
                  {driver.acronym} · {currentTeam.name}
                </span>
              </div>

              {/* Driver Stats */}
              <div className="grid grid-cols-4 gap-2 mt-6 pt-4 border-t border-white/10 text-center font-mono text-xs">
                <div>
                  <span className="text-[10px] text-zinc-500 block">WINS</span>
                  <span className="font-bold text-white text-base">{driver.wins}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block">PODIUMS</span>
                  <span className="font-bold text-emerald-400 text-base">{driver.podiums}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block">POLES</span>
                  <span className="font-bold text-[#ffd000] text-base">{driver.poles}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block">NUMBER</span>
                  <span className="font-bold text-cyan-400 text-base">#{driver.number}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── 4. APP PREFERENCES & SPOILER SHIELD ── */}
      <div className="cockpit-surface p-6 rounded-xl border border-white/10">
        <h2 className="font-mono text-lg font-bold text-white tracking-wide uppercase mb-4 flex items-center gap-2">
          <Sliders size={18} className="text-amber-400" />
          RACE CONTROL PREFERENCES
        </h2>

        <div className="space-y-4">
          {/* Spoiler Protection */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-black/40 border border-white/5">
            <div>
              <span className="font-mono text-sm font-bold text-white block">
                SPOILER PROTECTION SHIELD
              </span>
              <span className="font-mono text-xs text-zinc-400 block mt-0.5">
                Mask race results and podium positions until tapped. Ideal for asynchronous fans.
              </span>
            </div>
            <button
              onClick={toggleSpoilerMode}
              className={`px-4 py-2 rounded font-mono text-xs font-bold transition-all cursor-pointer min-h-[40px] ${
                prefs.spoilerMode
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                  : "bg-white/5 text-zinc-400 border border-white/10"
              }`}
            >
              {prefs.spoilerMode ? "SHIELD ACTIVE" : "SHIELD OFF"}
            </button>
          </div>

          {/* Paddock News & Real Team Radio */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-black/40 border border-white/5">
            <div>
              <span className="font-mono text-sm font-bold text-white block">
                PADDOCK WIRE & TEAM RADIO
              </span>
              <span className="font-mono text-xs text-zinc-400 block mt-0.5">
                Read the latest F1 news filtered by your favorite team, or listen to real OpenF1 MP3 team radios in Track & Sim.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/feed"
                className="px-4 py-2 rounded bg-white/10 hover:bg-white/15 border border-white/15 text-white font-mono text-xs font-bold transition-colors min-h-[40px] flex items-center"
              >
                PADDOCK NEWS
              </Link>
              <Link
                to="/track-sim"
                className="px-4 py-2 rounded bg-[#00e5c8]/20 hover:bg-[#00e5c8]/30 border border-[#00e5c8]/40 text-[#00e5c8] font-mono text-xs font-bold transition-colors min-h-[40px] flex items-center"
              >
                REAL RADIO IN TRACK SIM
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GaragePage;
