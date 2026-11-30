// src/components/PitWall/PitWallHero.jsx
import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Activity,
  Zap,
  Gauge,
  Radio,
  Compass,
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  Flag,
  Wind,
  Droplets,
  Thermometer,
  ShieldAlert,
  ChevronRight,
  TrendingUp,
  Cpu,
} from "lucide-react";

import { f1Audio } from "../../common/utils/audioFX";

// ── Synthetic High-Fidelity 1-Lap Telemetry Dataset (Albert Park / Bahrain style) ──
const LAP_TELEMETRY = [
  { pct: 0, speed: 290, gear: 7, rpm: 11400, throttle: 100, brake: 0, drs: true, glat: 0.1, glong: 0.8, zone: "Main Straight", x: 25, y: 75 },
  { pct: 4, speed: 322, gear: 8, rpm: 12100, throttle: 100, brake: 0, drs: true, glat: 0.0, glong: 0.6, zone: "Main Straight", x: 35, y: 75 },
  { pct: 8, speed: 338, gear: 8, rpm: 12550, throttle: 100, brake: 0, drs: true, glat: 0.2, glong: 0.3, zone: "Speed Trap 1", x: 45, y: 75 },
  { pct: 11, speed: 210, gear: 5, rpm: 10500, throttle: 0, brake: 95, drs: false, glat: 0.4, glong: -4.6, zone: "Turn 1 Heavy Braking", x: 55, y: 73 },
  { pct: 14, speed: 124, gear: 3, rpm: 9800, throttle: 15, brake: 40, drs: false, glat: 3.8, glong: -1.2, zone: "Turn 1 Apex", x: 62, y: 68 },
  { pct: 18, speed: 168, gear: 4, rpm: 10800, throttle: 80, brake: 0, drs: false, glat: -3.2, glong: 1.4, zone: "Turn 2 Exit", x: 66, y: 60 },
  { pct: 23, speed: 255, gear: 6, rpm: 11600, throttle: 100, brake: 0, drs: false, glat: -0.5, glong: 1.1, zone: "Sector 1 Run", x: 70, y: 50 },
  { pct: 28, speed: 298, gear: 7, rpm: 12200, throttle: 100, brake: 0, drs: true, glat: 0.2, glong: 0.7, zone: "DRS Zone 2", x: 74, y: 40 },
  { pct: 33, speed: 185, gear: 4, rpm: 10400, throttle: 0, brake: 85, drs: false, glat: 2.9, glong: -3.8, zone: "Turn 3 Complex", x: 72, y: 30 },
  { pct: 38, speed: 112, gear: 2, rpm: 9200, throttle: 20, brake: 25, drs: false, glat: 3.6, glong: -0.8, zone: "Turn 4 Apex", x: 65, y: 22 },
  { pct: 44, speed: 220, gear: 5, rpm: 11200, throttle: 90, brake: 0, drs: false, glat: -1.8, glong: 1.3, zone: "Turn 5 High-Speed Sweep", x: 55, y: 20 },
  { pct: 50, speed: 265, gear: 6, rpm: 11900, throttle: 100, brake: 0, drs: false, glat: -3.4, glong: 0.9, zone: "Sector 2 Split", x: 45, y: 18 },
  { pct: 56, speed: 308, gear: 7, rpm: 12400, throttle: 100, brake: 0, drs: true, glat: 0.1, glong: 0.8, zone: "Back Straight", x: 35, y: 20 },
  { pct: 62, speed: 326, gear: 8, rpm: 12600, throttle: 100, brake: 0, drs: true, glat: 0.0, glong: 0.4, zone: "Speed Trap 2", x: 25, y: 24 },
  { pct: 68, speed: 140, gear: 3, rpm: 9900, throttle: 0, brake: 90, drs: false, glat: 4.1, glong: -4.2, zone: "Turn 9 Chicane Entry", x: 18, y: 32 },
  { pct: 74, speed: 175, gear: 4, rpm: 10600, throttle: 70, brake: 0, drs: false, glat: -3.5, glong: 1.2, zone: "Turn 10 Chicane Exit", x: 16, y: 44 },
  { pct: 80, speed: 240, gear: 6, rpm: 11500, throttle: 100, brake: 0, drs: false, glat: 1.2, glong: 1.0, zone: "Sector 3 Lead", x: 18, y: 55 },
  { pct: 86, speed: 155, gear: 4, rpm: 10200, throttle: 10, brake: 70, drs: false, glat: 3.4, glong: -2.9, zone: "Turn 13 Hairpin", x: 19, y: 65 },
  { pct: 92, speed: 215, gear: 5, rpm: 11100, throttle: 95, brake: 0, drs: false, glat: -2.1, glong: 1.5, zone: "Final Turn 14", x: 20, y: 72 },
  { pct: 100, speed: 285, gear: 7, rpm: 11300, throttle: 100, brake: 0, drs: true, glat: 0.0, glong: 0.9, zone: "Finish Line", x: 25, y: 75 },
];

