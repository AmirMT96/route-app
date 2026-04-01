// Haversine distance in km between two [lat, lng] points
function haversine(a, b) {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos((a[0] * Math.PI) / 180) *
      Math.cos((b[0] * Math.PI) / 180) *
      sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Simple clustering: group events within maxDistKm of each other
// Returns array of clusters, each cluster is an array of event indices
export function clusterEvents(events, maxDistKm = 80) {
  const coords = events.map((e) => e.coords).filter(Boolean);
  if (coords.length === 0) return [];

  const eventsWithCoords = events
    .map((e, i) => (e.coords ? { ...e, _idx: i } : null))
    .filter(Boolean);

  const visited = new Set();
  const clusters = [];

  for (let i = 0; i < eventsWithCoords.length; i++) {
    if (visited.has(i)) continue;
    const cluster = [eventsWithCoords[i]];
    visited.add(i);

    for (let j = i + 1; j < eventsWithCoords.length; j++) {
      if (visited.has(j)) continue;
      // Check if j is within maxDistKm of any event already in the cluster
      const isNear = cluster.some(
        (c) => haversine(c.coords, eventsWithCoords[j].coords) < maxDistKm
      );
      if (isNear) {
        cluster.push(eventsWithCoords[j]);
        visited.add(j);
      }
    }

    if (cluster.length > 1) {
      clusters.push(cluster);
    }
  }

  return clusters;
}

// Get center and radius of a cluster for drawing circles on map
export function getClusterBounds(cluster) {
  const lats = cluster.map((e) => e.coords[0]);
  const lngs = cluster.map((e) => e.coords[1]);
  const center = [
    lats.reduce((a, b) => a + b, 0) / lats.length,
    lngs.reduce((a, b) => a + b, 0) / lngs.length,
  ];

  let maxDist = 0;
  for (const e of cluster) {
    const d = haversine(center, e.coords);
    if (d > maxDist) maxDist = d;
  }

  // Add padding (20km min radius)
  const radius = Math.max(maxDist + 10, 20);
  return { center, radiusKm: radius };
}

export { haversine };
