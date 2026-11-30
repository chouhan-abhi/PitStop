// src/components/EventDashboard.jsx
import React, { Suspense, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Calendar,
  MapPin,
  Trophy,
  Compass,
  ChevronRight,
  Clock,
} from "lucide-react";

import HomeCountdownHero from "./HomeCountdownHero";
import HomeScheduleSection from "./HomeScheduleSection";
import DataStatusBanner from "./ui/DataStatusBanner";
import DriverCard from "./ui/DriverCard";
import Button from "./ui/Button";
import Surface from "./ui/Surface";
import SectionHeader from "./ui/SectionHeader";
import WeekendSummary from "./Common/WeekendSummary";
import MyTeamHeroCard from "./ui/MyTeamHeroCard";
import LiveSessionBanner from "./ui/LiveSessionBanner";
import LeafletTrackMap from "./Maps/LeafletTrackMap";
import PodiumPredictionCard from "./Predictions/PodiumPredictionCard";
import { matchCircuitByEvent } from "../common/maps/circuitGeoJson";
import { useDriverRegistry } from "../common/drivers/useDriverRegistry";
import { usePositions } from "./Drivers/usePositions";
import { useDriverStandings } from "./ScoreCard/useDriverStandings";
import { useConstructorStandings } from "./ScoreCard/useConstructorStandings";
import {
  getLatestSessionFromPositions,
  getLatestPositionsForDrivers,
  mergeDriversWithPositions,
  getEventTimelineStatus,
} from "../common/utils/dataProcessing";

const News = React.lazy(() => import("./News/News"));

