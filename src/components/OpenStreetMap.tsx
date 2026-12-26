"use client";

import dynamic from "next/dynamic";
import type { LatLngExpression } from "leaflet";

import type { SmellType, SmellSummaryValue } from "@/constants/smell";

export type MapPost = {
  id: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  intensity: number | null;
  smell_type: SmellType | null;
  emoji?: string | null;
  inserted_at?: string | null;
  address?: string | null;
  municipality?: string | null;
  district?: string | null;
  temperature?: number | null;
  wind_direction?: number | null;
};

export type MapPostGroup = {
  latitude: number;
  longitude: number;
  posts: MapPost[];
  tooltipLines: string[];
  smellSummary: SmellSummaryValue[];
};

type OpenStreetMapProps = {
  center?: LatLngExpression;
  zoom?: number;
  posts?: MapPost[];
  onMarkerSelect?: (group: MapPostGroup) => void;
  followUserRequestToken?: number;
  onGeolocationFixChange?: (hasFix: boolean) => void;
  onUserPositionChange?: (position: {
    latitude: number;
    longitude: number;
  }) => void;
};

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
});

export default function OpenStreetMap({
  posts = [],
  onMarkerSelect,
  followUserRequestToken,
  onGeolocationFixChange,
  onUserPositionChange,
  ...props
}: OpenStreetMapProps) {
  return (
    <LeafletMap
      {...props}
      posts={posts}
      onMarkerSelect={onMarkerSelect}
      followUserRequestToken={followUserRequestToken}
      onGeolocationFixChange={onGeolocationFixChange}
      onUserPositionChange={onUserPositionChange}
    />
  );
}
