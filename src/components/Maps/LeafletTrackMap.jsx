// src/components/Maps/LeafletTrackMap.jsx
import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Layers, Loader2, Maximize2 } from "lucide-react";

import { fetchCircuitGeoJson, extractLatLngLine } from "../../common/maps/circuitGeoJson";

const TILE_LAYERS = {
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution: "&copy; OpenStreetMap &copy; CARTO",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "&copy; Esri World Imagery",
  },
};

export const LeafletTrackMap = ({
  circuit,
  cars = [],
  selectedDriverNumber = null,
  onSelectDriver = null,
  onGeoPointsLoaded = null,
  heightClass = "h-[360px] md:h-[480px]",
  interactive = true,
  showStyleToggle = true,
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const trackLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const markerCacheRef = useRef(new Map());

  const [mapStyle, setMapStyle] = useState("dark");
  const [loadingGeo, setLoadingGeo] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const boundsRef = useRef(null);

  // 1. Initialize Leaflet map instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter = circuit?.center || [-37.8497, 144.968];
    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: circuit?.zoom || 15,
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      attributionControl: false,
    });

    tileLayerRef.current = L.tileLayer(TILE_LAYERS.dark.url, {
      maxZoom: 19,
      subdomains: "abcd",
    }).addTo(map);

    trackLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Handle container resize cleanly (important for mobile split-sheets)
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerCacheRef.current.clear();
    };
  }, [interactive]);

  // 2. Switch Dark / Satellite tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const cfg = TILE_LAYERS[mapStyle] || TILE_LAYERS.dark;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      maxZoom: 19,
      ...(mapStyle === "dark" ? { subdomains: "abcd" } : {}),
    }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [mapStyle]);

  // 3. Load and render circuit GeoJSON whenever circuit.id changes
  useEffect(() => {
    const map = mapRef.current;
    const trackLayer = trackLayerRef.current;
    if (!map || !trackLayer || !circuit?.id) return;

    let cancelled = false;
    setLoadingGeo(true);
    setGeoError(null);
    trackLayer.clearLayers();

    fetchCircuitGeoJson(circuit.id)
      .then((geojson) => {
        if (cancelled) return;
        const pts = extractLatLngLine(geojson);
        if (onGeoPointsLoaded) onGeoPointsLoaded(pts);

        if (pts.length > 0) {
          // Outer dark casing for contrast on satellite or dark map
          L.polyline(pts, {
            color: "#000000",
            weight: 8,
            opacity: 0.75,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(trackLayer);

          // Main racing track ribbon
          const ribbon = L.polyline(pts, {
            color: mapStyle === "satellite" ? "#00e5c8" : "#e2e8f0",
            weight: 3.5,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(trackLayer);

          // Start/Finish chequered dot
          L.circleMarker(pts[0], {
            radius: 5,
            color: "#ffffff",
            weight: 2,
            fillColor: "#e10600",
            fillOpacity: 1,
          })
            .bindTooltip("Start / Finish", { direction: "top" })
            .addTo(trackLayer);

          const bounds = ribbon.getBounds();
          boundsRef.current = bounds;
          map.fitBounds(bounds, { padding: [26, 26], animate: false });
        } else if (circuit.center) {
          map.setView(circuit.center, circuit.zoom || 15);
        }
        setLoadingGeo(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setGeoError(err.message);
        setLoadingGeo(false);
        if (circuit.center) {
          map.setView(circuit.center, circuit.zoom || 15);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [circuit?.id]);

  // Update track ribbon color when toggling satellite/dark
  useEffect(() => {
    const trackLayer = trackLayerRef.current;
    if (!trackLayer) return;
    const layers = trackLayer.getLayers();
    if (layers[1] && typeof layers[1].setStyle === "function") {
      layers[1].setStyle({
        color: mapStyle === "satellite" ? "#00e5c8" : "#e2e8f0",
      });
    }
  }, [mapStyle]);

  // 4. Smoothly update live/replay car markers without rebuilding layers
  useEffect(() => {
    const markersLayer = markersLayerRef.current;
    if (!markersLayer) return;

    const activeIds = new Set();

    cars.forEach((car) => {
      if (!car?.latLng || !Number.isFinite(car.latLng[0]) || !Number.isFinite(car.latLng[1])) {
        return;
      }
      const key = String(car.driverNumber);
      activeIds.add(key);

      const isSelected = String(selectedDriverNumber) === key;
      const bg = car.color || "#00e5c8";
      const iconHtml = `
        <div style="
          display:flex;
          align-items:center;
          gap:4px;
          transform:translate(-50%,-50%);
          pointer-events:auto;
          cursor:pointer;
        ">
          <div style="
            width:${isSelected ? 14 : 10}px;
            height:${isSelected ? 14 : 10}px;
            border-radius:9999px;
            background:${bg};
            border:2px solid ${isSelected ? "#ffffff" : "#07090d"};
            box-shadow:0 0 ${isSelected ? "10px" : "4px"} ${bg};
          "></div>
          <span style="
            font-family:'JetBrains Mono',monospace;
            font-size:10px;
            font-weight:800;
            padding:1px 4px;
            border-radius:3px;
            background:${isSelected ? "#ffffff" : "rgba(7,9,13,0.88)"};
            color:${isSelected ? "#07090d" : "#ffffff"};
            border:1px solid ${bg};
            white-space:nowrap;
            line-height:1.1;
          ">${car.acronym || car.driverNumber}</span>
        </div>
      `;

      const existing = markerCacheRef.current.get(key);
      if (existing) {
        existing.setLatLng(car.latLng);
        existing.setZIndexOffset(isSelected ? 1000 : 100);
        existing.setIcon(
          L.divIcon({
            className: "pitstop-car-marker",
            html: iconHtml,
            iconSize: [0, 0],
          })
        );
      } else {
        const marker = L.marker(car.latLng, {
          zIndexOffset: isSelected ? 1000 : 100,
          icon: L.divIcon({
            className: "pitstop-car-marker",
            html: iconHtml,
            iconSize: [0, 0],
          }),
        });
        if (onSelectDriver) {
          marker.on("click", () => onSelectDriver(car.driverNumber));
        }
        marker.addTo(markersLayer);
        markerCacheRef.current.set(key, marker);
      }
    });

    // Remove markers no longer present
    for (const [key, marker] of markerCacheRef.current.entries()) {
      if (!activeIds.has(key)) {
        markersLayer.removeLayer(marker);
        markerCacheRef.current.delete(key);
      }
    }
  }, [cars, selectedDriverNumber, onSelectDriver]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (boundsRef.current) {
      map.fitBounds(boundsRef.current, { padding: [26, 26], animate: true });
    } else if (circuit?.center) {
      map.setView(circuit.center, circuit.zoom || 15, { animate: true });
    }
  };

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-white/[0.08] bg-[#09090b]`}>
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Top-right Map Style & Recenter Controls */}
      {showStyleToggle && (
        <div className="absolute top-2.5 right-2.5 z-[400] flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === "dark" ? "satellite" : "dark"))}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#111114]/90 hover:bg-[#18181b] border border-white/10 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            title="Switch between Dark Map and Satellite Imagery"
          >
            <Layers size={12} className="text-zinc-400" />
            <span>{mapStyle === "dark" ? "Satellite" : "Map"}</span>
          </button>
          <button
            type="button"
            onClick={handleRecenter}
            className="p-1.5 rounded bg-[#07090d]/90 hover:bg-[#121622] border border-white/15 text-zinc-200 cursor-pointer"
            title="Fit circuit to view"
            aria-label="Fit circuit to view"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      )}

      {/* Loading overlay */}
      {loadingGeo && (
        <div className="absolute inset-0 z-[450] bg-[#07090d]/60 flex items-center justify-center pointer-events-none">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded bg-[#0e1118] border border-white/15 font-mono text-xs text-zinc-200">
            <Loader2 size={14} className="animate-spin text-[#00e5c8]" />
            <span>LOADING REAL CIRCUIT GEOJSON...</span>
          </div>
        </div>
      )}

      {geoError && (
        <div className="absolute bottom-2 left-2 z-[450] px-2 py-1 rounded bg-red-950/90 border border-red-500/40 font-mono text-[10px] text-red-200">
          Map outline fallback ({geoError})
        </div>
      )}
    </div>
  );
};

export default LeafletTrackMap;
