import { useState, useMemo } from 'react';

const DAY_COLORS = { 1: '#5B8DD9', 2: '#6DB88A', 3: '#D9A84E', 4: '#C47FB0', 5: '#D96B5B', 0: '#A0A0A0', 6: '#A0A0A0' };
const DAY_NAMES_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAY_NAMES = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function fmtTime(s) { return s ? new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''; }
function fmtDateLong(s) { if (!s) return ''; const d = new Date(s); return `${DAY_NAMES[d.getDay()]}, ${d.getDate()}. ${d.toLocaleDateString('de-DE', { month: 'long' })}`; }

function groupByDate(events) {
  const g = {};
  for (const e of events) { const k = new Date(e.start).toISOString().slice(0, 10); (g[k] = g[k] || []).push(e); }
  return Object.entries(g).sort(([a], [b]) => a.localeCompare(b));
}

export default function EventList({ events, overrides, onOverrideChange, filter }) {
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');

  const filtered = events.filter((e) => {
    const ov = overrides[e.id] || {};
    if (filter === 'travel') return (e.location || ov.address) && ov.type !== 'intern';
    return true;
  });

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  function startEdit(id, addr) { setEditingId(id); setEditValue(addr || ''); }
  function saveEdit(id) { onOverrideChange(id, { address: editValue }); setEditingId(null); }
  function toggleType(id, t) { onOverrideChange(id, { type: t === 'mandant' ? 'intern' : 'mandant' }); }

  if (filtered.length === 0) return <div className="label-meta" style={{ textAlign: 'center', padding: 64 }}>Keine Termine</div>;

  return (
    <div>
      {grouped.map(([dateKey, dayEvents], gi) => {
        const date = new Date(dateKey + 'T00:00:00');
        const dow = date.getDay();
        const color = DAY_COLORS[dow];

        return (
          <div key={dateKey}>
            {gi > 0 && <div style={{ height: 2, background: 'var(--surface-container)', margin: '24px 0' }} />}

            <div className="flex items-center gap-3" style={{ marginBottom: 16 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
              <span style={{ fontWeight: 900, fontSize: 16, color: 'var(--primary)' }}>{fmtDateLong(dateKey + 'T00:00:00')}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {dayEvents.map((event, ei) => {
                const ov = overrides[event.id] || {};
                const address = ov.address || event.location;
                const type = ov.type || event._dummyType || (address ? 'mandant' : 'intern');
                const isIntern = type === 'intern';

                return (
                  <div key={event.id}>
                    {ei > 0 && <div style={{ height: 1, background: 'var(--surface-container-low)', marginLeft: 96 }} />}
                    <div
                      className="editorial-shadow flex items-start gap-0 transition-colors"
                      style={{
                        background: 'var(--surface-container-lowest)',
                        borderRadius: 12,
                        padding: 24,
                        opacity: isIntern ? 0.45 : 1,
                        marginBottom: 8,
                      }}
                    >
                      {/* Time */}
                      <div style={{ width: 72, flexShrink: 0, paddingTop: 2 }}>
                        <div style={{ fontWeight: 900, fontSize: 18, color: 'var(--primary)' }}>{fmtTime(event.start)}</div>
                        {event.end && !event.allDay && <div style={{ fontSize: 11, color: 'var(--secondary)', marginTop: 2 }}>{fmtTime(event.end)}</div>}
                      </div>

                      {/* Color bar */}
                      <div style={{ width: 3, minHeight: 40, borderRadius: 2, background: color, margin: '0 24px', flexShrink: 0 }} />

                      {/* Content */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{event.title}</div>
                        {editingId === event.id ? (
                          <div className="flex gap-2" style={{ marginTop: 6 }}>
                            <input
                              type="text" value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(event.id); if (e.key === 'Escape') setEditingId(null); }}
                              placeholder="Adresse eingeben…"
                              className="flex-1"
                              style={{ background: 'var(--surface-container-low)', border: 'none', outline: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 13, color: 'var(--primary)' }}
                              onFocus={(e) => e.target.style.outline = '1px solid rgba(0,9,23,0.12)'}
                              onBlur={(e) => e.target.style.outline = 'none'}
                              autoFocus
                            />
                            <button onClick={() => saveEdit(event.id)} className="label-meta cursor-pointer" style={{ color: 'var(--on-tertiary-container)' }}>OK</button>
                          </div>
                        ) : address ? (
                          <button onClick={() => startEdit(event.id, address)} className="truncate block max-w-full text-left cursor-pointer" style={{ fontSize: 13, color: 'var(--secondary)', marginTop: 4 }}>↓ {address}</button>
                        ) : (
                          <button onClick={() => startEdit(event.id, '')} className="cursor-pointer" style={{ fontSize: 13, color: 'var(--outline-variant)', fontStyle: 'italic', marginTop: 4 }}>+ Adresse</button>
                        )}
                      </div>

                      {/* Badge */}
                      <div
                        onClick={() => toggleType(event.id, type)}
                        className="label-meta cursor-pointer"
                        style={{
                          flexShrink: 0, padding: '3px 10px', borderRadius: 4, marginLeft: 16, marginTop: 2,
                          background: type === 'mandant' ? 'rgba(233,193,118,0.15)' : 'var(--surface-container)',
                          color: type === 'mandant' ? 'var(--on-tertiary-container)' : 'var(--secondary)',
                        }}
                      >
                        {type === 'mandant' ? 'Mandant' : 'Intern'}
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
  );
}
