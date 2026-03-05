const EARTH_RADIUS_M = 6_371_000;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Haversine formula: distance between two GPS points in meters.
 */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Validate that the user is within MAX_DISTANCE meters of the treasure.
 */
export function validateProximity(
  userCoords: Coordinates,
  treasureCoords: Coordinates,
  maxDistanceM: number = 100
): { valid: boolean; distance: number } {
  const distance = distanceMeters(userCoords, treasureCoords);
  return {
    valid: distance <= maxDistanceM,
    distance: Math.round(distance),
  };
}
