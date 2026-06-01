// Hook to subscribe to backend WebSocket events scoped to user or order.
import { useEffect, useRef } from "react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
// Convert https:// to wss:// (and http:// to ws://)
const WS_BASE = BACKEND_URL.replace(/^http/, "ws");

export function useOrderSocket(orderId, onMessage) {
  const ref = useRef(null);
  useEffect(() => {
    if (!orderId) return;
    const url = `${WS_BASE}/api/ws/order/${orderId}`;
    let ws;
    let closed = false;
    let retry = 0;
    const connect = () => {
      ws = new WebSocket(url);
      ref.current = ws;
      ws.onmessage = (e) => {
        try { onMessage?.(JSON.parse(e.data)); } catch {}
      };
      ws.onclose = () => {
        if (closed) return;
        retry = Math.min(retry + 1, 5);
        setTimeout(connect, 1000 * retry);
      };
      ws.onerror = () => {}; // suppressed; rely on onclose for retry
    };
    connect();
    return () => { closed = true; try { ws?.close(); } catch {} };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
}

export function useUserSocket(userId, onMessage) {
  const ref = useRef(null);
  useEffect(() => {
    const token = localStorage.getItem("zc_token");
    if (!userId || !token) return;
    const url = `${WS_BASE}/api/ws/user/${userId}?token=${encodeURIComponent(token)}`;
    let ws;
    let closed = false;
    let retry = 0;
    const connect = () => {
      ws = new WebSocket(url);
      ref.current = ws;
      ws.onmessage = (e) => {
        try { onMessage?.(JSON.parse(e.data)); } catch {}
      };
      ws.onclose = () => {
        if (closed) return;
        retry = Math.min(retry + 1, 5);
        setTimeout(connect, 1000 * retry);
      };
      ws.onerror = () => {};
    };
    connect();
    return () => { closed = true; try { ws?.close(); } catch {} };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
}