const RADIO_CLIPS = [
  {
    id: "r1",
    driver: "Max Verstappen",
    code: "VER #1",
    team: "Red Bull Racing",
    role: "Driver -> Pit Wall",
    text: "Tires are feeling good, balance is positive. We have good straight line speed.",
    status: "P1 DELTA -0.420s",
    time: "Lap 34 · 14:42",
  },
  {
    id: "r2",
    driver: "GP (Race Engineer)",
    code: "PIT WALL",
    team: "Red Bull Racing",
    role: "Pit Wall -> VER",
    text: "Understood Max. Mode 7, overtake available for the main straight. Push now.",
    status: "DRS ENABLED",
    time: "Lap 34 · 14:43",
  },
  {
    id: "r3",
    driver: "Lando Norris",
    code: "NOR #4",
    team: "McLaren",
    role: "Driver -> Pit Wall",
    text: "Gap to car ahead is closing, 1.2 seconds. Give me full battery deployment out of Turn 12.",
    status: "P2 HUNTING P1",
    time: "Lap 35 · 14:44",
  },
  {
    id: "r4",
    driver: "Will Joseph",
    code: "PIT WALL",
    team: "McLaren",
    role: "Pit Wall -> NOR",
    text: "Copy Lando. Strat 2, OT button active. You have DRS into Sector 1.",
    status: "HOT LAP MODE",
    time: "Lap 35 · 14:44",
  },
];

const FLAG_STATES = [
  { key: "GREEN", label: "TRACK CLEAR", color: "#00d26a", bg: "rgba(0, 210, 106, 0.12)", border: "rgba(0, 210, 106, 0.3)" },
  { key: "YELLOW", label: "YELLOW FLAG · S2", color: "#ffd000", bg: "rgba(255, 208, 0, 0.14)", border: "rgba(255, 208, 0, 0.4)" },
  { key: "VSC", label: "VIRTUAL SAFETY CAR", color: "#ff8c00", bg: "rgba(255, 140, 0, 0.14)", border: "rgba(255, 140, 0, 0.4)" },
  { key: "RED", label: "SESSION SUSPENDED", color: "#ff2a38", bg: "rgba(255, 42, 56, 0.15)", border: "rgba(255, 42, 56, 0.4)" },
];

