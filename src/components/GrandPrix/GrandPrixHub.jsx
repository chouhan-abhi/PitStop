// src/components/GrandPrix/GrandPrixHub.jsx
import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Compass,
  CheckCircle2,
} from "lucide-react";

import calendarText from "../../assets/calendar.ics?raw";
import { requestJson } from "../../common/api/httpClient";
import { matchCircuitByEvent } from "../../common/maps/circuitGeoJson";
import { getEventTimelineStatus } from "../../common/utils/dataProcessing";

const OPENF1 = "https://api.openf1.org/v1";

const CIRCUIT_TIMEZONES = {
  "au-1953": "Australia/Melbourne",
  "cn-2004": "Asia/Shanghai",
  "jp-1962": "Asia/Tokyo",
  "bh-2002": "Asia/Bahrain",
  "sa-2021": "Asia/Riyadh",
  "us-2022": "America/New_York",
  "it-1953": "Europe/Rome",
  "mc-1929": "Europe/Monaco",
  "es-1991": "Europe/Madrid",
  "ca-1978": "America/Toronto",
  "at-1969": "Europe/Vienna",
  "gb-1948": "Europe/London",
  "be-1925": "Europe/Brussels",
  "hu-1986": "Europe/Budapest",
  "nl-1948": "Europe/Amsterdam",
  "it-1922": "Europe/Rome",
  "az-2016": "Asia/Baku",
  "sg-2008": "Asia/Singapore",
  "us-2012": "America/Chicago",
  "mx-1962": "America/Mexico_City",
  "br-1940": "America/Sao_Paulo",
  "us-2023": "America/Los_Angeles",
  "qa-2004": "Asia/Qatar",
  "ae-2009": "Asia/Dubai",
};

/**
 * Convert an ICS Europe/Amsterdam wall-clock datetime (YYYYMMDDTHHMMSS) into a real UTC Date.
 */
const amsterdamWallTimeToDate = (dtValue) => {
  const y = Number(dtValue.slice(0, 4));
  const m = Number(dtValue.slice(4, 6));
  const d = Number(dtValue.slice(6, 8));
  const h = Number(dtValue.slice(9, 11)) || 0;
  const min = Number(dtValue.slice(11, 13)) || 0;
  const sec = Number(dtValue.slice(13, 15)) || 0;
  if (!y || !m || !d) return null;

  // Approximate UTC then adjust by Amsterdam's actual offset at that date
  const approxUtc = new Date(Date.UTC(y, m - 1, d, h, min, sec));
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Amsterdam",
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(approxUtc);

    const getPart = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
    const amsAsUtc = Date.UTC(
      getPart("year"),
      getPart("month") - 1,
      getPart("day"),
      getPart("hour") === 24 ? 0 : getPart("hour"),
      getPart("minute"),
      sec
    );
    const offsetMs = amsAsUtc - approxUtc.getTime();
    return new Date(Date.UTC(y, m - 1, d, h, min, sec) - offsetMs);
  } catch {
    return new Date(Date.UTC(y, m - 1, d, h - 1, min, sec));
  }
};

/**
 * Parse calendar.ics into grouped Grand Prix weekends with their full session list.
 */
const parseIcsWeekends = (icsText) => {
  const sessionRows = [];
  const blocks = icsText.split("BEGIN:VEVENT").slice(1);

  for (const block of blocks) {
    const body = block.split("END:VEVENT")[0] || "";
    const lines = body.split(/\r?\n/).map((l) => l.trim());
    const rawSummary = lines.find((l) => l.startsWith("SUMMARY:"))?.replace("SUMMARY:", "") || "";
    const location = (lines.find((l) => l.startsWith("LOCATION:"))?.replace("LOCATION:", "") || "").replace(/\\,/g, ",");
    const dtstart = lines.find((l) => l.startsWith("DTSTART"))?.split(":")[1];
    const dtend = lines.find((l) => l.startsWith("DTEND"))?.split(":")[1];
    if (!dtstart || !rawSummary) continue;

    const startDate = amsterdamWallTimeToDate(dtstart);
    const endDate = dtend ? amsterdamWallTimeToDate(dtend) : new Date(startDate.getTime() + 60 * 60 * 1000);
    if (!startDate || Number.isNaN(startDate.getTime())) continue;

    // e.g. "RN365 Abu Dhabi - Free practice 1" -> gpName: "Abu Dhabi", sessionName: "Free practice 1"
    const clean = rawSummary.replace(/^RN365\s+/i, "");
    const [gpPart, ...rest] = clean.split(" - ");
    const gpKey = (gpPart || clean).trim();
    const sessionName = rest.join(" - ").trim() || "Session";

    sessionRows.push({
      gpKey,
      sessionName,
      location,
      dateStart: startDate,
      dateEnd: endDate,
    });
  }

  // Group into weekends by gpKey
  const byGp = new Map();
  for (const row of sessionRows) {
    if (!byGp.has(row.gpKey)) byGp.set(row.gpKey, []);
    byGp.get(row.gpKey).push(row);
  }

  const weekends = [];
  for (const [gpKey, sessList] of byGp.entries()) {
    sessList.sort((a, b) => a.dateStart - b.dateStart);
    const first = sessList[0];
    const raceSess = sessList.find((s) => s.sessionName.toLowerCase() === "race") || sessList[sessList.length - 1];
    const locParts = first.location.split(",").map((s) => s.trim());

    weekends.push({
      meeting_name: `${gpKey} Grand Prix`,
      gpKey,
      location: locParts[1] || first.location,
      country_name: locParts[1] || gpKey,
      circuit_short_name: locParts[0] || gpKey,
      date_start: first.dateStart.toISOString(),
      date_end: raceSess.dateEnd.toISOString(),
      race_start: raceSess.dateStart.toISOString(),
      sessions: sessList,
    });
  }

  return weekends.sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
};

