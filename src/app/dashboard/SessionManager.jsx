'use client';

import { useEffect, useSyncExternalStore } from 'react';

const TAB_SESSION_KEY = 'leave-app-auth-tab';
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const TOKEN_REFRESH_INTERVAL_MS = 60 * 1000;

function subscribeToTabSession() {
  return () => {};
}

function getTabSessionSnapshot() {
  return window.sessionStorage.getItem(TAB_SESSION_KEY) === '1';
}

function getServerTabSessionSnapshot() {
  return false;
}

export default function SessionManager({ children }) {
  const sessionReady = useSyncExternalStore(
    subscribeToTabSession,
    getTabSessionSnapshot,
    getServerTabSessionSnapshot
  );

  useEffect(() => {
    let inactivityTimer;
    let lastActivityAt = Date.now();
    let lastRefreshAt = Date.now();
    let refreshing = false;
    let loggingOut = false;

    const logout = async () => {
      if (loggingOut) return;
      loggingOut = true;
      window.clearTimeout(inactivityTimer);
      window.sessionStorage.removeItem(TAB_SESSION_KEY);

      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch (error) {
        console.error('Automatic logout request failed:', error);
      } finally {
        window.location.replace('/login');
      }
    };

    if (window.sessionStorage.getItem(TAB_SESSION_KEY) !== '1') {
      void logout();
      return undefined;
    }

    const scheduleInactivityCheck = () => {
      window.clearTimeout(inactivityTimer);
      const remaining = IDLE_TIMEOUT_MS - (Date.now() - lastActivityAt);
      if (remaining <= 0) {
        void logout();
        return;
      }
      inactivityTimer = window.setTimeout(scheduleInactivityCheck, remaining);
    };

    const handleActivity = () => {
      lastActivityAt = Date.now();
      scheduleInactivityCheck();

      if (refreshing || Date.now() - lastRefreshAt < TOKEN_REFRESH_INTERVAL_MS) {
        return;
      }

      refreshing = true;
      fetch('/api/auth/refresh', { method: 'POST' })
        .then((response) => {
          if (!response.ok) {
            void logout();
            return;
          }
          lastRefreshAt = Date.now();
        })
        .catch((error) => {
          console.error('Session refresh failed:', error);
        })
        .finally(() => {
          refreshing = false;
        });
    };

    const handleVisibilityChange = () => {
      if (!document.hidden && Date.now() - lastActivityAt >= IDLE_TIMEOUT_MS) {
        void logout();
      }
    };

    scheduleInactivityCheck();
    const activityEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove'];
    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(inactivityTimer);
      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return sessionReady ? children : null;
}
