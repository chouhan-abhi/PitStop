// src/components/Maps/MapLibre3DTrackMap.jsx
import React, { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Layers, Maximize2, Compass, Video } from "lucide-react";

import { fetchCircuitGeoJson, extractLatLngLine } from "../../common/maps/circuitGeoJson";
import TireLoader from "../Common/TireLoader";

const RASTER_STYLES = {
  dark: {
    version: 8,
    sources: {
      "carto-dark": {
        type: "raster",
        tiles: [
          "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
          "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
          "https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
        ],
        tileSize: 256,
      },
    },
    layers: [{ id: "carto-dark-layer", type: "raster", source: "carto-dark" }],
  },
  satellite: {
    version: 8,
    sources: {
      "esri-sat": {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
      },
    },
    layers: [{ id: "esri-sat-layer", type: "raster", source: "esri-sat" }],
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
  children = null,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerCacheRef = useRef(new Map());
  const prevDriverLatLngRef = useRef(null);
  const geoPointsRef = useRef([]);
  const boundsRef = useRef(null);

  const [mapStyle, setMapStyle] = useState("dark");
  const [is3D, setIs3D] = useState(true);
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
          "line-color": styleMode === "satellite" ? "#e10600" : "#e4e4e7",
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
      style: RASTER_STYLES.dark,
      center,
      zoom: circuit?.zoom || 15,
      pitch: 50,
      bearing: -15,
      antialias: true,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.on("load", () => {
      if (geoPointsRef.current.length) {
        syncTrackLayer(map, geoPointsRef.current, "dark");
      }
    });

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

  // 2. Toggle 3D pitch vs 2D top-down
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: is3D ? 50 : 0, duration: 350 });
  }, [is3D]);

  // 3. Switch Dark / Satellite map style and re-attach track layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(RASTER_STYLES[mapStyle] || RASTER_STYLES.dark);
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
          if (map.isStyleLoaded()) {
            syncTrackLayer(map, pts, mapStyle);
          }
          const bounds = new maplibregl.LngLatBounds();
          pts.forEach(([lat, lng]) => bounds.extend([lng, lat]));
          boundsRef.current = bounds;
          map.fitBounds(bounds, {
            padding: { top: 40, bottom: 40, left: 260, right: 40 },
            pitch: is3D ? 50 : 0,
            duration: 500,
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
          tag.style.background = isSelected ? "#e10600" : "rgba(0,0,0,0.85)";
          tag.style.color = "#ffffff";
        }
        el.style.zIndex = isSelected ? "50" : "10";
      } else {
        const el = document.createElement("div");
        el.style.display = "flex";
        el.style.alignItems = "center";
        el.style.gap = "4px";
        el.style.cursor = "pointer";
        el.style.zIndex = isSelected ? "50" : "10";
        el.innerHTML = `
          <div data-dot style="
            width:${isSelected ? 13 : 9}px;
            height:${isSelected ? 13 : 9}px;
            border-radius:9999px;
            background:${bg};
            border:2px solid ${isSelected ? "#ffffff" : "#000000"};
            box-shadow:0 0 8px ${bg};
          "></div>
          <span data-tag style="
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
      const bearing = dist > 0.00005 ? computeBearingDeg(prev, curr) : map.getBearing();
      prevDriverLatLngRef.current = curr;

      map.easeTo({
        center: [curr[1], curr[0]],
        zoom: 16.3,
        pitch: is3D ? 58 : 0,
        bearing,
        duration: 240,
      });
    } else {
      prevDriverLatLngRef.current = null;
    }
  }, [cars, selectedDriverNumber, followDriver, is3D, onSelectDriver]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (onToggleFollow && followDriver) onToggleFollow(false);
    if (boundsRef.current) {
      map.fitBounds(boundsRef.current, {
        padding: { top: 40, bottom: 40, left: 260, right: 40 },
        pitch: is3D ? 50 : 0,
        duration: 500,
      });
    }
  };

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl overflow-hidden bg-black`}>
      <div ref={containerRef} className="w-full h-full" />

      {/* Glass Timing Tower Overlay Slot */}
      {children}

      {/* Top-right 3D / Follow / Satellite / Recenter Controls */}
      <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
        {selectedDriverNumber && onToggleFollow && (
          <button
            type="button"
            onClick={() => onToggleFollow(!followDriver)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg backdrop-blur-md text-xs font-semibold transition-colors cursor-pointer ${
              followDriver
                ? "bg-[#e10600] text-white"
                : "bg-black/70 hover:bg-black/85 text-zinc-200"
            }`}
          >
            <Video size={13} />
            <span>{followDriver ? "Following" : "Follow Driver"}</span>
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

        <button
          type="button"
          onClick={() => setMapStyle((s) => (s === "dark" ? "satellite" : "dark"))}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md bg-black/70 hover:bg-black/85 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
        >
          <Layers size={12} />
          <span>{mapStyle === "dark" ? "Satellite" : "Map"}</span>
        </button>

        <button
          type="button"
          onClick={handleRecenter}
          className="p-1.5 rounded-lg backdrop-blur-md bg-black/70 hover:bg-black/85 text-zinc-200 transition-colors cursor-pointer"
          title="Fit full circuit"
          aria-label="Fit full circuit"
        >
          <Maximize2 size={14} />
        </button>
      </div>

      {loadingGeo && (
        <div className="absolute inset-0 z-30 bg-black/70 flex items-center justify-center pointer-events-none">
          <div className="px-4 py-2.5 rounded-xl bg-[#0d0d10]">
            <TireLoader size="sm" inline message="Loading 3D circuit..." />
          </div>
        </div>
      )}
    </div>
  );
};

export default MapLibre3DTrackMap;
