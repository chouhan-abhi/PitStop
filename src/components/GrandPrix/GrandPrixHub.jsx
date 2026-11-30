// src/components/GrandPrix/GrandPrixHub.jsx
import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Thermometer,
  Wind,
  Droplets,
  Trophy,
  Activity,
  Layers,
  Flag,
  Radio,
  ExternalLink,
  Download,
  Star,
} from "lucide-react";

import calendarText from "../../assets/calendar.ics?raw";
import CountryFlag from "../ui/CountryFlag";
import Button from "../ui/Button";
import LeafletTrackMap from "../Maps/LeafletTrackMap";
import { matchCircuitByEvent } from "../../common/maps/circuitGeoJson";
import { usePredictionsStore } from "../../common/storage/predictionsStore";

const downloadIcsEvent = (event) => {
  if (!event?.date_start) return;
  const start = new Date(event.date_start);
  const end = event.date_end
    ? new Date(event.date_end)
    : new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PitStop F1//EN",
    "BEGIN:VEVENT",
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${event.meeting_name || "Formula 1 Grand Prix"}`,
    `LOCATION:${event.location || event.country_name || ""}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(event.meeting_name || "f1-gp").toLowerCase().replace(/\s+/g, "-")}.ics`;
  a.click();
  URL.revokeObjectURL(url);
};

const CIRCUIT_SPECS = {
  bahrain: { length: "5.412 KM", laps: "57 LAPS", record: "1:31.447 (De la Rosa, 2005)", downforce: "Medium", tireCompounds: "C1 · C2 · C3" },
  jeddah: { length: "6.174 KM", laps: "50 LAPS", record: "1:30.734 (Hamilton, 2021)", downforce: "Low-Medium", tireCompounds: "C2 · C3 · C4" },
  albert: { length: "5.278 KM", laps: "58 LAPS", record: "1:19.813 (Leclerc, 2024)", downforce: "Medium", tireCompounds: "C3 · C4 · C5" },
  suzuka: { length: "5.807 KM", laps: "53 LAPS", record: "1:30.983 (Hamilton, 2019)", downforce: "High", tireCompounds: "C1 · C2 · C3" },
  shanghai: { length: "5.451 KM", laps: "56 LAPS", record: "1:32.238 (Schumacher, 2004)", downforce: "Medium-High", tireCompounds: "C2 · C3 · C4" },
  miami: { length: "5.412 KM", laps: "57 LAPS", record: "1:29.708 (Verstappen, 2023)", downforce: "Medium", tireCompounds: "C2 · C3 · C4" },
  imola: { length: "4.909 KM", laps: "63 LAPS", record: "1:15.484 (Hamilton, 2020)", downforce: "Medium-High", tireCompounds: "C3 · C4 · C5" },
  monaco: { length: "3.337 KM", laps: "78 LAPS", record: "1:12.909 (Hamilton, 2021)", downforce: "Maximum", tireCompounds: "C3 · C4 · C5" },
  gilles: { length: "4.361 KM", laps: "70 LAPS", record: "1:13.078 (Bottas, 2019)", downforce: "Low", tireCompounds: "C3 · C4 · C5" },
  catalunya: { length: "4.657 KM", laps: "66 LAPS", record: "1:16.330 (Verstappen, 2023)", downforce: "High", tireCompounds: "C1 · C2 · C3" },
  red_bull: { length: "4.318 KM", laps: "71 LAPS", record: "1:05.619 (Sainz, 2020)", downforce: "Medium", tireCompounds: "C3 · C4 · C5" },
  silverstone: { length: "5.891 KM", laps: "52 LAPS", record: "1:27.097 (Verstappen, 2020)", downforce: "Medium-High", tireCompounds: "C1 · C2 · C3" },
  hungaroring: { length: "4.381 KM", laps: "70 LAPS", record: "1:16.627 (Hamilton, 2020)", downforce: "High", tireCompounds: "C3 · C4 · C5" },
  spa: { length: "7.004 KM", laps: "44 LAPS", record: "1:44.701 (Perez, 2024)", downforce: "Medium-Low", tireCompounds: "C2 · C3 · C4" },
  zandvoort: { length: "4.259 KM", laps: "72 LAPS", record: "1:11.097 (Hamilton, 2021)", downforce: "High", tireCompounds: "C1 · C2 · C3" },
  monza: { length: "5.793 KM", laps: "53 LAPS", record: "1:21.046 (Barrichello, 2004)", downforce: "Very Low", tireCompounds: "C3 · C4 · C5" },
  baku: { length: "6.003 KM", laps: "51 LAPS", record: "1:43.009 (Leclerc, 2019)", downforce: "Low", tireCompounds: "C3 · C4 · C5" },
  marina_bay: { length: "4.940 KM", laps: "62 LAPS", record: "1:34.486 (Ricciardo, 2024)", downforce: "High", tireCompounds: "C3 · C4 · C5" },
  americas: { length: "5.513 KM", laps: "56 LAPS", record: "1:36.169 (Leclerc, 2019)", downforce: "Medium-High", tireCompounds: "C2 · C3 · C4" },
  hermanos: { length: "4.304 KM", laps: "71 LAPS", record: "1:17.774 (Bottas, 2021)", downforce: "Maximum", tireCompounds: "C3 · C4 · C5" },
  interlagos: { length: "4.309 KM", laps: "71 LAPS", record: "1:10.540 (Bottas, 2018)", downforce: "Medium-High", tireCompounds: "C3 · C4 · C5" },
  vegas: { length: "6.201 KM", laps: "50 LAPS", record: "1:35.490 (Piastri, 2023)", downforce: "Low", tireCompounds: "C3 · C4 · C5" },
  lusail: { length: "5.419 KM", laps: "57 LAPS", record: "1:24.319 (Verstappen, 2023)", downforce: "High", tireCompounds: "C1 · C2 · C3" },
  yas_marina: { length: "5.281 KM", laps: "58 LAPS", record: "1:26.103 (Verstappen, 2021)", downforce: "Medium", tireCompounds: "C3 · C4 · C5" },
};

const getSpecs = (name = "", circuit = "") => {
  const str = `${name} ${circuit}`.toLowerCase();
  for (const [key, val] of Object.entries(CIRCUIT_SPECS)) {
    if (str.includes(key)) return val;
  }
  return { length: "5.300 KM", laps: "55 LAPS", record: "1:24.500", downforce: "Medium", tireCompounds: "C2 · C3 · C4" };
};

const parseIcsEvents = (icsText) => {
  const events = [];
  const blocks = icsText.split("BEGIN:VEVENT").slice(1);
  blocks.forEach((block) => {
    const body = block.split("END:VEVENT")[0] || "";
    const lines = body.split(/\r?\n/).map((l) => l.trim());
    const summary = lines.find((l) => l.startsWith("SUMMARY:"))?.replace("SUMMARY:", "") || "Next Session";
    const location = lines.find((l) => l.startsWith("LOCATION:"))?.replace("LOCATION:", "") || "";
    const dtstart = lines.find((l) => l.startsWith("DTSTART"))?.split(":")[1];
    if (!dtstart) return;
    const y = Number(dtstart.slice(0, 4));
    const m = Number(dtstart.slice(4, 6));
    const d = Number(dtstart.slice(6, 8));
    const h = Number(dtstart.slice(9, 11));
    const min = Number(dtstart.slice(11, 13));
    const sec = Number(dtstart.slice(13, 15)) || 0;
    if (!y || !m || !d) return;
    events.push({
      meeting_name: summary.replace("RN365 ", ""),
      location,
      circuit_short_name: location.split(",")[0] || summary,
      date_start: new Date(y, m - 1, d, h, min, sec).toISOString(),
      country_name: location.split(",")[1]?.trim() || "F1",
    });
  });
  return events.sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
};

export const GrandPrixHub = ({ eventsData = [], year = "2026" }) => {
  const fallbackEvents = useMemo(() => parseIcsEvents(calendarText), []);
  const allEvents = useMemo(() => {
    return Array.isArray(eventsData) && eventsData.length > 0 ? eventsData : fallbackEvents;
  }, [eventsData, fallbackEvents]);

  const [now, setNow] = useState(() => new Date());
  const [showTrackTime, setShowTrackTime] = useState(false);
  const [filterMode, setFilterMode] = useState("all"); // 'all' | 'upcoming' | 'completed'
  const [page, setPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Find next upcoming race
  const nextEvent = useMemo(() => {
    return allEvents.find((e) => {
      const end = e.date_end
        ? new Date(e.date_end)
        : new Date(new Date(e.date_start).getTime() + 3 * 24 * 60 * 60 * 1000);
      return now <= end;
    }) || allEvents[0];
  }, [allEvents, now]);

  const { ratings } = usePredictionsStore();

  const specs = useMemo(() => {
    return getSpecs(nextEvent?.meeting_name, nextEvent?.circuit_short_name);
  }, [nextEvent]);

  const nextCircuit = useMemo(
    () =>
      matchCircuitByEvent(
        nextEvent?.meeting_name,
        nextEvent?.circuit_short_name,
        nextEvent?.location,
        nextEvent?.country_name
      ),
    [nextEvent]
  );

  // Countdown calculations
  const countdown = useMemo(() => {
    if (!nextEvent) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    const diff = Math.max(0, new Date(nextEvent.date_start) - now);
    const totalSeconds = Math.floor(diff / 1000);
    return {
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: Math.floor(totalSeconds % 60),
    };
  }, [nextEvent, now]);

  // Calendar filtering and pagination
  const filteredEvents = useMemo(() => {
    return allEvents.filter((event) => {
      const raceDate = new Date(event.date_start);
      if (filterMode === "upcoming") return raceDate >= now;
      if (filterMode === "completed") return raceDate < now;
      return true;
    });
  }, [allEvents, filterMode, now]);

  const totalPages = Math.ceil(filteredEvents.length / pageSize) || 1;
  const paginatedEvents = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEvents.slice(start, start + pageSize);
  }, [filteredEvents, page, pageSize]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* ── 1. NEXT GRAND PRIX SUMMARY ── */}
      <div className="cockpit-surface p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-full bg-[#e10600]/15 text-[#ff4b45] text-xs font-semibold">
              Next Grand Prix
            </span>
            <span className="text-zinc-400 text-xs flex items-center gap-1.5">
              <MapPin size={13} className="text-zinc-500" />
              {nextEvent?.location || "Melbourne, Australia"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => downloadIcsEvent(nextEvent)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-white transition-colors cursor-pointer min-h-[38px]"
            >
              <Download size={13} className="text-zinc-400" />
              <span>Add to Calendar</span>
            </button>
            <button
              onClick={() => setShowTrackTime((s) => !s)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer min-h-[38px]"
            >
              <Clock size={13} className="text-zinc-400" />
              <span>{showTrackTime ? "Track Time" : "Local Time"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6">
          <div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {nextEvent?.meeting_name || "Australian Grand Prix"}
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              {nextEvent?.circuit_short_name || "Albert Park Circuit"}
            </p>
          </div>

          {/* Clean Digital Countdown */}
          <div className="inline-flex items-center gap-4 bg-white/[0.03] px-4 py-3 rounded-xl border border-white/[0.07]">
            {[
              { val: countdown.days, label: "Days" },
              { val: countdown.hours, label: "Hrs" },
              { val: countdown.minutes, label: "Min" },
              { val: countdown.seconds, label: "Sec" },
            ].map((u) => (
              <div key={u.label} className="text-center min-w-[38px]">
                <span className="font-mono text-2xl font-bold text-white tabular-nums block leading-none">
                  {String(u.val).padStart(2, "0")}
                </span>
                <span className="text-[11px] text-zinc-500 mt-1 block">{u.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white/[0.02] p-4 rounded-xl border border-white/[0.06] text-xs">
          <div>
            <span className="text-zinc-500 block">Circuit Length</span>
            <span className="font-semibold text-white text-sm mt-0.5 block">{specs.length}</span>
          </div>
          <div>
            <span className="text-zinc-500 block">Race Distance</span>
            <span className="font-semibold text-white text-sm mt-0.5 block">{specs.laps}</span>
          </div>
          <div>
            <span className="text-zinc-500 block">Downforce</span>
            <span className="font-semibold text-white text-sm mt-0.5 block">{specs.downforce}</span>
          </div>
          <div>
            <span className="text-zinc-500 block">Tyre Allocation</span>
            <span className="font-semibold text-white text-sm mt-0.5 block">{specs.tireCompounds}</span>
          </div>
        </div>
      </div>

      {/* ── 2. SEASON CALENDAR ── */}
      <div className="cockpit-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Calendar size={18} className="text-[#e10600]" />
              <span>{year} Season Calendar</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Select a Grand Prix for full session telemetry and results
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white/[0.03] rounded-lg border border-white/[0.07]">
            <button
              onClick={() => { setFilterMode("all"); setPage(1); }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filterMode === "all" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              ALL ({allEvents.length})
            </button>
            <button
              onClick={() => { setFilterMode("upcoming"); setPage(1); }}
              className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                filterMode === "upcoming" ? "bg-[#e10600] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              UPCOMING
            </button>
            <button
              onClick={() => { setFilterMode("completed"); setPage(1); }}
              className={`px-3 py-1 rounded text-xs font-mono font-bold transition-all cursor-pointer ${
                filterMode === "completed" ? "bg-[#e10600] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              COMPLETED
            </button>
          </div>
        </div>

        {/* Grid of Grand Prix Events */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {paginatedEvents.map((event, idx) => {
            const raceDate = new Date(event.date_start);
            const isPast = raceDate < now;
            const roundNumber = (page - 1) * pageSize + idx + 1;

            return (
              <div
                key={event.meeting_key || event.meeting_name + idx}
                className="p-4 rounded-lg bg-black/40 border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                      ROUND {roundNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold ${
                        isPast
                          ? "bg-zinc-800 text-zinc-400"
                          : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      }`}
                    >
                      {isPast ? "COMPLETED" : "UPCOMING"}
                    </span>
                  </div>

                  <h3 className="font-mono text-sm font-bold text-white uppercase line-clamp-1">
                    {event.meeting_name}
                  </h3>
                  <p className="font-mono text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                    <MapPin size={11} className="text-zinc-500" />
                    <span className="line-clamp-1">{event.location || event.country_name}</span>
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between font-mono text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 text-[11px]">
                      {raceDate.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                    {ratings[String(event.meeting_key || event.meeting_name)]?.stars > 0 && (
                      <span className="flex items-center gap-0.5 text-[10px] font-bold text-[#ffd000]">
                        <Star size={10} fill="#ffd000" />
                        {ratings[String(event.meeting_key || event.meeting_name)].stars}/5
                      </span>
                    )}
                  </div>
                  {event.meeting_key ? (
                    <Link
                      to={`/event/${event.meeting_key}`}
                      className="flex items-center gap-1 text-[#00e5c8] hover:underline font-bold text-[11px]"
                    >
                      <span>TELEMETRY</span>
                      <ExternalLink size={10} />
                    </Link>
                  ) : (
                    <span className="text-zinc-600 text-[10px]">SCHEDULED</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sleek Pagination Controls */}
        {totalPages > 1 && (
          <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between font-mono text-xs">
            <span className="text-zinc-400">
              PAGE <strong className="text-white">{page}</strong> OF <strong className="text-white">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10 text-white transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed border border-white/10 text-white transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GrandPrixHub;
