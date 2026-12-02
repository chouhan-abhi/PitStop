// src/components/event/EventWeekendHeader.jsx
import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { MapPin, Thermometer, Wind, Droplets, Compass, Calendar } from "lucide-react";

import MapLibre3DTrackMap from "../Maps/MapLibre3DTrackMap";
import { matchCircuitByEvent } from "../../common/maps/circuitGeoJson";
import { useWeather } from "./useWeather";

const EventWeekendHeader = ({ event }) => {
  const { data: weather = [], isLoading: weatherLoading } = useWeather(event?.meeting_key);

  const circuit = useMemo(
    () =>
      matchCircuitByEvent(
        event?.meeting_name,
        event?.circuit_short_name,
        event?.location,
        event?.country_name
      ),
    [event]
  );

  if (!event) return null;

  const latestWeather = weather && weather.length > 0 ? weather[weather.length - 1] : null;
  const isRain =
    latestWeather &&
    (latestWeather.rainfall === 1 ||
      latestWeather.rainfall === "1" ||
      String(latestWeather.rainfall).toLowerCase() === "true");

  const eventDate = event.date_start
    ? new Date(event.date_start).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

  return (
    <section className="cockpit-surface p-5 sm:p-8">
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-6 items-center">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <MapPin size={13} className="text-zinc-500" />
              {event.location || circuit.city}, {event.country_name || circuit.country}
            </span>
            {eventDate && (
              <span className="flex items-center gap-1.5">
                <Calendar size={13} className="text-zinc-500" />
                {eventDate}
              </span>
            )}
          </div>

          <div>
            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              {event.meeting_name}
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              {circuit.name}
            </p>
          </div>

          {/* Clean Borderless Specs Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {[
              { label: "Length", val: `${circuit.lengthKm} km` },
              { label: "Distance", val: `${circuit.laps} laps` },
              { label: "Corners", val: `${circuit.corners} turns` },
              { label: "DRS Zones", val: `${circuit.drsZones}` },
            ].map((s) => (
              <div key={s.label} className="p-3 rounded-xl bg-white/[0.03]">
                <span className="text-zinc-500 block">{s.label}</span>
                <span className="font-semibold text-white text-sm mt-0.5 block">{s.val}</span>
              </div>
            ))}
          </div>

          {/* Quiet Weather Strip */}
          {!weatherLoading && latestWeather && (
            <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-400 pt-1">
              <span className="flex items-center gap-1.5">
                <Thermometer size={13} className="text-zinc-500" />
                Track <strong className="text-white">{latestWeather.track_temperature}°C</strong> · Air{" "}
                <strong className="text-white">{latestWeather.air_temperature}°C</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Wind size={13} className="text-zinc-500" />
                <strong className="text-white">{latestWeather.wind_speed} m/s</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Droplets size={13} className="text-zinc-500" />
                <strong className="text-white">{latestWeather.humidity}%</strong> ·{" "}
                <strong className="text-white">{isRain ? "Wet" : "Dry"}</strong>
              </span>
            </div>
          )}

          <div className="pt-1">
            <Link
              to="/track-sim"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#e10600] hover:bg-[#c80500] text-white text-xs font-semibold transition-colors min-h-[40px]"
            >
              <Compass size={14} />
              <span>Open in Track Sim</span>
            </Link>
          </div>
        </div>

        <MapLibre3DTrackMap
          circuit={circuit}
          variant="preview"
          heightClass="h-[220px] sm:h-[260px]"
          interactive={true}
          showStyleToggle={true}
        />
      </div>
    </section>
  );
};

export default EventWeekendHeader;
