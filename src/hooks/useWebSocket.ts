import { useEffect, useRef } from 'react';
import { SESSION_ID } from '../lib/api';

// const WS_URL = `ws://localhost:8000/api/v1/chat/ws/${SESSION_ID}`;
const WS_URL = `wss://stgnexus.digit-tally.io/api/v1/tally/chat/ws/${SESSION_ID}`;


type Handler = (data: Record<string, unknown>) => void;

export function useWebSocket(onMessage: Handler) {
  const wsRef      = useRef<WebSocket | null>(null);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;

  useEffect(() => {
    let cancelled = false;
    let retryTimer = 0;

    const connect = () => {
      if (cancelled) return;
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          handlerRef.current(data);
        } catch { /* ignore */ }
      };

      ws.onclose = () => {
        if (!cancelled) retryTimer = window.setTimeout(connect, 3000);
      };
      ws.onerror = () => ws.close();
    };

    connect();

    return () => {
      cancelled = true;
      clearTimeout(retryTimer);
      const ws = wsRef.current;
      if (ws) {
        if (ws.readyState === WebSocket.CONNECTING) {
          ws.onopen = () => ws.close();
        } else {
          ws.close();
        }
      }
    };
  }, []);
}
