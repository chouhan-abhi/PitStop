// src/components/TrackSim/TrackSimPage.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  CategoryScale,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
} from "chart.js";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Radio,
  Flag,
  Compass,
  Users,
  GitCompare,
  Thermometer,
  Wind,
  Droplets,
  Volume2,
  VolumeX,
  RotateCcw,
  X,
  MapPin,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Video,
  Activity,
} from "lucide-react";

import { requestJson } from "../../common/api/httpClient";
import { useEvents } from "../Events/useEvents";
import { CIRCUITS_CATALOG, matchCircuitByEvent } from "../../common/maps/circuitGeoJson";
import { buildOpenF1ToLatLngMapper } from "../../common/maps/openf1Transform";
import MapLibre3DTrackMap from "../Maps/MapLibre3DTrackMap";
import TireLoader from "../Common/TireLoader";

ChartJS.register(LineElement, CategoryScale, LinearScale, PointElement, Tooltip, Legend);

const OPENF1 = "https://api.openf1.org/v1";

const TIRE_BADGE = {
  SOFT: { label: "S", color: "#e10600", bg: "rgba(225,6,0,0.22)" },
  MEDIUM: { label: "M", color: "#eab308", bg: "rgba(234,179,8,0.22)" },
  HARD: { label: "H", color: "#f4f4f5", bg: "rgba(244,244,245,0.18)" },
  INTERMEDIATE: { label: "I", color: "#22c55e", bg: "rgba(34,197,94,0.22)" },
  WET: { label: "W", color: "#3b82f6", bg: "rgba(59,130,246,0.22)" },
};

const HIGHLIGHT_COLORS = {
  overtake: { label: "Overtake", color: "#22c55e" },
  radio: { label: "Radio", color: "#a855f7" },
  pit: { label: "Pit Stop", color: "#38bdf8" },
  flag: { label: "Flag / SC", color: "#eab308" },
  incident: { label: "Incident", color: "#e10600" },
};

const fetchOpenF1 = async (path) => {
  const data = await requestJson(`${OPENF1}${path}`, {
    source: "openf1",
    timeoutMs: 12000,
    maxRetries: 1,
  });
  return Array.isArray(data) ? data : [];
};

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

const formatLapTime = (secs) => {
  if (!secs || !Number.isFinite(secs)) return "—";
  const m = Math.floor(secs / 60);
  const s = (secs % 60).toFixed(3).padStart(6, "0");
  return `${m}:${s}`;
};