export const PitWallHero = ({ currentMeeting, isLive = false }) => {
  const [activeTab, setActiveTab] = useState("cockpit"); // 'cockpit' | 'radar' | 'battle' | 'radio'
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [useMph, setUseMph] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [flagIndex, setFlagIndex] = useState(0);
  const [selectedRadio, setSelectedRadio] = useState(0);
  const [isPlayingRadioAudio, setIsPlayingRadioAudio] = useState(false);

  const prevGear = useRef(LAP_TELEMETRY[0].gear);

  // Playback timer loop
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % LAP_TELEMETRY.length);
    }, 700);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const currentFrame = LAP_TELEMETRY[currentIdx] || LAP_TELEMETRY[0];

  // Sound triggers on gear shift or rev limit
  useEffect(() => {
    if (!isMuted && currentFrame.gear !== prevGear.current) {
      f1Audio.playGearShift();
      prevGear.current = currentFrame.gear;
    }
    if (!isMuted && currentFrame.rpm >= 12500) {
      f1Audio.playRevLimitAlert();
    }
  }, [currentFrame.gear, currentFrame.rpm, isMuted]);

  // Speed calculation
  const displaySpeed = useMph
    ? Math.round(currentFrame.speed * 0.621371)
    : currentFrame.speed;
  const speedUnit = useMph ? "MPH" : "KM/H";

  // Shift Lights calculation (15 LEDs)
  // 1-5: Green, 6-10: Amber, 11-14: Red, 15: Blue
  const rpmRatio = Math.max(0, Math.min(1, (currentFrame.rpm - 8000) / 4700));
  const activeLeds = Math.round(rpmRatio * 15);
  const isRevLimiting = currentFrame.rpm >= 12500;

  const currentFlag = FLAG_STATES[flagIndex];

  const handleRadioPlay = (index) => {
    setSelectedRadio(index);
    setIsPlayingRadioAudio(true);
    f1Audio.playRadioChirp();
    setTimeout(() => {
      setIsPlayingRadioAudio(false);
    }, 2800);
  };

  return (
    <div className="w-full mb-8">
      {/* ── TOP RACE CONTROL TICKER & WEATHER BAR ── */}
      <div
        className="cockpit-surface rounded-t-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
        style={{ borderColor: "rgba(255, 255, 255, 0.1)" }}
      >
        {/* Left: Live Status & Flag */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full animate-ping"
              style={{ backgroundColor: currentFlag.color }}
            />
            <button
              onClick={() => {
                setFlagIndex((prev) => (prev + 1) % FLAG_STATES.length);
                f1Audio.playGearShift();
              }}
              title="Click to simulate FIA flag state"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded font-mono font-black tracking-wider text-[11px] transition-all cursor-pointer"
              style={{
                color: currentFlag.color,
                background: currentFlag.bg,
                border: `1px solid ${currentFlag.border}`,
              }}
            >
              <Flag size={12} />
              {currentFlag.label}
              <span className="text-[9px] opacity-60 ml-1">SIM ▼</span>
            </button>
          </div>

          <div className="h-4 w-[1px] bg-white/10 hidden sm:block" />

          <div className="hidden sm:flex items-center gap-2 font-mono text-[11px] text-zinc-300">
            <span className="text-[#00e5c8] font-bold">/// PIT WALL HUD</span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-400">
              {currentMeeting?.meeting_name || "AUSTRALIAN GRAND PRIX"}
            </span>
          </div>
        </div>

        {/* Right: Weather Telemetry & Sound Toggle */}
        <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-400">
          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Thermometer size={12} className="text-amber-400" />
              <span>TRACK <strong className="text-white">41.2°C</strong></span>
            </div>
            <div className="flex items-center gap-1">
              <Wind size={12} className="text-cyan-400" />
              <span>WIND <strong className="text-white">14 KM/H NW</strong></span>
            </div>
            <div className="flex items-center gap-1">
              <Droplets size={12} className="text-blue-400" />
              <span>RAIN <strong className="text-white">0%</strong></span>
            </div>
          </div>

          <button
            onClick={() => {
              const nextMuted = !isMuted;
              setIsMuted(nextMuted);
              f1Audio.setMuted(nextMuted);
              if (!nextMuted) f1Audio.playRadioChirp();
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 transition-colors cursor-pointer"
            title={isMuted ? "Unmute pit wall audio FX" : "Mute audio FX"}
          >
            {isMuted ? <VolumeX size={12} className="text-red-400" /> : <Volume2 size={12} className="text-emerald-400" />}
            <span className="text-[10px]">{isMuted ? "MUTED" : "AUDIO ON"}</span>
          </button>
        </div>
      </div>

      {/* ── HERO COMMAND CENTER MAIN DECK ── */}
      <div
        className="cockpit-surface p-4 sm:p-6 border-t-0 rounded-b-lg relative overflow-hidden"
        style={{ borderColor: "rgba(255, 255, 255, 0.1)" }}
      >
        {/* Navigation Tabs for the 4 Telemetry Modes */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-white/10">
          <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-md border border-white/5">
            <button
              onClick={() => { setActiveTab("cockpit"); f1Audio.playGearShift(); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono font-bold tracking-wide transition-all cursor-pointer ${
                activeTab === "cockpit"
                  ? "bg-[#e10600] text-white shadow-lg"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Gauge size={13} />
              COCKPIT HUD
            </button>
            <button
              onClick={() => { setActiveTab("radar"); f1Audio.playGearShift(); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono font-bold tracking-wide transition-all cursor-pointer ${
                activeTab === "radar"
                  ? "bg-[#e10600] text-white shadow-lg"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Compass size={13} />
              CIRCUIT RADAR
            </button>
            <button
              onClick={() => { setActiveTab("battle"); f1Audio.playGearShift(); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono font-bold tracking-wide transition-all cursor-pointer ${
                activeTab === "battle"
                  ? "bg-[#e10600] text-white shadow-lg"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <TrendingUp size={13} />
              BATTLE DELTA
            </button>
            <button
              onClick={() => { setActiveTab("radio"); f1Audio.playGearShift(); }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs font-mono font-bold tracking-wide transition-all cursor-pointer ${
                activeTab === "radio"
                  ? "bg-[#e10600] text-white shadow-lg"
                  : "text-zinc-400 hover:text-white hover:bg-white/5"
              }`}
            >
              <Radio size={13} />
              RACE RADIO
            </button>
          </div>

          {/* Right Controls: Play / Pause Simulation & Unit Toggle */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying((p) => !p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-white font-mono text-xs font-bold transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause size={12} className="text-amber-400" /> : <Play size={12} className="text-emerald-400" />}
              {isPlaying ? "PAUSE SIM" : "PLAY LAP"}
            </button>
            <button
              onClick={() => setUseMph((m) => !m)}
              className="px-2.5 py-1.5 rounded-md bg-black/40 border border-white/10 text-zinc-300 font-mono text-[11px] font-bold hover:text-white transition-colors cursor-pointer"
            >
              {useMph ? "MPH" : "KM/H"}
            </button>
          </div>
        </div>

        {/* ── MODE 1: COCKPIT HUD ────────────────────────────────────── */}
        {activeTab === "cockpit" && (
          <div>
            {/* 1. Multi-Stage Rev Limiter Shift Lights Bar */}
            <div className="mb-6 bg-black/60 p-3 rounded-lg border border-white/10">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 mb-1.5 px-1">
                <span>REV LIMITER / TACHOMETER</span>
                <span className={`font-bold ${isRevLimiting ? "text-[#2e93ff] animate-pulse" : "text-zinc-200"}`}>
                  {currentFrame.rpm.toLocaleString()} RPM {isRevLimiting ? "· SHIFT NOW" : ""}
                </span>
              </div>
              <div className="grid grid-cols-15 gap-1 sm:gap-2">
                {Array.from({ length: 15 }).map((_, i) => {
                  const isActive = i < activeLeds;
                  let colorClass = "bg-zinc-800";
                  let activeGlow = "";

                  if (isActive) {
                    if (i < 5) {
                      colorClass = "bg-[#00d26a]";
                      activeGlow = "shadow-[0_0_8px_#00d26a]";
                    } else if (i < 10) {
                      colorClass = "bg-[#ffd000]";
                      activeGlow = "shadow-[0_0_8px_#ffd000]";
                    } else if (i < 14) {
                      colorClass = "bg-[#ff2a38]";
                      activeGlow = "shadow-[0_0_8px_#ff2a38]";
                    } else {
                      colorClass = "bg-[#2e93ff]";
                      activeGlow = "shadow-[0_0_12px_#2e93ff]";
                    }
                  }

                  return (
                    <div
                      key={i}
                      className={`h-4 sm:h-5 rounded-xs transition-all duration-75 ${colorClass} ${activeGlow} ${
                        isRevLimiting && i >= 13 ? "rev-flash" : ""
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* 2. Cockpit Speedometer, Gear, and Telemetry Cluster */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {/* Left Column: Throttle & Brake Pressure Gauges */}
              <div className="bg-black/40 p-4 rounded-lg border border-white/5 flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-400 block mb-3">
                    PEDAL TELEMETRY
                  </span>
                  
                  {/* Throttle Bar */}
                  <div className="mb-4">
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-emerald-400 font-bold">THROTTLE</span>
                      <span className="text-white font-mono font-bold">{currentFrame.throttle}%</span>
                    </div>
                    <div className="h-3 w-full bg-zinc-800 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#00d26a] transition-all duration-150"
                        style={{ width: `${currentFrame.throttle}%` }}
                      />
                    </div>
                  </div>

                  {/* Brake Bar */}
                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-red-400 font-bold">BRAKE</span>
                      <span className="text-white font-mono font-bold">{currentFrame.brake}%</span>
                    </div>
                    <div className="h-3 w-full bg-zinc-800 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#ff2a38] transition-all duration-150"
                        style={{ width: `${currentFrame.brake}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* DRS & ERS Energy Status */}
                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-zinc-400">DRS</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-black ${
                        currentFrame.drs
                          ? "bg-[#00f5d4]/20 text-[#00f5d4] border border-[#00f5d4]/40 animate-pulse"
                          : "bg-zinc-800 text-zinc-500 border border-white/5"
                      }`}
                    >
                      {currentFrame.drs ? "DEPLOYED" : "CLOSED"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono text-zinc-400">ERS BATTERY</span>
                    <span className="text-xs font-mono font-bold text-emerald-400">84%</span>
                  </div>
                </div>
              </div>

              {/* Center Column: Digital Speedometer & Mechanical Gear Box */}
              <div className="bg-black/50 p-6 rounded-lg border border-white/10 flex flex-col items-center justify-center text-center relative">
                <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-500 mb-1">
                  CURRENT SPEED
                </span>
                
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-6xl sm:text-7xl font-black text-white tracking-tighter tabular-nums">
                    {displaySpeed}
                  </span>
                  <span className="font-mono text-sm font-bold text-[#00e5c8]">
                    {speedUnit}
                  </span>
                </div>

                {/* Big Mechanical Gear Box */}
                <div className="mt-4 flex items-center gap-4">
                  <div className="w-14 h-14 rounded-md bg-zinc-900 border-2 border-white/20 flex items-center justify-center shadow-inner">
                    <span className="font-mono text-3xl font-black text-[#ffd000]">
                      {currentFrame.gear}
                    </span>
                  </div>
                  <div className="text-left font-mono text-[10px] text-zinc-400">
                    <span className="block font-bold text-zinc-200">
                      {currentFrame.gear === 8 ? "MAX GEAR" : currentFrame.gear === 1 ? "LAUNCH GEAR" : "SEQUENTIAL"}
                    </span>
                    <span className="block text-zinc-500">{currentFrame.zone}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: 2D G-Force Vector Accelerometer */}
              <div className="bg-black/40 p-4 rounded-lg border border-white/5 flex flex-col items-center justify-between">
                <div className="w-full flex justify-between items-center mb-2">
                  <span className="text-[10px] font-mono font-bold tracking-widest text-zinc-400">
                    G-FORCE VECTOR
                  </span>
                  <span className="text-[10px] font-mono text-amber-400 font-bold">
                    {Math.max(Math.abs(currentFrame.glat), Math.abs(currentFrame.glong)).toFixed(1)}G MAX
                  </span>
                </div>

                {/* Accelerometer Crosshair Target */}
                <div className="relative w-28 h-28 rounded-full border border-white/15 bg-black/60 flex items-center justify-center my-1">
                  <div className="absolute inset-4 rounded-full border border-dashed border-white/10" />
                  <div className="absolute w-full h-[1px] bg-white/10" />
                  <div className="absolute h-full w-[1px] bg-white/10" />

                  {/* Dynamic G-Ball Indicator */}
                  <div
                    className="absolute w-3 h-3 rounded-full bg-[#00e5c8] shadow-[0_0_8px_#00e5c8] transition-all duration-150"
                    style={{
                      transform: `translate(${currentFrame.glat * 10}px, ${-currentFrame.glong * 8}px)`,
                    }}
                  />
                </div>

                <div className="w-full grid grid-cols-2 gap-2 text-center font-mono text-[10px] mt-2 pt-2 border-t border-white/5">
                  <div>
                    <span className="text-zinc-500 block">LATERAL</span>
                    <span className="font-bold text-white">{currentFrame.glat > 0 ? `+${currentFrame.glat}G R` : `${currentFrame.glat}G L`}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">LONGITUDINAL</span>
                    <span className="font-bold text-white">{currentFrame.glong > 0 ? `+${currentFrame.glong}G ACC` : `${currentFrame.glong}G BRK`}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Interactive Lap Progress Scrubber */}
            <div className="bg-black/40 p-3 rounded-lg border border-white/10 flex flex-col sm:flex-row items-center gap-4">
              <div className="flex items-center gap-2 font-mono text-xs font-bold text-white shrink-0">
                <RotateCcw size={14} className="text-[#00e5c8]" />
                <span>LAP PROGRESS: {currentFrame.pct}%</span>
              </div>
              <input
                type="range"
                min="0"
                max={LAP_TELEMETRY.length - 1}
                value={currentIdx}
                onChange={(e) => {
                  setCurrentIdx(Number(e.target.value));
                  setIsPlaying(false);
                }}
                className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-[#e10600]"
              />
              <span className="font-mono text-xs text-zinc-400 shrink-0">
                {currentFrame.zone}
              </span>
            </div>
          </div>
        )}

        {/* ── MODE 2: CIRCUIT RADAR ──────────────────────────────────── */}
        {activeTab === "radar" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
            {/* Track Map SVG Layout */}
            <div className="lg:col-span-2 relative bg-black/60 rounded-xl p-6 border border-white/10 flex items-center justify-center min-h-[300px]">
              <svg viewBox="0 0 100 100" className="w-full max-w-[420px] h-auto">
                {/* Circuit Track Path: Sector 1 (Purple), Sector 2 (Green), Sector 3 (Yellow) */}
                <path
                  d="M 25 75 L 70 75 Q 75 75 75 60 L 75 35 Q 75 20 60 20 L 30 20 Q 15 20 15 35 L 15 65 Q 15 75 25 75"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.15)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                {/* Sector 1: Start to T4 */}
                <path
                  d="M 25 75 L 70 75 Q 75 75 75 60"
                  fill="none"
                  stroke="#bd34fe"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Sector 2: T4 to T10 */}
                <path
                  d="M 75 60 L 75 35 Q 75 20 60 20 L 45 20"
                  fill="none"
                  stroke="#00d26a"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Sector 3: T10 to Finish */}
                <path
                  d="M 45 20 L 30 20 Q 15 20 15 35 L 15 65 Q 15 75 25 75"
                  fill="none"
                  stroke="#ffd000"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />

                {/* DRS Activation Line */}
                <path
                  d="M 32 75 L 65 75"
                  fill="none"
                  stroke="#00f5d4"
                  strokeWidth="4"
                  strokeDasharray="2 2"
                />

                {/* Animated Car Beacon */}
                <circle
                  cx={currentFrame.x}
                  cy={currentFrame.y}
                  r="3.5"
                  fill="#ffffff"
                  stroke="#e10600"
                  strokeWidth="2"
                  className="animate-pulse"
                />
              </svg>

              {/* Legend overlay */}
              <div className="absolute bottom-3 left-4 flex flex-wrap gap-3 font-mono text-[10px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#bd34fe]" />
                  <span className="text-zinc-300">SECTOR 1</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00d26a]" />
                  <span className="text-zinc-300">SECTOR 2</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ffd000]" />
                  <span className="text-zinc-300">SECTOR 3</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-1 bg-[#00f5d4]" />
                  <span className="text-[#00f5d4]">DRS ZONE</span>
                </div>
              </div>
            </div>

            {/* Circuit Telemetry Summary */}
            <div className="space-y-3 font-mono text-xs">
              <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                <span className="text-zinc-500 block text-[10px]">TRACK SPECS</span>
                <span className="font-bold text-white text-sm">ALBERT PARK CIRCUIT</span>
                <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
                  <div>LENGTH: <strong className="text-white">5.278 KM</strong></div>
                  <div>TURNS: <strong className="text-white">14 CORNERS</strong></div>
                  <div>DRS ZONES: <strong className="text-[#00f5d4]">4 ZONES</strong></div>
                  <div>LAP RECORD: <strong className="text-white">1:19.813</strong></div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                <span className="text-zinc-500 block text-[10px]">BEACON TELEMETRY</span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-white font-bold">{currentFrame.zone}</span>
                  <span className="text-[#00e5c8] font-bold">{displaySpeed} {speedUnit}</span>
                </div>
                <div className="mt-1 text-[11px] text-zinc-400">
                  GEAR: <strong className="text-[#ffd000]">{currentFrame.gear}</strong> · RPM: <strong className="text-white">{currentFrame.rpm}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── MODE 3: BATTLE DELTA (HEAD-TO-HEAD) ────────────────────── */}
        {activeTab === "battle" && (
          <div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              {/* Driver 1: VER */}
              <div className="p-4 rounded-lg bg-[#3671C6]/10 border-l-4 border-l-[#3671C6] border border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-[#3671C6] font-bold block">RED BULL RACING</span>
                    <span className="font-mono text-base font-bold text-white">MAX VERSTAPPEN #1</span>
                  </div>
                  <span className="px-2 py-1 rounded bg-[#3671C6]/20 font-mono text-xs font-bold text-white">P1</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-500 block">TOP SPEED</span>
                    <span className="font-bold text-white">338 KM/H</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">T1 APEX</span>
                    <span className="font-bold text-emerald-400">126 KM/H</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">BEST LAP</span>
                    <span className="font-bold text-[#bd34fe]">1:20.140</span>
                  </div>
                </div>
              </div>

              {/* Driver 2: NOR */}
              <div className="p-4 rounded-lg bg-[#FF8000]/10 border-l-4 border-l-[#FF8000] border border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono text-[#FF8000] font-bold block">MCLAREN F1</span>
                    <span className="font-mono text-base font-bold text-white">LANDO NORRIS #4</span>
                  </div>
                  <span className="px-2 py-1 rounded bg-[#FF8000]/20 font-mono text-xs font-bold text-white">P2 (+0.142s)</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-500 block">TOP SPEED</span>
                    <span className="font-bold text-white">335 KM/H</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">T1 APEX</span>
                    <span className="font-bold text-zinc-300">124 KM/H</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">BEST LAP</span>
                    <span className="font-bold text-zinc-200">1:20.282</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Corner Battle Delta Breakdown */}
            <div className="p-4 rounded-lg bg-black/40 border border-white/10 font-mono text-xs">
              <span className="text-[10px] font-bold text-zinc-400 tracking-wider block mb-3">
                SECTOR & CORNER DELTA ANALYSIS
              </span>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 rounded bg-white/5">
                  <span className="font-bold text-white">TURN 1 BRAKING ZONE</span>
                  <span className="text-emerald-400 font-bold">VER -0.045s (Earlier Throttle Application)</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-white/5">
                  <span className="font-bold text-white">SECTOR 2 HIGH SPEED SWEEPS</span>
                  <span className="text-[#FF8000] font-bold">NOR -0.082s (McLaren Downforce Advantage)</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded bg-white/5">
                  <span className="font-bold text-white">MAIN STRAIGHT DRS SPRINT</span>
                  <span className="text-emerald-400 font-bold">VER -0.179s (Honda RBPT Top End)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── MODE 4: RACE RADIO & INCIDENT LOG ──────────────────────── */}
        {activeTab === "radio" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Radio Clips with Interactive Player */}
            <div className="space-y-2.5">
              <span className="text-[10px] font-mono font-bold tracking-wider text-zinc-400 block mb-1">
                PADDOCK RADIO WIRE
              </span>
              {RADIO_CLIPS.map((clip, idx) => (
                <div
                  key={clip.id}
                  onClick={() => handleRadioPlay(idx)}
                  className={`p-3 rounded-lg border transition-all cursor-pointer ${
                    selectedRadio === idx
                      ? "bg-white/10 border-[#00e5c8]/50 shadow-md"
                      : "bg-black/40 border-white/5 hover:bg-white/5"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono mb-1">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Radio size={12} className={selectedRadio === idx ? "text-[#00e5c8]" : "text-zinc-500"} />
                      {clip.code} · {clip.driver}
                    </span>
                    <span className="text-[10px] text-zinc-500">{clip.time}</span>
                  </div>
                  <p className="font-sans text-xs text-zinc-300 italic">
                    "{clip.text}"
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[10px] font-mono">
                    <span className="text-zinc-400">{clip.role}</span>
                    <span className="text-emerald-400 font-bold">{clip.status}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Audio Waveform Simulator & Official Incident Feed */}
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-lg bg-black/60 border border-white/10 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-zinc-400 font-bold mb-2">
                  {isPlayingRadioAudio ? "TRANSMITTING RADIO CHATTER..." : "RADIO AUDIO MONITOR"}
                </span>

                {/* Animated Audio Equalizer Bars */}
                <div className="flex items-center gap-1.5 h-12 my-2">
                  {Array.from({ length: 18 }).map((_, i) => (
                    <div
                      key={i}
                      className={`w-1 rounded-full transition-all duration-100 ${
                        isPlayingRadioAudio ? "bg-[#00e5c8] animate-pulse" : "bg-zinc-700"
                      }`}
                      style={{
                        height: isPlayingRadioAudio
                          ? `${Math.max(12, Math.sin(i * 1.5 + Date.now() / 100) * 44 + 4)}px`
                          : "8px",
                      }}
                    />
                  ))}
                </div>

                <button
                  onClick={() => handleRadioPlay(selectedRadio)}
                  className="mt-2 px-3 py-1 rounded bg-[#00e5c8]/20 hover:bg-[#00e5c8]/30 border border-[#00e5c8]/40 text-[#00e5c8] text-xs font-bold transition-colors cursor-pointer"
                >
                  ▶ LISTEN TO TRANSMISSION (RADIO CHIRP FX)
                </button>
              </div>

              {/* Race Control Incidents */}
              <div className="p-3.5 rounded-lg bg-black/40 border border-white/5">
                <span className="text-[10px] text-zinc-400 font-bold block mb-2">
                  OFFICIAL FIA RACE CONTROL LOG
                </span>
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-start gap-2 text-zinc-300">
                    <span className="text-[#ffd000] font-bold shrink-0">14:41</span>
                    <span>CAR 16 (LEC) NOTED · TRACK LIMITS TURN 4 (STRIKE 2)</span>
                  </div>
                  <div className="flex items-start gap-2 text-zinc-300">
                    <span className="text-emerald-400 font-bold shrink-0">14:38</span>
                    <span>TRACK STATUS GREEN · SECTOR 1 INCIDENT CLEARED</span>
                  </div>
                  <div className="flex items-start gap-2 text-zinc-300">
                    <span className="text-[#00f5d4] font-bold shrink-0">14:35</span>
                    <span>DRS ENABLED BY RACE DIRECTOR</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PitWallHero;
