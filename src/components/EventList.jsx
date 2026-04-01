import { useState, useMemo } from 'react';

const DAY_COLORS = { 1: '#5B8DD9', 2: '#6DB88A', 3: '#D9A84E', 4: '#C47FB0', 5: '#D96B5B', 0: '#9CA3AF', 6: '#9CA3AF' };
const DAY_NAMES = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function fmtTime(s) {
  if (!s) return '';
  return new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

function fmtDateShort(s) {
  if (!s) return '';
  const d = new Date(s);
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

function groupByDate(events) {
  const g = {};
  for (const e of events) {
    const k = new Date(e.start).toISOString().slice(0, 10);
    (g[k] = g[k] || []).push(e);
  }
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

  if (filtered.length === 0) {
    return <div className="text-center py-16 text-sm" style={{ color: 'var(--text-2)' }}>Keine Termine</div>;
  }

  return (
    <div className="space-y-5">
      {grouped.map(([dateKey, dayEvents]) => {
        const date = new Date(dateKey + 'T00:00:00');
        const dow = date.getDay();
        const color = DAY_COLORS[dow];
        const isToday = new Date().toISOString().slice(0, 10) === dateKey;

        return (
          <div key={dateKey}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-2)' }}>
                {fmtDateShort(dateKey + 'T00:00:00')}
              </span>
              {isToday && (
                <span className="text-[10px] px-1.5 py-0.5 rounded font-medium" style={{ background: 'var(--accent)', color: 'white' }}>
                  Heute
                </span>
              )}
            </div>

            <div className="rounded-lg overflow-hidden" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
              {dayEvents.map((event, i) => {
                const ov = overrides[event.id] || {};
                const address = ov.address || event.location;
                const type = ov.type || (address ? 'mandant' : 'intern');
                const isIntern = type === 'intern';

                return (
                  <div
                    key={event.id}
                    className="flex items-center gap-3 px-4 py-2.5 transition-colors"
                    style={{
                      borderTop: i > 0 ? '1px solid var(--bg)' : 'none',
                      opacity: isIntern ? 0.4 : 1,
                    }}
                  >
                    {/* Time */}
                    <div className="w-12 shrink-0 text-right">
                      <div className="text-xs font-mono font-medium" style={{ color: 'var(--text-1)' }}>{fmtTime(event.start)}</div>
                      {event.end && !event.allDay && (
                        <div className="text-[10px] font-mono" style={{ color: 'var(--text-2)' }}>{fmtTime(event.end)}</div>
                      )}
                    </div>

                    <div className="w-0.5 h-7 rounded-full shrink-0" style={{ backgroundColor: color }} />

                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate" style={{ color: 'var(--text-1)' }}>{event.title}</div>
                      {editingId === event.id ? (
                        <div className="flex gap-1.5 mt-0.5">
                          <input
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(event.id); if (e.key === 'Escape') setEditingId(null); }}
                            placeholder="Adresse eingeben…"
                            className="flex-1 rounded px-2 py-0.5 text-xs outline-none"
                            style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-1)' }}
                            autoFocus
                          />
                          <button onClick={() => saveEdit(event.id)} className="text-[10px] cursor-pointer hover:underline" style={{ color: 'var(--accent)' }}>OK</button>
                        </div>
                      ) : address ? (
                        <button onClick={() => startEdit(event.id, address)} className="text-[11px] truncate block max-w-full text-left cursor-pointer hover:underline" style={{ color: 'var(--text-2)' }}>
                          ↓ {address}
                        </button>
                      ) : (
                        <button onClick={() => startEdit(event.id, '')} className="text-[11px] italic cursor-pointer hover:underline" style={{ color: 'var(--border)' }}>
                          + Adresse
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => toggleType(event.id, type)}
                      className="shrink-0 px-2 py-0.5 rounded text-[10px] font-medium cursor-pointer transition-colors"
                      style={{
                        background: type === 'mandant' ? 'var(--accent-bg)' : 'var(--bg)',
                        color: type === 'mandant' ? 'var(--accent)' : 'var(--text-2)',
                      }}
                    >
                      {type === 'mandant' ? 'Mandant' : 'Intern'}
                    </button>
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
