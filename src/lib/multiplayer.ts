import type { ClientGameAction, GameState, HeroClassId, MatchMode } from '../shared/types.ts';

export interface PresenceSnapshot {
  onlineCount: number;
  rankedQueue: number;
  multiplayerQueue: number;
  activeRooms: number;
}

export type SocketEvent =
  | { type: 'connected' }
  | { type: 'disconnected' }
  | { type: 'presence'; data: PresenceSnapshot }
  | { type: 'queue_status'; mode?: MatchMode; status: 'searching' | 'idle'; position?: number }
  | { type: 'room_created'; roomId: string; roomCode: string }
  | { type: 'match_found'; roomId: string; yourSide: 'p1' | 'p2'; opponentName: string }
  | { type: 'match_state'; roomId: string; roomCode?: string; yourSide: 'p1' | 'p2'; state: GameState }
  | { type: 'action_rejected'; error: string }
  | { type: 'error'; message: string };

class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(event: SocketEvent) => void>();
  private clientId: string = '';
  private reconnectTimer: number | null = null;
  private shouldReconnect = true;
  private pendingMessages: Array<Record<string, unknown>> = [];

  public subscribe(listener: (event: SocketEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(event: SocketEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  public connect(clientId?: string): void {
    if (clientId) this.clientId = clientId;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (this.clientId && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'identify', clientId: this.clientId });
      }
      return;
    }
    this.shouldReconnect = true;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        if (this.clientId) {
          this.sendNow({ type: 'identify', clientId: this.clientId });
        }
        while (this.pendingMessages.length > 0 && ws.readyState === WebSocket.OPEN) {
          const next = this.pendingMessages.shift();
          if (next) this.sendNow(next);
        }
        this.emit({ type: 'connected' });
      };

      ws.onmessage = (msgEvent) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(msgEvent.data));
        } catch {
          return;
        }
        const type = String(data.type || '');
        if (type === 'presence') {
          this.emit({
            type: 'presence',
            data: {
              onlineCount: Number(data.onlineCount ?? 1),
              rankedQueue: Number(data.rankedQueue ?? 0),
              multiplayerQueue: Number(data.multiplayerQueue ?? 0),
              activeRooms: Number(data.activeRooms ?? 0),
            },
          });
        } else if (type === 'queue_status') {
          this.emit({
            type: 'queue_status',
            mode: data.mode as MatchMode | undefined,
            status: data.status === 'searching' ? 'searching' : 'idle',
            position: Number(data.position ?? 0),
          });
        } else if (type === 'room_created') {
          this.emit({
            type: 'room_created',
            roomId: String(data.roomId),
            roomCode: String(data.roomCode),
          });
        } else if (type === 'match_found') {
          this.emit({
            type: 'match_found',
            roomId: String(data.roomId),
            yourSide: data.yourSide === 'p2' ? 'p2' : 'p1',
            opponentName: String(data.opponentName || 'Opponent'),
          });
        } else if (type === 'match_state') {
          this.emit({
            type: 'match_state',
            roomId: String(data.roomId),
            roomCode: data.roomCode ? String(data.roomCode) : undefined,
            yourSide: data.yourSide === 'p2' ? 'p2' : 'p1',
            state: data.state as GameState,
          });
        } else if (type === 'action_rejected') {
          this.emit({ type: 'action_rejected', error: String(data.error || 'Action rejected.') });
        } else if (type === 'error') {
          this.emit({ type: 'error', message: String(data.message || 'Server error.') });
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.emit({ type: 'disconnected' });
        if (this.shouldReconnect && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connect();
          }, 2200);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.emit({ type: 'disconnected' });
    }
  }

  public disconnect(): void {
    this.shouldReconnect = false;
    this.pendingMessages = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  private sendNow(payload: Record<string, unknown>): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(payload));
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendNow(payload);
      return;
    }
    if (this.pendingMessages.length < 20) {
      this.pendingMessages.push(payload);
    }
  }

  public joinQueue(params: {
    mode: 'ranked' | 'multiplayer';
    name: string;
    heroClass: HeroClassId;
    deckIds: string[];
    mmr: number;
  }): void {
    this.connect();
    this.send({ type: 'queue_join', ...params });
  }

  public leaveQueue(): void {
    this.send({ type: 'queue_leave' });
  }

  public createRoom(params: { name: string; heroClass: HeroClassId; deckIds: string[] }): void {
    this.connect();
    this.send({ type: 'create_room', ...params });
  }

  public joinRoom(params: { roomCode: string; name: string; heroClass: HeroClassId; deckIds: string[] }): void {
    this.connect();
    this.send({ type: 'join_room', ...params });
  }

  public sendGameAction(action: ClientGameAction): void {
    this.send({ type: 'game_action', action });
  }
}

export const multiplayer = new MultiplayerClient();
