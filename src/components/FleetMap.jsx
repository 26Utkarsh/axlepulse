import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { extendLeaflet } from '@india-boundary-corrector/leaflet-layer';
import { LocateFixed } from 'lucide-react';
import { CORRIDORS } from '../data/fleetSeed';

extendLeaflet(L);

const STATUS_COLORS = {
  active: '#10B981',
  alert: '#EF4444',
  idle: '#F59E0B',
  offline: '#64748B',
};

function createMarkerIcon(vehicle, isSelected) {
  const color = STATUS_COLORS[vehicle.status] || '#64748B';
  const ring = isSelected
    ? 'box-shadow: 0 0 0 4px rgba(37,99,235,0.35); transform: scale(1.16);'
    : vehicle.status === 'alert'
    ? 'box-shadow: 0 0 0 3px rgba(239,68,68,0.28), 0 2px 6px rgba(0,0,0,0.3);'
    : 'box-shadow: 0 2px 6px rgba(0,0,0,0.28);';
  const shortPlate =
    vehicle.plate.length > 10
      ? `${vehicle.plate.slice(0, 5)}·${vehicle.plate.slice(-4)}`
      : vehicle.plate;
  const badgeBorder = isSelected
    ? 'border:1px solid rgba(59,130,246,0.9);'
    : 'border:1px solid rgba(148,163,184,0.3);';

  return L.divIcon({
    className: 'axle-marker',
    html: `
      <div style="display:flex;align-items:center;gap:5px;white-space:nowrap;">
        <div style="width:13px;height:13px;border-radius:9999px;background:${color};border:2px solid #ffffff;${ring}transition:transform 0.2s;"></div>
        <span style="background:rgba(15,23,42,0.92);color:#f8fafc;font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:600;padding:2px 6px;border-radius:5px;${badgeBorder}box-shadow:0 2px 6px rgba(0,0,0,0.2);">
          ${shortPlate}
        </span>
      </div>
    `,
    iconSize: [96, 22],
    iconAnchor: [7, 11],
  });
}

