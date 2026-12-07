// Cloudflare Worker: wss://<worker>/parties/room/<CODE> -> one Durable Object per room code.
import { routePartykitRequest, Server } from 'partyserver';
import { Game } from './room.js';
import { explain } from './tutor.js';

// ponytail: no hibernation, the game lives in memory while anyone is connected.
// Ceiling: a room is billed for wall time while sockets are open (~170 games/day on the free plan).
export class Room extends Server {
  onStart() {
    this.game = new Game({
      send: (id, m) => this.getConnection(id)?.send(JSON.stringify(m)),
      broadcast: m => this.broadcast(JSON.stringify(m)),
    });
  }
  onMessage(conn, raw) {
    if (typeof raw !== 'string' || raw.length > 2000) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m && typeof m.t === 'string') this.game.message(conn.id, m);
  }
  onClose(conn) { this.game.close(conn.id); }
  onError(conn) { this.game.close(conn.id); }
}

export default {
  async fetch(req, env) {
    const origins = env.ORIGINS.split(',');
    if (new URL(req.url).pathname === '/ilmu/explain') {
      const origin = req.headers.get('Origin');
      if (!origins.includes(origin)) return new Response('Forbidden origin', { status: 403 });
      const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      if (req.method !== 'POST') return new Response('POST only', { status: 405, headers: cors });
      return explain(req, env, cors);
    }
    return (await routePartykitRequest(req, env, {
      onBeforeConnect: r => {
        if (!origins.includes(r.headers.get('Origin'))) return new Response('Forbidden origin', { status: 403 });
        if (!/\/parties\/room\/[A-Z]{4}$/.test(new URL(r.url).pathname)) return new Response('Bad room code', { status: 400 });
      },
    })) || new Response('MauStudy party server', { status: 404 });
  },
};
