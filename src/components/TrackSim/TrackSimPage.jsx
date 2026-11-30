// src/components/TrackSim/TrackSimPage.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Play,
  Pause,
  Radio,
  Flag,
  Compass,
  Users,
  GitCompare,
  Gauge,
  Thermometer,
  Wind,
  Droplets,
  Loader2,
  Volume2,
  MapPin,
  AlertTriangle,
} from "lucide-react";

import { requestJson } from "../../common/api/httpClient";
import { useEvents } from "../Events/useEvents";
import {
  CIRCUITS_CATALOG,
  matchCircuitByEvent,
} from "../../common/maps/circuitGeoJson";
import { buildOpenF1ToLatLngMapper } from "../../common/maps/openf1Transform";
import LeafletTrackMap from "../Maps/LeafletTrackMap";

const OPENF1 = "https://api.openf1.org/v1";

const TIRE_BADGE = {
  SOFT: { label: "S", color: "#ff2a38", bg: "rgba(255,42,56,0.16)" },
  MEDIUM: { label: "M", color: "#ffd000", bg: "rgba(255,208,0,0.16)" },
  HARD: { label: "H", color: "#e8eaf0", bg: "rgba(232,234,240,0.16)" },
  INTERMEDIATE: { label: "I", color: "#00d26a", bg: "rgba(0,210,106,0.16)" },
  WET: { label: "W", color: "#2e93ff", bg: "rgba(46,147,255,0.16)" },
};

const formatLapTime = (secs) => {
  if (!secs || !Number.isFinite(secs)) return "—";
  const m = Math.floor(secs / 60);
  const s = (secs % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
};

const fetchOpenF1 = async (path) => {
  const data = await requestJson(`${OPENF1}${path}`, {
    source: "openf1",
    timeoutMs: 12000,
    maxRetries: 1,
  });
  return Array.isArray(data) ? data : [];
};

/** Binary search nearest point <= targetMs */
const findPointAtTime = (points, targetMs) => {
  if (!points || !points.length) return null;
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (points[mid]._ms <= targetMs) lo = mid;
    else hi = mid - 1;
  }
  return points[lo];
};

