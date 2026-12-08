import { CAFE_CONFIG } from '../config/cafeConfig';

/**
 * Computes great-circle distance in meters between two GPS coordinates using the Haversine formula.
 */
export function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface GpsVerificationResult {
  allowed: boolean;
  distanceMeters?: number;
  coords?: { lat: number; lng: number; accuracy: number };
  errorMessage?: string;
}

/**
 * Verifies that the customer's device is within 50 meters of Cafe Nirvana.
 */
export function verifyCafeProximity(): Promise<GpsVerificationResult> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({
        allowed: false,
        errorMessage: 'Location services are not supported by your browser. Please enable GPS or order at the counter.',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const distance = getDistanceMeters(
          latitude,
          longitude,
          CAFE_CONFIG.gps.lat,
          CAFE_CONFIG.gps.lng
        );
        const rounded = Math.round(distance);
        if (distance <= CAFE_CONFIG.gps.maxDistanceMeters) {
          resolve({
            allowed: true,
            distanceMeters: rounded,
            coords: { lat: latitude, lng: longitude, accuracy },
          });
        } else {
          resolve({
            allowed: false,
            distanceMeters: rounded,
            coords: { lat: latitude, lng: longitude, accuracy },
            errorMessage: `You appear to be ${rounded}m away from Cafe Nirvana. Table orders are accepted only within ${CAFE_CONFIG.gps.maxDistanceMeters}m of the cafe.`,
          });
        }
      },
      (err) => {
        let message = 'Unable to verify your location. Please allow location access and try again.';
        if (err.code === err.PERMISSION_DENIED) {
          message = 'Location permission was denied. Please enable GPS access in browser settings to confirm you are at Cafe Nirvana.';
        } else if (err.code === err.TIMEOUT) {
          message = 'Location check timed out. Please move near a window or retry.';
        }
        resolve({ allowed: false, errorMessage: message });
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  });
}
