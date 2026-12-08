import { useCallback } from 'react';

export function useGeolocation() {
  const detectLocation = useCallback((onHint) => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        if (onHint) onHint('📍 Using Chennai area (GPS unavailable)…');
        setTimeout(() => resolve({ lat: 13.0827, lng: 80.2707, fallback: true }), 900);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (onHint) onHint('📍 Found! Finding nearest hospital…');
          setTimeout(() => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, fallback: false }), 500);
        },
        () => {
          if (onHint) onHint('📍 Using Chennai area (GPS unavailable)…');
          setTimeout(() => resolve({ lat: 13.0827, lng: 80.2707, fallback: true }), 900);
        },
        { timeout: 5000 }
      );
    });
  }, []);

  return { detectLocation };
}
