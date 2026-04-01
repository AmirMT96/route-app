import { useState, useCallback } from 'react';
import { getCachedTravelTime, setCachedTravelTime } from '../utils/storage';

const ORS_URL = 'https://api.openrouteservice.org/v2/directions/driving-car';
const API_KEY = import.meta.env.VITE_ORS_API_KEY;

export function useTravelTime() {
  const [loading, setLoading] = useState(false);

  const getTravelTime = useCallback(async (fromCoords, toCoords, fromAddr, toAddr) => {
    if (!fromCoords || !toCoords || !API_KEY) return null;

    // Check cache by address pair
    if (fromAddr && toAddr) {
      const cached = getCachedTravelTime(fromAddr, toAddr);
      if (cached) return cached;
    }

    try {
      const resp = await fetch(
        `${ORS_URL}?start=${fromCoords[1]},${fromCoords[0]}&end=${toCoords[1]},${toCoords[0]}`,
        {
          headers: {
            Authorization: API_KEY,
            Accept: 'application/json, application/geo+json',
          },
        }
      );

      if (!resp.ok) return null;

      const data = await resp.json();
      const segment = data.features?.[0]?.properties?.segments?.[0];
      if (!segment) return null;

      const result = {
        durationMin: Math.round(segment.duration / 60),
        distanceKm: Math.round(segment.distance / 1000 * 10) / 10,
      };

      if (fromAddr && toAddr) {
        setCachedTravelTime(fromAddr, toAddr, result);
      }

      return result;
    } catch {
      return null;
    }
  }, []);

  // Calculate travel times for a day's events (sorted chronologically)
  const calculateDayTravel = useCallback(
    async (dayEvents) => {
      if (dayEvents.length < 2) return [];
      setLoading(true);

      const segments = [];
      for (let i = 0; i < dayEvents.length - 1; i++) {
        const from = dayEvents[i];
        const to = dayEvents[i + 1];

        if (from.coords && to.coords) {
          const result = await getTravelTime(
            from.coords,
            to.coords,
            from.address,
            to.address
          );
          segments.push({
            fromId: from.id,
            toId: to.id,
            ...result,
          });
        } else {
          segments.push({ fromId: from.id, toId: to.id, durationMin: null, distanceKm: null });
        }
      }

      setLoading(false);
      return segments;
    },
    [getTravelTime]
  );

  return { getTravelTime, calculateDayTravel, loading };
}
