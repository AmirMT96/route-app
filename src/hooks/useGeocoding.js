import { useState, useCallback, useRef } from 'react';
import { getCachedGeocode, setCachedGeocode } from '../utils/storage';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const RATE_LIMIT_MS = 1100; // >1s between requests

export function useGeocoding() {
  const [geocoding, setGeocoding] = useState(false);
  const queueRef = useRef([]);
  const processingRef = useRef(false);

  const geocodeAddress = useCallback(async (address) => {
    if (!address || address.trim().length < 3) return null;

    const cached = getCachedGeocode(address);
    if (cached) return cached;

    try {
      const params = new URLSearchParams({
        q: address,
        format: 'json',
        limit: '1',
        countrycodes: 'de,at,ch',
      });

      const resp = await fetch(`${NOMINATIM_URL}?${params}`, {
        headers: { 'User-Agent': 'RouteApp/1.0' },
      });

      if (!resp.ok) return null;

      const data = await resp.json();
      if (data.length === 0) return null;

      const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      setCachedGeocode(address, coords);
      return coords;
    } catch {
      return null;
    }
  }, []);

  // Process a batch of addresses with rate limiting
  const geocodeBatch = useCallback(
    async (addresses) => {
      setGeocoding(true);
      const results = {};

      for (let i = 0; i < addresses.length; i++) {
        const addr = addresses[i];
        if (!addr) continue;

        const cached = getCachedGeocode(addr);
        if (cached) {
          results[addr] = cached;
          continue;
        }

        // Rate limit: wait before uncached requests
        if (i > 0) {
          await new Promise((r) => setTimeout(r, RATE_LIMIT_MS));
        }

        const coords = await geocodeAddress(addr);
        if (coords) {
          results[addr] = coords;
        }
      }

      setGeocoding(false);
      return results;
    },
    [geocodeAddress]
  );

  return { geocodeAddress, geocodeBatch, geocoding };
}
