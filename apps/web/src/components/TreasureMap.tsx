import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import { useStore } from "../store/useStore";
import { fetchActiveTreasures } from "../services/api";

// Custom treasure icon
const treasureIcon = new L.Icon({
  iconUrl:
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="%236366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`
    ),
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
});

const claimedIcon = new L.Icon({
  iconUrl:
    "data:image/svg+xml," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="%234b5563" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>`
    ),
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

function LocationTracker() {
  const map = useMap();
  const setUserLocation = useStore((s) => s.setUserLocation);

  useEffect(() => {
    if (!navigator.geolocation) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserLocation(loc);
        map.setView([loc.lat, loc.lng], map.getZoom());
      },
      null,
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [map, setUserLocation]);

  return null;
}

interface TreasureSpot {
  id: string;
  poolId: string;
  poolName: string;
  latitude: number;
  longitude: number;
  isClaimed: boolean;
  rewardRange: string;
}

export function TreasureMap() {
  const [spots, setSpots] = useState<TreasureSpot[]>([]);
  const [loading, setLoading] = useState(true);
  const userLocation = useStore((s) => s.userLocation);

  useEffect(() => {
    fetchActiveTreasures()
      .then(setSpots)
      .catch((err) => console.error("Failed to fetch treasures:", err))
      .finally(() => setLoading(false));
  }, []);

  const center: [number, number] = userLocation
    ? [userLocation.lat, userLocation.lng]
    : [51.505, -0.09]; // Default: London

  return (
    <div className="relative w-full h-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-furtim-950/80 z-10">
          <div className="text-furtim-400 animate-pulse">Loading treasures...</div>
        </div>
      )}

      <MapContainer
        center={center}
        zoom={14}
        className="w-full h-full"
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        <LocationTracker />

        {/* User position */}
        {userLocation && (
          <Circle
            center={[userLocation.lat, userLocation.lng]}
            radius={50}
            pathOptions={{
              color: "#6366f1",
              fillColor: "#6366f1",
              fillOpacity: 0.15,
              weight: 2,
            }}
          />
        )}

        {/* Treasure markers */}
        {spots.map((spot) => (
          <Marker
            key={spot.id}
            position={[spot.latitude, spot.longitude]}
            icon={spot.isClaimed ? claimedIcon : treasureIcon}
          >
            <Popup>
              <div className="text-center min-w-[160px]">
                <h3 className="font-bold text-base mb-1">{spot.poolName}</h3>
                <p className="text-furtim-300 text-sm mb-2">
                  Reward: {spot.rewardRange}
                </p>
                {spot.isClaimed ? (
                  <span className="text-gray-400 text-xs">Already claimed</span>
                ) : (
                  <span className="text-green-400 text-xs font-semibold">
                    ✨ Available — get close & scan!
                  </span>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
