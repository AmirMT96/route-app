const PREFIX = 'route_';

export function loadFromStorage(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveToStorage(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // localStorage full or unavailable
  }
}

export function removeFromStorage(key) {
  localStorage.removeItem(PREFIX + key);
}

// Cache travel time results keyed by address pair
export function getCachedTravelTime(from, to) {
  const cache = loadFromStorage('travel_cache', {});
  const key = `${from}|||${to}`;
  return cache[key] || null;
}

export function setCachedTravelTime(from, to, data) {
  const cache = loadFromStorage('travel_cache', {});
  const key = `${from}|||${to}`;
  cache[key] = data;
  saveToStorage('travel_cache', cache);
}

// Cache geocoding results
export function getCachedGeocode(address) {
  const cache = loadFromStorage('geocode_cache', {});
  return cache[address] || null;
}

export function setCachedGeocode(address, coords) {
  const cache = loadFromStorage('geocode_cache', {});
  cache[address] = coords;
  saveToStorage('geocode_cache', cache);
}

// Event overrides (manual addresses, types)
export function getEventOverrides() {
  return loadFromStorage('event_overrides', {});
}

export function setEventOverride(eventId, override) {
  const overrides = getEventOverrides();
  overrides[eventId] = { ...overrides[eventId], ...override };
  saveToStorage('event_overrides', overrides);
}
