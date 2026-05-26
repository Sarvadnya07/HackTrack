// ─────────────────────────────────────────────────────────────
// HackTrack — WebSocket Client
// Auto-reconnecting WebSocket with pub/sub pattern and heartbeat.
// Falls back gracefully when server is unavailable.
// ─────────────────────────────────────────────────────────────

export type WSStatus = "connecting" | "connected" | "disconnected" | "error";

type MessageHandler<T> = (data: T) => void;
type StatusHandler = (status: WSStatus) => void;

export class WebSocketClient<T = unknown> {
  private ws: WebSocket | null = null;
  private url: string;
  private reconnectDelay: number;
  private maxReconnectAttempts: number;
  private reconnectAttempts = 0;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  private messageHandlers: Set<MessageHandler<T>> = new Set();
  private statusHandlers: Set<StatusHandler> = new Set();

  constructor(
    url: string,
    options?: {
      reconnectDelay?: number;
      maxReconnectAttempts?: number;
    }
  ) {
    this.url = url;
    this.reconnectDelay = options?.reconnectDelay ?? 3000;
    this.maxReconnectAttempts = options?.maxReconnectAttempts ?? 5;
  }

  connect() {
    if (this.destroyed) return;

    try {
      this.notifyStatus("connecting");
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.notifyStatus("connected");
        this.startHeartbeat();
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as T;
          this.messageHandlers.forEach((h) => h(data));
        } catch {
          // Non-JSON message (e.g. heartbeat pong) — ignore
        }
      };

      this.ws.onclose = () => {
        this.stopHeartbeat();
        if (!this.destroyed) {
          this.notifyStatus("disconnected");
          this.scheduleReconnect();
        }
      };

      this.ws.onerror = () => {
        this.notifyStatus("error");
        this.ws?.close();
      };
    } catch {
      this.notifyStatus("error");
      this.scheduleReconnect();
    }
  }

  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "ping" }));
      }
    }, 30_000);
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts || this.destroyed) {
      return;
    }
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1);
    this.reconnectTimeout = setTimeout(() => this.connect(), delay);
  }

  send(data: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  onMessage(handler: MessageHandler<T>) {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  onStatus(handler: StatusHandler) {
    this.statusHandlers.add(handler);
    return () => this.statusHandlers.delete(handler);
  }

  private notifyStatus(status: WSStatus) {
    this.statusHandlers.forEach((h) => h(status));
  }

  disconnect() {
    this.destroyed = true;
    this.stopHeartbeat();
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    this.ws?.close();
    this.ws = null;
  }
}
