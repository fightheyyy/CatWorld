import { WS_URL, api } from './api';

type MessageHandler = (data: Record<string, unknown>) => void;

class ChatWebSocket {
  private ws: WebSocket | null = null;
  private handlers: Map<string, Set<MessageHandler>> = new Map();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connected = false;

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
            this.emit('connected', data);
            return;
          }

          this.emit(data.type, data);
        } catch { /* ignore parse errors */ }
      };

      this.ws.onclose = () => {
        this.connected = false;
        this.emit('disconnected', {});
        this.reconnectTimer = setTimeout(() => this.connect(), 3000);
      };

      this.ws.onerror = () => {
        this.ws?.close();
      };
    } catch {
      this.reconnectTimer = setTimeout(() => this.connect(), 5000);
    }
  }

  disconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.connected = false;
    this.ws?.close();
    this.ws = null;
  }

  send(data: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  sendMessage(catId: string, content: string, msgType = 'text') {
    this.send({ type: 'message', catId, content, msgType });
  }

  sendGroupMessage(groupId: string, content: string, msgType = 'text', replyTo?: string) {
    this.send({ type: 'group_message', groupId, content, msgType, replyTo });
  }

  joinGroup(groupId: string) {
    this.send({ type: 'join_group', groupId });
  }

  on(event: string, handler: MessageHandler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
    return () => this.handlers.get(event)?.delete(handler);
  }

  private emit(event: string, data: Record<string, unknown>) {
    this.handlers.get(event)?.forEach(h => {
      try { h(data); } catch { /* ignore handler errors */ }
    });
  }

  isConnected() {
    return this.connected;
  }
}

export const chatWs = new ChatWebSocket();
