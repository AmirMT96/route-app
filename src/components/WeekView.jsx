import { useMemo, useEffect } from 'react';
import { formatDuration, checkBuffer } from '../utils/travelScore';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DAY_COLORS = { 1: '#5B8DD9', 2: '#6DB88A', 3: '#D9A84E', 4: '#C47FB0', 5: '#D96B5B', 6: '#9CA3AF', 0: '#9CA3AF' };

function fmtTime(s) {
  if (!s) return '';
  return new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function getWeekDates(off) {
  const now = new Date();
  const mon = new Date(now);
  const dow = now.getDay();
  mon.setDate(now.getDate() + (dow === 0 ? -6 : 1 - dow) + off * 7);
  mon.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return d;
  });
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function WeekView({ events, travelSegments, weekOffset, onWeekChange, onCalculateTravel }) {
  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);

  const eventsByDay = useMemo(() => {
    const m = {};
    for (const d of weekDates) {
      const k = d.toISOString().slice(0, 10);
      m[k] = events.filter((e) => sameDay(new Date(e.start), d)).sort((a, b) => new Date(a.start) - new Date(b.start));
    }
    return m;
  }, [events, weekDates]);

  useEffect(() => {
    for (const d of weekDates) {
      const k = d.toISOString().slice(0, 10);
      const me = (eventsByDay[k] || []).filter((e) => e.type !== 'intern' && e.coords);
      if (me.length >= 2) onCalculateTravel(me);
    }
  }, [eventsByDay]);

  const weekLabel = useMemo(() => {
    const s = weekDates[0], e = weekDates[6];
    return `${s.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })} – ${e.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }, [weekDates]);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => onWeekChange(weekOffset - 1)} className="p-1.5 rounded cursor-pointer" style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <span className="text-sm font-medium" style={{ color: 'var(--text-1)' }}>{weekLabel}</span>
        <button onClick={() => onWeekChange(weekOffset + 1)} className="p-1.5 rounded cursor-pointer" style={{ border: '1px solid var(--border)', color: 'var(--text-2)' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6" /></svg>
        </button>
      </div>

      {/* 7-column grid: Mo–Fr get 1fr, Sa/So get 0.7fr */}
      <div className="flex-1 grid gap-2 min-h-0" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 0.7fr 0.7fr' }}>
        {weekDates.map((date, idx) => {
          const k = date.toISOString().slice(0, 10);
          const de = eventsByDay[k] || [];
          const dn = date.getDay(); // 0=So, 1=Mo ... 6=Sa
          const color = DAY_COLORS[dn] || '#9CA3AF';
          const today = sameDay(date, new Date());
          const isWeekend = dn === 0 || dn === 6;

          return (
            <div
              key={k}
              className="flex flex-col rounded-lg overflow-hidden"
              style={{
                background: isWeekend ? 'var(--bg)' : 'var(--surface)',
                border: `1px solid ${today ? 'var(--accent)' : 'var(--border)'}`,
              }}
            >
              <div className="px-2 py-2 text-center" style={{ borderBottom: `1px solid ${isWeekend ? 'var(--border)' : 'var(--bg)'}` }}>
                <div className="text-[10px] uppercase tracking-wider" style={{ color: 'var(--text-2)' }}>{WEEKDAYS[idx]}</div>
                <div className="text-lg font-mono font-semibold" style={{ color: today ? 'var(--accent)' : 'var(--text-1)' }}>{date.getDate()}</div>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                {de.length === 0 && <div className="text-[10px] text-center py-4" style={{ color: 'var(--border)' }}>–</div>}
                {de.map((ev, ei) => {
                  const isIntern = ev.type === 'intern';
                  let travel = null;
                  if (ei > 0) {
                    const prev = de[ei - 1];
                    const seg = travelSegments.find((s) => s.fromId === prev.id && s.toId === ev.id);
                    if (seg?.durationMin) {
                      const st = checkBuffer(prev.end, ev.start, seg.durationMin);
                      const stl = {
                        ok: { color: 'var(--text-2)', bg: 'transparent', bd: 'var(--border)' },
                        warning: { color: 'var(--warning)', bg: '#FDF8F0', bd: 'var(--warning)' },
                        danger: { color: 'var(--danger)', bg: '#FDF0F0', bd: 'var(--danger)' },
                      }[st];
                      travel = (
                        <div className="text-[9px] px-1.5 py-0.5 rounded" style={{ color: stl.color, background: stl.bg, border: `1px solid ${stl.bd}` }}>
                          {st === 'danger' && '⚠ '}{st === 'warning' && '● '}🚗 {formatDuration(seg.durationMin)} · {seg.distanceKm}km
                        </div>
                      );
                    }
                  }
                  return (
                    <div key={ev.id}>
                      {travel}
                      <div className="px-1.5 py-1 rounded text-[11px]" style={{ opacity: isIntern ? 0.35 : 1, borderLeft: isIntern ? 'none' : `2px solid ${color}` }}>
                        <div className="font-medium truncate" style={{ color: 'var(--text-1)' }}>{ev.title}</div>
                        <div className="font-mono text-[10px]" style={{ color: 'var(--text-2)' }}>
                          {fmtTime(ev.start)}{ev.end && ` – ${fmtTime(ev.end)}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
