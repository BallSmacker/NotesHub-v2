import { useEffect } from 'react';
import { config } from '../config.js';
import { getAccessToken } from '../api/http.js';
import { startSession, startView, sendHeartbeat, updateView } from '../api/student.js';
import { ActiveTimer } from './activeTimer.js';

const VIEW_INTERVAL_MS = 30_000;     // how often reading time is saved
const SESSION_INTERVAL_MS = 60_000;  // how often the active session is refreshed

const isVisible = () => document.visibilityState === 'visible';

// Sends a request that survives the page closing. Normal requests are cancelled when a tab closes, so the last
// few seconds would be lost. A keepalive request keeps going. Failures are ignored: tracking is best effort.
function sendOnExit(method, path, body) {
  const token = getAccessToken();
  fetch(`${config.apiBaseUrl}${path}`, {
    method,
    keepalive: true,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  }).catch(() => {});
}

// Records reading time for one resource while the reader page is open. Only time with the tab visible counts,
// saved every 30 seconds, on leaving the page, and (via a keepalive request) when the tab closes outright.
// The server reuses an open view for 30 minutes and never lowers a duration, so React StrictMode's double run
// and quick reopenings are safe.
export function useReadingTracker(resourceId) {
  useEffect(() => {
    if (!resourceId) return undefined;
    let cancelled = false;
    let viewId = null;
    let baseSeconds = 0;
    let lastSent = -1;
    const timer = new ActiveTimer();

    const save = (useKeepalive = false) => {
      if (!viewId) return;
      const seconds = baseSeconds + timer.seconds;
      if (seconds === lastSent) return;
      lastSent = seconds;
      if (useKeepalive) sendOnExit('PATCH', `/me/views/${encodeURIComponent(viewId)}`, { durationSeconds: seconds });
      else updateView(viewId, seconds).catch(() => {});
    };

    const onVisibility = () => timer.update(Date.now(), isVisible());
    const onExit = () => { timer.update(Date.now(), isVisible()); save(true); };

    const interval = setInterval(() => { timer.update(Date.now(), isVisible()); save(); }, VIEW_INTERVAL_MS);

    startView(resourceId)
      .then((view) => {
        if (cancelled) return;
        viewId = view.id;
        baseSeconds = view.durationSeconds ?? 0;
        timer.start(Date.now(), isVisible());
      })
      .catch(() => {});

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onExit);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onExit);
      if (viewId) { timer.update(Date.now(), isVisible()); save(); }
    };
  }, [resourceId]);
}

// Keeps the signed-in user's session alive and records active time, feeding the admin dashboard's
// "active users" figure. `enabled` is false while signed out.
export function useActivitySession(enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    let sessionId = null;
    let baseSeconds = 0;
    let lastSent = -1;
    const timer = new ActiveTimer();

    const beat = () => {
      if (!sessionId) return;
      timer.update(Date.now(), isVisible());
      const seconds = baseSeconds + timer.seconds;
      if (seconds === lastSent) return;
      lastSent = seconds;
      sendHeartbeat(sessionId, seconds).catch(() => {});
    };

    const onVisibility = () => timer.update(Date.now(), isVisible());
    const onExit = () => {
      timer.update(Date.now(), isVisible());
      if (!sessionId) return;
      const seconds = baseSeconds + timer.seconds;
      sendOnExit('POST', `/me/sessions/${encodeURIComponent(sessionId)}/heartbeat`, { activeSeconds: seconds });
    };

    const interval = setInterval(beat, SESSION_INTERVAL_MS);

    startSession()
      .then((session) => {
        if (cancelled) return;
        sessionId = session.id;
        baseSeconds = session.activeSeconds ?? 0;
        timer.start(Date.now(), isVisible());
      })
      .catch(() => {});

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onExit);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onExit);
    };
  }, [enabled]);
}
