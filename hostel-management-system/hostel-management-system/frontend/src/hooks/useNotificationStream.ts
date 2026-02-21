import { useEffect, useRef } from 'react';

/**
 * SSE hook for real-time notification push.
 * Opens an EventSource to /api/notifications/stream and calls `onEvent`
 * whenever the server pushes a `notification` event.
 * Auto-reconnects on error (built-in EventSource behaviour).
 */
export function useNotificationStream(
  accessToken: string | null,
  onEvent: (data: any) => void,
) {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!accessToken) return;

    const url = `/api/notifications/stream?token=${encodeURIComponent(accessToken)}`;
    const es = new EventSource(url);

    es.addEventListener('notification', (e) => {
      try {
        const data = JSON.parse(e.data);
        onEventRef.current(data);
      } catch { /* ignore parse errors */ }
    });

    es.onerror = () => {
      // EventSource will auto-reconnect; nothing extra needed
    };

    return () => es.close();
  }, [accessToken]);
}
