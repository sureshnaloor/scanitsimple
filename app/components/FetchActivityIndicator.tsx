'use client';

import { useEffect, useState } from 'react';
import EpcoraSpinner from './EpcoraSpinner';

const MIN_VISIBLE_MS = 350;

function isTrackableRequest(input: RequestInfo | URL): boolean {
  const rawUrl = typeof input === 'string' || input instanceof URL ? input.toString() : input.url;
  const url = new URL(rawUrl, window.location.origin);

  return (
    url.origin === window.location.origin &&
    url.pathname.startsWith('/api/') &&
    !url.pathname.startsWith('/api/auth/')
  );
}

export default function FetchActivityIndicator() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const originalFetch = window.fetch;
    let pending = 0;
    let disposed = false;
    let shownAt = 0;
    let hideTimer: number | undefined;

    const beginRequest = () => {
      pending += 1;
      if (hideTimer !== undefined) {
        window.clearTimeout(hideTimer);
        hideTimer = undefined;
      }
      if (!shownAt) shownAt = Date.now();
      setVisible(true);
    };

    const endRequest = () => {
      pending = Math.max(0, pending - 1);
      if (pending > 0) return;

      const hideDelay = Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAt));
      hideTimer = window.setTimeout(() => {
        shownAt = 0;
        hideTimer = undefined;
        if (!disposed) setVisible(false);
      }, hideDelay);
    };

    const trackedFetch: typeof window.fetch = async (input, init) => {
      if (!isTrackableRequest(input)) return originalFetch(input, init);

      beginRequest();
      try {
        return await originalFetch(input, init);
      } finally {
        endRequest();
      }
    };

    window.fetch = trackedFetch;

    return () => {
      disposed = true;
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (window.fetch === trackedFetch) window.fetch = originalFetch;
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed left-1/2 top-20 z-[100] flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-primary-light bg-primary-navy/95 px-4 py-2 shadow-xl backdrop-blur-md"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <EpcoraSpinner size="sm" />
      <span className="whitespace-nowrap text-xs font-medium text-text-secondary">Updating data…</span>
    </div>
  );
}
