import { useEffect, useMemo, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';

const DAY_COLORS = {
  1: '#5B8DD9',
  2: '#6DB88A',
  3: '#D9A84E',
  4: '#C47FB0',
  5: '#D96B5B',
  6: '#A0A0A0',
  0: '#A0A0A0',
};

const DAY_LABELS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WEEKDAY_FILTERS = [
  { day: 1, label: 'Mo' },
  { day: 2, label: 'Di' },
  { day: 3, label: 'Mi' },
  { day: 4, label: 'Do' },
  { day: 5, label: 'Fr' },
  { day: 6, label: 'Sa' },
  { day: 0, label: 'So' },
];

const DEFAULT_CENTER = [51.1657, 10.4515];
const DEFAULT_ZOOM = 6;

function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function createActiveIcon(color) {
  return L.divIcon({
    className: 'custom-pin-active',
    html: `<div style="width:18px;height:18px;background:${color};border:2px solid white;border-radius:50%;"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createInactiveIcon() {
  return L.divIcon({
    className: 'custom-pin-inactive',
    html: `<div style="width:10px;height:10px;background:var(--text-2);opacity:0.2;border-radius:50%;"></div>`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });
}

function formatTime(s) {
  if (!s) return '';
  return new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function formatDateShort(s) {
  if (!s) return '';
  const d = new Date(s);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.`;
}

function FitBounds({ events }) {
  const map = useMap();
  useEffect(() => {
    const pts = events.filter((e) => e.coords);
    if (pts.length === 0) return;
    if (pts.length === 1) map.setView(pts[0].coords, 10);
    else map.fitBounds(L.latLngBounds(pts.map((e) => e.coords)), { padding: [50, 50] });
  }, [events, map]);
  return null;
}

/* ── Filter-Bar (outside Leaflet) ── */
function FilterBar({ weeks, activeWeeks, activeDays, onToggleWeek, onToggleDay }) {
  const btnBase = {
    fontSize: '13px',
    padding: '5px 13px',
    borderRadius: '6px',
    cursor: 'pointer',
    transition: 'all 0.15s',
    lineHeight: '1.4',
  };

  const active = (on) =>
    on
      ? { background: 'var(--accent-bg)', color: 'var(--accent)', border: '1px solid var(--accent)', fontWeight: 600 }
      : { background: 'transparent', color: 'var(--text-2)', border: '1px solid var(--border)', fontWeight: 400 };

  return (
    <div
      className="flex items-center gap-2 shrink-0"
      style={{
        background: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
        padding: '10px 20px',
      }}
    >
      {weeks.map((kw) => (
        <button key={kw} onClick={() => onToggleWeek(kw)} style={{ ...btnBase, ...active(activeWeeks.has(kw)) }}>
          KW {kw}
        </button>
      ))}

      <div style={{ width: 1, height: 20, background: 'var(--border)', margin: '0 6px' }} />

      {WEEKDAY_FILTERS.map(({ day, label }) => {
        const isActive = activeDays.has(day);
        return (
          <button
            key={day}
            onClick={() => onToggleDay(day)}
            style={{ ...btnBase, ...active(isActive), display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '4px 13px 5px' }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: DAY_COLORS[day], opacity: isActive ? 1 : 0.35, marginBottom: 4 }} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ── Main MapView ── */
export default function MapView({ events }) {
  const eventsWithCoords = useMemo(
    () => events.filter((e) => e.coords && e.type !== 'intern'),
    [events]
  );

  const availableWeeks = useMemo(() => {
    const s = new Set();
    for (const e of eventsWithCoords) s.add(getISOWeek(new Date(e.start)));
    return [...s].sort((a, b) => a - b);
  }, [eventsWithCoords]);

  const [activeWeeks, setActiveWeeks] = useState(() => new Set(availableWeeks));
  const [activeDays, setActiveDays] = useState(() => new Set([0, 1, 2, 3, 4, 5, 6]));

  useEffect(() => {
    setActiveWeeks((prev) => {
      const next = new Set(prev);
      for (const kw of availableWeeks) if (!next.has(kw)) next.add(kw);
      return next;
    });
  }, [availableWeeks]);

  const toggleWeek = useCallback((kw) => {
    setActiveWeeks((p) => { const n = new Set(p); n.has(kw) ? n.delete(kw) : n.add(kw); return n; });
  }, []);

  const toggleDay = useCallback((day) => {
    setActiveDays((p) => { const n = new Set(p); n.has(day) ? n.delete(day) : n.add(day); return n; });
  }, []);

  const categorized = useMemo(() => {
    return eventsWithCoords.map((e) => {
      const d = new Date(e.start);
      const kw = getISOWeek(d);
      const dow = d.getDay();
      return { ...e, isActive: activeWeeks.has(kw) && activeDays.has(dow), dow, kw };
    });
  }, [eventsWithCoords, activeWeeks, activeDays]);

  const activeEvts = useMemo(() => categorized.filter((e) => e.isActive), [categorized]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <FilterBar
        weeks={availableWeeks}
        activeWeeks={activeWeeks}
        activeDays={activeDays}
        onToggleWeek={toggleWeek}
        onToggleDay={toggleDay}
      />

      <div className="flex-1 min-h-0">
        <MapContainer center={DEFAULT_CENTER} zoom={DEFAULT_ZOOM} className="w-full h-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
            subdomains="abcd"
            maxZoom={19}
          />
          <FitBounds events={activeEvts} />

          {/* Inactive pins */}
          {categorized.filter((e) => !e.isActive).map((ev) => (
            <Marker key={ev.id} position={ev.coords} icon={createInactiveIcon()} interactive={false} />
          ))}

          {/* Active pins */}
          {categorized.filter((e) => e.isActive).map((ev) => {
            const color = DAY_COLORS[ev.dow] || '#9CA3AF';
            const dl = DAY_LABELS[ev.dow];
            const time = `${formatTime(ev.start)}${ev.end ? '–' + formatTime(ev.end) : ''}`;

            return (
              <Marker key={ev.id} position={ev.coords} icon={createActiveIcon(color)}>
                <Tooltip direction="right" offset={[12, 0]} opacity={1} className="route-tooltip">
                  <div style={{
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    fontFamily: "'DM Sans', sans-serif",
                    minWidth: 180,
                    lineHeight: 1.5,
                  }}>
                    <div style={{ color: 'var(--text-1)', fontWeight: 600, fontSize: 14 }}>
                      {ev.title}
                    </div>
                    <div style={{ color: 'var(--text-2)', fontSize: 12 }}>
                      {dl} · {formatDateShort(ev.start)} · {time}
                    </div>
                    {ev.address && (
                      <div style={{ color: 'var(--text-2)', fontSize: 12 }}>
                        ↓ {ev.address}
                      </div>
                    )}
                  </div>
                </Tooltip>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