export const TrackSimPage = ({ year = "2026" }) => {
  const [simMode, setSimMode] = useState("replay"); // 'replay' | 'duel' | 'explorer'
  const [mobileSheetTab, setMobileSheetTab] = useState("timing"); // 'timing' | 'telemetry' | 'radio'
  const [selectedMeetingKey, setSelectedMeetingKey] = useState("");
  const [selectedSessionKey, setSelectedSessionKey] = useState("");
  const [geoLatLngs, setGeoLatLngs] = useState([]);

  // Replay window & playback state
  const [windowOffsetSec, setWindowOffsetSec] = useState(120); // start 2 mins into session
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(2);
  const [playheadPct, setPlayheadPct] = useState(0); // 0..100 within loaded 90s window
  const [selectedDriverNum, setSelectedDriverNum] = useState(null);

  // Duel mode state
  const [duelDriverA, setDuelDriverA] = useState("");
  const [duelDriverB, setDuelDriverB] = useState("");
  const [duelLapNum, setDuelLapNum] = useState(2);
  const [duelProgress, setDuelProgress] = useState(0); // 0..100%
  const [duelPlaying, setDuelPlaying] = useState(false);

  // Explorer mode state
  const [explorerCircuitId, setExplorerCircuitId] = useState(CIRCUITS_CATALOG[0].id);

  // Audio player ref for real OpenF1 team radio MP3s
  const audioRef = useRef(null);
  const [activeAudioUrl, setActiveAudioUrl] = useState(null);

  // 1. Load season meetings
  const { data: eventsData = [] } = useEvents(year, null);

  const completedOrLiveMeetings = useMemo(() => {
    const now = Date.now();
    return [...eventsData]
      .filter((e) => e?.meeting_key && e?.date_start && new Date(e.date_start).getTime() <= now)
      .sort((a, b) => new Date(b.date_start) - new Date(a.date_start));
  }, [eventsData]);

  // Default to latest started meeting
  useEffect(() => {
    if (!selectedMeetingKey && completedOrLiveMeetings.length > 0) {
      setSelectedMeetingKey(String(completedOrLiveMeetings[0].meeting_key));
    }
  }, [completedOrLiveMeetings, selectedMeetingKey]);

  const currentMeeting = useMemo(
    () =>
      completedOrLiveMeetings.find((m) => String(m.meeting_key) === String(selectedMeetingKey)) ||
      completedOrLiveMeetings[0] ||
      null,
    [completedOrLiveMeetings, selectedMeetingKey]
  );

  const activeCircuit = useMemo(() => {
    if (simMode === "explorer") {
      return CIRCUITS_CATALOG.find((c) => c.id === explorerCircuitId) || CIRCUITS_CATALOG[0];
    }
    if (!currentMeeting) return CIRCUITS_CATALOG[0];
    return matchCircuitByEvent(
      currentMeeting.meeting_name,
      currentMeeting.circuit_short_name,
      currentMeeting.location,
      currentMeeting.country_name
    );
  }, [simMode, explorerCircuitId, currentMeeting]);

  // 2. Fetch sessions for meeting
  const { data: sessions = [], isLoading: sessionsLoading } = useQuery({
    queryKey: ["tracksim-sessions", selectedMeetingKey],
    queryFn: () => fetchOpenF1(`/sessions?meeting_key=${encodeURIComponent(selectedMeetingKey)}`),
    enabled: Boolean(selectedMeetingKey) && simMode !== "explorer",
    staleTime: 10 * 60 * 1000,
  });

  // Auto-pick Race (or latest session)
  useEffect(() => {
    if (!sessions.length) return;
    const race =
      sessions.find((s) => (s.session_name || "").toLowerCase() === "race") ||
      sessions[sessions.length - 1];
    if (race && !sessions.some((s) => String(s.session_key) === String(selectedSessionKey))) {
      setSelectedSessionKey(String(race.session_key));
    }
  }, [sessions, selectedSessionKey]);

  const currentSession = useMemo(
    () => sessions.find((s) => String(s.session_key) === String(selectedSessionKey)) || null,
    [sessions, selectedSessionKey]
  );

  // 3. Fetch drivers, stints, laps, weather, race control, team radio for selected session
  const { data: drivers = [] } = useQuery({
    queryKey: ["tracksim-drivers", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/drivers?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 30 * 60 * 1000,
  });

  const { data: positions = [] } = useQuery({
    queryKey: ["tracksim-positions", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/position?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode === "replay",
    staleTime: 10 * 60 * 1000,
  });

  const { data: stints = [] } = useQuery({
    queryKey: ["tracksim-stints", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/stints?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode === "replay",
    staleTime: 10 * 60 * 1000,
  });

  const { data: laps = [] } = useQuery({
    queryKey: ["tracksim-laps", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/laps?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 10 * 60 * 1000,
  });

  const { data: weather = [] } = useQuery({
    queryKey: ["tracksim-weather", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/weather?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 10 * 60 * 1000,
  });

  const { data: raceControl = [] } = useQuery({
    queryKey: ["tracksim-rc", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/race_control?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode === "replay",
    staleTime: 10 * 60 * 1000,
  });

  const { data: teamRadio = [] } = useQuery({
    queryKey: ["tracksim-radio", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/team_radio?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode === "replay",
    staleTime: 10 * 60 * 1000,
  });

  // Auto-select top 2 drivers for Duel mode
  useEffect(() => {
    if (drivers.length >= 2 && (!duelDriverA || !duelDriverB)) {
      setDuelDriverA(String(drivers[0].driver_number));
      setDuelDriverB(String(drivers[1].driver_number));
    }
  }, [drivers, duelDriverA, duelDriverB]);

  // 4. Fetch 90-second real OpenF1 /location window for 20-Car Replay
  const windowBounds = useMemo(() => {
    if (!currentSession?.date_start) return null;
    const startMs = new Date(currentSession.date_start).getTime() + windowOffsetSec * 1000;
    const endMs = startMs + 90 * 1000;
    return {
      startMs,
      endMs,
      startIso: new Date(startMs).toISOString(),
      endIso: new Date(endMs).toISOString(),
    };
  }, [currentSession?.date_start, windowOffsetSec]);

  const { data: replayLocations = [], isLoading: locationsLoading } = useQuery({
    queryKey: ["tracksim-locations", selectedSessionKey, windowOffsetSec],
    queryFn: () =>
      fetchOpenF1(
        `/location?session_key=${encodeURIComponent(selectedSessionKey)}&date>=${encodeURIComponent(
          windowBounds.startIso
        )}&date<=${encodeURIComponent(windowBounds.endIso)}`
      ),
    enabled: Boolean(selectedSessionKey && windowBounds && simMode === "replay"),
    staleTime: 15 * 60 * 1000,
  });

  // Group replay locations by driver_number
  const locationsByDriver = useMemo(() => {
    const map = new Map();
    for (const pt of replayLocations) {
      if (!pt?.driver_number || !pt?.date) continue;
      const ms = new Date(pt.date).getTime();
      if (!Number.isFinite(ms)) continue;
      const key = String(pt.driver_number);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ ...pt, _ms: ms });
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a._ms - b._ms);
    }
    return map;
  }, [replayLocations]);

  // Build affine transform from first driver with enough location points
  const replayMapper = useMemo(() => {
    if (!geoLatLngs.length || !locationsByDriver.size) return null;
    let bestDriverPts = [];
    for (const pts of locationsByDriver.values()) {
      if (pts.length > bestDriverPts.length) bestDriverPts = pts;
    }
    return buildOpenF1ToLatLngMapper(bestDriverPts, geoLatLngs);
  }, [locationsByDriver, geoLatLngs]);

  // 5. Playback loop for 20-Car Replay
  useEffect(() => {
    if (!isPlaying || simMode !== "replay") return;
    const id = setInterval(() => {
      setPlayheadPct((prev) => {
        const next = prev + (0.4 * playbackRate) / 1;
        return next >= 100 ? 0 : next;
      });
    }, 150);
    return () => clearInterval(id);
  }, [isPlaying, playbackRate, simMode]);

  const currentReplayMs = useMemo(() => {
    if (!windowBounds) return 0;
    return windowBounds.startMs + ((windowBounds.endMs - windowBounds.startMs) * playheadPct) / 100;
  }, [windowBounds, playheadPct]);

  // 6. Duel Mode: Fetch real /location + /car_data for Driver A & B on chosen lap
  const duelLapWindows = useMemo(() => {
    const findLap = (drvNum) =>
      laps.find(
        (l) =>
          String(l.driver_number) === String(drvNum) &&
          Number(l.lap_number) === Number(duelLapNum) &&
          l.date_start &&
          l.lap_duration
      );
    const lapA = findLap(duelDriverA);
    const lapB = findLap(duelDriverB);
    return { lapA, lapB };
  }, [laps, duelDriverA, duelDriverB, duelLapNum]);

  const { data: duelDataA, isLoading: duelLoadingA } = useQuery({
    queryKey: ["tracksim-duel", selectedSessionKey, duelDriverA, duelLapNum],
    queryFn: async () => {
      const lap = duelLapWindows.lapA;
      if (!lap) return { loc: [], car: [] };
      const s = new Date(lap.date_start).toISOString();
      const e = new Date(new Date(lap.date_start).getTime() + lap.lap_duration * 1000).toISOString();
      const [loc, car] = await Promise.all([
        fetchOpenF1(`/location?session_key=${selectedSessionKey}&driver_number=${duelDriverA}&date>=${s}&date<=${e}`),
        fetchOpenF1(`/car_data?session_key=${selectedSessionKey}&driver_number=${duelDriverA}&date>=${s}&date<=${e}`),
      ]);
      return { loc, car };
    },
    enabled: Boolean(simMode === "duel" && selectedSessionKey && duelLapWindows.lapA),
    staleTime: 15 * 60 * 1000,
  });

  const { data: duelDataB, isLoading: duelLoadingB } = useQuery({
    queryKey: ["tracksim-duel", selectedSessionKey, duelDriverB, duelLapNum],
    queryFn: async () => {
      const lap = duelLapWindows.lapB;
      if (!lap) return { loc: [], car: [] };
      const s = new Date(lap.date_start).toISOString();
      const e = new Date(new Date(lap.date_start).getTime() + lap.lap_duration * 1000).toISOString();
      const [loc, car] = await Promise.all([
        fetchOpenF1(`/location?session_key=${selectedSessionKey}&driver_number=${duelDriverB}&date>=${s}&date<=${e}`),
        fetchOpenF1(`/car_data?session_key=${selectedSessionKey}&driver_number=${duelDriverB}&date>=${s}&date<=${e}`),
      ]);
      return { loc, car };
    },
    enabled: Boolean(simMode === "duel" && selectedSessionKey && duelLapWindows.lapB),
    staleTime: 15 * 60 * 1000,
  });

  const duelMapper = useMemo(() => {
    const pts = duelDataA?.loc?.length ? duelDataA.loc : duelDataB?.loc || [];
    if (!pts.length || !geoLatLngs.length) return null;
    return buildOpenF1ToLatLngMapper(pts, geoLatLngs);
  }, [duelDataA, duelDataB, geoLatLngs]);

  useEffect(() => {
    if (!duelPlaying || simMode !== "duel") return;
    const id = setInterval(() => {
      setDuelProgress((p) => (p + 1.2 >= 100 ? 0 : p + 1.2));
    }, 120);
    return () => clearInterval(id);
  }, [duelPlaying, simMode]);

  // 7. Build live Timing Tower + Map Car Markers
  const timingRows = useMemo(() => {
    if (!drivers.length) return [];
    const latestPosByDriver = new Map();
    for (const p of positions) {
      const ms = p.date ? new Date(p.date).getTime() : 0;
      if (currentReplayMs && ms > currentReplayMs) continue;
      latestPosByDriver.set(String(p.driver_number), p.position);
    }

    const latestStintByDriver = new Map();
    for (const s of stints) {
      latestStintByDriver.set(String(s.driver_number), s);
    }

    const latestLapByDriver = new Map();
    for (const l of laps) {
      if (l.lap_duration) {
        latestLapByDriver.set(String(l.driver_number), l);
      }
    }

    return drivers
      .map((d) => {
        const key = String(d.driver_number);
        const pos = latestPosByDriver.get(key) ?? 99;
        const stint = latestStintByDriver.get(key);
        const lap = latestLapByDriver.get(key);
        const pts = locationsByDriver.get(key);
        const pt = pts && currentReplayMs ? findPointAtTime(pts, currentReplayMs) : null;
        const latLng = pt && replayMapper ? replayMapper(pt.x, pt.y) : null;

        return {
          driverNumber: d.driver_number,
          acronym: d.name_acronym || `#${d.driver_number}`,
          fullName: d.full_name || d.broadcast_name,
          teamName: d.team_name,
          color: d.team_colour ? `#${d.team_colour}` : "#00e5c8",
          position: pos,
          compound: stint?.compound || null,
          lapTime: lap?.lap_duration || null,
          latLng,
        };
      })
      .sort((a, b) => a.position - b.position);
  }, [drivers, positions, stints, laps, locationsByDriver, currentReplayMs, replayMapper]);

  // Map cars depending on mode
  const mapCars = useMemo(() => {
    if (simMode === "explorer") return [];
    if (simMode === "duel") {
      const out = [];
      const addDuelCar = (drvNum, data) => {
        const d = drivers.find((x) => String(x.driver_number) === String(drvNum));
        if (!d || !data?.loc?.length || !duelMapper) return;
        const idx = Math.min(data.loc.length - 1, Math.floor((duelProgress / 100) * (data.loc.length - 1)));
        const pt = data.loc[idx];
        const latLng = duelMapper(pt.x, pt.y);
        if (latLng) {
          out.push({
            driverNumber: d.driver_number,
            acronym: d.name_acronym,
            color: d.team_colour ? `#${d.team_colour}` : "#00e5c8",
            latLng,
          });
        }
      };
      addDuelCar(duelDriverA, duelDataA);
      addDuelCar(duelDriverB, duelDataB);
      return out;
    }
    return timingRows.filter((r) => r.latLng);
  }, [simMode, timingRows, drivers, duelDriverA, duelDriverB, duelDataA, duelDataB, duelMapper, duelProgress]);

  const duelSampleA = useMemo(() => {
    const arr = duelDataA?.car || [];
    if (!arr.length) return null;
    return arr[Math.min(arr.length - 1, Math.floor((duelProgress / 100) * (arr.length - 1)))];
  }, [duelDataA, duelProgress]);

  const duelSampleB = useMemo(() => {
    const arr = duelDataB?.car || [];
    if (!arr.length) return null;
    return arr[Math.min(arr.length - 1, Math.floor((duelProgress / 100) * (arr.length - 1)))];
  }, [duelDataB, duelProgress]);

  const latestWeather = weather[weather.length - 1] || null;

  const playRadioClip = (url) => {
    if (!url) return;
    setActiveAudioUrl(url);
    if (audioRef.current) {
      audioRef.current.src = url;
      audioRef.current.play().catch(() => {});
    }
  };

  return (
    <div className="app-shell py-3 sm:py-5 space-y-4">
      <audio ref={audioRef} onEnded={() => setActiveAudioUrl(null)} className="hidden" />

      {/* ── TOP HEADER & MODE SWITCHER ── */}
      <div className="cockpit-surface p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06]">
          {[
            { key: "replay", label: "20-Car Replay", icon: Users },
            { key: "duel", label: "Ghost Duel", icon: GitCompare },
            { key: "explorer", label: "Circuits", icon: Compass },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setSimMode(m.key)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer min-h-[38px] ${
                simMode === m.key
                  ? "bg-white text-black font-semibold shadow-sm"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <m.icon size={13} />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {/* Real Session Selectors or Explorer Circuit Selector */}
        {simMode === "explorer" ? (
          <select
            value={explorerCircuitId}
            onChange={(e) => setExplorerCircuitId(e.target.value)}
            className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 text-xs text-white min-h-[40px]"
          >
            {CIRCUITS_CATALOG.map((c) => (
              <option key={c.id} value={c.id}>
                {c.country} — {c.name}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedMeetingKey}
              onChange={(e) => {
                setSelectedMeetingKey(e.target.value);
                setSelectedSessionKey("");
                setIsPlaying(false);
              }}
              className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 text-xs text-white min-h-[40px] max-w-[220px]"
            >
              {completedOrLiveMeetings.map((m) => (
                <option key={m.meeting_key} value={m.meeting_key}>
                  {m.meeting_name}
                </option>
              ))}
            </select>

            <select
              value={selectedSessionKey}
              onChange={(e) => {
                setSelectedSessionKey(e.target.value);
                setIsPlaying(false);
                setPlayheadPct(0);
              }}
              disabled={sessionsLoading}
              className="bg-white/[0.04] border border-white/10 rounded-lg px-3 py-2 text-xs text-white min-h-[40px]"
            >
              {sessions.map((s) => (
                <option key={s.session_key} value={s.session_key}>
                  {s.session_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* ── REAL WEATHER STRIP (minimal quiet bar) ── */}
      {simMode !== "explorer" && latestWeather && (
        <div className="flex flex-wrap items-center gap-5 px-4 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs text-zinc-400">
          <span className="font-medium text-zinc-200">Trackside Weather</span>
          <span className="flex items-center gap-1.5">
            <Thermometer size={13} className="text-zinc-500" />
            Track <strong className="text-zinc-100">{latestWeather.track_temperature}°C</strong> · Air{" "}
            <strong className="text-zinc-100">{latestWeather.air_temperature}°C</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Wind size={13} className="text-zinc-500" />
            Wind <strong className="text-zinc-100">{latestWeather.wind_speed} m/s</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <Droplets size={13} className="text-zinc-500" />
            Humidity <strong className="text-zinc-100">{latestWeather.humidity}%</strong> ·{" "}
            <strong className="text-zinc-100">{latestWeather.rainfall ? "Wet" : "Dry"}</strong>
          </span>
        </div>
      )}

      {/* ── MAIN WORKSPACE: MOBILE SPLIT-SHEET + DESKTOP 2-COLUMN ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4 items-start">
        {/* LEFT / TOP: REAL OPENSTREETMAP + GEOJSON + PLAYBACK BAR */}
        <div className="space-y-3 lg:sticky lg:top-4">
          <LeafletTrackMap
            circuit={activeCircuit}
            cars={mapCars}
            selectedDriverNumber={selectedDriverNum}
            onSelectDriver={(num) => setSelectedDriverNum(num)}
            onGeoPointsLoaded={setGeoLatLngs}
            heightClass="h-[42vh] min-h-[280px] lg:h-[520px]"
          />

          {/* Replay Controls Bar */}
          {simMode === "replay" && (
            <div className="cockpit-surface rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#e10600] text-white font-mono text-xs font-bold cursor-pointer min-h-[38px]"
                  >
                    {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                    <span>{isPlaying ? "PAUSE" : "PLAY REPLAY"}</span>
                  </button>
                  {[1, 2, 4].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackRate(spd)}
                      className={`px-2 py-1 rounded font-mono text-[11px] font-bold cursor-pointer min-h-[34px] ${
                        playbackRate === spd
                          ? "bg-[#00e5c8]/20 text-[#00e5c8] border border-[#00e5c8]/40"
                          : "bg-black/40 text-zinc-400 border border-white/10"
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>

                {/* Window offset jump (load different 90s slices of the session) */}
                <div className="flex items-center gap-1.5 font-mono text-[11px]">
                  <span className="text-zinc-400">WINDOW:</span>
                  {[
                    { label: "START", sec: 60 },
                    { label: "+15m", sec: 900 },
                    { label: "+30m", sec: 1800 },
                    { label: "+60m", sec: 3600 },
                  ].map((w) => (
                    <button
                      key={w.sec}
                      type="button"
                      onClick={() => {
                        setWindowOffsetSec(w.sec);
                        setPlayheadPct(0);
                      }}
                      className={`px-2 py-1 rounded cursor-pointer ${
                        windowOffsetSec === w.sec
                          ? "bg-white/15 text-white font-bold"
                          : "bg-black/40 text-zinc-400 hover:text-white"
                      }`}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={playheadPct}
                  onChange={(e) => {
                    setPlayheadPct(Number(e.target.value));
                    setIsPlaying(false);
                  }}
                  className="w-full accent-[#e10600] cursor-pointer"
                />
                <span className="font-mono text-[11px] text-zinc-300 shrink-0 tabular-nums">
                  {currentReplayMs
                    ? new Date(currentReplayMs).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })
                    : "—"}
                </span>
              </div>

              {locationsLoading && (
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#00e5c8]">
                  <Loader2 size={12} className="animate-spin" />
                  <span>Fetching real OpenF1 GPS coordinates for 20 cars...</span>
                </div>
              )}
              {!locationsLoading && replayLocations.length === 0 && (
                <div className="flex items-center gap-2 font-mono text-[11px] text-amber-400">
                  <AlertTriangle size={12} />
                  <span>No OpenF1 /location telemetry in this 90s window — try another window or session.</span>
                </div>
              )}
            </div>
          )}

          {/* Duel Scrubber */}
          {simMode === "duel" && (
            <div className="cockpit-surface rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDuelPlaying((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#e10600] text-white font-mono text-xs font-bold cursor-pointer min-h-[38px]"
                >
                  {duelPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span>{duelPlaying ? "PAUSE DUEL" : "RACE GHOSTS"}</span>
                </button>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.5"
                  value={duelProgress}
                  onChange={(e) => {
                    setDuelProgress(Number(e.target.value));
                    setDuelPlaying(false);
                  }}
                  className="flex-1 accent-[#00e5c8] cursor-pointer"
                />
                <span className="font-mono text-xs text-zinc-300 tabular-nums">
                  {Math.round(duelProgress)}%
                </span>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT / BOTTOM: MOBILE TABBED TELEMETRY SHEET */}
        <div className="cockpit-surface rounded-lg p-3 sm:p-4 space-y-3">
          {simMode === "explorer" && (
            <div className="space-y-4 font-mono">
              <div>
                <span className="text-[10px] text-[#00e5c8] font-bold tracking-widest">
                  OFFICIAL CIRCUIT DOSSIER
                </span>
                <h2 className="text-xl font-black text-white mt-0.5">{activeCircuit.name}</h2>
                <p className="text-xs text-zinc-400 flex items-center gap-1 mt-1">
                  <MapPin size={12} className="text-zinc-500" />
                  {activeCircuit.city}, {activeCircuit.country}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded bg-black/40 border border-white/10">
                  <span className="text-[10px] text-zinc-500 block">TRACK LENGTH</span>
                  <strong className="text-white text-sm">{activeCircuit.lengthKm} KM</strong>
                </div>
                <div className="p-3 rounded bg-black/40 border border-white/10">
                  <span className="text-[10px] text-zinc-500 block">RACE LAPS</span>
                  <strong className="text-white text-sm">{activeCircuit.laps} LAPS</strong>
                </div>
                <div className="p-3 rounded bg-black/40 border border-white/10">
                  <span className="text-[10px] text-zinc-500 block">CORNERS / DRS</span>
                  <strong className="text-[#00e5c8] text-sm">
                    {activeCircuit.corners} Turns · {activeCircuit.drsZones} DRS
                  </strong>
                </div>
                <div className="p-3 rounded bg-black/40 border border-white/10">
                  <span className="text-[10px] text-zinc-500 block">DOWNFORCE</span>
                  <strong className="text-[#ffd000] text-sm">{activeCircuit.downforce}</strong>
                </div>
              </div>
              <div className="p-3 rounded bg-black/40 border border-white/10 text-xs">
                <span className="text-[10px] text-zinc-500 block">LAP RECORD</span>
                <strong className="text-white">{activeCircuit.record}</strong>
              </div>
              <div className="p-3 rounded bg-black/40 border border-white/10 text-xs">
                <span className="text-[10px] text-zinc-500 block">PIRELLI COMPOUNDS</span>
                <strong className="text-white">{activeCircuit.tires}</strong>
              </div>
            </div>
          )}

          {simMode === "duel" && (
            <div className="space-y-4 font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={duelDriverA}
                  onChange={(e) => setDuelDriverA(e.target.value)}
                  className="bg-black/50 border border-white/15 rounded px-2.5 py-2 text-xs text-white min-h-[40px]"
                >
                  {drivers.map((d) => (
                    <option key={d.driver_number} value={d.driver_number}>
                      {d.name_acronym} #{d.driver_number}
                    </option>
                  ))}
                </select>
                <select
                  value={duelDriverB}
                  onChange={(e) => setDuelDriverB(e.target.value)}
                  className="bg-black/50 border border-white/15 rounded px-2.5 py-2 text-xs text-white min-h-[40px]"
                >
                  {drivers.map((d) => (
                    <option key={d.driver_number} value={d.driver_number}>
                      {d.name_acronym} #{d.driver_number}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={78}
                  value={duelLapNum}
                  onChange={(e) => setDuelLapNum(Number(e.target.value) || 1)}
                  className="bg-black/50 border border-white/15 rounded px-2.5 py-2 text-xs text-white min-h-[40px]"
                  placeholder="Lap #"
                />
              </div>

              {(duelLoadingA || duelLoadingB) && (
                <div className="flex items-center gap-2 text-xs text-[#00e5c8]">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Loading real OpenF1 car telemetry for Lap {duelLapNum}...</span>
                </div>
              )}

              {/* Live Side-by-Side Real Car Data Readout */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { drvNum: duelDriverA, sample: duelSampleA, lap: duelLapWindows.lapA },
                  { drvNum: duelDriverB, sample: duelSampleB, lap: duelLapWindows.lapB },
                ].map((side, i) => {
                  const drv = drivers.find((d) => String(d.driver_number) === String(side.drvNum));
                  const color = drv?.team_colour ? `#${drv.team_colour}` : "#00e5c8";
                  return (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-black/40 border border-white/10"
                      style={{ borderTop: `3px solid ${color}` }}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-bold text-sm text-white">
                          {drv?.name_acronym || "—"}
                        </span>
                        <span className="text-[10px] text-zinc-400">
                          {side.lap ? formatLapTime(side.lap.lap_duration) : "No lap"}
                        </span>
                      </div>
                      <div className="space-y-1.5 text-xs tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-zinc-500">SPEED</span>
                          <strong className="text-white">{side.sample?.speed ?? "—"} km/h</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">GEAR / RPM</span>
                          <strong className="text-[#ffd000]">
                            G{side.sample?.n_gear ?? "—"} · {side.sample?.rpm ?? "—"}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">THROTTLE</span>
                          <strong className="text-[#00d26a]">{side.sample?.throttle ?? "—"}%</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">BRAKE</span>
                          <strong className="text-[#ff2a38]">{side.sample?.brake ?? "—"}%</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-zinc-500">DRS</span>
                          <strong className="text-[#00f5d4]">
                            {side.sample?.drs >= 10 ? "OPEN" : "CLOSED"}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {simMode === "replay" && (
            <>
              {/* Sheet Sub-Tabs */}
              <div className="flex items-center gap-1 p-1 rounded bg-black/40 border border-white/10">
                {[
                  { key: "timing", label: "TIMING TOWER", icon: Gauge },
                  { key: "radio", label: "TEAM RADIO", icon: Radio },
                  { key: "flags", label: "RACE CONTROL", icon: Flag },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setMobileSheetTab(t.key)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded font-mono text-[11px] font-bold cursor-pointer min-h-[38px] ${
                      mobileSheetTab === t.key
                        ? "bg-white/15 text-white"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <t.icon size={12} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              {mobileSheetTab === "timing" && (
                <div className="max-h-[420px] overflow-y-auto divide-y divide-white/5 font-mono text-xs">
                  {timingRows.map((row) => {
                    const tire = row.compound ? TIRE_BADGE[row.compound.toUpperCase()] : null;
                    const isSelected = String(selectedDriverNum) === String(row.driverNumber);
                    return (
                      <button
                        key={row.driverNumber}
                        type="button"
                        onClick={() =>
                          setSelectedDriverNum(isSelected ? null : row.driverNumber)
                        }
                        className={`w-full flex items-center justify-between px-2.5 py-2 text-left transition-colors cursor-pointer min-h-[42px] ${
                          isSelected ? "bg-white/10" : "hover:bg-white/5"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 text-zinc-400 font-bold tabular-nums">
                            {row.position < 99 ? `P${row.position}` : "—"}
                          </span>
                          <span
                            className="w-1 h-4 rounded-full shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <span className="font-bold text-white">{row.acronym}</span>
                          <span className="text-[10px] text-zinc-500 truncate hidden sm:inline">
                            {row.teamName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
                          {tire && (
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black"
                              style={{ color: tire.color, backgroundColor: tire.bg }}
                              title={row.compound}
                            >
                              {tire.label}
                            </span>
                          )}
                          <span className="text-zinc-300 text-[11px]">
                            {formatLapTime(row.lapTime)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  {!timingRows.length && (
                    <p className="py-8 text-center text-zinc-500">
                      Select a completed or live session to load real timing.
                    </p>
                  )}
                </div>
              )}

              {mobileSheetTab === "radio" && (
                <div className="max-h-[420px] overflow-y-auto space-y-2 font-mono text-xs">
                  {teamRadio.slice(-30).reverse().map((clip, i) => {
                    const drv = drivers.find(
                      (d) => String(d.driver_number) === String(clip.driver_number)
                    );
                    const isPlayingClip = activeAudioUrl === clip.recording_url;
                    return (
                      <div
                        key={clip.recording_url || i}
                        className="p-2.5 rounded bg-black/40 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-white">
                            {drv?.name_acronym || `#${clip.driver_number}`}
                          </span>
                          <span className="text-[10px] text-zinc-500 block">
                            {clip.date ? new Date(clip.date).toLocaleTimeString() : ""}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => playRadioClip(clip.recording_url)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-[11px] font-bold cursor-pointer min-h-[36px] ${
                            isPlayingClip
                              ? "bg-[#00e5c8] text-black"
                              : "bg-white/10 hover:bg-white/15 text-white"
                          }`}
                        >
                          <Volume2 size={12} />
                          <span>{isPlayingClip ? "PLAYING" : "PLAY MP3"}</span>
                        </button>
                      </div>
                    );
                  })}
                  {!teamRadio.length && (
                    <p className="py-8 text-center text-zinc-500">
                      No OpenF1 team radio recordings available for this session.
                    </p>
                  )}
                </div>
              )}

              {mobileSheetTab === "flags" && (
                <div className="max-h-[420px] overflow-y-auto space-y-2 font-mono text-xs">
                  {raceControl.slice(-40).reverse().map((msg, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded bg-black/40 border border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold text-[#ffd000]">
                          {msg.flag || msg.category || "RACE CONTROL"}
                        </span>
                        <span className="text-zinc-500">
                          {msg.lap_number ? `LAP ${msg.lap_number}` : ""}
                        </span>
                      </div>
                      <p className="text-zinc-200 text-[11px] leading-snug">{msg.message}</p>
                    </div>
                  ))}
                  {!raceControl.length && (
                    <p className="py-8 text-center text-zinc-500">
                      No FIA Race Control messages for this session.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrackSimPage;
