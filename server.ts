import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { ALL_CARDS_MAP, HEROES } from './src/shared/cards.ts';
import { getActiveWeeklyExpansion, getIsoWeekKey } from './src/shared/expansions.ts';
import {
  applyGameAction,
  createGameState,
  sanitizeStateForSide,
} from './src/shared/gameEngine.ts';
import type { ClientGameAction, GameState, HeroClassId, MatchMode } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface PlayerQueueEntry {
  socket: WebSocket;
  clientId: string;
  name: string;
  heroClass: HeroClassId;
  deckIds: string[];
  mode: MatchMode;
  mmr: number;
  joinedAt: number;
}

interface RoomSession {
  roomId: string;
  roomCode?: string;
  mode: MatchMode;
  state: GameState | null;
  sockets: { p1: WebSocket | null; p2: WebSocket | null };
  playerIds: { p1: string; p2: string | null };
  hostMeta?: { name: string; heroClass: HeroClassId; deckIds: string[] };
  turnTimer: ReturnType<typeof setTimeout> | null;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

const clients = new Map<WebSocket, { clientId: string; roomId: string | null; side: 'p1' | 'p2' | null }>();
const queues: Record<'ranked' | 'multiplayer', PlayerQueueEntry[]> = {
  ranked: [],
  multiplayer: [],
};
const rooms = new Map<string, RoomSession>();
const roomCodes = new Map<string, string>(); // code -> roomId

function sendJson(ws: WebSocket | null, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore closed socket write races
  }
}

function broadcastPresence(): void {
  const payload = {
    type: 'presence',
    onlineCount: clients.size,
    rankedQueue: queues.ranked.length,
    multiplayerQueue: queues.multiplayer.length,
    activeRooms: Array.from(rooms.values()).filter((r) => r.state?.status === 'active').length,
  };
  for (const ws of clients.keys()) {
    sendJson(ws, payload);
  }
}

function removeFromQueues(ws: WebSocket): void {
  queues.ranked = queues.ranked.filter((q) => q.socket !== ws);
  queues.multiplayer = queues.multiplayer.filter((q) => q.socket !== ws);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return roomCodes.has(code) ? generateRoomCode() : code;
}

function clearRoomTimer(room: RoomSession): void {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
}

function scheduleTurnTimeout(room: RoomSession): void {
  clearRoomTimer(room);
  if (!room.state || room.state.status !== 'active') return;
  const remaining = Math.max(1000, room.state.turnEndsAt - Date.now());
  room.turnTimer = setTimeout(() => {
    if (!room.state || room.state.status !== 'active') return;
    const result = applyGameAction(room.state, room.state.activeSide, { type: 'end_turn' });
    room.state = result.state;
    broadcastRoomState(room);
    scheduleTurnTimeout(room);
  }, remaining);
}

function broadcastRoomState(room: RoomSession): void {
  if (!room.state) return;
  if (room.sockets.p1) {
    sendJson(room.sockets.p1, {
      type: 'match_state',
      roomId: room.roomId,
      roomCode: room.roomCode,
      yourSide: 'p1',
      state: sanitizeStateForSide(room.state, 'p1'),
    });
  }
  if (room.sockets.p2) {
    sendJson(room.sockets.p2, {
      type: 'match_state',
      roomId: room.roomId,
      roomCode: room.roomCode,
      yourSide: 'p2',
      state: sanitizeStateForSide(room.state, 'p2'),
    });
  }
  if (room.state.status === 'finished') {
    clearRoomTimer(room);
    if (!room.cleanupTimer) {
      room.cleanupTimer = setTimeout(() => {
        if (room.roomCode) roomCodes.delete(room.roomCode);
        rooms.delete(room.roomId);
        broadcastPresence();
      }, 30000);
    }
    if (room.sockets.p1) {
      const m1 = clients.get(room.sockets.p1);
      if (m1 && m1.roomId === room.roomId) { m1.roomId = null; m1.side = null; }
    }
    if (room.sockets.p2) {
      const m2 = clients.get(room.sockets.p2);
      if (m2 && m2.roomId === room.roomId) { m2.roomId = null; m2.side = null; }
    }
  }
}

function cleanupWaitingPrivateRoom(ws: WebSocket): void {
  const meta = clients.get(ws);
  if (!meta?.roomId) return;
  const room = rooms.get(meta.roomId);
  if (room && room.state === null && room.sockets.p1 === ws) {
    if (room.roomCode) roomCodes.delete(room.roomCode);
    rooms.delete(room.roomId);
    meta.roomId = null;
    meta.side = null;
  }
}

