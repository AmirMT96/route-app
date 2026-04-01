import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGoogleCalendar } from './hooks/useGoogleCalendar';
import { useGeocoding } from './hooks/useGeocoding';
import { useTravelTime } from './hooks/useTravelTime';
import { getEventOverrides, setEventOverride } from './utils/storage';
import { calculateWeekScore, formatDuration } from './utils/travelScore';
import { DUMMY_EVENTS, normalizeDummyEvents } from './data/dummyEvents';
import GoogleAuthButton from './components/GoogleAuthButton';
import EventList from './components/EventList';
import MapView from './components/MapView';
import WeekView from './components/WeekView';

const VIEWS = [
  { id: 'events', label: 'Termine' },
  { id: 'week', label: 'Woche' },
  { id: 'map', label: 'Karte' },
];

const dummyNormalized = normalizeDummyEvents(DUMMY_EVENTS);

function fmtTime(s) {
  if (!s) return '';
  return new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}
function fmtDateCompact(s) {
  if (!s) return '';
  const d = new Date(s);
  const days = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  return `${days[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}.`;
}

export default function App() {
  const { isSignedIn, events: calEvents, loading, error, signIn, signOut } = useGoogleCalendar();
  const { geocodeBatch, geocoding } = useGeocoding();
  const { calculateDayTravel, loading: travelLoading } = useTravelTime();

  // Use Google events when signed in, otherwise dummy data
  const rawEvents = isSignedIn ? calEvents : dummyNormalized;
  const hasData = rawEvents.length > 0;

  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  const [activeView, setActiveView] = useState('events');
  const [overrides, setOverrides] = useState(getEventOverrides());
  const [coords, setCoords] = useState({});
  const [eventFilter, setEventFilter] = useState('all');
  const [weekOffset, setWeekOffset] = useState(0);
  const [travelSegments, setTravelSegments] = useState([]);

  const enrichedEvents = useMemo(() => {
    return rawEvents.map((e) => {
      const ov = overrides[e.id] || {};
      const address = ov.address || e.location || '';
      // For dummy events, respect _dummyType as default
      const defaultType = e._dummyType || (address ? 'mandant' : 'intern');
      const type = ov.type || defaultType;
      return { ...e, address, type, coords: coords[address] || null };
    });
  }, [rawEvents, overrides, coords]);

  const mandantCount = useMemo(
    () => enrichedEvents.filter((e) => e.type === 'mandant').length,
    [enrichedEvents]
  );

  const weekScore = useMemo(() => calculateWeekScore(travelSegments), [travelSegments]);

  const upcomingEvents = useMemo(() => {
    const now = new Date('2026-04-06T00:00:00'); // Use a fixed date for dummy data context
    const ref = isSignedIn ? new Date() : now;
    return enrichedEvents
      .filter((e) => new Date(e.start) >= ref && e.type === 'mandant')
      .sort((a, b) => new Date(a.start) - new Date(b.start))
      .slice(0, 3);
  }, [enrichedEvents, isSignedIn]);

  const addressKey = enrichedEvents.map((e) => e.address).join(',');
  useEffect(() => {
    const addresses = enrichedEvents.map((e) => e.address).filter((a) => a && a.trim().length > 3);
    const unique = [...new Set(addresses)];
    const missing = unique.filter((a) => !coords[a]);
    if (missing.length > 0) {
      geocodeBatch(missing).then((results) => setCoords((prev) => ({ ...prev, ...results })));
    }
  }, [addressKey]);

  const handleOverrideChange = useCallback((eventId, override) => {
    setEventOverride(eventId, override);
    setOverrides(getEventOverrides());
  }, []);

  const handleCalculateTravel = useCallback(
    async (dayEvents) => {
      const segments = await calculateDayTravel(dayEvents);
      setTravelSegments((prev) => {
        const next = [...prev];
        for (const seg of segments) {
          const idx = next.findIndex((s) => s.fromId === seg.fromId && s.toId === seg.toId);
          if (idx >= 0) next[idx] = seg;
          else next.push(seg);
        }
        return next;
      });
    },
    [calculateDayTravel]
  );

  return (
    <div className="h-screen flex flex-col" style={{ background: 'var(--bg)' }}>
      {/* ── Header ── */}
      <header
        className="h-12 shrink-0 flex items-center px-5 gap-6"
        style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center gap-2.5 mr-4">
          <div className="w-7 h-7 rounded flex items-center justify-center text-xs font-mono font-bold" style={{ background: 'var(--text-1)', color: 'white' }}>R</div>
          <span className="text-sm font-semibold" style={{ color: 'var(--text-1)' }}>Route</span>
        </div>

        <nav className="flex-1 flex items-center justify-center gap-6">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setActiveView(v.id)}
              className="relative pb-1 cursor-pointer transition-colors text-sm"
              style={{ color: activeView === v.id ? 'var(--text-1)' : 'var(--text-2)', fontWeight: activeView === v.id ? 600 : 400 }}
            >
              {v.label}
              {activeView === v.id && (
                <motion.div layoutId="tab-underline" className="absolute bottom-0 left-0 right-0 h-0.5" style={{ background: 'var(--accent)' }} transition={{ duration: 0.2 }} />
              )}
            </button>
          ))}
        </nav>

        <div className="ml-4 flex items-center gap-3">
          {!isSignedIn && (
            <span className="text-[10px] px-2 py-0.5 rounded" style={{ background: 'var(--accent-bg)', color: 'var(--accent)' }}>Demo</span>
          )}
          {isSignedIn ? (
            <button onClick={signOut} className="text-xs cursor-pointer hover:underline" style={{ color: 'var(--text-2)' }}>Abmelden</button>
          ) : (
            <GoogleAuthButton isSignedIn={false} onSignIn={signIn} loading={loading} />
          )}
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar — always visible when data exists */}
        {hasData && (
          <aside className="w-[220px] shrink-0 flex flex-col overflow-y-auto" style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)', padding: '24px 16px' }}>
            {/* Today / Clock */}
            <div className="mb-5" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '16px' }}>
              <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: 'var(--text-2)' }}>
                {now.toLocaleDateString('de-DE', { weekday: 'long' })}
              </div>
              <div className="font-mono text-base font-semibold" style={{ color: 'var(--text-1)' }}>
                {now.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })}
              </div>
              <div className="font-mono text-sm" style={{ color: 'var(--accent)' }}>
                {now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
            </div>

            <div className="mb-6">
              <div className="text-xs font-medium uppercase tracking-wider mb-4" style={{ color: 'var(--text-2)' }}>Reise-Score</div>
              <div className="space-y-4">
                <div>
                  <div className="font-mono text-2xl font-semibold" style={{ color: 'var(--text-1)' }}>
                    {weekScore.totalKm} <span className="text-sm font-normal" style={{ color: 'var(--text-2)' }}>km</span>
                  </div>
                  <div className="text-xs" style={{ color: 'var(--text-2)' }}>Gesamtstrecke</div>
                </div>
                <div>
                  <div className="font-mono text-2xl font-semibold" style={{ color: 'var(--text-1)' }}>{formatDuration(weekScore.totalMinutes)}</div>
                  <div className="text-xs" style={{ color: 'var(--text-2)' }}>Fahrzeit</div>
                </div>
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                  <div className="font-mono text-2xl font-semibold" style={{ color: 'var(--text-1)' }}>{mandantCount}</div>
                  <div className="text-xs" style={{ color: 'var(--text-2)' }}>Mandanten</div>
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium uppercase tracking-wider mb-3" style={{ color: 'var(--text-2)', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>Nächste Termine</div>
              {upcomingEvents.length === 0 ? (
                <div className="text-xs" style={{ color: 'var(--text-2)' }}>Keine Termine</div>
              ) : (
                <div className="space-y-3">
                  {upcomingEvents.map((e) => (
                    <div key={e.id}>
                      <div className="text-sm font-medium truncate" style={{ color: 'var(--text-1)' }}>{e.title}</div>
                      <div className="text-xs" style={{ color: 'var(--text-2)' }}>{fmtDateCompact(e.start)} · {fmtTime(e.start)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-auto pt-6 space-y-1">
              {loading && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                  <div className="w-2.5 h-2.5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
                  Termine laden…
                </div>
              )}
              {geocoding && (
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-2)' }}>
                  <div className="w-2.5 h-2.5 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }} />
                  Geocoding…
                </div>
              )}
              {error && <div className="text-xs" style={{ color: 'var(--danger)' }}>{error}</div>}
            </div>
          </aside>
        )}

        {/* Main content */}
        <main className="flex-1 min-w-0 flex flex-col">
          {!hasData && !loading ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
              <div className="w-12 h-12 rounded-lg flex items-center justify-center text-xl font-mono font-bold mb-5" style={{ background: 'var(--text-1)', color: 'white' }}>R</div>
              <h2 className="text-xl font-semibold mb-2" style={{ color: 'var(--text-1)' }}>Route</h2>
              <p className="text-sm max-w-sm mb-6" style={{ color: 'var(--text-2)' }}>
                Verbinde deinen Google Kalender, um Mandantentermine auf der Karte zu sehen und Reiserouten zu optimieren.
              </p>
              <GoogleAuthButton isSignedIn={false} onSignIn={signIn} loading={loading} />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.1 }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {activeView === 'map' && <MapView events={enrichedEvents} />}
                {activeView === 'week' && (
                  <div className="flex-1 overflow-hidden p-5">
                    <WeekView events={enrichedEvents} travelSegments={travelSegments} weekOffset={weekOffset} onWeekChange={setWeekOffset} onCalculateTravel={handleCalculateTravel} />
                  </div>
                )}
                {activeView === 'events' && (
                  <div className="flex-1 overflow-y-auto p-5">
                    <div className="flex items-center gap-2 mb-4">
                      {[{ id: 'all', label: 'Alle' }, { id: 'travel', label: 'Nur Reise' }].map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setEventFilter(f.id)}
                          className="px-3 py-1 rounded text-xs cursor-pointer transition-colors"
                          style={{
                            background: eventFilter === f.id ? 'var(--accent-bg)' : 'transparent',
                            color: eventFilter === f.id ? 'var(--accent)' : 'var(--text-2)',
                            border: `1px solid ${eventFilter === f.id ? 'var(--accent)' : 'var(--border)'}`,
                            fontWeight: eventFilter === f.id ? 600 : 400,
                          }}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <EventList events={enrichedEvents} overrides={overrides} onOverrideChange={handleOverrideChange} filter={eventFilter} />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
}
