// src/components/EventDetails.jsx
import React, { useMemo, useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import { usePositions } from "./Drivers/usePositions";
import { useEvents } from "./Events/useEvents";
import { useDriverRegistry } from "../common/drivers/useDriverRegistry";
import { useStints } from "./Drivers/useStints";
import { buildDriversByNumber, enrichDriversWithPositions } from "../common/drivers/driverRegistry";
import { processSessionsData, getLatestPositionsForDrivers } from "../common/utils/dataProcessing";

import DataStatusBanner from "./ui/DataStatusBanner";
import Button from "./ui/Button";
import Tabs from "./ui/Tabs";
import TireLoader from "./Common/TireLoader";
import EventWeekendHeader from "./event/EventWeekendHeader";
import LastRaceSummary from "./LastRaceSummary";

const EventResultsTab = React.lazy(() => import("./event/EventResultsTab"));
const EventPaceTab = React.lazy(() => import("./event/EventPaceTab"));
const EventStintsTab = React.lazy(() => import("./event/EventStintsTab"));
const EventCompareTab = React.lazy(() => import("./event/EventCompareTab"));
const EventPitStrategyTab = React.lazy(() => import("./event/EventPitStrategyTab"));
const EventRadioTab = React.lazy(() => import("./event/EventRadioTab"));
const EventTelemetryTab = React.lazy(() => import("./event/EventTelemetryTab"));

const EVENT_TABS = [
  { key: "results", label: "Results" },
  { key: "pace", label: "Pace" },
  { key: "stints", label: "Stints" },
  { key: "pit-strategy", label: "Strategy" },
  { key: "team-radio", label: "Team Radio" },
  { key: "telemetry", label: "Telemetry" },
  { key: "compare", label: "Compare" },
];

export const EventDetails = ({ year }) => {
  const { meetingKey } = useParams();
  const navigate = useNavigate();
  const meetingKeyNumber = Number(meetingKey);
  const hasValidMeetingKey = Number.isFinite(meetingKeyNumber);

  const [activeTab, setActiveTab] = useState("results");
  const [selectedSessionKey, setSelectedSessionKey] = useState(null);

  const {
    data: allPositionsRaw,
    dataMeta: positionsMeta,
    isLoading: positionsLoading,
    isError: positionsError,
    error: positionsErrObj,
  } = usePositions(meetingKey, null, null, { year });

  const {
    data: eventDetailsData,
    dataMeta: eventsMeta,
    isLoading: eventsLoading,
    isError: eventsError,
    error: eventsErrObj,
  } = useEvents(year, null);

  const eventList = Array.isArray(eventDetailsData) ? eventDetailsData : [];
  const positionsList = Array.isArray(allPositionsRaw) ? allPositionsRaw : [];

  const currentEvent = useMemo(() => {
    if (!eventList.length || !hasValidMeetingKey) return null;
    return eventList.find((ev) => Number(ev.meeting_key) === Number(meetingKeyNumber)) || null;
  }, [eventList, hasValidMeetingKey, meetingKeyNumber]);

  const currentEventYear = currentEvent?.date_start
    ? new Date(currentEvent.date_start).getFullYear()
    : null;

  const sessionsData = useMemo(
    () => (positionsList.length ? processSessionsData(positionsList) : {}),
    [positionsList]
  );

  const sortedSessions = useMemo(() => {
    const arr = Object.values(sessionsData);
    if (!arr.length) return [];
    return arr.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [sessionsData]);

  const latestSessionKey = sortedSessions[0]?.session_key || null;

  useEffect(() => {
    if (latestSessionKey && !sortedSessions.some((s) => String(s.session_key) === String(selectedSessionKey))) {
      setSelectedSessionKey(latestSessionKey);
    }
  }, [latestSessionKey, sortedSessions, selectedSessionKey]);

  const activeSessionKey = selectedSessionKey || latestSessionKey;

  const {
    data: allDriversRaw,
    dataMeta: driversMeta,
    isError: driversError,
    error: driversErrObj,
  } = useDriverRegistry(meetingKey, activeSessionKey, {
    year: currentEventYear,
    enabled: Boolean(currentEventYear),
  });

  const driversList = Array.isArray(allDriversRaw) ? allDriversRaw : [];
  const driversByNumber = useMemo(() => buildDriversByNumber(driversList), [driversList]);

  const driversWithPositions = useMemo(() => {
    if (!activeSessionKey || !positionsList.length) return driversList;
    const latestPositions = getLatestPositionsForDrivers(positionsList, activeSessionKey);
    return enrichDriversWithPositions(driversList, latestPositions);
  }, [driversList, activeSessionKey, positionsList]);

  const { data: stintsData, isLoading: stintsLoading } = useStints(activeSessionKey, {
    enabled: Boolean(activeSessionKey),
  });

  const stintsByDriver = useMemo(() => {
    if (!Array.isArray(stintsData)) return {};
    const map = {};
    stintsData.forEach((stint) => {
      if (!map[stint.driver_number]) map[stint.driver_number] = [];
      map[stint.driver_number].push(stint);
    });
    Object.keys(map).forEach((driverNum) => {
      map[driverNum].sort((a, b) => a.lap_start - b.lap_start);
    });
    return map;
  }, [stintsData]);

  const isLoading = positionsLoading || eventsLoading;
  const isError = driversError || positionsError || eventsError;
  const errorObj = driversErrObj || positionsErrObj || eventsErrObj;
  const hasSomeData = eventList.length > 0 || positionsList.length > 0 || driversList.length > 0;

  const combinedMeta = useMemo(() => {
    const metas = [eventsMeta, positionsMeta, driversMeta].filter(Boolean);
    if (!metas.length) return null;
    return {
      isStale: metas.some((m) => m?.isStale),
      warning:
        metas.map((m) => m?.warning).find(Boolean) ||
        (isError ? errorObj?.message || "Some data failed to load." : null),
      source: metas.map((m) => m?.source).find(Boolean) || null,
      fetchedAt: metas.map((m) => m?.fetchedAt).find(Boolean) || null,
    };
  }, [driversMeta, errorObj?.message, eventsMeta, isError, positionsMeta]);

  if (isLoading) {
    return <TireLoader size="lg" message="Loading event details..." className="min-h-[50vh]" />;
  }

  if (isError && !hasSomeData) {
    return (
      <div className="app-shell py-10 text-center text-red-400 text-sm">
        Error: {errorObj?.message || "Failed to load event details."}
      </div>
    );
  }

  if (!hasValidMeetingKey || !currentEvent) {
    return (
      <div className="app-shell py-10 text-center space-y-4">
        <p className="text-zinc-300 text-sm">
          {!hasValidMeetingKey ? "Invalid event identifier." : "Event not found."}
        </p>
        <Button variant="filled" onClick={() => navigate("/calendar")}>
          Back to Calendar
        </Button>
      </div>
    );
  }

  return (
    <div className="app-shell py-5 sm:py-8 space-y-6 max-w-6xl mx-auto">
      <DataStatusBanner meta={combinedMeta} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer min-h-[40px]"
        >
          <ChevronLeft size={16} />
          <span>Back</span>
        </button>

        {/* Session Switcher */}
        {sortedSessions.length > 1 && (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/[0.03]">
            {sortedSessions.map((sess) => {
              const active = String(sess.session_key) === String(activeSessionKey);
              return (
                <button
                  key={sess.session_key}
                  type="button"
                  onClick={() => setSelectedSessionKey(sess.session_key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    active ? "bg-[#e10600] text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {sess.session_name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hero: Real Circuit Map + Specs + Weather */}
      <EventWeekendHeader event={currentEvent} />

      {/* Graphical Podium + Fastest Lap / Speed / Overtakes / DOTD */}
      <LastRaceSummary
        event={currentEvent}
        sessionKey={activeSessionKey}
        driversWithPositions={driversWithPositions}
        rawPositions={positionsList}
      />

      {/* Clean Tabbed Deep Dive */}
      <div className="space-y-4">
        <Tabs tabs={EVENT_TABS} activeKey={activeTab} onChange={setActiveTab} />

        <React.Suspense fallback={<TireLoader size="md" message="Loading session analytics..." />}>
          {activeTab === "results" && (
            <EventResultsTab sortedSessions={sortedSessions} driversByNumber={driversByNumber} />
          )}
          {activeTab === "pace" && (
            <EventPaceTab sessionKey={activeSessionKey} meetingKey={meetingKey} year={year} />
          )}
          {activeTab === "stints" && (
            <EventStintsTab
              stintsByDriver={stintsByDriver}
              driversWithPositions={driversWithPositions}
              stintsLoading={stintsLoading}
            />
          )}
          {activeTab === "compare" && (
            <EventCompareTab sessionKey={activeSessionKey} meetingKey={meetingKey} year={year} />
          )}
          {activeTab === "pit-strategy" && (
            <EventPitStrategyTab
              sessionKey={activeSessionKey}
              allDrivers={driversWithPositions}
              stintsByDriver={stintsByDriver}
            />
          )}
          {activeTab === "team-radio" && (
            <EventRadioTab
              meetingKey={meetingKey}
              allDrivers={driversWithPositions}
            />
          )}
          {activeTab === "telemetry" && (
            <EventTelemetryTab
              sessionKey={activeSessionKey}
              allDrivers={driversWithPositions}
              year={year}
            />
          )}
        </React.Suspense>
      </div>
    </div>
  );
};

export default EventDetails;