export default function FleetMap({
  vehicles,
  selectedVehicleId,
  onSelectVehicle,
  corridorFilter = 'ALL',
  onSelectCorridor,
  theme,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersRef = useRef(new Map());
  const polylinesRef = useRef(new Map());
  const vehiclesRef = useRef(vehicles);
  const didCorridorMountRef = useRef(false);
  const [activeCorridor, setActiveCorridor] = useState(corridorFilter);

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  // Initialize Leaflet map once + ResizeObserver + smooth mouse/touchpad panning
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [20.5937, 78.9629],
      zoom: 5,
      minZoom: 3,
      zoomControl: true,
      dragging: true,
      keyboard: true,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
    });

    // Allow two-finger touchpad swipe & wheel in all directions to pan (never zoom)
    const handleWheel = (e) => {
      e.preventDefault();
      if (e.ctrlKey) return;
      const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
      map.panBy([dx, dy], { animate: false });
    };
    el.addEventListener('wheel', handleWheel, { passive: false });

    CORRIDORS.forEach((corridor) => {
      const polyline = L.polyline(corridor.waypoints, {
        color: '#2563EB',
        weight: 2.25,
        opacity: 0.42,
        dashArray: '5, 7',
      })
        .bindTooltip(`${corridor.id}: ${corridor.hubs}`, { sticky: true })
        .addTo(map);
      polylinesRef.current.set(corridor.id, polyline);
    });

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);

    const markersMap = markersRef.current;
    const polylinesMap = polylinesRef.current;

    return () => {
      el.removeEventListener('wheel', handleWheel);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersMap.clear();
      polylinesMap.clear();
    };
  }, []);

  // Switch basemap tiles cleanly when Light/Dark theme toggles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const cartoKey = import.meta.env.VITE_CARTO_API_KEY;
    if (!cartoKey && tileLayerRef.current && map.hasLayer(tileLayerRef.current)) {
      // Keyless OSM tiles switch between Light and Dark instantaneously via CSS
      return;
    }

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl = cartoKey
      ? theme === 'dark'
        ? `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png?key=${cartoKey}`
        : `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${cartoKey}`
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    tileLayerRef.current = L.tileLayer
      .indiaBoundaryCorrected(tileUrl, {
        attribution: cartoKey
          ? '&copy; OpenStreetMap &copy; CARTO'
          : '&copy; OpenStreetMap contributors',
        maxZoom: 18,
        crossOrigin: 'anonymous',
        pmtilesUrl: '/india_boundary_corrections.pmtiles',
        layerConfig: cartoKey
          ? theme === 'dark'
            ? 'cartodb-dark-retina'
            : 'cartodb-light-retina'
          : 'osm-carto',
        className: cartoKey ? '' : 'axle-osm-tiles',
      })
      .addTo(map);
  }, [theme]);

  // Sync live vehicle markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const activeIds = new Set(vehicles.map((v) => v.id));

    for (const [id, marker] of markersRef.current.entries()) {
      if (!activeIds.has(id)) {
        map.removeLayer(marker);
        markersRef.current.delete(id);
      }
    }

    vehicles.forEach((vehicle) => {
      const isSelected = vehicle.id === selectedVehicleId;
      const iconKey = `${vehicle.status}-${isSelected}`;
      const tooltipText = `${vehicle.plate} · ${vehicle.speed} km/h · ${vehicle.route}`;
      const existing = markersRef.current.get(vehicle.id);

      if (existing) {
        existing.setLatLng([vehicle.lat, vehicle.lng]);
        existing.setTooltipContent(tooltipText);
        if (existing._axleIconKey !== iconKey) {
          existing.setIcon(createMarkerIcon(vehicle, isSelected));
          existing._axleIconKey = iconKey;
        }
      } else {
        const marker = L.marker([vehicle.lat, vehicle.lng], {
          icon: createMarkerIcon(vehicle, isSelected),
        })
          .bindTooltip(tooltipText, {
            direction: 'top',
            offset: [0, -10],
          })
          .on('click', () => onSelectVehicle(vehicle.id))
          .addTo(map);
        marker._axleIconKey = iconKey;
        markersRef.current.set(vehicle.id, marker);
      }
    });
  }, [vehicles, selectedVehicleId, onSelectVehicle]);

  // Smoothly pan to selected vehicle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVehicleId) return;
    const target = vehiclesRef.current.find((v) => v.id === selectedVehicleId);
    if (target) {
      map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 6), {
        duration: 0.55,
      });
    }
  }, [selectedVehicleId]);

  // Highlight selected corridor polyline
  useEffect(() => {
    for (const [id, polyline] of polylinesRef.current.entries()) {
      if (activeCorridor === 'ALL') {
        polyline.setStyle({ weight: 2.25, opacity: 0.42, dashArray: '5, 7' });
      } else if (id === activeCorridor) {
        polyline.setStyle({ weight: 3, opacity: 0.85, dashArray: null });
      } else {
        polyline.setStyle({ weight: 1.5, opacity: 0.16, dashArray: '5, 7' });
      }
    }
  }, [activeCorridor]);

  // Sync map camera when corridorFilter changes externally (e.g. Sidebar or Footer click)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!didCorridorMountRef.current) {
      didCorridorMountRef.current = true;
      return;
    }
    setActiveCorridor(corridorFilter);
    if (corridorFilter === 'ALL') {
      map.flyTo([20.5937, 78.9629], 5, { duration: 0.55 });
      return;
    }
    const found = CORRIDORS.find((c) => c.id === corridorFilter);
    if (found) {
      map.flyTo(found.center, found.zoom, { duration: 0.55 });
    }
  }, [corridorFilter]);

  const handleCorridorJump = (corridorId) => {
    const map = mapRef.current;
    if (!map) return;
    setActiveCorridor(corridorId);
    onSelectCorridor?.(corridorId);
    if (corridorId === 'ALL') {
      map.flyTo([20.5937, 78.9629], 5, { duration: 0.55 });
      return;
    }
    const found = CORRIDORS.find((c) => c.id === corridorId);
    if (found) {
      map.flyTo(found.center, found.zoom, { duration: 0.55 });
    }
  };

  return (
    <div className="relative h-[360px] sm:h-[440px] xl:h-[calc(100dvh-13rem)] xl:min-h-[430px] w-full overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800/80 bg-surface-light dark:bg-surface-dark shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:shadow-none">
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Top-Right Corridor Quick-Jump Controls */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-0.5 sm:gap-1 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-surface-light/90 dark:bg-surface-dark/90 backdrop-blur p-1 shadow-sm">
        {['ALL', 'NH-48', 'NH-44', 'NH-16'].map((id) => (
          <button
            key={id}
            onClick={() => handleCorridorJump(id)}
            className={`rounded-md px-1.5 sm:px-2 py-1 font-mono text-[10px] sm:text-[11px] font-semibold transition-colors ${
              activeCorridor === id
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
            }`}
          >
            {id}
          </button>
        ))}
        <button
          onClick={() => handleCorridorJump('ALL')}
          className="ml-0.5 rounded-md p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          title="Recenter India view"
          aria-label="Recenter map"
        >
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Compact Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2.5 sm:gap-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-surface-light/90 dark:bg-surface-dark/90 backdrop-blur px-2.5 py-1.5 text-[10px] sm:text-[11px] font-medium text-slate-600 dark:text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Active
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" /> Alert
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500" /> Idle
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-500" /> Offline
        </span>
      </div>
    </div>
  );
}