const downloadIcsEvent = (event) => {
  if (!event?.date_start) return;
  const start = new Date(event.race_start || event.date_start);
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

const formatSessionTime = (dateObj, timeZone) => {
  if (!dateObj) return "TBD";
  const opts = {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  };
  return dateObj.toLocaleString(undefined, opts);
};

export const GrandPrixHub = ({ eventsData = [], year = "2026" }) => {
  const icsWeekends = useMemo(() => parseIcsWeekends(calendarText), []);

  // Merge OpenF1 eventsData with ICS session timetables when dates match
  const allEvents = useMemo(() => {
    const base =
      Array.isArray(eventsData) && eventsData.length > 0
        ? [...eventsData].sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
        : icsWeekends;

    return base.map((ev) => {
      const evStart = new Date(ev.date_start).getTime();
      const matchedIcs = icsWeekends.find((ics) => {
        const diffDays = Math.abs(new Date(ics.date_start).getTime() - evStart) / 86400000;
        return diffDays <= 4;
      });
      return {
        ...ev,
        date_start: matchedIcs?.date_start || ev.date_start,
        date_end: matchedIcs?.date_end || ev.date_end,
        sessions: ev.sessions?.length ? ev.sessions : matchedIcs?.sessions || [],
        race_start: matchedIcs?.race_start || ev.race_start || ev.date_start,
      };
    });
  }, [eventsData, icsWeekends]);

  const [now, setNow] = useState(() => new Date());
  const [showTrackTime, setShowTrackTime] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Categorize upcoming/live vs completed
  const upcomingEvents = useMemo(
    () =>
      allEvents.filter((e) => {
        const st = getEventTimelineStatus(e, now);
        return st.isLive || st.isUpcoming;
      }),
    [allEvents, now]
  );

  const completedEvents = useMemo(
    () =>
      allEvents
        .filter((e) => {
          const st = getEventTimelineStatus(e, now);
          return !st.isLive && !st.isUpcoming;
        })
        .reverse(), // most recent completed first
    [allEvents, now]
  );

  // Default to "upcoming" when upcoming races exist so user immediately sees what's next!
  const [filterMode, setFilterMode] = useState(() =>
    upcomingEvents.length > 0 ? "upcoming" : "completed"
  );
  const [page, setPage] = useState(1);
  const [selectedEventKey, setSelectedEventKey] = useState(null);
  const pageSize = 8;

  // Next or Live Grand Prix
  const nextEvent = upcomingEvents[0] || completedEvents[0] || allEvents[0] || null;

  // Selected weekend to inspect in the top timetable (defaults to nextEvent)
  const focusedEvent = useMemo(() => {
    if (selectedEventKey) {
      return (
        allEvents.find(
          (e) => String(e.meeting_key || e.meeting_name) === String(selectedEventKey)
        ) || nextEvent
      );
    }
    return nextEvent;
  }, [allEvents, selectedEventKey, nextEvent]);

  const focusedCircuit = useMemo(
    () =>
      matchCircuitByEvent(
        focusedEvent?.meeting_name,
        focusedEvent?.circuit_short_name,
        focusedEvent?.location,
        focusedEvent?.country_name
      ),
    [focusedEvent]
  );

  const trackTimeZone = CIRCUIT_TIMEZONES[focusedCircuit?.id] || undefined;
  const activeTimeZone = showTrackTime ? trackTimeZone : undefined;

  // Fetch real OpenF1 sessions for focusedEvent if meeting_key exists
  const { data: openf1Sessions = [] } = useQuery({
    queryKey: ["calendar-sessions", focusedEvent?.meeting_key],
    queryFn: async () => {
      if (!focusedEvent?.meeting_key) return [];
      try {
        const res = await requestJson(
          `${OPENF1}/sessions?meeting_key=${encodeURIComponent(focusedEvent.meeting_key)}`,
          { source: "openf1", maxRetries: 1 }
        );
        return Array.isArray(res) ? res : [];
      } catch {
        return [];
      }
    },
    enabled: Boolean(focusedEvent?.meeting_key),
    staleTime: 30 * 60 * 1000,
  });

  // Normalized session timetable for focusedEvent
  const weekendSessions = useMemo(() => {
    if (openf1Sessions.length > 0) {
      return [...openf1Sessions]
        .sort((a, b) => new Date(a.date_start) - new Date(b.date_start))
        .map((s) => ({
          name: s.session_name,
          dateStart: new Date(s.date_start),
          dateEnd: s.date_end ? new Date(s.date_end) : new Date(new Date(s.date_start).getTime() + 3600000),
        }));
    }
    if (focusedEvent?.sessions?.length) {
      return focusedEvent.sessions.map((s) => ({
        name: s.sessionName,
        dateStart: s.dateStart,
        dateEnd: s.dateEnd,
      }));
    }
    return [];
  }, [openf1Sessions, focusedEvent]);

  // Immediate next session in focusedEvent
  const nextSession = useMemo(() => {
    return (
      weekendSessions.find((s) => now <= s.dateEnd) ||
      weekendSessions[weekendSessions.length - 1] ||
      null
    );
  }, [weekendSessions, now]);

  const countdownTarget = nextSession?.dateStart || (focusedEvent ? new Date(focusedEvent.date_start) : null);
  const countdown = useMemo(() => {
    if (!countdownTarget) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
    const diff = Math.max(0, countdownTarget.getTime() - now.getTime());
    const totalSeconds = Math.floor(diff / 1000);
    return {
      days: Math.floor(totalSeconds / 86400),
      hours: Math.floor((totalSeconds % 86400) / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  }, [countdownTarget, now]);

  // Filtered list for Season Grid
  const filteredEvents = useMemo(() => {
    if (filterMode === "upcoming") return upcomingEvents;
    if (filterMode === "completed") return completedEvents;
    return allEvents;
  }, [filterMode, upcomingEvents, completedEvents, allEvents]);

  const totalPages = Math.ceil(filteredEvents.length / pageSize) || 1;
  const paginatedEvents = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEvents.slice(start, start + pageSize);
  }, [filteredEvents, page, pageSize]);

  const focusedRound = focusedEvent ? allEvents.indexOf(focusedEvent) + 1 : 1;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* ── 1. WHAT'S NEXT: WEEKEND SCHEDULE & SESSION TIMETABLE ── */}
      {focusedEvent && (
        <div className="cockpit-surface p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-full bg-[#e10600]/15 text-[#ff4b45] text-xs font-semibold">
                {getEventTimelineStatus(focusedEvent, now).isLive
                  ? "Live Weekend"
                  : getEventTimelineStatus(focusedEvent, now).isUpcoming
                    ? "Up Next"
                    : "Completed"}
              </span>
              <span className="text-xs text-zinc-400">
                Round {focusedRound} · {focusedEvent.location || focusedCircuit.city}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadIcsEvent(focusedEvent)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-xs font-medium text-white transition-colors cursor-pointer min-h-[38px]"
              >
                <Download size={13} className="text-zinc-400" />
                <span>Add to Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setShowTrackTime((s) => !s)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer min-h-[38px]"
              >
                <Clock size={13} className="text-zinc-400" />
                <span>{showTrackTime ? "Track Time" : "Your Local Time"}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
                {focusedEvent.meeting_name}
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                {focusedCircuit.name} · {focusedCircuit.lengthKm} km · {focusedCircuit.laps} laps
              </p>
              {nextSession && getEventTimelineStatus(focusedEvent, now).isUpcoming && (
                <p className="text-xs text-zinc-300 mt-2">
                  Next session: <strong className="text-white">{nextSession.name}</strong> ·{" "}
                  {formatSessionTime(nextSession.dateStart, activeTimeZone)}
                </p>
              )}
            </div>

            {nextSession && now <= nextSession.dateEnd && (
              <div className="inline-flex items-center gap-4 bg-white/[0.03] px-4 py-3 rounded-xl self-start">
                {now >= nextSession.dateStart ? (
                  <span className="px-3 py-1 rounded-full bg-[#e10600]/20 text-[#ff4b45] text-xs font-bold">
                    {nextSession.name} LIVE NOW
                  </span>
                ) : (
                  [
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
                  ))
                )}
              </div>
            )}
          </div>

          {/* Full Weekend Session Timetable (FP1 / FP2 / FP3 / Sprint / Quali / Race) */}
          {weekendSessions.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {weekendSessions.map((sess) => {
                const isDone = now > sess.dateEnd;
                const isLiveSess = now >= sess.dateStart && now <= sess.dateEnd;
                const isNextSess = !isDone && !isLiveSess && nextSession?.name === sess.name;
                return (
                  <div
                    key={sess.name}
                    className={`p-3.5 rounded-xl transition-colors ${
                      isLiveSess
                        ? "bg-[#e10600]/15"
                        : isNextSess
                          ? "bg-white/[0.07]"
                          : "bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-white truncate">
                        {sess.name}
                      </span>
                      {isDone && <CheckCircle2 size={13} className="text-zinc-500 shrink-0" />}
                      {isLiveSess && (
                        <span className="text-[10px] font-bold text-[#ff4b45]">LIVE</span>
                      )}
                      {isNextSess && (
                        <span className="text-[10px] font-semibold text-emerald-400">NEXT</span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-400 tabular-nums">
                      {formatSessionTime(sess.dateStart, activeTimeZone)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── 2. SEASON CALENDAR (UPCOMING FIRST) ── */}
      <div className="cockpit-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Calendar size={18} className="text-[#e10600]" />
              <span>{year} Race Schedule</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Click any Grand Prix to view its weekend session times
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-white/[0.03] rounded-xl">
            {[
              { key: "upcoming", label: `Upcoming (${upcomingEvents.length})` },
              { key: "completed", label: `Completed (${completedEvents.length})` },
              { key: "all", label: `All (${allEvents.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilterMode(tab.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  filterMode === tab.key ? "bg-[#e10600] text-white" : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Borderless Calendar Grid */}
        {paginatedEvents.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {paginatedEvents.map((event, idx) => {
              const raceDate = new Date(event.race_start || event.date_start);
              const status = getEventTimelineStatus(event, now);
              const isPast = !status.isLive && !status.isUpcoming;
              const roundNumber = Math.max(1, allEvents.indexOf(event) + 1);
              const isFocused =
                String(focusedEvent?.meeting_key || focusedEvent?.meeting_name) ===
                String(event.meeting_key || event.meeting_name);

              return (
                <div
                  key={event.meeting_key || event.meeting_name + idx}
                  onClick={() => setSelectedEventKey(event.meeting_key || event.meeting_name)}
                  className={`p-4 rounded-xl transition-colors flex flex-col justify-between cursor-pointer ${
                    isFocused
                      ? "bg-white/[0.08]"
                      : "bg-white/[0.03] hover:bg-white/[0.06]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-medium text-zinc-500">
                        Round {roundNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          status.isLive
                            ? "bg-[#e10600]/20 text-[#ff4b45]"
                            : isPast
                              ? "bg-white/[0.06] text-zinc-400"
                              : "bg-emerald-500/15 text-emerald-400"
                        }`}
                      >
                        {status.isLive ? "Live" : isPast ? "Completed" : "Upcoming"}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-white line-clamp-1">
                      {event.meeting_name}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 flex items-center gap-1.5">
                      <MapPin size={11} className="text-zinc-500 shrink-0" />
                      <span className="line-clamp-1">{event.location || event.country_name}</span>
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/[0.05] flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      {raceDate.toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        ...(activeTimeZone ? { timeZone: activeTimeZone } : {}),
                      })}
                    </span>
                    {(isPast || status.isLive) && event.meeting_key ? (
                      <Link
                        to={`/event/${event.meeting_key}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 text-zinc-200 hover:text-white font-medium"
                      >
                        <span>{status.isLive ? "Live" : "Results"}</span>
                        <ExternalLink size={11} className="text-zinc-400" />
                      </Link>
                    ) : (
                      <span className="text-zinc-500 text-[11px]">
                        {raceDate.toLocaleTimeString(undefined, {
                          hour: "2-digit",
                          minute: "2-digit",
                          ...(activeTimeZone ? { timeZone: activeTimeZone } : {}),
                        })}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center text-sm text-zinc-500">
            No {filterMode} races in {year}.
          </div>
        )}

        {/* Clean Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 pt-4 border-t border-white/[0.05] flex items-center justify-between text-xs">
            <span className="text-zinc-400">
              Page <strong className="text-white">{page}</strong> of{" "}
              <strong className="text-white">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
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
