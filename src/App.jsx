import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGoogleCalendar } from './hooks/useGoogleCalendar';
import { useGeocoding } from './hooks/useGeocoding';
import { useTravelTime } from './hooks/useTravelTime';
import { getEventOverrides, setEventOverride } from './utils/storage';
import { calculateWeekScore, formatDuration, getScoreLevel } from './utils/travelScore';
import { DUMMY_EVENTS, normalizeDummyEvents } from './data/dummyEvents';
import GoogleAuthButton from './components/GoogleAuthButton';
import EventList from './components/EventList';
import MapView from './components/MapView';
import WeekView from './components/WeekView';

const NAV_ITEMS = [
  { id: 'events', label: 'TERMINE', icon: 'event_note', pageTitle: 'Terminübersicht' },
  { id: 'week', label: 'WOCHE', icon: 'calendar_view_week', pageTitle: 'Wochenansicht' },
  { id: 'map', label: 'KARTE', icon: 'map', pageTitle: 'Reise-Karte' },
];

const dummyNormalized = normalizeDummyEvents(DUMMY_EVENTS);

function getISOWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  return Math.ceil(((date - new Date(Date.UTC(date.getUTCFullYear(), 0, 1))) / 86400000 + 1) / 7);
}

export default function App() {
  const { isSignedIn, events: calEvents, loading, error, signIn, signOut } = useGoogleCalendar();
  const { geocodeBatch, geocoding } = useGeocoding();
  const { calculateDayTravel } = useTravelTime();

  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);

  const rawEvents = isSignedIn ? calEvents : dummyNormalized;
  const hasData = rawEvents.length > 0;

  const [sidebarOpen, setSidebarOpen] = useState(true);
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
      const defaultType = e._dummyType || (address ? 'mandant' : 'intern');
      return { ...e, address, type: ov.type || defaultType, coords: coords[address] || null };
    });
  }, [rawEvents, overrides, coords]);

  const mandantCount = useMemo(() => enrichedEvents.filter((e) => e.type === 'mandant').length, [enrichedEvents]);
  const weekScore = useMemo(() => calculateWeekScore(travelSegments), [travelSegments]);
  const scoreLevel = getScoreLevel(weekScore.totalKm);
  const statusLabel = { green: 'OPTIMAL', yellow: 'ERHÖHT', red: 'KRITISCH' }[scoreLevel];
  const statusColor = { green: '#2a7d6f', yellow: '#515f74', red: '#ba1a1a' }[scoreLevel];

  // Compute KW range from all events
  const kwRange = useMemo(() => {
    const kws = new Set();
    for (const e of enrichedEvents) kws.add(getISOWeek(new Date(e.start)));
    const sorted = [...kws].sort((a, b) => a - b);
    return sorted.length > 0 ? `KW ${sorted[0]}–${sorted[sorted.length - 1]}` : '';
  }, [enrichedEvents]);

  const addressKey = enrichedEvents.map((e) => e.address).join(',');
  useEffect(() => {
    const addresses = enrichedEvents.map((e) => e.address).filter((a) => a && a.trim().length > 3);
    const unique = [...new Set(addresses)];
    const missing = unique.filter((a) => !coords[a]);
    if (missing.length > 0) geocodeBatch(missing).then((r) => setCoords((p) => ({ ...p, ...r })));
  }, [addressKey]);

  const handleOverrideChange = useCallback((eventId, override) => { setEventOverride(eventId, override); setOverrides(getEventOverrides()); }, []);

  const handleCalculateTravel = useCallback(async (dayEvents) => {
    const segments = await calculateDayTravel(dayEvents);
    setTravelSegments((prev) => { const next = [...prev]; for (const seg of segments) { const idx = next.findIndex((s) => s.fromId === seg.fromId && s.toId === seg.toId); if (idx >= 0) next[idx] = seg; else next.push(seg); } return next; });
  }, [calculateDayTravel]);

  const activeNav = NAV_ITEMS.find((n) => n.id === activeView);

  return (
    <div className="h-screen flex" style={{ background: 'var(--background)' }}>
      {/* ── Side Navigation ── */}
      <aside style={{
        position: 'fixed', left: 0, top: 0, height: '100vh',
        width: sidebarOpen ? 288 : 64,
        background: 'var(--surface-container-lowest)', boxShadow: 'var(--shadow-side)',
        display: 'flex', flexDirection: 'column', padding: '40px 0', zIndex: 40,
        transition: 'width 0.25s ease', overflow: 'hidden',
      }}>
        {/* Brand + Toggle */}
        <div style={{ padding: sidebarOpen ? '0 32px' : '0 12px', marginBottom: 48, display: 'flex', alignItems: 'center', justifyContent: sidebarOpen ? 'space-between' : 'center', transition: 'padding 0.25s' }}>
          {sidebarOpen && (
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--primary)' }}>Smart Route</div>
              <div className="label-meta" style={{ marginTop: 4 }}>by m+a expert</div>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen((p) => !p)}
            className="cursor-pointer flex items-center justify-center"
            style={{ width: 36, height: 36, borderRadius: 8, border: 'none', background: 'var(--surface-container-low)', color: 'var(--secondary)', flexShrink: 0 }}
          >
            <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{sidebarOpen ? 'chevron_left' : 'chevron_right'}</span>
          </button>
        </div>

        {/* Nav */}
        <nav style={{ padding: sidebarOpen ? '0 16px' : '0 8px', display: 'flex', flexDirection: 'column', gap: 4, transition: 'padding 0.25s' }}>
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className="flex items-center cursor-pointer transition-all"
                title={!sidebarOpen ? item.label : undefined}
                style={{
                  padding: sidebarOpen ? '12px 16px' : '12px 0', borderRadius: 8, fontSize: 13, fontWeight: isActive ? 700 : 500,
                  letterSpacing: '0.08em', textTransform: 'uppercase', border: 'none', textAlign: 'left',
                  justifyContent: sidebarOpen ? 'flex-start' : 'center',
                  background: isActive ? 'var(--surface)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--secondary)',
                  borderRight: isActive ? '4px solid var(--primary)' : '4px solid transparent',
                }}
              >
                <span className="material-symbols-outlined" style={{ marginRight: sidebarOpen ? 16 : 0, fontSize: 20 }}>{item.icon}</span>
                {sidebarOpen && item.label}
              </button>
            );
          })}
        </nav>

        {/* ── Reise-Score in Sidebar ── */}
        {hasData && sidebarOpen && (
          <div>
            <div style={{ height: 1, background: '#eceef0', margin: '24px 0' }} />
            <div style={{ padding: '0 24px' }}>
              <div className="label-meta" style={{ marginBottom: 4 }}>Reise-Score</div>
              <div className="label-meta" style={{ color: '#a5833f', marginBottom: 12 }}>{kwRange}</div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>{weekScore.totalKm}</div>
                <div className="label-meta" style={{ marginTop: 2 }}>Kilometer</div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>{formatDuration(weekScore.totalMinutes) || '–'}</div>
                <div className="label-meta" style={{ marginTop: 2 }}>Fahrzeit</div>
              </div>

              <div style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 32, fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>{mandantCount}</div>
                <div className="label-meta" style={{ marginTop: 2 }}>Mandanten</div>
              </div>

              <div className="label-meta" style={{ color: statusColor, marginTop: 8 }}>{statusLabel}</div>
            </div>
            <div style={{ height: 1, background: '#eceef0', margin: '24px 0' }} />
          </div>
        )}

        {/* Footer / Status */}
        <div style={{ padding: sidebarOpen ? '0 24px' : '0 8px', marginTop: 'auto', transition: 'padding 0.25s' }}>
          {sidebarOpen && (loading || geocoding) && (
            <div className="label-meta flex items-center gap-2" style={{ marginBottom: 12 }}>
              <div className="w-3 h-3 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--on-tertiary-container)', borderTopColor: 'transparent' }} />
              {loading ? 'Termine laden…' : 'Geocoding…'}
            </div>
          )}
          {sidebarOpen && error && <div className="label-meta" style={{ color: 'var(--error)', marginBottom: 12 }}>{error}</div>}
          {sidebarOpen && !isSignedIn && <div className="label-meta" style={{ color: 'var(--on-tertiary-container)', background: 'rgba(233,193,118,0.15)', padding: '4px 10px', borderRadius: 6, textAlign: 'center', marginBottom: 12 }}>Demo-Modus</div>}
          <div style={{ padding: sidebarOpen ? '0 8px' : 0 }}>
            {sidebarOpen ? (
              <GoogleAuthButton isSignedIn={isSignedIn} onSignIn={signIn} onSignOut={signOut} loading={loading} />
            ) : (
              <button
                onClick={isSignedIn ? signOut : signIn}
                className="cursor-pointer flex items-center justify-center"
                title={isSignedIn ? 'Abmelden' : 'Anmelden'}
                style={{ width: 48, height: 48, borderRadius: 12, border: 'none', background: 'var(--primary)', color: 'white' }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>{isSignedIn ? 'logout' : 'login'}</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main style={{ marginLeft: sidebarOpen ? 288 : 64, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, transition: 'margin-left 0.25s ease' }}>
        {/* Top Header */}
        <header className="shrink-0 flex items-center justify-between" style={{ height: 80, padding: '0 64px', background: 'var(--surface)' }}>
          <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--primary)' }}>{activeNav?.pageTitle}</div>
          <div className="flex items-center gap-3">
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>
              {now.toLocaleDateString('de-DE', { weekday: 'long' })},
            </div>
            <div style={{ fontSize: 14, fontWeight: 400, color: 'var(--primary)' }}>
              {now.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
          </div>
        </header>

        {/* Page Content */}
        {!hasData && !loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center" style={{ padding: 64 }}>
            <div style={{ fontSize: 56, fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--primary)', lineHeight: 1.1, marginBottom: 16 }}>Smart Route</div>
            <div className="label-meta" style={{ marginBottom: 32 }}>M&A Travel Optimizer</div>
            <GoogleAuthButton isSignedIn={false} onSignIn={signIn} loading={loading} />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={activeView} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} className="flex-1 min-h-0 flex flex-col">

              {/* Hero for week only */}
              {activeView === 'week' && (
                <div style={{ padding: '32px 64px 24px' }}>
                  <div className="label-meta" style={{ color: 'var(--on-tertiary-container)', marginBottom: 8 }}>Reise-Woche {kwRange}</div>
                  <div style={{ fontSize: '3.5rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--primary)', lineHeight: 1.1 }}>Intelligenter Kalender</div>
                </div>
              )}

              {/* Event list hero */}
              {activeView === 'events' && (
                <div style={{ padding: '32px 64px 0' }}>
                  <div className="label-meta" style={{ color: 'var(--on-tertiary-container)', marginBottom: 8 }}>Terminübersicht</div>
                  <div className="flex items-end justify-between" style={{ marginBottom: 24 }}>
                    <div style={{ fontSize: '3.5rem', fontWeight: 900, letterSpacing: '-0.03em', color: 'var(--primary)', lineHeight: 1.1 }}>Alle Mandantentermine</div>
                    <div className="flex gap-2">
                      {[{ id: 'all', label: 'Alle' }, { id: 'travel', label: 'Nur Reise' }].map((f) => (
                        <button key={f.id} onClick={() => setEventFilter(f.id)} className="cursor-pointer transition-colors" style={{
                          fontSize: 12, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase',
                          padding: '6px 16px', borderRadius: 9999, border: 'none',
                          background: eventFilter === f.id ? 'var(--primary)' : 'var(--surface-container)',
                          color: eventFilter === f.id ? 'var(--surface-container-lowest)' : 'var(--secondary)',
                        }}>{f.label}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Map — full height, no hero */}
              {activeView === 'map' && <MapView events={enrichedEvents} />}
              {activeView === 'week' && (
                <div className="flex-1 overflow-hidden" style={{ padding: '0 64px 32px' }}>
                  <WeekView events={enrichedEvents} travelSegments={travelSegments} weekOffset={weekOffset} onWeekChange={setWeekOffset} onCalculateTravel={handleCalculateTravel} />
                </div>
              )}
              {activeView === 'events' && (
                <div className="flex-1 overflow-y-auto" style={{ padding: '0 64px 32px' }}>
                  <EventList events={enrichedEvents} overrides={overrides} onOverrideChange={handleOverrideChange} filter={eventFilter} />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
