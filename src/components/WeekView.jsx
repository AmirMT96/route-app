import { useMemo, useEffect } from 'react';
import { formatDuration, checkBuffer } from '../utils/travelScore';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const DAY_COLORS = { 1: '#5B8DD9', 2: '#6DB88A', 3: '#D9A84E', 4: '#C47FB0', 5: '#D96B5B', 6: '#A0A0A0', 0: '#A0A0A0' };

function fmtTime(s) { return s ? new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''; }

function getISOWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  return Math.ceil(((date - new Date(Date.UTC(date.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
}

function getWeekDates(off) {
  const now = new Date();
  const mon = new Date(now);
  const dow = now.getDay();
  mon.setDate(now.getDate() + (dow === 0 ? -6 : 1 - dow) + off * 7);
  mon.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return d; });
}

function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

export default function WeekView({ events, travelSegments, weekOffset, onWeekChange, onCalculateTravel }) {
  const weekDates = useMemo(() => getWeekDates(weekOffset), [weekOffset]);
  const kw = useMemo(() => getISOWeek(weekDates[0]), [weekDates]);

  const eventsByDay = useMemo(() => {
    const m = {};
    for (const d of weekDates) { const k = d.toISOString().slice(0, 10); m[k] = events.filter((e) => sameDay(new Date(e.start), d)).sort((a, b) => new Date(a.start) - new Date(b.start)); }
    return m;
  }, [events, weekDates]);

  useEffect(() => {
    for (const d of weekDates) { const k = d.toISOString().slice(0, 10); const me = (eventsByDay[k] || []).filter((e) => e.type !== 'intern' && e.coords); if (me.length >= 2) onCalculateTravel(me); }
  }, [eventsByDay]);

  const weekLabel = useMemo(() => {
    const s = weekDates[0], e = weekDates[6];
    return `KW ${kw}: ${s.getDate()}.–${e.getDate()}. ${e.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}`;
  }, [weekDates, kw]);

  return (
    <div className="h-full flex flex-col">
      {/* Navigation */}
      <div className="flex items-center justify-center gap-6" style={{ marginBottom: 24 }}>
        <button onClick={() => onWeekChange(weekOffset - 1)} className="cursor-pointer transition-colors" style={{ color: 'var(--secondary)', fontSize: 20 }}>
          <span className="material-symbols-outlined">chevron_left</span>
        </button>
        <span style={{ fontWeight: 900, fontSize: 20, letterSpacing: '-0.03em', color: 'var(--primary)' }}>{weekLabel}</span>
        <button onClick={() => onWeekChange(weekOffset + 1)} className="cursor-pointer transition-colors" style={{ color: 'var(--secondary)', fontSize: 20 }}>
          <span className="material-symbols-outlined">chevron_right</span>
        </button>
      </div>

      {/* Grid */}
      <div className="flex-1 grid gap-3 min-h-0" style={{ gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr 0.7fr 0.7fr' }}>
        {weekDates.map((date, idx) => {
          const k = date.toISOString().slice(0, 10);
          const de = eventsByDay[k] || [];
          const dn = date.getDay();
          const color = DAY_COLORS[dn];
          const today = sameDay(date, new Date());
          const isWeekend = dn === 0 || dn === 6;

          return (
            <div key={k} className={`flex flex-col overflow-hidden ${!isWeekend ? 'editorial-shadow' : ''}`} style={{ background: isWeekend ? 'var(--surface-container-low)' : 'var(--surface-container-lowest)', borderRadius: '0.75rem' }}>
              {/* Header */}
              <div style={{ padding: '16px 12px 12px', textAlign: 'center' }}>
                <div className="flex items-center justify-center gap-1.5">
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: color }} />
                  <span className="label-meta">{WEEKDAYS[idx]}</span>
                </div>
                <div style={{ fontWeight: 900, fontSize: 24, color: today ? 'var(--on-tertiary-container)' : 'var(--primary)', marginTop: 4 }}>{date.getDate()}</div>
              </div>

              {/* Events */}
              <div className="flex-1 overflow-y-auto" style={{ padding: '0 8px 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {de.length === 0 && <div className="label-meta" style={{ textAlign: 'center', padding: '20px 0', opacity: 0.4 }}>–</div>}
                {de.map((ev, ei) => {
                  const isIntern = ev.type === 'intern';
                  let travel = null;

                  if (ei > 0) {
                    const prev = de[ei - 1];
                    const seg = travelSegments.find((s) => s.fromId === prev.id && s.toId === ev.id);
                    if (seg?.durationMin) {
                      const st = checkBuffer(prev.end, ev.start, seg.durationMin);
                      const styles = {
                        ok: { color: 'var(--secondary)', bg: 'transparent', bl: 'none' },
                        warning: { color: 'var(--on-tertiary-container)', bg: 'rgba(165,131,63,0.08)', bl: 'none' },
                        danger: { color: 'var(--error)', bg: 'rgba(186,26,26,0.06)', bl: '3px solid var(--error)' },
                      }[st];
                      travel = (
                        <div className="flex items-center gap-1 label-meta" style={{ color: styles.color, background: styles.bg, borderLeft: styles.bl, padding: '3px 6px', borderRadius: 4, fontSize: 9, opacity: 0.7 }}>
                          <span className="material-symbols-outlined" style={{ fontSize: 11 }}>directions_car</span>
                          {formatDuration(seg.durationMin)} · {seg.distanceKm}km
                        </div>
                      );
                    }
                  }

                  return (
                    <div key={ev.id}>
                      {travel}
                      <div className="editorial-shadow" style={{
                        padding: '10px 10px',
                        borderRadius: 8,
                        background: 'var(--surface-container-lowest)',
                        borderLeft: isIntern ? 'none' : `3px solid ${color}`,
                        opacity: isIntern ? 0.4 : 1,
                      }}>
                        <div className="label-meta" style={{ marginBottom: 2 }}>{fmtTime(ev.start)}{ev.end && ` – ${fmtTime(ev.end)}`}</div>
                        <div style={{ fontWeight: 700, fontSize: 12, color: 'var(--primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.title}</div>
                        {ev.address && <div style={{ fontSize: 10, color: 'var(--secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>↓ {ev.address}</div>}
                        {!isIntern && ev.type === 'mandant' && (
                          <div className="label-meta" style={{ display: 'inline-block', background: 'rgba(233,193,118,0.15)', color: 'var(--on-tertiary-container)', padding: '1px 6px', borderRadius: 4, marginTop: 4, fontSize: 8 }}>Mandant</div>
                        )}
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
