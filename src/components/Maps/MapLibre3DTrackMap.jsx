// src/components/Maps/MapLibre3DTrackMap.jsx
import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import {
  Layers,
  Maximize2,
  Minimize2,
  Compass,
  Video,
  Tag,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

if (typeof maplibregl.setWorkerUrl === "function") {
  maplibregl.setWorkerUrl(workerUrl);
}

import { fetchCircuitGeoJson, extractLatLngLine } from "../../common/maps/circuitGeoJson";
import TireLoader from "../Common/TireLoader";

// 100% free open-source vector styles powered by OpenFreeMap (OpenStreetMap data)
// + instant zero-network dark track canvas
const MAP_STYLES = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  liberty: "https://tiles.openfreemap.org/styles/liberty",
  track: {
    version: 8,
    sources: {},
    layers: [
      {
        id: "bg",
        type: "background",
        paint: { "background-color": "#050507" },
      },
    ],
  },
};

const computeBearingDeg = (prev, curr) => {
  if (!prev || !curr) return 0;
  const toRad = (d) => (d * Math.PI) / 180;
  const lat1 = toRad(prev[0]);
  const lat2 = toRad(curr[0]);
  const dLng = toRad(curr[1] - prev[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

export const MapLibre3DTrackMap = ({
  circuit,
  cars = [],
  selectedDriverNumber = null,
  onSelectDriver = null,
  onGeoPointsLoaded = null,
  followDriver = false,
  onToggleFollow = null,
  heightClass = "h-[58vh] min-h-[420px] lg:h-[68vh]",
  variant = "simulator", // "simulator" | "preview"
  interactive = true,
  showStyleToggle = true,
  children = null,
}) => {
  const isPreview = variant === "preview";
  const fitPadding = isPreview
    ? { top: 24, bottom: 24, left: 24, right: 24 }
    : { top: 40, bottom: 40, left: 260, right: 40 };
  const wrapperRef = useRef(null);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerCacheRef = useRef(new Map());
  const prevDriverLatLngRef = useRef(null);
  const geoPointsRef = useRef([]);
  const boundsRef = useRef(null);

  const [mapStyle, setMapStyle] = useState("dark");
  const mapStyleRef = useRef(mapStyle);
  mapStyleRef.current = mapStyle;
  const [is3D, setIs3D] = useState(true);
  const [followPreset, setFollowPreset] = useState("chase"); // 'chase' | 'heli' | 'top'
  const [showLabels, setShowLabels] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [loadingGeo, setLoadingGeo] = useState(false);

  // Helper to add/update GeoJSON circuit source & layers
  const syncTrackLayer = (map, pts, styleMode) => {
    if (!map || !pts.length) return;
    const coords = pts.map(([lat, lng]) => [lng, lat]);
    const geojsonData = {
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
    };

    if (map.getSource("circuit-track")) {
      map.getSource("circuit-track").setData(geojsonData);
    } else {
      map.addSource("circuit-track", { type: "geojson", data: geojsonData });
      map.addLayer({
        id: "circuit-track-casing",
        type: "line",
        source: "circuit-track",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#000000", "line-width": 8, "line-opacity": 0.75 },
      });
      map.addLayer({
        id: "circuit-track-line",
        type: "line",
        source: "circuit-track",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": styleMode === "liberty" ? "#e10600" : "#e4e4e7",
          "line-width": 3.5,
          "line-opacity": 0.92,
        },
      });
    }
  };

  // 1. Initialize MapLibre GL 3D Map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const center = circuit?.center ? [circuit.center[1], circuit.center[0]] : [144.968, -37.8497];
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES.dark,
      center,
      zoom: circuit?.zoom || 15,
      pitch: isPreview ? 42 : 50,
      bearing: -15,
      antialias: true,
      interactive,
      fadeDuration: 0,
      maxTileCacheSize: 50,
      refreshExpiredTiles: false,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
    if (interactive && !isPreview) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    }
    map.on("error", (e) => {
      if (e?.error) console.warn("[MapLibre]", e.error.message || e.error);
    });
    const attachTrackIfReady = () => {
      if (!geoPointsRef.current.length) return;
      try {
        if (map.getStyle()) {
          syncTrackLayer(map, geoPointsRef.current, mapStyleRef.current);
        }
      } catch {
        // style still parsing
      }
    };
    map.on("styledata", attachTrackIfReady);
    map.on("load", attachTrackIfReady);

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    mapRef.current = map;
    return () => {
      ro.disconnect();
      for (const m of markerCacheRef.current.values()) m.remove();
      markerCacheRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(() => mapRef.current?.resize(), 60);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // 2. Toggle 3D pitch vs 2D top-down
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: is3D ? 50 : 0, duration: 350 });
  }, [is3D]);

  // 3. Switch Dark / Street (OpenFreeMap) style and re-attach track layer
  const prevStyleRef = useRef(mapStyle);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevStyleRef.current === mapStyle) return;
    prevStyleRef.current = mapStyle;
    map.setStyle(MAP_STYLES[mapStyle] || MAP_STYLES.dark);
    map.once("style.load", () => {
      if (geoPointsRef.current.length) {
        syncTrackLayer(map, geoPointsRef.current, mapStyle);
      }
    });
  }, [mapStyle]);

  // 4. Fetch and fit circuit GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !circuit?.id) return;

    let cancelled = false;
    setLoadingGeo(true);

    fetchCircuitGeoJson(circuit.id)
      .then((geojson) => {
        if (cancelled) return;
        const pts = extractLatLngLine(geojson);
        geoPointsRef.current = pts;
        if (onGeoPointsLoaded) onGeoPointsLoaded(pts);

        if (pts.length) {
          try {
            if (map.getStyle()) {
              syncTrackLayer(map, pts, mapStyle);
            }
          } catch {
            // attached via styledata once style parses
          }
          const bounds = new maplibregl.LngLatBounds();
          pts.forEach(([lat, lng]) => bounds.extend([lng, lat]));
          boundsRef.current = bounds;
          map.fitBounds(bounds, {
            padding: fitPadding,
            pitch: is3D ? (isPreview ? 42 : 50) : 0,
            duration: 320,
          });
        } else if (circuit.center) {
          map.flyTo({ center: [circuit.center[1], circuit.center[0]], zoom: circuit.zoom || 15 });
        }
        setLoadingGeo(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadingGeo(false);
      });

    return () => {
      cancelled = true;
    };
  }, [circuit?.id]);

  // 5. Update 20-car markers & smooth 3D camera follow
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set();
    let followedCar = null;

    cars.forEach((car) => {
      if (!car?.latLng || !Number.isFinite(car.latLng[0]) || !Number.isFinite(car.latLng[1])) {
        return;
      }
      const key = String(car.driverNumber);
      activeIds.add(key);
      const isSelected = String(selectedDriverNumber) === key;
      if (isSelected) followedCar = car;

      const bg = car.color || "#e10600";
      const existing = markerCacheRef.current.get(key);

      if (existing) {
        existing.setLngLat([car.latLng[1], car.latLng[0]]);
        const el = existing.getElement();
        const dot = el.querySelector("[data-dot]");
        const tag = el.querySelector("[data-tag]");
        if (dot) {
          dot.style.width = isSelected ? "13px" : "9px";
          dot.style.height = isSelected ? "13px" : "9px";
          dot.style.border = `2px solid ${isSelected ? "#ffffff" : "#000000"}`;
        }
        if (tag) {
          tag.style.display = showLabels || isSelected ? "inline-block" : "none";
          tag.style.background = isSelected ? "#e10600" : "rgba(0,0,0,0.85)";
          tag.style.color = "#ffffff";
        }
        el.style.zIndex = isSelected ? "50" : "10";
      } else {
        const el = document.createElement("div");
        el.style.position = "relative";
        el.style.width = "14px";
        el.style.height = "14px";
        el.style.cursor = "pointer";
        el.style.zIndex = isSelected ? "50" : "10";
        el.innerHTML = `
          <div data-dot style="
            position:absolute;
            left:50%;
            top:50%;
            transform:translate(-50%,-50%);
            width:${isSelected ? 13 : 9}px;
            height:${isSelected ? 13 : 9}px;
            border-radius:9999px;
            background:${bg};
            border:2px solid ${isSelected ? "#ffffff" : "#000000"};
            box-shadow:0 0 8px ${bg};
          "></div>
          <span data-tag style="
            position:absolute;
            left:16px;
            top:50%;
            transform:translateY(-50%);
            pointer-events:none;
            font-family:'JetBrains Mono',monospace;
            font-size:10px;
            font-weight:800;
            padding:1px 4px;
            border-radius:4px;
            background:${isSelected ? "#e10600" : "rgba(0,0,0,0.85)"};
            color:#ffffff;
            border:1px solid ${bg};
            white-space:nowrap;
            line-height:1.1;
          ">${car.acronym || car.driverNumber}</span>
        `;
        if (onSelectDriver) {
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            onSelectDriver(car.driverNumber);
          });
        }
        const marker = new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([car.latLng[1], car.latLng[0]])
          .addTo(map);
        markerCacheRef.current.set(key, marker);
      }
    });

    for (const [key, marker] of markerCacheRef.current.entries()) {
      if (!activeIds.has(key)) {
        marker.remove();
        markerCacheRef.current.delete(key);
      }
    }

    // 3D Camera Follow Driver
    if (followDriver && followedCar?.latLng) {
      const prev = prevDriverLatLngRef.current;
      const curr = followedCar.latLng;
      const dist = prev ? Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) : 0;
      const heading = dist > 0.00005 ? computeBearingDeg(prev, curr) : map.getBearing();
      prevDriverLatLngRef.current = curr;

      const presetConfig =
        followPreset === "chase"
          ? { zoom: 17.1, pitch: is3D ? 64 : 0, bearing: heading }
          : followPreset === "heli"
          ? { zoom: 15.8, pitch: is3D ? 48 : 0, bearing: heading }
          : { zoom: 16.3, pitch: 0, bearing: 0 };

      map.easeTo({
        center: [curr[1], curr[0]],
        zoom: presetConfig.zoom,
        pitch: presetConfig.pitch,
        bearing: presetConfig.bearing,
        duration: 240,
      });
    } else {
      prevDriverLatLngRef.current = null;
    }
  }, [cars, selectedDriverNumber, followDriver, followPreset, showLabels, is3D, onSelectDriver]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (onToggleFollow && followDriver) onToggleFollow(false);
    if (boundsRef.current) {
      map.fitBounds(boundsRef.current, {
        padding: fitPadding,
        pitch: is3D ? (isPreview ? 42 : 50) : 0,
        duration: 400,
      });
    }
  };

  const handleToggleFollow = () => {
    if (!onToggleFollow) return;
    if (!followDriver && !selectedDriverNumber && cars.length > 0 && onSelectDriver) {
      onSelectDriver(cars[0].driverNumber);
    }
    onToggleFollow(!followDriver);
  };

  const handleCycleDriver = (dir) => {
    if (!cars.length || !onSelectDriver) return;
    const idx = cars.findIndex((c) => String(c.driverNumber) === String(selectedDriverNumber));
    const nextIdx =
      idx === -1 ? 0 : (idx + dir + cars.length) % cars.length;
    onSelectDriver(cars[nextIdx].driverNumber);
    if (onToggleFollow && !followDriver) onToggleFollow(true);
  };

  const handleToggleFullscreen = () => {
    if (!wrapperRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      wrapperRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const followedDriverObj = cars.find(
    (c) => String(c.driverNumber) === String(selectedDriverNumber)
  );

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full ${isFullscreen ? "h-screen" : heightClass} rounded-2xl overflow-hidden bg-black`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Glass Timing Tower & Bottom-Left Event Overlay Slot */}
      {children}

      {/* Top-right Follow Camera + Map Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {cars.length > 0 && onToggleFollow && (
            <div className="flex items-center rounded-lg backdrop-blur-md bg-black/70 overflow-hidden">
              <button
                type="button"
                onClick={() => handleCycleDriver(-1)}
                className="p-1.5 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Previous Driver"
                aria-label="Previous Driver"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={handleToggleFollow}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  followDriver
                    ? "bg-[#e10600] text-white"
                    : "text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Video size={13} />
                <span>
                  {followDriver && followedDriverObj
                    ? `Following ${followedDriverObj.acronym}`
                    : "Follow"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleCycleDriver(1)}
                className="p-1.5 text-zinc-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Next Driver"
                aria-label="Next Driver"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          )}

          {!isPreview && (
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg backdrop-blur-md text-xs font-semibold transition-colors cursor-pointer ${
                showLabels
                  ? "bg-black/75 text-white"
                  : "bg-black/55 text-zinc-400 hover:text-white"
              }`}
              title="Toggle driver tags"
            >
              <Tag size={12} />
              <span className="hidden sm:inline">Tags</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIs3D((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg backdrop-blur-md text-xs font-semibold transition-colors cursor-pointer ${
              is3D ? "bg-[#e10600] text-white" : "bg-black/70 text-zinc-200 hover:bg-black/85"
            }`}
            title="Toggle 3D Perspective"
          >
            <Compass size={12} />
            <span>{is3D ? "3D" : "2D"}</span>
          </button>

          {showStyleToggle && (
            <button
              type="button"
              onClick={() =>
                setMapStyle((s) => (s === "dark" ? "liberty" : s === "liberty" ? "track" : "dark"))
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md bg-black/70 hover:bg-black/85 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
              title="Cycle map style: Dark / Street / Track Only"
            >
              <Layers size={12} />
              <span>{mapStyle === "dark" ? "Dark" : mapStyle === "liberty" ? "Street" : "Track"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRecenter}
            className="p-1.5 rounded-lg backdrop-blur-md bg-black/70 hover:bg-black/85 text-zinc-200 transition-colors cursor-pointer"
            title="Fit full circuit"
            aria-label="Fit full circuit"
          >
            <Maximize2 size={14} />
          </button>

          {!isPreview && (
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-1.5 rounded-lg backdrop-blur-md bg-black/70 hover:bg-black/85 text-zinc-200 transition-colors cursor-pointer"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
              aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Compass size={14} className="hidden" />}
              {!isFullscreen && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                </svg>
              )}
            </button>
          )}
        </div>

        {/* Camera Angle Presets when Following */}
        {followDriver && (
          <div className="flex items-center gap-1 p-1 rounded-lg backdrop-blur-md bg-black/70 text-[11px] font-mono">
            {[
              { id: "chase", label: "Chase" },
              { id: "heli", label: "Heli" },
              { id: "top", label: "Top" },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setFollowPreset(preset.id)}
                className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                  followPreset === preset.id
                    ? "bg-[#e10600] text-white font-bold"
                    : "text-zinc-300 hover:text-white hover:bg-white/10"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loadingGeo && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-3 py-1.5 rounded-full backdrop-blur-md bg-black/75 shadow-lg">
            <TireLoader size="sm" inline message="Loading circuit..." />
          </div>
        </div>
      )}
    </div>
  );
};

export default MapLibre3DTrackMap;
