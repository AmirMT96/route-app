import { useEffect, useMemo, useState, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';

const DAY_COLORS = { 1: '#5B8DD9', 2: '#6DB88A', 3: '#D9A84E', 4: '#C47FB0', 5: '#D96B5B', 6: '#A0A0A0', 0: '#A0A0A0' };
const DAY_LABELS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WEEKDAY_FILTERS = [
  { day: 1, label: 'Mo' }, { day: 2, label: 'Di' }, { day: 3, label: 'Mi' },
  { day: 4, label: 'Do' }, { day: 5, label: 'Fr' }, { day: 6, label: 'Sa' }, { day: 0, label: 'So' },
];

function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d - new Date(Date.UTC(d.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
}

function fmtTime(s) { return s ? new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''; }
function fmtDateShort(s) { if (!s) return ''; const d = new Date(s); return `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.`; }

function createActiveIcon(color, dayLabel, time) {
  return L.divIcon({
    className: 'custom-pin-active',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:18px;height:18px;background:${color};border:2.5px solid white;border-radius:50%;box-shadow:0 2px 8px ${color}44;"></div>
        <div class="pin-label" style="margin-top:4px;background:#ffffff;border-radius:4px;padding:2px 6px;font-family:Inter,sans-serif;font-size:10px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:${color};box-shadow:0 2px 6px rgba(0,0,0,0.08);white-space:nowrap;">${dayLabel} · ${time}</div>
      </div>`,
    iconSize: [80, 42],
    iconAnchor: [40, 9],
  });
}

function createInactiveIcon() {
  return L.divIcon({
    className: 'custom-pin-inactive',
    html: `<div style="width:10px;height:10px;background:var(--secondary);opacity:0.2;border-radius:50%;"></div>`,
    iconSize: [10, 10], iconAnchor: [5, 5],
  });
}

function FilterBar({ weeks, activeWeeks, activeDays, onToggleWeek, onToggleDay }) {
  const pill = (on) => ({
    fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
    padding: '6px 16px', borderRadius: 9999, cursor: 'pointer', transition: 'all 0.15s', border: 'none',
    background: on ? 'var(--primary)' : 'var(--surface-container)',
    color: on ? 'var(--surface-container-lowest)' : 'var(--secondary)',
  });

  return (
    <div className="flex items-center gap-2 shrink-0" style={{ background: 'var(--surface)', padding: '12px 24px' }}>
      {weeks.map((kw) => (
        <button key={kw} onClick={() => onToggleWeek(kw)} style={pill(activeWeeks.has(kw))}>KW {kw}</button>
      ))}
      {weeks.length > 0 && <div style={{ width: 1, height: 20, background: 'var(--outline-variant)', margin: '0 16px' }} />}
      {WEEKDAY_FILTERS.map(({ day, label }) => {
        const isActive = activeDays.has(day);
        return (
          <button key={day} onClick={() => onToggleDay(day)} style={{ ...pill(isActive), display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '4px 16px 6px' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: DAY_COLORS[day], opacity: isActive ? 1 : 0.35, marginBottom: 4 }} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default function MapView({ events }) {
  // Non-intern events (for pins — only those with coords)
  const eventsWithCoords = useMemo(() => events.filter((e) => e.coords && e.type !== 'intern'), [events]);

  // Compute KWs from ALL non-intern events (not just geocoded ones) — FIX 4
  const allNonIntern = useMemo(() => events.filter((e) => e.type !== 'intern'), [events]);
  const availableWeeks = useMemo(() => {
    const s = new Set();
    for (const e of allNonIntern) s.add(getISOWeek(new Date(e.start)));
    return [...s].sort((a, b) => a - b);
  }, [allNonIntern]);

  // Default: all KWs active
  const [activeWeeks, setActiveWeeks] = useState(() => new Set());
  const [activeDays, setActiveDays] = useState(() => new Set([0, 1, 2, 3, 4, 5, 6]));

  // Keep activeWeeks in sync — add new KWs as they appear, start all active
  useEffect(() => {
    setActiveWeeks(new Set(availableWeeks));
  }, [availableWeeks.join(',')]);

  const toggleWeek = useCallback((kw) => { setActiveWeeks((p) => { const n = new Set(p); n.has(kw) ? n.delete(kw) : n.add(kw); return n; }); }, []);
  const toggleDay = useCallback((day) => { setActiveDays((p) => { const n = new Set(p); n.has(day) ? n.delete(day) : n.add(day); return n; }); }, []);

  const categorized = useMemo(() => {
    return eventsWithCoords.map((e) => {
      const d = new Date(e.start); const kw = getISOWeek(d); const dow = d.getDay();
      return { ...e, isActive: activeWeeks.has(kw) && activeDays.has(dow), dow, kw };
    });
  }, [eventsWithCoords, activeWeeks, activeDays]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <FilterBar weeks={availableWeeks} activeWeeks={activeWeeks} activeDays={activeDays} onToggleWeek={toggleWeek} onToggleDay={toggleDay} />
      <div className="flex-1 min-h-0">
        <MapContainer center={[51.1657, 10.4515]} zoom={6} className="w-full h-full">
          <TileLayer attribution='&copy; OSM &copy; CARTO' url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" subdomains="abcd" maxZoom={19} />

          {categorized.filter((e) => !e.isActive).map((ev) => (
            <Marker key={ev.id} position={ev.coords} icon={createInactiveIcon()} interactive={false} />
          ))}

          {categorized.filter((e) => e.isActive).map((ev) => {
            const color = DAY_COLORS[ev.dow] || '#A0A0A0';
            const dl = DAY_LABELS[ev.dow];
            const time = fmtTime(ev.start);

            return (
              <Marker key={ev.id} position={ev.coords} icon={createActiveIcon(color, dl, time)}>
                <Tooltip direction="right" offset={[12, -10]} opacity={1} className="route-tooltip">
                  <div style={{
                    background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
                    boxShadow: 'var(--shadow-editorial)', borderRadius: 12, padding: '16px 20px',
                    outline: '1px solid rgba(196,198,205,0.5)', fontFamily: 'Inter, sans-serif', minWidth: 200, lineHeight: 1.5,
                  }}>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--primary)' }}>{ev.title}</div>
                    <div className="label-meta" style={{ marginTop: 4 }}>{dl} · {fmtDateShort(ev.start)} · {time}{ev.end ? '–' + fmtTime(ev.end) : ''}</div>
                    {ev.address && <div style={{ fontSize: 12, color: 'var(--secondary)', marginTop: 2 }}>↓ {ev.address}</div>}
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
