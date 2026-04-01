import { useState, useCallback, useEffect, useRef } from 'react';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPES = 'https://www.googleapis.com/auth/calendar.readonly';
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';

export function useGoogleCalendar() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const tokenClientRef = useRef(null);
  const gapiLoadedRef = useRef(false);

  // Load GAPI and GIS scripts
  useEffect(() => {
    let cancelled = false;

    function loadScript(src) {
      return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.defer = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }

    async function init() {
      try {
        await loadScript('https://apis.google.com/js/api.js');
        await loadScript('https://accounts.google.com/gsi/client');

        await new Promise((resolve) => {
          window.gapi.load('client', resolve);
        });

        await window.gapi.client.init({
          discoveryDocs: [DISCOVERY_DOC],
        });

        gapiLoadedRef.current = true;

        if (!cancelled) {
          tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
            client_id: CLIENT_ID,
            scope: SCOPES,
            callback: (resp) => {
              if (resp.error) {
                setError(resp.error);
                return;
              }
              setIsSignedIn(true);
              fetchEvents();
            },
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError('Google API konnte nicht geladen werden. Prüfe deine Client ID.');
        }
      }
    }

    init();
    return () => { cancelled = true; };
  }, []);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      const fourWeeks = new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000);

      const response = await window.gapi.client.calendar.events.list({
        calendarId: 'primary',
        timeMin: now.toISOString(),
        timeMax: fourWeeks.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250,
      });

      const items = (response.result.items || []).map((item) => ({
        id: item.id,
        title: item.summary || '(Kein Titel)',
        description: item.description || '',
        location: item.location || '',
        start: item.start?.dateTime || item.start?.date,
        end: item.end?.dateTime || item.end?.date,
        allDay: !!item.start?.date,
        htmlLink: item.htmlLink,
      }));

      setEvents(items);
    } catch (err) {
      setError('Termine konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, []);

  const signIn = useCallback(() => {
    if (tokenClientRef.current) {
      tokenClientRef.current.requestAccessToken({ prompt: 'consent' });
    }
  }, []);

  const signOut = useCallback(() => {
    const token = window.gapi?.client?.getToken();
    if (token) {
      window.google.accounts.oauth2.revoke(token.access_token);
      window.gapi.client.setToken('');
    }
    setIsSignedIn(false);
    setEvents([]);
  }, []);

  return { isSignedIn, events, loading, error, signIn, signOut, refetch: fetchEvents };
}
