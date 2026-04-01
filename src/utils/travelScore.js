// Calculate weekly travel score from travel data
export function calculateWeekScore(travelSegments) {
  let totalKm = 0;
  let totalMinutes = 0;

  for (const seg of travelSegments) {
    if (seg.distanceKm) totalKm += seg.distanceKm;
    if (seg.durationMin) totalMinutes += seg.durationMin;
  }

  return {
    totalKm: Math.round(totalKm),
    totalMinutes: Math.round(totalMinutes),
    totalHours: (totalMinutes / 60).toFixed(1),
  };
}

// Get color level for weekly km
export function getScoreLevel(totalKm) {
  if (totalKm < 300) return 'green';
  if (totalKm <= 600) return 'yellow';
  return 'red';
}

// Check buffer between two consecutive events
// Returns 'ok' | 'warning' | 'danger'
export function checkBuffer(event1End, event2Start, travelMinutes) {
  const end = new Date(event1End).getTime();
  const start = new Date(event2Start).getTime();
  const bufferMinutes = (start - end) / 60000;
  const availableBuffer = bufferMinutes - (travelMinutes || 0);

  if (availableBuffer < 60) return 'danger';
  if (availableBuffer < 90) return 'warning';
  return 'ok';
}

// Format minutes to hours and minutes string
export function formatDuration(minutes) {
  if (!minutes) return '–';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} Min`;
  if (m === 0) return `${h} Std`;
  return `${h} Std ${m} Min`;
}
