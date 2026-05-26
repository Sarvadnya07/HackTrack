"use client";

// ─────────────────────────────────────────────────────────────
// HackTrack — useWebSocket Hook
// Manages WebSocket lifecycle and returns reactive state.
// Falls back to mock data generator in dev/offline mode.
// ─────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import { WebSocketClient, type WSStatus } from "@/services/websocket";
import { config } from "@/constants/config";

interface UseWebSocketResult<T> {
  data: T | null;
  status: WSStatus;
  send: (payload: unknown) => void;
  lastMessage: T | null;
}

export function useWebSocket<T>(path: string): UseWebSocketResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [lastMessage, setLastMessage] = useState<T | null>(null);
  const [status, setStatus] = useState<WSStatus>("disconnected");
  const clientRef = useRef<WebSocketClient<T> | null>(null);

  useEffect(() => {
    // If real WebSocket is disabled (no backend running), skip connection
    if (!config.features.useRealWebSocket) {
      setStatus("disconnected");
      return;
    }

    const wsUrl = `${config.api.wsUrl}${path}`;
    const client = new WebSocketClient<T>(wsUrl, {
      reconnectDelay: 3000,
      maxReconnectAttempts: 5,
    });

    clientRef.current = client;

    const unsubStatus = client.onStatus((s) => setStatus(s));
    const unsubMessage = client.onMessage((msg) => {
      setData(msg);
      setLastMessage(msg);
    });

    client.connect();

    return () => {
      unsubStatus();
      unsubMessage();
      client.disconnect();
    };
  }, [path]);

  const send = useCallback((payload: unknown) => {
    clientRef.current?.send(payload);
  }, []);

  return { data, status, send, lastMessage };
}
