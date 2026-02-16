import { WS_URL, api } from './api';
import { getToast } from '../components/Toast';

type MessageHandler = (data: Record<string, unknown>) => void;

class ChatWebSocket {
  private ws: WebSocket | null = null;
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private wasConnected = false;

  connect() {
    const token = api.getToken();
    if (!token || this.connected) return;

    try {
      this.ws = new WebSocket(WS_URL);

      this.ws.onopen = () => {
        this.ws?.send(JSON.stringify({ type: 'auth', token }));
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'auth_ok') {
            this.connected = true;
            this.reconnectAttempts = 0;
            if (this.wasConnected) {
              getToast()('连接已恢复', 'success');
            }
            this.wasConnected = true;
            this.emit('connected', data);
            return;
          }
          this.emit(data.type, data);
        } catch { /* ignore parse errors */ }
      };

      this.ws.onclose = () => {
        const wasConn = this.connected;
        this.connected = false;
        this.emit('disconnected', {});

        if (wasConn && this.wasConnected) {
          getToast()('连接已断开，正在重连...', 'info');
        }

        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      getToast()('无法连接到服务器，请刷新页面重试', 'error');
      return;
    }
    // Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 30s
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.connected = false;
    this.reconnectAttempts = 0;
    this.ws?.close();
    this.ws = null;
  }

  send(data: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  sendMessage(catId: string, content: string) {
    this.send({ type: 'message', catId, content });
  }

  on(event: string, handler: MessageHandler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
    return () => { this.handlers.get(event)?.delete(handler); };
  }

  private emit(event: string, data: Record<string, unknown>) {
    this.handlers.get(event)?.forEach(h => {
      try { h(data); } catch { /* ignore */ }
    });
  }

  isConnected() {
    return this.connected;
  }
}

export const chatWs = new ChatWebSocket();