function sanitizeDeck(heroClass: HeroClassId, deckIds: unknown): string[] {
  if (!Array.isArray(deckIds) || deckIds.length < 10 || deckIds.length > 20) {
    return [...HEROES[heroClass].starterDeckIds];
  }
  const counts = new Map<string, number>();
  const valid: string[] = [];
  for (const raw of deckIds) {
    if (typeof raw !== 'string') continue;
    const def = ALL_CARDS_MAP[raw];
    if (!def || def.id === 'noir_drone' || def.id === 'brass_squire') continue;
    if (def.cardClass !== 'neutral' && def.cardClass !== heroClass) continue;
    const maxCopies = def.rarity === 'legendary' ? 1 : 2;
    const current = counts.get(def.id) ?? 0;
    if (current >= maxCopies) continue;
    counts.set(def.id, current + 1);
    valid.push(def.id);
  }
  if (valid.length < 10 || valid.length > 20) {
    return [...HEROES[heroClass].starterDeckIds];
  }
  return valid;
}

function sanitizeHero(hero: unknown): HeroClassId {
  if (hero === 'stardust' || hero === 'fantomah' || hero === 'black_terror' || hero === 'miss_fury') {
    return hero;
  }
  return 'stardust';
}

function tryMatchmaking(mode: 'ranked' | 'multiplayer'): void {
  const queue = queues[mode];
  while (queue.length >= 2) {
    const p1 = queue.shift()!;
    const p2 = queue.shift()!;
    if (p1.socket.readyState !== WebSocket.OPEN) {
      queue.unshift(p2);
      continue;
    }
    if (p2.socket.readyState !== WebSocket.OPEN) {
      queue.unshift(p1);
      continue;
    }
    const roomId = `room_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const gameState = createGameState({
      roomId,
      mode,
      p1: { id: p1.clientId, name: p1.name, heroClass: p1.heroClass, deckIds: p1.deckIds },
      p2: { id: p2.clientId, name: p2.name, heroClass: p2.heroClass, deckIds: p2.deckIds },
    });
    const room: RoomSession = {
      roomId,
      mode,
      state: gameState,
      sockets: { p1: p1.socket, p2: p2.socket },
      playerIds: { p1: p1.clientId, p2: p2.clientId },
      turnTimer: null,
      cleanupTimer: null,
    };
    rooms.set(roomId, room);

    const c1 = clients.get(p1.socket);
    const c2 = clients.get(p2.socket);
    if (c1) { c1.roomId = roomId; c1.side = 'p1'; }
    if (c2) { c2.roomId = roomId; c2.side = 'p2'; }

    sendJson(p1.socket, { type: 'match_found', roomId, yourSide: 'p1', opponentName: p2.name });
    sendJson(p2.socket, { type: 'match_found', roomId, yourSide: 'p2', opponentName: p1.name });
    broadcastRoomState(room);
    scheduleTurnTimeout(room);
  }
  broadcastPresence();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/status', (_req, res) => {
    const activeExpansion = getActiveWeeklyExpansion();
    res.json({
      onlineCount: clients.size,
      rankedQueue: queues.ranked.length,
      multiplayerQueue: queues.multiplayer.length,
      activeRooms: Array.from(rooms.values()).filter((r) => r.state?.status === 'active').length,
      weeklyKey: getIsoWeekKey(),
      activeExpansion,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

  wss.on('connection', (ws: WebSocket) => {
    const clientId = `c_${Math.random().toString(36).slice(2, 10)}`;
    clients.set(ws, { clientId, roomId: null, side: null });
    sendJson(ws, { type: 'welcome', clientId });
    broadcastPresence();

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const meta = clients.get(ws);
      if (!meta) return;

      const type = String(msg.type || '');

      if (type === 'identify' && typeof msg.clientId === 'string' && msg.clientId.length <= 128) {
        meta.clientId = msg.clientId;
        // Attempt reconnect ONLY if that player's seat is currently disconnected
        for (const room of rooms.values()) {
          if (room.state?.status === 'active') {
            if (room.playerIds.p1 === meta.clientId && (!room.sockets.p1 || room.sockets.p1.readyState !== WebSocket.OPEN)) {
              room.sockets.p1 = ws;
              meta.roomId = room.roomId;
              meta.side = 'p1';
              broadcastRoomState(room);
              return;
            }
            if (room.playerIds.p2 === meta.clientId && (!room.sockets.p2 || room.sockets.p2.readyState !== WebSocket.OPEN)) {
              room.sockets.p2 = ws;
              meta.roomId = room.roomId;
              meta.side = 'p2';
              broadcastRoomState(room);
              return;
            }
          }
        }
        return;
      }

      if (type === 'queue_join') {
        removeFromQueues(ws);
        cleanupWaitingPrivateRoom(ws);
        const mode: 'ranked' | 'multiplayer' = msg.mode === 'ranked' ? 'ranked' : 'multiplayer';
        const heroClass = sanitizeHero(msg.heroClass);
        const deckIds = sanitizeDeck(heroClass, msg.deckIds);
        const name = String(msg.name || 'Pilot').slice(0, 32);
        const mmr = Number.isFinite(Number(msg.mmr)) ? Number(msg.mmr) : 1000;
        queues[mode].push({
          socket: ws,
          clientId: meta.clientId,
          name,
          heroClass,
          deckIds,
          mode,
          mmr,
          joinedAt: Date.now(),
        });
        sendJson(ws, { type: 'queue_status', mode, status: 'searching', position: queues[mode].length });
        tryMatchmaking(mode);
        return;
      }

      if (type === 'queue_leave') {
        removeFromQueues(ws);
        sendJson(ws, { type: 'queue_status', status: 'idle' });
        broadcastPresence();
        return;
      }

      if (type === 'create_room') {
        removeFromQueues(ws);
        cleanupWaitingPrivateRoom(ws);
        const heroClass = sanitizeHero(msg.heroClass);
        const deckIds = sanitizeDeck(heroClass, msg.deckIds);
        const name = String(msg.name || 'Host').slice(0, 32);
        const roomId = `priv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const roomCode = generateRoomCode();
        const room: RoomSession = {
          roomId,
          roomCode,
          mode: 'multiplayer',
          state: null,
          sockets: { p1: ws, p2: null },
          playerIds: { p1: meta.clientId, p2: null },
          hostMeta: { name, heroClass, deckIds },
          turnTimer: null,
          cleanupTimer: null,
        };
        rooms.set(roomId, room);
        roomCodes.set(roomCode, roomId);
        meta.roomId = roomId;
        meta.side = 'p1';
        sendJson(ws, { type: 'room_created', roomId, roomCode });
        broadcastPresence();
        return;
      }

      if (type === 'join_room') {
        removeFromQueues(ws);
        cleanupWaitingPrivateRoom(ws);
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const roomId = roomCodes.get(code);
        const room = roomId ? rooms.get(roomId) : undefined;
        if (!room || room.state !== null || !room.hostMeta) {
          sendJson(ws, { type: 'error', message: 'Room code not found or already in progress.' });
          return;
        }
        if (room.sockets.p1 === ws || room.playerIds.p1 === meta.clientId) {
          sendJson(ws, { type: 'error', message: 'You cannot join your own room.' });
          return;
        }
        const heroClass = sanitizeHero(msg.heroClass);
        const deckIds = sanitizeDeck(heroClass, msg.deckIds);
        const name = String(msg.name || 'Challenger').slice(0, 32);

        room.sockets.p2 = ws;
        room.playerIds.p2 = meta.clientId;
        meta.roomId = room.roomId;
        meta.side = 'p2';

        room.state = createGameState({
          roomId: room.roomId,
          mode: 'multiplayer',
          p1: {
            id: room.playerIds.p1,
            name: room.hostMeta.name,
            heroClass: room.hostMeta.heroClass,
            deckIds: room.hostMeta.deckIds,
          },
          p2: {
            id: meta.clientId,
            name,
            heroClass,
            deckIds,
          },
        });

        sendJson(room.sockets.p1, { type: 'match_found', roomId: room.roomId, yourSide: 'p1', opponentName: name });
        sendJson(room.sockets.p2, { type: 'match_found', roomId: room.roomId, yourSide: 'p2', opponentName: room.hostMeta.name });
        broadcastRoomState(room);
        scheduleTurnTimeout(room);
        broadcastPresence();
        return;
      }

      if (type === 'game_action' && meta.roomId && meta.side) {
        const room = rooms.get(meta.roomId);
        if (!room || !room.state) return;
        const action = msg.action as ClientGameAction;
        if (!action || typeof action.type !== 'string') return;
        const result = applyGameAction(room.state, meta.side, action);
        if (!result.ok) {
          sendJson(ws, { type: 'action_rejected', error: result.error });
          return;
        }
        room.state = result.state;
        broadcastRoomState(room);
        if (action.type === 'end_turn' && room.state.status === 'active') {
          scheduleTurnTimeout(room);
        }
        return;
      }
    });

    ws.on('close', () => {
      removeFromQueues(ws);
      const meta = clients.get(ws);
      if (meta?.roomId) {
        const room = rooms.get(meta.roomId);
        if (room) {
          if (room.state === null && room.roomCode) {
            roomCodes.delete(room.roomCode);
            rooms.delete(room.roomId);
          } else if (room.state?.status === 'active' && meta.side) {
            if (room.sockets[meta.side] === ws) {
              room.sockets[meta.side] = null;
            }
          }
        }
      }
      clients.delete(ws);
      broadcastPresence();
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Iron Cape server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
