"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Map, { Layer, Popup, Source } from "react-map-gl/maplibre";
import type { MapLayerMouseEvent, MapRef, ViewStateChangeEvent } from "react-map-gl/maplibre";
import "maplibre-gl/dist/maplibre-gl.css";
import { useAppStore } from "@/store/useAppStore";
import { BookmarkButton } from "@/components/discover/BookmarkButton";
import Link from "next/link";
import type { MapEventItem } from "@/types";
import { config } from "@/constants/config";

const INITIAL_VIEW = { longitude: 77.0, latitude: 20.0, zoom: 4.5 };

const PRECISION_COLORS: Record<string, string> = {
  venue: "#22c55e",
  address: "#3b82f6",
  locality: "#f59e0b",
  city_approximate: "#a78bfa",
};

interface EventMapProps {
  events: MapEventItem[];
  onViewportChange: (viewport: {
    west: number | null; south: number | null; east: number | null; north: number | null;
  }) => void;
  onEventSelect: (eventId: string) => void;
  selectedEventId: string | null;
  loading: boolean;
  error: Error | null;
}

export function EventMap({
  events,
  onViewportChange,
  onEventSelect,
  selectedEventId,
  loading,
  error,
}: EventMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const [popup, setPopup] = useState<{
    event: MapEventItem; position: [number, number];
  } | null>(null);
  const isLoggedIn = useAppStore((s) => s.isLoggedIn);
  const firstFitRef = useRef(true);

  const onMoveEnd = useCallback((evt: ViewStateChangeEvent) => {
    const bounds = evt.target.getBounds();
    if (!bounds) return;
    onViewportChange({
      west: bounds.getWest(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      north: bounds.getNorth(),
    });
  }, [onViewportChange]);

  const onClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const features = mapRef.current?.queryRenderedFeatures(event.point, {
        layers: ["event-clusters", "event-points"],
      });
      if (!features?.length) {
        setPopup(null);
        return;
      }
      const feature = features[0];
      const props = feature.properties ?? {};
      const coords = feature.geometry.type === "Point"
        ? (feature.geometry.coordinates as [number, number])
        : ([0, 0] as [number, number]);
      if (props.cluster) {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({ center: coords, zoom: map.getZoom() + 2 });
        setPopup(null);
        return;
      }
      const eventId = String(props.eventId ?? "");
      const item = events.find((e) => e.event.id === eventId);
      if (!item) return;
      const [lon, lat] = coords;
      setPopup({ event: item, position: [lon, lat] });
      onEventSelect(eventId);
    },
    [events, onEventSelect]
  );

  useEffect(() => {
    if (!selectedEventId) {
      setPopup(null);
      return;
    }
    const item = events.find((e) => e.event.id === selectedEventId);
    if (item) {
      setPopup({ event: item, position: [item.longitude, item.latitude] });
    }
  }, [selectedEventId, events]);

  useEffect(() => {
    if (!mapRef.current || !firstFitRef.current || events.length === 0) return;
    firstFitRef.current = false;
    const lons = events.map((e) => e.longitude);
    const lats = events.map((e) => e.latitude);
    mapRef.current.flyTo({
      center: [(Math.min(...lons) + Math.max(...lons)) / 2, (Math.min(...lats) + Math.max(...lats)) / 2],
      zoom: 5,
      padding: 40,
    });
  }, [events]);

  if (error) {
    return (
      <div className="w-full h-full rounded-2xl border border-red-400/20 bg-red-950/20 p-6 flex flex-col items-center justify-center text-center">
        <h2 className="font-semibold text-red-200 mb-2">Map could not be loaded</h2>
        <p className="text-sm text-red-300">{error.message}</p>
      </div>
    );
  }

  const geoJson = {
    type: "FeatureCollection" as const,
    features: events.map((item) => ({
      type: "Feature" as const,
      properties: {
        eventId: item.event.id,
        title: item.event.title,
        city: item.event.city,
        precision: item.location_precision,
        source: item.location_source,
        startDate: item.event.start_date,
        status: item.event.status,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [item.longitude, item.latitude] as [number, number],
      },
    })),
  };

  return (
    <div className="w-full h-full relative rounded-2xl border border-white/5 overflow-hidden">
      <Map
        ref={mapRef}
        mapStyle={config.map.styleUrl}
        initialViewState={INITIAL_VIEW}
        style={{ width: "100%", height: "100%" }}
        attributionControl={{ compact: true }}
        onMoveEnd={onMoveEnd}
        onClick={onClick}
        interactiveLayerIds={["event-clusters", "event-points"]}
      >
        {!loading && (
          <Source
            id="events-source"
            type="geojson"
            data={geoJson}
            cluster={true}
            clusterMaxZoom={14}
            clusterRadius={50}
          >
            <Layer
              id="event-clusters"
              type="circle"
              filter={["has", "point_count"]}
              paint={{
                "circle-color": [
                  "step",
                  ["get", "point_count"],
                  PRECISION_COLORS.city_approximate, 10,
                  PRECISION_COLORS.locality, 50,
                  PRECISION_COLORS.venue,
                ],
                "circle-radius": ["step", ["get", "point_count"], 20, 10, 28, 50, 36],
              }}
            />
            <Layer
              id="event-cluster-labels"
              type="symbol"
              filter={["has", "point_count"]}
              layout={{
                "text-field": "{point_count_abbreviated}",
                "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
                "text-size": 12,
              }}
            />
            <Layer
              id="event-points"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              paint={{
                "circle-color": [
                  "match",
                  ["get", "precision"],
                  "venue", PRECISION_COLORS.venue,
                  "address", PRECISION_COLORS.address,
                  "locality", PRECISION_COLORS.locality,
                  PRECISION_COLORS.city_approximate,
                ],
                "circle-radius": 7,
                "circle-stroke-width": 2,
                "circle-stroke-color": "#070a13",
              }}
            />
          </Source>
        )}
        {popup && (
          <Popup
            longitude={popup.position[0]}
            latitude={popup.position[1]}
            anchor="top"
            onClose={() => setPopup(null)}
          >
            <div className="w-72 rounded-xl border border-white/10 bg-[#090e19] p-4 shadow-2xl">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="text-sm font-bold text-white">{popup.event.event.title}</h3>
                <span className={`text-[10px] px-1.5 py-0.5 rounded border uppercase font-bold ${popup.event.location_precision === "venue" || popup.event.location_precision === "address" ? "border-brand-emerald/20 bg-brand-emerald/10 text-brand-emerald" : "border-brand-purple/20 bg-brand-purple/10 text-brand-purple"}`}>
                  {(popup.event.location_precision ?? "city_approximate").replace("_", " ").toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mb-3">
                {popup.event.event.city ?? popup.event.event.location ?? "Location not provided"}
                {popup.event.event.start_date && ` · ${new Date(popup.event.event.start_date).toLocaleDateString()}`}
              </p>
              <span className="text-[10px] uppercase font-bold text-slate-500">
                {popup.event.event.status}
              </span>
              <Link
                href={`/events/${encodeURIComponent(popup.event.event.id)}`}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/5 bg-slate-950/60 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-300 transition hover:border-brand-blue/30 hover:text-white"
              >
                View Details <span aria-hidden="true">→</span>
              </Link>
              {isLoggedIn && (
                <BookmarkButton
                  key={`map-bookmark-${popup.event.event.id}`}
                  eventId={popup.event.event.id}
                  eventTitle={popup.event.event.title}
                  saveAllowed={popup.event.event.status === "published"}
                  variant="card"
                />
              )}
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}