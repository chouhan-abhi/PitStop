// src/components/EventDashboard.jsx
import React, { useMemo, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  MapPin,
  Trophy,
  Compass,
  ChevronRight,
  Clock,
} from "lucide-react";

import LeafletTrackMap from "./Maps/LeafletTrackMap";
import PodiumPredictionCard from "./Predictions/PodiumPredictionCard";
import LiveSessionBanner from "./ui/LiveSessionBanner";
import { matchCircuitByEvent } from "../common/maps/circuitGeoJson";
import { useDriverRegistry } from "../common/drivers/useDriverRegistry";
import { teamNameToColor } from "../common/drivers/driverRegistry";
import { getTeamColorBorder } from "../common/utils/colors";
import { usePositions } from "./Drivers/usePositions";
import { useDriverStandings } from "./ScoreCard/useDriverStandings";
import {
  getLatestSessionFromPositions,
  getLatestPositionsForDrivers,
  mergeDriversWithPositions,
  getEventTimelineStatus,
} from "../common/utils/dataProcessing";

const getCountdownParts = (targetIso, nowMs) => {
  if (!targetIso) return null;
  const diff = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const totalSec = Math.floor(diff / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
};

export const EventDashboard = ({ eventsData = [], year }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const sortedEvents = useMemo(() => {
    if (!Array.isArray(eventsData)) return [];
    return [...eventsData]
      .filter((e) => e?.date_start)
      .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
  }, [eventsData]);

  const nextOrLiveEvent = useMemo(() => {
    const now = new Date(nowMs);
    return (
      sortedEvents.find((event) => {
        const status = getEventTimelineStatus(event, now);
        return status.isLive || status.isUpcoming;
      }) || null
    );
  }, [sortedEvents, nowMs]);

  const latestCompletedEvent = useMemo(() => {
    const now = new Date(nowMs);
    const completed = sortedEvents.filter((event) => {
      const status = getEventTimelineStatus(event, now);
      return !status.isLive && !status.isUpcoming;
    });
    return completed[completed.length - 1] || null;
  }, [sortedEvents, nowMs]);

  const targetEvent = nextOrLiveEvent || latestCompletedEvent || sortedEvents[0] || null;

  const matchedCircuit = useMemo(
    () =>
      matchCircuitByEvent(
        targetEvent?.meeting_name,
        targetEvent?.circuit_short_name,
        targetEvent?.location,
        targetEvent?.country_name
      ),
    [targetEvent]
  );

  const countdown = useMemo(
    () => (nextOrLiveEvent ? getCountdownParts(nextOrLiveEvent.date_start, nowMs) : null),
    [nextOrLiveEvent, nowMs]
  );

  const { data: driverStandings = [] } = useDriverStandings(year);
  const topDrivers = useMemo(() => driverStandings.slice(0, 5), [driverStandings]);

  const { data: sessionDrivers = [] } = useDriverRegistry(
    year,
    latestCompletedEvent?.meeting_key
  );
  const { data: positionsData = [] } = usePositions(
    latestCompletedEvent?.meeting_key,
    null
  );

  const latestSession = useMemo(
    () => getLatestSessionFromPositions(positionsData),
    [positionsData]
  );

  const podium = useMemo(() => {
    if (!sessionDrivers.length || !positionsData.length) return [];
    const latestPos = getLatestPositionsForDrivers(positionsData, latestSession);
    return mergeDriversWithPositions(sessionDrivers, latestPos)
      .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
      .slice(0, 3);
  }, [sessionDrivers, positionsData, latestSession]);

  const actualTop3Acronyms = useMemo(
    () => podium.map((d) => d.name_acronym).filter(Boolean),
    [podium]
  );

  return (
    <div className="app-shell py-5 sm:py-8 space-y-6 max-w-6xl mx-auto">
      <LiveSessionBanner currentMeetingKey={targetEvent?.meeting_key} />

      {/* ── 1. CLEAN HERO CARD: NEXT GRAND PRIX + REAL MAP ── */}
      <section className="cockpit-surface p-5 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-center">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5 text-xs font-medium">
              <span className="px-2.5 py-1 rounded-full bg-[#e10600]/15 text-[#ff4b45] font-semibold">
                {nextOrLiveEvent ? "Up Next" : "Latest Race"}
              </span>
              <span className="text-zinc-400 flex items-center gap-1">
                <MapPin size={13} className="text-zinc-500" />
                {targetEvent?.location || matchedCircuit.city}, {targetEvent?.country_name || matchedCircuit.country}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
                {targetEvent?.meeting_name || matchedCircuit.name}
              </h1>
              <p className="text-sm text-zinc-400 mt-1.5">
                {matchedCircuit.name} · {matchedCircuit.lengthKm} km · {matchedCircuit.laps} laps
              </p>
            </div>

            {/* Compact Modern Countdown */}
            {countdown && (
              <div className="inline-flex items-center gap-4 px-4 py-3 rounded-xl bg-white/[0.03]">
                {[
                  { val: countdown.days, label: "Days" },
                  { val: countdown.hours, label: "Hrs" },
                  { val: countdown.minutes, label: "Min" },
                  { val: countdown.seconds, label: "Sec" },
                ].map((unit) => (
                  <div key={unit.label} className="text-center min-w-[38px]">
                    <div className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums leading-none">
                      {String(unit.val).padStart(2, "0")}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-1">{unit.label}</div>
                  </div>
                ))}
              </div>
            )}

            {targetEvent?.date_start && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Clock size={13} className="text-zinc-500" />
                <span>
                  {new Date(targetEvent.date_start).toLocaleString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/track-sim"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white text-sm font-semibold transition-colors min-h-[44px]"
              >
                <Compass size={16} />
                <span>Open Track Sim</span>
              </Link>
              <Link
                to="/calendar"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-zinc-100 text-sm font-medium transition-colors min-h-[44px]"
              >
                <Calendar size={16} className="text-zinc-400" />
                <span>Schedule</span>
              </Link>
            </div>
          </div>

          <LeafletTrackMap
            circuit={matchedCircuit}
            heightClass="h-[240px] sm:h-[280px]"
            interactive={true}
            showStyleToggle={true}
          />
        </div>
      </section>

      {/* ── 2. CLEAN 2-COLUMN ROW: STANDINGS + PODIUM PICK ── */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Standings Top 5 */}
        <div className="cockpit-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Trophy size={16} className="text-amber-400" />
              <span>{year} Driver Standings</span>
            </h2>
            <Link
              to="/standings"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
            >
              <span>View all</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {topDrivers.length > 0 ? (
              topDrivers.map((d, i) => {
                const teamColor = getTeamColorBorder(
                  teamNameToColor(d.Constructors?.[0]?.name)
                );
                return (
                  <div
                    key={d.Driver?.driverId || i}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-xs font-mono text-zinc-500">
                        {d.position || i + 1}
                      </span>
                      <span
                        className="w-1 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: teamColor }}
                      />
                      <div>
                        <span className="font-medium text-white">
                          {d.Driver?.givenName} {d.Driver?.familyName}
                        </span>
                        <span className="text-xs text-zinc-500 ml-2 hidden sm:inline">
                          {d.Constructors?.[0]?.name}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      {d.points} <span className="text-xs text-zinc-500 font-normal">pts</span>
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">
                Standings will appear once {year} results are published.
              </p>
            )}
          </div>
        </div>

        {/* Podium Prediction for Next Race */}
        {nextOrLiveEvent ? (
          <PodiumPredictionCard
            eventKey={nextOrLiveEvent.meeting_key || nextOrLiveEvent.meeting_name}
            eventName={nextOrLiveEvent.meeting_name}
            isCompleted={false}
          />
        ) : latestCompletedEvent ? (
          <PodiumPredictionCard
            eventKey={latestCompletedEvent.meeting_key || latestCompletedEvent.meeting_name}
            eventName={latestCompletedEvent.meeting_name}
            isCompleted={true}
            actualTop3={actualTop3Acronyms}
          />
        ) : null}
      </section>

      {/* ── 3. LATEST RACE RESULT (COMPACT PODIUM + RATING) ── */}
      {latestCompletedEvent && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="cockpit-surface p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-zinc-500 block">Latest Result</span>
                <h2 className="text-base font-semibold text-white">
                  {latestCompletedEvent.meeting_name}
                </h2>
              </div>
              <Link
                to={`/event/${latestCompletedEvent.meeting_key}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors"
              >
                <span>Full results</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {podium.length > 0 ? (
                podium.map((drv, idx) => (
                  <div key={drv.driver_number} className="py-2.5 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className="w-5 text-xs font-mono text-zinc-400">P{drv.position || idx + 1}</span>
                      <span
                        className="w-1 h-4 rounded-full"
                        style={{ backgroundColor: drv.team_colour ? `#${drv.team_colour}` : "#888" }}
                      />
                      <span className="font-medium text-white">{drv.full_name || drv.name_acronym}</span>
                    </div>
                    <span className="text-xs text-zinc-500">{drv.team_name}</span>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-zinc-500">Loading podium...</p>
              )}
            </div>
          </div>

          {nextOrLiveEvent && (
            <PodiumPredictionCard
              eventKey={latestCompletedEvent.meeting_key || latestCompletedEvent.meeting_name}
              eventName={latestCompletedEvent.meeting_name}
              isCompleted={true}
              actualTop3={actualTop3Acronyms}
            />
          )}
        </section>
      )}
    </div>
  );
};

export default EventDashboard;