export const TrackSimPage = ({ year = "2026" }) => {
  const [simMode, setSimMode] = useState("replay"); // 'replay' | 'explorer'
  const [selectedMeetingKey, setSelectedMeetingKey] = useState("");
  const [selectedSessionKey, setSelectedSessionKey] = useState("");
  const [geoLatLngs, setGeoLatLngs] = useState([]);

  // Lap-by-lap replay state
  const [activeLap, setActiveLap] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(2);
  const [playheadPct, setPlayheadPct] = useState(0); // 0..100 within activeLap

  // Driver follow & bottom comparison deck
  const [selectedDriverNum, setSelectedDriverNum] = useState(null);
  const [followDriver, setFollowDriver] = useState(false);
  const [compareDriverA, setCompareDriverA] = useState("");
  const [compareDriverB, setCompareDriverB] = useState("");
  const [showMobileTower, setShowMobileTower] = useState(true);
  const [highlightFilter, setHighlightFilter] = useState("all");

  // Explorer mode
  const [explorerCircuitId, setExplorerCircuitId] = useState(CIRCUITS_CATALOG[0].id);

  // Audio player for radio highlights
  const audioRef = useRef(null);
  const [activeAudioUrl, setActiveAudioUrl] = useState(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [audioProgress, setAudioProgress] = useState({ currentTime: 0, duration: 0 });
  const [dismissedEventId, setDismissedEventId] = useState(null);
  const [hoveredHighlight, setHoveredHighlight] = useState(null);
  const [telemetryChannel, setTelemetryChannel] = useState("speed"); // 'speed' | 'throttle' | 'brake' | 'rpm'

  const { data: eventsData = [] } = useEvents(year, null);

  const completedOrLiveMeetings = useMemo(() => {
    const now = Date.now();
    return [...eventsData]
      .filter((e) => e?.meeting_key && e?.date_start && new Date(e.date_start).getTime() <= now)
      .sort((a, b) => new Date(b.date_start) - new Date(a.date_start));
  }, [eventsData]);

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

  // 1. Sessions
  const { data: sessions = [], isLoading: sessionsLoading } = useQuery({
    queryKey: ["tracksim-sessions", selectedMeetingKey],
    queryFn: () => fetchOpenF1(`/sessions?meeting_key=${encodeURIComponent(selectedMeetingKey)}`),
    enabled: Boolean(selectedMeetingKey) && simMode !== "explorer",
    staleTime: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!sessions.length) return;
    const race =
      sessions.find((s) => (s.session_name || "").toLowerCase() === "race") ||
      sessions[sessions.length - 1];
    if (race && !sessions.some((s) => String(s.session_key) === String(selectedSessionKey))) {
      setSelectedSessionKey(String(race.session_key));
      setActiveLap(1);
      setPlayheadPct(0);
    }
  }, [sessions, selectedSessionKey]);

  // 2. Session data (drivers, positions, stints, laps, weather, highlights)
  const { data: drivers = [] } = useQuery({
    queryKey: ["tracksim-drivers", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/drivers?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 30 * 60 * 1000,
  });

  const { data: positions = [] } = useQuery({
    queryKey: ["tracksim-positions", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/position?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  const { data: stints = [] } = useQuery({
    queryKey: ["tracksim-stints", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/stints?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  const { data: laps = [] } = useQuery({
    queryKey: ["tracksim-laps", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/laps?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  const { data: weather = [] } = useQuery({
    queryKey: ["tracksim-weather", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/weather?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  const { data: overtakes = [] } = useQuery({
    queryKey: ["tracksim-overtakes", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/overtakes?session_key=${encodeURIComponent(selectedSessionKey)}`).catch(() => []),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 20 * 60 * 1000,
  });

  const { data: pitStops = [] } = useQuery({
    queryKey: ["tracksim-pit", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/pit?session_key=${encodeURIComponent(selectedSessionKey)}`).catch(() => []),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 20 * 60 * 1000,
  });

  const { data: raceControl = [] } = useQuery({
    queryKey: ["tracksim-rc", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/race_control?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  const { data: teamRadio = [] } = useQuery({
    queryKey: ["tracksim-radio", selectedSessionKey],
    queryFn: () => fetchOpenF1(`/team_radio?session_key=${encodeURIComponent(selectedSessionKey)}`),
    enabled: Boolean(selectedSessionKey) && simMode !== "explorer",
    staleTime: 15 * 60 * 1000,
  });

  // Default compare drivers A & B to top 2
  useEffect(() => {
    if (drivers.length >= 2 && (!compareDriverA || !compareDriverB)) {
      setCompareDriverA(String(drivers[0].driver_number));
      setCompareDriverB(String(drivers[1].driver_number));
    }
  }, [drivers, compareDriverA, compareDriverB]);

  // 3. Build Lap-by-Lap Windows from /laps (Start to Finish of each lap!)
  const lapWindows = useMemo(() => {
    const byLap = new Map();
    for (const l of laps) {
      if (!l.lap_number || !l.date_start) continue;
      const num = Number(l.lap_number);
      const startMs = new Date(l.date_start).getTime();
      if (!Number.isFinite(startMs)) continue;
      const durMs = (l.lap_duration && l.lap_duration > 40 ? l.lap_duration : 92) * 1000;
      if (!byLap.has(num)) {
        byLap.set(num, { lapNumber: num, startMs, endMs: startMs + durMs });
      } else {
        const cur = byLap.get(num);
        if (startMs < cur.startMs) {
          cur.startMs = startMs;
          cur.endMs = startMs + durMs;
        }
      }
    }
    const arr = Array.from(byLap.values()).sort((a, b) => a.lapNumber - b.lapNumber);
    // Ensure contiguous endMs -> next lap startMs
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i + 1].startMs > arr[i].startMs) {
        arr[i].endMs = arr[i + 1].startMs;
      }
    }
    return arr;
  }, [laps]);

  const totalLaps = lapWindows.length || 1;
  const activeLapWindow = useMemo(
    () => lapWindows.find((w) => w.lapNumber === activeLap) || lapWindows[0] || null,
    [lapWindows, activeLap]
  );

  // 4. Fetch OpenF1 /location for the ACTIVE LAP
  const { data: lapLocations = [], isLoading: locationsLoading } = useQuery({
    queryKey: ["tracksim-lap-loc", selectedSessionKey, activeLapWindow?.lapNumber],
    queryFn: () =>
      fetchOpenF1(
        `/location?session_key=${encodeURIComponent(selectedSessionKey)}&date>=${encodeURIComponent(
          new Date(activeLapWindow.startMs).toISOString()
        )}&date<=${encodeURIComponent(new Date(activeLapWindow.endMs).toISOString())}`
      ),
    enabled: Boolean(selectedSessionKey && activeLapWindow && simMode === "replay"),
    staleTime: 20 * 60 * 1000,
  });

  const locationsByDriver = useMemo(() => {
    const map = new Map();
    for (const pt of lapLocations) {
      if (!pt?.driver_number || !pt?.date) continue;
      const ms = new Date(pt.date).getTime();
      if (!Number.isFinite(ms)) continue;
      const key = String(pt.driver_number);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({ ...pt, _ms: ms });
    }
    for (const arr of map.values()) arr.sort((a, b) => a._ms - b._ms);
    return map;
  }, [lapLocations]);

  const replayMapper = useMemo(() => {
    if (!geoLatLngs.length || !locationsByDriver.size) return null;
    let best = [];
    for (const pts of locationsByDriver.values()) {
      if (pts.length > best.length) best = pts;
    }
    return buildOpenF1ToLatLngMapper(best, geoLatLngs);
  }, [locationsByDriver, geoLatLngs]);

  // 5. Continuous Lap-by-Lap Playback Loop (automatically advances to next lap!)
  useEffect(() => {
    if (!isPlaying || simMode !== "replay" || !activeLapWindow) return;
    const id = setInterval(() => {
      setPlayheadPct((prev) => {
        const next = prev + 0.65 * playbackRate;
        if (next >= 100) {
          setActiveLap((lap) => (lap < totalLaps ? lap + 1 : 1));
          return 0;
        }
        return next;
      });
    }, 150);
    return () => clearInterval(id);
  }, [isPlaying, playbackRate, simMode, activeLapWindow, totalLaps]);

  const currentReplayMs = useMemo(() => {
    if (!activeLapWindow) return 0;
    return activeLapWindow.startMs + ((activeLapWindow.endMs - activeLapWindow.startMs) * playheadPct) / 100;
  }, [activeLapWindow, playheadPct]);

  // 6. Build Color-Coded Race Highlights Timeline (Overtakes, Radio, Pit Stops, Flags, Collisions/Incidents)
  const raceHighlights = useMemo(() => {
    if (!lapWindows.length) return [];
    const raceStartMs = lapWindows[0].startMs;
    const raceEndMs = lapWindows[lapWindows.length - 1].endMs;
    const totalSpan = Math.max(1, raceEndMs - raceStartMs);
    const driverMap = new Map(drivers.map((d) => [String(d.driver_number), d]));

    const findLapForMs = (ms) => {
      const found = lapWindows.find((w) => ms >= w.startMs && ms <= w.endMs);
      return found ? found.lapNumber : lapWindows[0].lapNumber;
    };

    const items = [];

    overtakes.forEach((ov, idx) => {
      const ms = ov.date ? new Date(ov.date).getTime() : 0;
      if (!ms) return;
      const d1 = driverMap.get(String(ov.overtaking_driver_number));
      const d2 = driverMap.get(String(ov.overtaken_driver_number));
      items.push({
        id: `ov-${idx}`,
        type: "overtake",
        ms,
        lap: findLapForMs(ms),
        pct: Math.max(0, Math.min(100, ((ms - raceStartMs) / totalSpan) * 100)),
        title: `${d1?.name_acronym || `#${ov.overtaking_driver_number}`} overtook ${d2?.name_acronym || `#${ov.overtaken_driver_number}`}`,
        color: HIGHLIGHT_COLORS.overtake.color,
      });
    });

    pitStops.forEach((pit, idx) => {
      const ms = pit.date ? new Date(pit.date).getTime() : 0;
      if (!ms) return;
      const drv = driverMap.get(String(pit.driver_number));
      items.push({
        id: `pit-${idx}`,
        type: "pit",
        ms,
        lap: pit.lap_number || findLapForMs(ms),
        pct: Math.max(0, Math.min(100, ((ms - raceStartMs) / totalSpan) * 100)),
        title: `${drv?.name_acronym || `#${pit.driver_number}`} Pit Stop (${pit.pit_duration || "—"}s)`,
        color: HIGHLIGHT_COLORS.pit.color,
      });
    });

    teamRadio.forEach((rad, idx) => {
      const ms = rad.date ? new Date(rad.date).getTime() : 0;
      if (!ms) return;
      const drv = driverMap.get(String(rad.driver_number));
      const text = rad.transcript || rad.text || rad.message || null;
      items.push({
        id: `rad-${idx}`,
        type: "radio",
        ms,
        lap: findLapForMs(ms),
        pct: Math.max(0, Math.min(100, ((ms - raceStartMs) / totalSpan) * 100)),
        title: `${drv?.name_acronym || `#${rad.driver_number}`} Team Radio`,
        text,
        driverAcronym: drv?.name_acronym || `#${rad.driver_number}`,
        driverName: drv?.full_name || null,
        audioUrl: rad.recording_url,
        color: HIGHLIGHT_COLORS.radio.color,
      });
    });

    raceControl.forEach((rc, idx) => {
      const ms = rc.date ? new Date(rc.date).getTime() : 0;
      if (!ms) return;
      const msg = (rc.message || "").toLowerCase();
      const isIncident =
        rc.flag === "RED" ||
        msg.includes("collision") ||
        msg.includes("crash") ||
        msg.includes("incident") ||
        msg.includes("penalty");
      items.push({
        id: `rc-${idx}`,
        type: isIncident ? "incident" : "flag",
        ms,
        lap: rc.lap_number || findLapForMs(ms),
        pct: Math.max(0, Math.min(100, ((ms - raceStartMs) / totalSpan) * 100)),
        title: rc.flag ? `${rc.flag} Flag` : rc.category || "Race Control",
        text: rc.message || null,
        color: isIncident ? HIGHLIGHT_COLORS.incident.color : HIGHLIGHT_COLORS.flag.color,
      });
    });

    return items.sort((a, b) => a.ms - b.ms);
  }, [lapWindows, drivers, overtakes, pitStops, teamRadio, raceControl]);

  const filteredHighlights = useMemo(
    () =>
      highlightFilter === "all"
        ? raceHighlights
        : raceHighlights.filter((h) => h.type === highlightFilter),
    [raceHighlights, highlightFilter]
  );

  // Active event in progress at currentReplayMs (or active radio audio)
  const activeMapEvent = useMemo(() => {
    if (activeAudioUrl) {
      const radioMatch = raceHighlights.find((h) => h.audioUrl === activeAudioUrl);
      if (radioMatch && radioMatch.id !== dismissedEventId) return radioMatch;
    }
    if (!currentReplayMs || !raceHighlights.length) return null;
    const inWindow = raceHighlights.filter(
      (h) => currentReplayMs >= h.ms - 1000 && currentReplayMs <= h.ms + 11000
    );
    if (!inWindow.length) return null;
    const latest = inWindow[inWindow.length - 1];
    return latest.id === dismissedEventId ? null : latest;
  }, [raceHighlights, currentReplayMs, activeAudioUrl, dismissedEventId]);

  // 7. Timing Tower reflecting CURRENT STAGE (currentReplayMs + activeLap)
  const timingRows = useMemo(() => {
    if (!drivers.length) return [];
    const latestPosByDriver = new Map();
    for (const p of positions) {
      const ms = p.date ? new Date(p.date).getTime() : 0;
      if (currentReplayMs && ms > currentReplayMs) continue;
      latestPosByDriver.set(String(p.driver_number), p.position);
    }

    const activeStintByDriver = new Map();
    for (const s of stints) {
      if ((s.lap_start || 1) <= activeLap && (!s.lap_end || s.lap_end >= activeLap)) {
        activeStintByDriver.set(String(s.driver_number), s);
      }
    }

    const activeLapByDriver = new Map();
    for (const l of laps) {
      if (Number(l.lap_number) === activeLap) {
        activeLapByDriver.set(String(l.driver_number), l);
      }
    }

    return drivers
      .map((d) => {
        const key = String(d.driver_number);
        const pos = latestPosByDriver.get(key) ?? 99;
        const stint = activeStintByDriver.get(key);
        const lapObj = activeLapByDriver.get(key);
        const pts = locationsByDriver.get(key);
        const pt = pts && currentReplayMs ? findPointAtTime(pts, currentReplayMs) : null;
        const latLng = pt && replayMapper ? replayMapper(pt.x, pt.y) : null;
        const tireAge = stint ? Math.max(0, activeLap - (stint.lap_start || 1)) : null;

        return {
          driverNumber: d.driver_number,
          acronym: d.name_acronym || `#${d.driver_number}`,
          fullName: d.full_name || d.broadcast_name,
          teamName: d.team_name,
          color: d.team_colour ? `#${d.team_colour}` : "#e10600",
          position: pos,
          compound: stint?.compound || null,
          tireAge,
          isInPit: Boolean(lapObj?.is_pit_out_lap),
          lapTime: lapObj?.lap_duration || null,
          latLng,
        };
      })
      .sort((a, b) => a.position - b.position);
  }, [drivers, positions, stints, laps, activeLap, locationsByDriver, currentReplayMs, replayMapper]);

  // 8. Fetch /car_data for selected Compare Drivers A & B on activeLap
  const { data: carDataA = [] } = useQuery({
    queryKey: ["tracksim-car-a", selectedSessionKey, compareDriverA, activeLapWindow?.lapNumber],
    queryFn: () =>
      fetchOpenF1(
        `/car_data?session_key=${encodeURIComponent(selectedSessionKey)}&driver_number=${encodeURIComponent(
          compareDriverA
        )}&date>=${encodeURIComponent(new Date(activeLapWindow.startMs).toISOString())}&date<=${encodeURIComponent(
          new Date(activeLapWindow.endMs).toISOString()
        )}`
      ),
    enabled: Boolean(simMode === "replay" && selectedSessionKey && compareDriverA && activeLapWindow),
    staleTime: 20 * 60 * 1000,
  });

  const { data: carDataB = [] } = useQuery({
    queryKey: ["tracksim-car-b", selectedSessionKey, compareDriverB, activeLapWindow?.lapNumber],
    queryFn: () =>
      fetchOpenF1(
        `/car_data?session_key=${encodeURIComponent(selectedSessionKey)}&driver_number=${encodeURIComponent(
          compareDriverB
        )}&date>=${encodeURIComponent(new Date(activeLapWindow.startMs).toISOString())}&date<=${encodeURIComponent(
          new Date(activeLapWindow.endMs).toISOString()
        )}`
      ),
    enabled: Boolean(simMode === "replay" && selectedSessionKey && compareDriverB && activeLapWindow),
    staleTime: 20 * 60 * 1000,
  });

  const driverAObj = useMemo(
    () => drivers.find((d) => String(d.driver_number) === String(compareDriverA)) || null,
    [drivers, compareDriverA]
  );
  const driverBObj = useMemo(
    () => drivers.find((d) => String(d.driver_number) === String(compareDriverB)) || null,
    [drivers, compareDriverB]
  );

  const sampleA = useMemo(() => {
    if (!carDataA.length) return null;
    return carDataA[Math.min(carDataA.length - 1, Math.floor((playheadPct / 100) * (carDataA.length - 1)))];
  }, [carDataA, playheadPct]);

  const sampleB = useMemo(() => {
    if (!carDataB.length) return null;
    return carDataB[Math.min(carDataB.length - 1, Math.floor((playheadPct / 100) * (carDataB.length - 1)))];
  }, [carDataB, playheadPct]);

  // Telemetry Comparison Chart (Speed / Throttle / Brake / RPM)
  const telemetryChartData = useMemo(() => {
    const stepA = Math.max(1, Math.floor(carDataA.length / 50));
    const stepB = Math.max(1, Math.floor(carDataB.length / 50));
    const sampledA = carDataA.filter((_, i) => i % stepA === 0).slice(0, 50);
    const sampledB = carDataB.filter((_, i) => i % stepB === 0).slice(0, 50);
    const len = Math.max(sampledA.length, sampledB.length);
    const labels = Array.from({ length: len }, (_, i) => `${Math.round((i / Math.max(1, len - 1)) * 100)}%`);
    const field = telemetryChannel === "rpm" ? "rpm" : telemetryChannel;

    return {
      labels,
      datasets: [
        {
          label: driverAObj?.name_acronym || "Driver A",
          data: sampledA.map((p) => p[field] ?? null),
          borderColor: driverAObj?.team_colour ? `#${driverAObj.team_colour}` : "#e10600",
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.25,
        },
        {
          label: driverBObj?.name_acronym || "Driver B",
          data: sampledB.map((p) => p[field] ?? null),
          borderColor: driverBObj?.team_colour ? `#${driverBObj.team_colour}` : "#a1a1aa",
          borderWidth: 2,
          borderDash: [4, 3],
          pointRadius: 0,
          tension: 0.25,
        },
      ],
    };
  }, [carDataA, carDataB, driverAObj, driverBObj, telemetryChannel]);

  // Keyboard shortcuts for Race Sim (Space: Play/Pause, Left/Right: Step Lap)
  useEffect(() => {
    if (simMode !== "replay") return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setActiveLap((l) => Math.max(1, l - 1));
        setPlayheadPct(0);
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setActiveLap((l) => Math.min(totalLaps, l + 1));
        setPlayheadPct(0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [simMode, totalLaps]);

  const stepHighlight = (dir) => {
    if (!filteredHighlights.length) return;
    const idx = activeMapEvent
      ? filteredHighlights.findIndex((h) => h.id === activeMapEvent.id)
      : -1;
    const nextIdx =
      idx === -1
        ? 0
        : (idx + dir + filteredHighlights.length) % filteredHighlights.length;
    jumpToHighlight(filteredHighlights[nextIdx]);
  };

  const jumpToHighlight = (hl) => {
    setIsPlaying(false);
    setDismissedEventId(null);
    const targetWin = lapWindows.find((w) => w.lapNumber === hl.lap);
    setActiveLap(hl.lap);
    if (targetWin) {
      const pct = Math.max(
        0,
        Math.min(100, ((hl.ms - targetWin.startMs) / Math.max(1, targetWin.endMs - targetWin.startMs)) * 100)
      );
      setPlayheadPct(pct);
    } else {
      setPlayheadPct(0);
    }
    if (hl.audioUrl && audioRef.current) {
      setActiveAudioUrl(hl.audioUrl);
      audioRef.current.src = hl.audioUrl;
      audioRef.current.muted = isAudioMuted;
      audioRef.current.play().catch(() => {});
    }
  };

  const handleToggleEventAudio = (url) => {
    if (!audioRef.current || !url) return;
    if (activeAudioUrl === url) {
      if (isAudioPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch(() => {});
      }
    } else {
      setActiveAudioUrl(url);
      audioRef.current.src = url;
      audioRef.current.muted = isAudioMuted;
      audioRef.current.play().catch(() => {});
    }
  };

  const handleReplayEventAudio = (url) => {
    if (!audioRef.current || !url) return;
    setActiveAudioUrl(url);
    audioRef.current.src = url;
    audioRef.current.currentTime = 0;
    audioRef.current.muted = isAudioMuted;
    audioRef.current.play().catch(() => {});
  };

  const handleToggleMute = () => {
    setIsAudioMuted((m) => {
      const next = !m;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  };

  const latestWeather = weather[weather.length - 1] || null;
  const raceProgressPct =
    lapWindows.length > 0
      ? Math.min(100, ((activeLap - 1 + playheadPct / 100) / Math.max(1, totalLaps)) * 100)
      : 0;

  return (
    <div className="app-shell py-4 sm:py-6 space-y-4 max-w-[1440px] mx-auto">
      <audio
        ref={audioRef}
        onPlay={() => setIsAudioPlaying(true)}
        onPause={() => setIsAudioPlaying(false)}
        onLoadedMetadata={(e) =>
          setAudioProgress({
            currentTime: e.currentTarget.currentTime || 0,
            duration: e.currentTarget.duration || 0,
          })
        }
        onTimeUpdate={(e) =>
          setAudioProgress({
            currentTime: e.currentTarget.currentTime || 0,
            duration: e.currentTarget.duration || 0,
          })
        }
        onEnded={() => {
          setIsAudioPlaying(false);
          setActiveAudioUrl(null);
          setAudioProgress({ currentTime: 0, duration: 0 });
        }}
        className="hidden"
      />

      {/* ── 1. TOP CONTROL BAR ── */}
      <div className="cockpit-surface p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white/[0.03]">
          {[
            { key: "replay", label: "3D Race Replay", icon: Users },
            { key: "explorer", label: "24 Circuits", icon: Compass },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setSimMode(m.key)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer min-h-[38px] ${
                simMode === m.key ? "bg-[#e10600] text-white font-semibold" : "text-zinc-400 hover:text-white"
              }`}
            >
              <m.icon size={13} />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {simMode === "explorer" ? (
          <select
            value={explorerCircuitId}
            onChange={(e) => setExplorerCircuitId(e.target.value)}
            className="bg-white/[0.05] rounded-lg px-3 py-2 text-xs text-white min-h-[40px]"
          >
            {CIRCUITS_CATALOG.map((c) => (
              <option key={c.id} value={c.id}>
                {c.country} — {c.name}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {latestWeather && (
              <div className="hidden xl:flex items-center gap-3 text-xs text-zinc-400 mr-2">
                <span className="flex items-center gap-1">
                  <Thermometer size={12} /> {latestWeather.track_temperature}°C
                </span>
                <span className="flex items-center gap-1">
                  <Wind size={12} /> {latestWeather.wind_speed} m/s
                </span>
                <span className="flex items-center gap-1">
                  <Droplets size={12} /> {latestWeather.rainfall ? "Wet" : "Dry"}
                </span>
              </div>
            )}

            <select
              value={selectedMeetingKey}
              onChange={(e) => {
                setSelectedMeetingKey(e.target.value);
                setSelectedSessionKey("");
                setIsPlaying(false);
              }}
              className="bg-white/[0.05] rounded-lg px-3 py-2 text-xs text-white min-h-[40px] max-w-[220px]"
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
                setActiveLap(1);
                setPlayheadPct(0);
                setIsPlaying(false);
              }}
              disabled={sessionsLoading}
              className="bg-white/[0.05] rounded-lg px-3 py-2 text-xs text-white min-h-[40px]"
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

      {/* ── 2. FULL-WIDTH 3D MAP + GLASS TIMING TOWER OVERLAY ── */}
      <MapLibre3DTrackMap
        circuit={activeCircuit}
        cars={simMode === "replay" ? timingRows.filter((r) => r.latLng) : []}
        selectedDriverNumber={selectedDriverNum}
        onSelectDriver={(num) => {
          const next = String(selectedDriverNum) === String(num) ? null : num;
          setSelectedDriverNum(next);
          if (next) setCompareDriverA(String(next));
        }}
        onGeoPointsLoaded={setGeoLatLngs}
        followDriver={followDriver}
        onToggleFollow={setFollowDriver}
        heightClass="h-[58vh] min-h-[430px] lg:h-[68vh]"
      >
        {/* Glassmorphic Timing Tower Overlay on Map */}
        {simMode === "replay" && (
          <div className="absolute top-3 left-3 z-20 w-[210px] sm:w-[245px] max-h-[calc(100%-24px)] flex flex-col rounded-xl backdrop-blur-md bg-black/70 overflow-hidden shadow-2xl transition-all">
            <button
              type="button"
              onClick={() => setShowMobileTower((v) => !v)}
              className="px-3 py-2.5 flex items-center justify-between text-xs font-semibold text-white bg-white/[0.05] cursor-pointer"
            >
              <span>
                Lap {activeLap} <span className="text-zinc-400 font-normal">/ {totalLaps}</span>
              </span>
              {showMobileTower ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showMobileTower && (
              <div className="overflow-y-auto divide-y divide-white/[0.05] font-mono text-[11px]">
                {timingRows.map((row) => {
                  const tire = row.compound ? TIRE_BADGE[row.compound.toUpperCase()] : null;
                  const isSel = String(selectedDriverNum) === String(row.driverNumber);
                  return (
                    <button
                      key={row.driverNumber}
                      type="button"
                      onClick={() => {
                        const next = isSel ? null : row.driverNumber;
                        setSelectedDriverNum(next);
                        if (next) setCompareDriverA(String(next));
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                        isSel ? "bg-[#e10600]/25" : "hover:bg-white/[0.06]"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 text-zinc-400 font-bold tabular-nums">
                          {row.position < 99 ? row.position : "—"}
                        </span>
                        <span
                          className="w-1 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="font-bold text-white">{row.acronym}</span>
                        {row.isInPit && (
                          <span className="text-[9px] px-1 rounded bg-sky-500/20 text-sky-300">
                            PIT
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {tire && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold"
                            style={{ color: tire.color, backgroundColor: tire.bg }}
                          >
                            {tire.label}
                            {row.tireAge != null ? row.tireAge : ""}
                          </span>
                        )}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDriverNum(row.driverNumber);
                            setCompareDriverA(String(row.driverNumber));
                            setFollowDriver((prev) =>
                              isSel ? !prev : true
                            );
                          }}
                          title={`Follow ${row.acronym}`}
                          className={`p-1 rounded transition-colors ${
                            isSel && followDriver
                              ? "text-[#e10600] bg-white/10"
                              : "text-zinc-500 hover:text-white hover:bg-white/10"
                          }`}
                        >
                          <Video size={11} />
                        </span>
                      </div>
                    </button>
                  );
                })}
                {!timingRows.length && (
                  <div className="p-4 text-center text-zinc-400">
                    Select a completed race
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Translucent Bottom-Right Active Event & Audio Overlay */}
        {simMode === "replay" && activeMapEvent && (
          <div
            className="absolute bottom-3 right-14 z-20 w-[calc(100%-76px)] sm:w-auto sm:min-w-[290px] sm:max-w-[400px] backdrop-blur-md bg-black/55 rounded-l-xl rounded-r-none p-3 shadow-2xl"
            style={{ borderRight: `3px solid ${activeMapEvent.color}` }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider">
                  <span
                    className="inline-block w-1.5 h-1.5 rounded-full animate-pulse"
                    style={{ backgroundColor: activeMapEvent.color }}
                  />
                  <span className="font-bold" style={{ color: activeMapEvent.color }}>
                    {HIGHLIGHT_COLORS[activeMapEvent.type]?.label || activeMapEvent.type}
                  </span>
                  <span className="text-zinc-400">· Lap {activeMapEvent.lap}</span>
                </div>

                <div className="mt-1 text-xs sm:text-sm font-semibold text-white truncate">
                  {activeMapEvent.title}
                </div>

                {activeMapEvent.text && (
                  <p className="mt-1 text-[11px] leading-snug text-zinc-300 line-clamp-2">
                    {activeMapEvent.text}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => stepHighlight(-1)}
                  className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Previous highlight"
                  aria-label="Previous highlight"
                >
                  <ChevronLeft size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => stepHighlight(1)}
                  className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Next highlight"
                  aria-label="Next highlight"
                >
                  <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedEventId(activeMapEvent.id)}
                  className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Dismiss event overlay"
                  aria-label="Dismiss event overlay"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            {/* Audio Controls when Team Radio has recording */}
            {activeMapEvent.audioUrl && (
              <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleEventAudio(activeMapEvent.audioUrl)}
                  className="p-1.5 rounded-lg bg-[#e10600] hover:bg-[#c50500] text-white transition-colors cursor-pointer shrink-0"
                  title={activeAudioUrl === activeMapEvent.audioUrl && isAudioPlaying ? "Pause Radio" : "Play Radio"}
                >
                  {activeAudioUrl === activeMapEvent.audioUrl && isAudioPlaying ? (
                    <Pause size={12} />
                  ) : (
                    <Play size={12} />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleReplayEventAudio(activeMapEvent.audioUrl)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 transition-colors cursor-pointer shrink-0"
                  title="Replay Radio"
                >
                  <RotateCcw size={12} />
                </button>

                <div className="flex-1 min-w-0">
                  <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#e10600] transition-all"
                      style={{
                        width:
                          activeAudioUrl === activeMapEvent.audioUrl && audioProgress.duration > 0
                            ? `${Math.min(100, (audioProgress.currentTime / audioProgress.duration) * 100)}%`
                            : "0%",
                      }}
                    />
                  </div>
                </div>

                <span className="font-mono text-[10px] text-zinc-300 tabular-nums shrink-0">
                  {activeAudioUrl === activeMapEvent.audioUrl && audioProgress.duration > 0
                    ? `${Math.floor(audioProgress.currentTime)}s / ${Math.ceil(audioProgress.duration)}s`
                    : "Radio"}
                </span>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="p-1 rounded text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                  title={isAudioMuted ? "Unmute" : "Mute"}
                >
                  {isAudioMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                </button>
              </div>
            )}
          </div>
        )}
      </MapLibre3DTrackMap>

      {/* ── 3. FULL-WIDTH RACE TIMELINE & COLOR-CODED HIGHLIGHTS ── */}
      {simMode === "replay" && (
        <section className="cockpit-surface p-4 sm:p-5 space-y-4">
          {/* Playback + Lap Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveLap((l) => Math.max(1, l - 1));
                  setPlayheadPct(0);
                }}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-white cursor-pointer"
                title="Previous Lap"
              >
                <SkipBack size={14} />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                <span>{isPlaying ? "Pause" : "Play Lap"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveLap((l) => Math.min(totalLaps, l + 1));
                  setPlayheadPct(0);
                }}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-white cursor-pointer"
                title="Next Lap"
              >
                <SkipForward size={14} />
              </button>

              {[1, 2, 4].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setPlaybackRate(spd)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                    playbackRate === spd ? "bg-[#e10600] text-white" : "bg-white/[0.04] text-zinc-400"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-400">Lap</span>
              <select
                value={activeLap}
                onChange={(e) => {
                  setActiveLap(Number(e.target.value));
                  setPlayheadPct(0);
                }}
                className="bg-white/[0.05] rounded-lg px-2.5 py-1.5 text-white font-mono"
              >
                {Array.from({ length: totalLaps }, (_, i) => i + 1).map((lapNum) => (
                  <option key={lapNum} value={lapNum}>
                    Lap {lapNum} / {totalLaps}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Current Lap Scrubber */}
          <div className="flex items-center gap-3">
            <span className="text-xs text-zinc-400 shrink-0 font-mono">
              Lap {activeLap}
            </span>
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
            <span className="font-mono text-xs text-zinc-300 shrink-0 tabular-nums">
              {Math.round(playheadPct)}%
            </span>
          </div>

          {locationsLoading && (
            <TireLoader size="sm" inline message={`Loading Lap ${activeLap} telemetry...`} />
          )}

          {/* Full-Race Highlight Timeline Bar */}
          <div className="space-y-2 pt-2 border-t border-white/[0.05]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">
                Race Highlights Timeline
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {Object.entries(HIGHLIGHT_COLORS).map(([key, cfg]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setHighlightFilter((f) => (f === key ? "all" : key))}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-opacity ${
                      highlightFilter === "all" || highlightFilter === key
                        ? "bg-white/[0.06] text-zinc-200"
                        : "bg-white/[0.02] text-zinc-500 opacity-50"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: cfg.color }}
                    />
                    <span>{cfg.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Video-Track Style Rectangular Race Timeline */}
            <div className="relative border border-white/[0.08] bg-[#070709] rounded-none select-none">
              {/* Floating Hover Detail Card on Scrubber */}
              {hoveredHighlight && (
                <div
                  className="absolute bottom-full mb-2 z-30 w-64 sm:w-72 pointer-events-none backdrop-blur-md bg-black/85 rounded-r-xl rounded-l-none p-2.5 shadow-2xl border border-white/10"
                  style={{
                    left: `${Math.max(12, Math.min(88, hoveredHighlight.pct))}%`,
                    transform: "translateX(-50%)",
                    borderLeft: `3px solid ${hoveredHighlight.color}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider">
                    <span className="font-bold" style={{ color: hoveredHighlight.color }}>
                      {HIGHLIGHT_COLORS[hoveredHighlight.type]?.label || hoveredHighlight.type}
                    </span>
                    <span className="text-zinc-400">Lap {hoveredHighlight.lap}</span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-white">
                    {hoveredHighlight.title}
                  </div>
                  {hoveredHighlight.text && (
                    <p className="mt-1 text-[11px] leading-snug text-zinc-300 line-clamp-2">
                      {hoveredHighlight.text}
                    </p>
                  )}
                  {hoveredHighlight.audioUrl && (
                    <div className="mt-1.5 flex items-center gap-1 text-[10px] font-mono text-[#e10600]">
                      <Volume2 size={10} />
                      <span>Click to play team radio</span>
                    </div>
                  )}
                </div>
              )}
              {/* Top Lap Ruler */}
              <div
                className="relative h-5 bg-white/[0.03] border-b border-white/[0.06] flex items-center cursor-pointer"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                  const targetLap = Math.max(1, Math.min(totalLaps, Math.floor(pct * totalLaps) + 1));
                  setActiveLap(targetLap);
                  setPlayheadPct(0);
                  setIsPlaying(false);
                }}
                title="Click anywhere on ruler to jump to lap"
              >
                <div className="w-16 sm:w-20 shrink-0 px-2 font-mono text-[9px] uppercase tracking-wider text-zinc-500 border-r border-white/[0.06] h-full flex items-center">
                  TIMELINE
                </div>
                <div className="relative flex-1 h-full">
                  {[0, 25, 50, 75, 100].map((mark) => {
                    const lapMark = Math.max(1, Math.min(totalLaps, Math.round((mark / 100) * (totalLaps - 1)) + 1));
                    return (
                      <div
                        key={mark}
                        className="absolute top-0 bottom-0 flex items-center pointer-events-none"
                        style={{
                          left: `${mark}%`,
                          transform: mark === 100 ? "translateX(-100%)" : mark > 0 ? "translateX(-50%)" : "none",
                        }}
                      >
                        <span className="px-1 font-mono text-[9px] text-zinc-400">L{lapMark}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Lane Video Track */}
              <div className="relative divide-y divide-white/[0.04]">
                {(highlightFilter === "all"
                  ? Object.entries(HIGHLIGHT_COLORS)
                  : Object.entries(HIGHLIGHT_COLORS).filter(([k]) => k === highlightFilter)
                ).map(([laneKey, laneCfg]) => {
                  const laneEvents = filteredHighlights.filter((h) => h.type === laneKey);
                  return (
                    <div key={laneKey} className="relative flex items-center h-7 bg-black/40">
                      {/* Track Lane Label */}
                      <div className="w-16 sm:w-20 shrink-0 h-full px-2 flex items-center gap-1.5 border-r border-white/[0.06] bg-white/[0.02]">
                        <span
                          className="w-1.5 h-3 shrink-0"
                          style={{ backgroundColor: laneCfg.color }}
                        />
                        <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-400 truncate">
                          {laneCfg.label}
                        </span>
                      </div>

                      {/* Track Lane Canvas */}
                      <div className="relative flex-1 h-full overflow-hidden">
                        {/* Subtle progress wash */}
                        <div
                          className="absolute top-0 bottom-0 left-0 bg-white/[0.03] pointer-events-none"
                          style={{ width: `${raceProgressPct}%` }}
                        />

                        {/* Rectangular Event Blocks */}
                        {laneEvents.slice(0, 80).map((hl) => {
                          const isCurrent = activeMapEvent?.id === hl.id;
                          return (
                            <button
                              key={hl.id}
                              type="button"
                              onClick={() => jumpToHighlight(hl)}
                              onMouseEnter={() => setHoveredHighlight(hl)}
                              onMouseLeave={() => setHoveredHighlight(null)}
                              title={`Lap ${hl.lap}: ${hl.title}`}
                              className={`absolute top-1 bottom-1 min-w-[6px] w-[1.1%] rounded-none transition-transform cursor-pointer ${
                                isCurrent ? "ring-1 ring-white scale-y-110 z-10" : "hover:scale-y-110 hover:z-10"
                              }`}
                              style={{
                                left: `${Math.min(98.9, hl.pct)}%`,
                                backgroundColor: hl.color,
                                opacity: isCurrent ? 1 : 0.85,
                              }}
                            />
                          );
                        })}

                        {/* Continuous Vertical Playhead Line */}
                        <div
                          className="absolute top-0 bottom-0 w-[2px] bg-[#e10600] pointer-events-none z-20"
                          style={{ left: `${raceProgressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Track Inspector Status Bar */}
              <div className="px-3 py-1.5 bg-white/[0.02] border-t border-white/[0.06] flex items-center justify-between gap-3 text-[11px] font-mono">
                {hoveredHighlight || activeMapEvent ? (
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 shrink-0"
                      style={{ backgroundColor: (hoveredHighlight || activeMapEvent).color }}
                    />
                    <span className="text-zinc-400 shrink-0">
                      L{(hoveredHighlight || activeMapEvent).lap}
                    </span>
                    <span className="text-white font-semibold truncate">
                      {(hoveredHighlight || activeMapEvent).title}
                    </span>
                    {(hoveredHighlight || activeMapEvent).audioUrl && (
                      <Volume2 size={11} className="text-[#e10600] shrink-0" />
                    )}
                  </div>
                ) : (
                  <span className="text-zinc-500">
                    Click any rectangular block on the track to jump to that race moment
                  </span>
                )}
                <span className="text-zinc-500 shrink-0 tabular-nums">
                  {filteredHighlights.length} events
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── 4. BOTTOM DRIVER TELEMETRY & COMPARISON DECK ── */}
      {simMode === "replay" ? (
        <section className="cockpit-surface p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white flex items-center gap-2">
                <Activity size={16} className="text-[#e10600]" />
                <span>Driver Inputs & Telemetry Comparison · Lap {activeLap}</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Select two drivers to compare real speed traces and live pedal/gear inputs
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={compareDriverA}
                onChange={(e) => setCompareDriverA(e.target.value)}
                className="bg-white/[0.05] rounded-lg px-3 py-2 text-xs text-white"
              >
                {drivers.map((d) => (
                  <option key={d.driver_number} value={d.driver_number}>
                    {d.name_acronym} — {d.full_name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-zinc-500">vs</span>
              <select
                value={compareDriverB}
                onChange={(e) => setCompareDriverB(e.target.value)}
                className="bg-white/[0.05] rounded-lg px-3 py-2 text-xs text-white"
              >
                {drivers.map((d) => (
                  <option key={d.driver_number} value={d.driver_number}>
                    {d.name_acronym} — {d.full_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-5 items-start">
            {/* Live Driver Input Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
              {[
                { drv: driverAObj, sample: sampleA },
                { drv: driverBObj, sample: sampleB },
              ].map((item, idx) => {
                const color = item.drv?.team_colour ? `#${item.drv.team_colour}` : "#e10600";
                return (
                  <div
                    key={idx}
                    className="p-4 rounded-r-xl rounded-l-none bg-white/[0.03] space-y-3"
                    style={{ borderLeft: `3px solid ${color}` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {item.drv?.full_name || item.drv?.name_acronym || "Driver"}
                      </span>
                      <div className="flex items-center gap-2 font-mono text-xs text-zinc-400 shrink-0">
                        {(item.sample?.drs ?? 0) >= 10 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                            DRS
                          </span>
                        )}
                        <span>G{item.sample?.n_gear ?? "—"}</span>
                        <span>{item.sample?.speed ?? "—"} km/h</span>
                        <span className="hidden sm:inline text-zinc-500">
                          {item.sample?.rpm ? `${item.sample.rpm} rpm` : ""}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="flex justify-between text-zinc-400 mb-1">
                          <span>Throttle</span>
                          <span className="font-mono text-white">{item.sample?.throttle ?? 0}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 transition-all duration-100"
                            style={{ width: `${item.sample?.throttle ?? 0}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-zinc-400 mb-1">
                          <span>Brake</span>
                          <span className="font-mono text-white">{item.sample?.brake ?? 0}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                          <div
                            className="h-full bg-[#e10600] transition-all duration-100"
                            style={{ width: `${item.sample?.brake ?? 0}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Telemetry Trace Comparison Chart with Channel Toggle */}
            <div className="p-4 rounded-xl bg-white/[0.03] flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                  Lap Trace Channel
                </span>
                <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-lg">
                  {[
                    { id: "speed", label: "Speed" },
                    { id: "throttle", label: "Throttle" },
                    { id: "brake", label: "Brake" },
                    { id: "rpm", label: "RPM" },
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setTelemetryChannel(ch.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                        telemetryChannel === ch.id
                          ? "bg-[#e10600] text-white font-bold"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-[220px]">
                <Line
                  data={telemetryChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    plugins: {
                      legend: { labels: { color: "#a1a1aa", font: { size: 11 } } },
                    },
                    scales: {
                      x: { ticks: { color: "#71717a", maxTicksLimit: 8 }, grid: { display: false } },
                      y: {
                        ticks: { color: "#71717a" },
                        grid: { color: "rgba(255,255,255,0.05)" },
                        title: {
                          display: true,
                          text:
                            telemetryChannel === "speed"
                              ? "km/h"
                              : telemetryChannel === "rpm"
                              ? "RPM"
                              : "%",
                          color: "#71717a",
                        },
                      },
                    },
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* Explorer Circuit Dossier */
        <section className="cockpit-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-xl font-bold text-white">{activeCircuit.name}</h2>
              <p className="text-xs text-zinc-400 flex items-center gap-1 mt-1">
                <MapPin size={12} /> {activeCircuit.city}, {activeCircuit.country}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              { label: "Length", val: `${activeCircuit.lengthKm} km` },
              { label: "Laps", val: `${activeCircuit.laps}` },
              { label: "Corners / DRS", val: `${activeCircuit.corners} / ${activeCircuit.drsZones}` },
              { label: "Downforce", val: activeCircuit.downforce },
              { label: "Lap Record", val: activeCircuit.record },
            ].map((item) => (
              <div key={item.label} className="p-3.5 rounded-xl bg-white/[0.03]">
                <span className="text-zinc-500 block">{item.label}</span>
                <span className="font-semibold text-white text-sm mt-0.5 block">{item.val}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default TrackSimPage;