export const EventDashboard = ({
  eventsData = [],
  eventsMeta,
  year,
}) => {
  const navigate = useNavigate();
  const now = new Date();

  const sortedEvents = useMemo(() => {
    if (!Array.isArray(eventsData)) return [];
    return [...eventsData]
      .filter((e) => e?.date_start)
      .sort((a, b) => new Date(a.date_start) - new Date(b.date_start));
  }, [eventsData]);

  const nextOrLiveEvent = useMemo(() => {
    return (
      sortedEvents.find((event) => {
        const status = getEventTimelineStatus(event, now);
        return status.isLive || status.isUpcoming;
      }) || null
    );
  }, [sortedEvents]);

  const latestCompletedEvent = useMemo(() => {
    const completed = sortedEvents.filter((event) => {
      const status = getEventTimelineStatus(event, now);
      return !status.isLive && !status.isUpcoming;
    });
    return completed[completed.length - 1] || null;
  }, [sortedEvents]);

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

  // Real latest race positions for podium recap & prediction scoring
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

  const driversWithPositions = useMemo(() => {
    if (!sessionDrivers.length || !positionsData.length) return [];
    const latestPos = getLatestPositionsForDrivers(positionsData, latestSession);
    return mergeDriversWithPositions(sessionDrivers, latestPos).sort(
      (a, b) => (a.position ?? 99) - (b.position ?? 99)
    );
  }, [sessionDrivers, positionsData, latestSession]);

  const podium = useMemo(() => driversWithPositions.slice(0, 3), [driversWithPositions]);
  const actualTop3Acronyms = useMemo(
    () => podium.map((d) => d.name_acronym).filter(Boolean),
    [podium]
  );

  // Real Championship Standings Snapshot (Top 5 Drivers + Top 3 Constructors)
  const { data: driverStandings = [] } = useDriverStandings(year);
  const { data: constructorStandings = [] } = useConstructorStandings(year);

  const topDrivers = useMemo(() => driverStandings.slice(0, 5), [driverStandings]);
  const topConstructors = useMemo(() => constructorStandings.slice(0, 3), [constructorStandings]);

  return (
    <div className="app-shell py-3 sm:py-5 lg:py-6 flex flex-col gap-4 animate-apple-fade-in">
      <DataStatusBanner meta={eventsMeta} />
      <LiveSessionBanner currentMeetingKey={targetEvent?.meeting_key} />

      {/* ── HERO SECTION: NEXT GP COMMAND + REAL CIRCUIT MAP ── */}
      <div className="cockpit-surface rounded-xl p-4 sm:p-6 border border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-[#e10600]/20 border border-[#e10600]/40 text-[#e10600] font-mono text-[11px] font-black tracking-wider">
                {nextOrLiveEvent ? "NEXT GRAND PRIX" : "LATEST GRAND PRIX"}
              </span>
              <span className="font-mono text-xs text-zinc-400 flex items-center gap-1">
                <MapPin size={12} className="text-[#00e5c8]" />
                {targetEvent?.location || matchedCircuit.city}, {targetEvent?.country_name || matchedCircuit.country}
              </span>
            </div>

            <div>
              <h1 className="font-mono text-2xl sm:text-3xl font-black text-white tracking-tight uppercase">
                {targetEvent?.meeting_name || matchedCircuit.name}
              </h1>
              <p className="font-mono text-xs text-zinc-400 mt-1">
                {matchedCircuit.name} · {matchedCircuit.lengthKm} KM · {matchedCircuit.laps} LAPS ·{" "}
                {matchedCircuit.corners} TURNS
              </p>
            </div>

            {targetEvent?.date_start && (
              <div className="flex items-center gap-2 font-mono text-xs text-zinc-300 bg-black/40 px-3 py-2 rounded border border-white/10 w-fit">
                <Clock size={13} className="text-[#00e5c8]" />
                <span>
                  LOCAL:{" "}
                  <strong className="text-white">
                    {new Date(targetEvent.date_start).toLocaleString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </strong>
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/track-sim"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white font-mono text-xs font-bold transition-colors min-h-[44px]"
              >
                <Compass size={15} />
                <span>OPEN REAL-MAP TRACK SIM</span>
              </Link>
              <Link
                to="/calendar"
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white font-mono text-xs font-bold transition-colors min-h-[44px]"
              >
                <Calendar size={15} className="text-[#00e5c8]" />
                <span>FULL SCHEDULE</span>
              </Link>
            </div>
          </div>

          {/* Real OpenStreetMap + GeoJSON Track Preview */}
          <div>
            <LeafletTrackMap
              circuit={matchedCircuit}
              heightClass="h-[230px] sm:h-[260px]"
              interactive={true}
              showStyleToggle={true}
            />
          </div>
        </div>
      </div>

      {/* Countdown & Live Weekend Schedule */}
      {nextOrLiveEvent && <HomeCountdownHero eventsData={eventsData} />}

      {/* ── SCORES & STANDINGS SNAPSHOT + PODIUM PREDICTIONS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Live WDC & WCC Snapshot */}
        <div className="cockpit-surface rounded-lg p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="font-mono text-[10px] font-bold tracking-widest text-[#00e5c8] uppercase block">
                {year} CHAMPIONSHIP SCORES
              </span>
              <h2 className="font-mono text-base font-bold text-white flex items-center gap-2">
                <Trophy size={15} className="text-[#ffd000]" />
                CURRENT STANDINGS
              </h2>
            </div>
            <Link
              to="/standings"
              className="flex items-center gap-1 font-mono text-xs font-bold text-[#00e5c8] hover:underline min-h-[36px]"
            >
              <span>FULL TABLES</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="space-y-1.5 font-mono text-xs">
            {topDrivers.length > 0 ? (
              topDrivers.map((d, i) => (
                <div
                  key={d.Driver?.driverId || i}
                  className="flex items-center justify-between px-3 py-2 rounded bg-black/40 border border-white/5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 font-bold text-zinc-400">P{d.position || i + 1}</span>
                    <span className="font-bold text-white">
                      {d.Driver?.code || d.Driver?.familyName}
                    </span>
                    <span className="text-[11px] text-zinc-500 hidden sm:inline">
                      {d.Constructors?.[0]?.name}
                    </span>
                  </div>
                  <span className="font-bold text-[#00e5c8] tabular-nums">{d.points} PTS</span>
                </div>
              ))
            ) : (
              <p className="text-xs text-zinc-500 py-4 text-center">
                Standings load when {year} season points are published.
              </p>
            )}
          </div>

          {topConstructors.length > 0 && (
            <div className="pt-2 border-t border-white/10 grid grid-cols-3 gap-2 font-mono text-[11px]">
              {topConstructors.map((c, i) => (
                <div key={c.Constructor?.constructorId || i} className="p-2 rounded bg-black/30 border border-white/5">
                  <span className="text-zinc-500 block">WCC P{c.position || i + 1}</span>
                  <span className="font-bold text-white truncate block">{c.Constructor?.name}</span>
                  <span className="text-[#ffd000] font-bold">{c.points} PTS</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pre-Race Podium Prediction or Post-Race Rating */}
        <div className="space-y-4">
          {nextOrLiveEvent && (
            <PodiumPredictionCard
              eventKey={nextOrLiveEvent.meeting_key || nextOrLiveEvent.meeting_name}
              eventName={nextOrLiveEvent.meeting_name}
              isCompleted={false}
            />
          )}
          {latestCompletedEvent && (
            <PodiumPredictionCard
              eventKey={latestCompletedEvent.meeting_key || latestCompletedEvent.meeting_name}
              eventName={latestCompletedEvent.meeting_name}
              isCompleted={true}
              actualTop3={actualTop3Acronyms}
            />
          )}
        </div>
      </div>

      <MyTeamHeroCard />
      <HomeScheduleSection eventsData={eventsData} />

      {/* Latest Podium + Weekend Summary */}
      {latestCompletedEvent && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4">
          <WeekendSummary event={latestCompletedEvent} positions={driversWithPositions} />
          <Surface tier="container-high" className="p-4">
            <SectionHeader
              title="Latest Race Podium"
              subtitle={latestCompletedEvent.meeting_name}
              compact
              actions={
                <Button
                  variant="outlined"
                  size="sm"
                  onClick={() => navigate(`/event/${latestCompletedEvent.meeting_key}`)}
                >
                  Telemetry Lab
                </Button>
              }
            />
            <div className="mt-3 flex flex-col gap-1.5">
              {podium.length > 0 ? (
                podium.map((driver) => (
                  <DriverCard
                    key={driver.driver_number}
                    driver={driver}
                    position={driver.position}
                    compact
                  />
                ))
              ) : (
                <p className="font-mono text-xs text-zinc-500 py-4">
                  Podium classification loading...
                </p>
              )}
            </div>
          </Surface>
        </div>
      )}

      {/* Paddock News */}
      <Surface tier="container" className="p-4">
        <Suspense
          fallback={
            <div className="p-6 text-center font-mono text-xs text-zinc-500">
              LOADING PADDOCK NEWS...
            </div>
          }
        >
          <News layout="carousel" showHeader={false} />
        </Suspense>
      </Surface>
    </div>
  );
};

export default EventDashboard;
