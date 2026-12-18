/**
 * Message transport for online rooms.
 *
 * - SupabaseTransport: Supabase Realtime "broadcast" for messages and "presence" for who's in the room.
 *   No database tables are used, so a Supabase project needs no setup beyond its URL and publishable key.
 * - LocalTransport: BroadcastChannel between tabs of the same browser. Used for development and testing
 *   (open the site with ?net=local in several tabs).
 */

export interface PeerInfo {
  id: string;
  name: string;
  joinedAt: number;
}

export interface Transport {
  send(msg: unknown): void;
  onMessage(cb: (msg: unknown) => void): void;
  onPeers(cb: (peers: PeerInfo[]) => void): void;
  close(): void;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export function netMode(): 'supabase' | 'local' | 'none' {
  const forced = new URLSearchParams(window.location.search).get('net');
  if (forced === 'local') return 'local';
  if (SUPABASE_URL && SUPABASE_KEY) return 'supabase';
  return 'none';
}

export async function connect(code: string, me: PeerInfo): Promise<Transport> {
  const mode = netMode();
  if (mode === 'local') return new LocalTransport(code, me);
  if (mode === 'supabase') return connectSupabase(code, me);
  throw new Error('Online play is not configured on this site yet.');
}

// ------------------------------------------------------------------ Supabase

async function connectSupabase(code: string, me: PeerInfo): Promise<Transport> {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(SUPABASE_URL!, SUPABASE_KEY!, {
    auth: { persistSession: false },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  const channel = client.channel(`nation-roulette:${code}`, {
    config: { broadcast: { self: false }, presence: { key: me.id } },
  });

  let msgCb: (m: unknown) => void = () => {};
  let peersCb: (p: PeerInfo[]) => void = () => {};

  channel.on('broadcast', { event: 'm' }, ({ payload }) => msgCb(payload));
  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState<PeerInfo>();
    const peers = Object.values(state)
      .map(list => list[0])
      .filter(Boolean)
      .map(p => ({ id: p.id, name: p.name, joinedAt: p.joinedAt }));
    peersCb(peers);
  });

  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('Timed out connecting to the room.')), 12000);
    channel.subscribe(async status => {
      if (status === 'SUBSCRIBED') {
        await channel.track(me);
        window.clearTimeout(timer);
        resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        window.clearTimeout(timer);
        reject(new Error(`Could not join the room (${status}).`));
      }
    });
  });

  return {
    send: msg => { void channel.send({ type: 'broadcast', event: 'm', payload: msg }); },
    onMessage: cb => { msgCb = cb; },
    onPeers: cb => { peersCb = cb; },
    close: () => { void channel.untrack(); void client.removeChannel(channel); },
  };
}

// ------------------------------------------------------------------ Local (BroadcastChannel)

type LocalFrame = { k: '__hb'; peer: PeerInfo } | { k: '__bye'; id: string } | { k: '__msg'; msg: unknown };

class LocalTransport implements Transport {
  private ch: BroadcastChannel;
  private seen = new Map<string, { peer: PeerInfo; at: number }>();
  private msgCb: (m: unknown) => void = () => {};
  private peersCb: (p: PeerInfo[]) => void = () => {};
  private timer: number;
  private lastKey = '';

  constructor(code: string, private me: PeerInfo) {
    this.ch = new BroadcastChannel(`nation-roulette-${code}`);
    this.ch.onmessage = e => this.handle(e.data as LocalFrame);
    this.seen.set(me.id, { peer: me, at: Date.now() });
    this.timer = window.setInterval(() => this.beat(), 700);
    this.beat();
    window.addEventListener('beforeunload', this.bye);
  }

  private bye = () => this.ch.postMessage({ k: '__bye', id: this.me.id } satisfies LocalFrame);

  private beat() {
    this.ch.postMessage({ k: '__hb', peer: this.me } satisfies LocalFrame);
    const now = Date.now();
    this.seen.set(this.me.id, { peer: this.me, at: now });
    for (const [id, v] of this.seen) if (now - v.at > 2600) this.seen.delete(id);
    this.emitPeers();
  }

  private emitPeers() {
    const peers = [...this.seen.values()].map(v => v.peer);
    const key = peers.map(p => p.id).sort().join(',');
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.peersCb(peers);
    }
  }

  private handle(f: LocalFrame) {
    if (f.k === '__hb') {
      const isNew = !this.seen.has(f.peer.id);
      this.seen.set(f.peer.id, { peer: f.peer, at: Date.now() });
      if (isNew) this.emitPeers();
    } else if (f.k === '__bye') {
      this.seen.delete(f.id);
      this.emitPeers();
    } else {
      this.msgCb(f.msg);
    }
  }

  send(msg: unknown) { this.ch.postMessage({ k: '__msg', msg } satisfies LocalFrame); }
  onMessage(cb: (m: unknown) => void) { this.msgCb = cb; }
  onPeers(cb: (p: PeerInfo[]) => void) { this.peersCb = cb; this.lastKey = ''; this.emitPeers(); }
  close() {
    window.clearInterval(this.timer);
    window.removeEventListener('beforeunload', this.bye);
    this.bye();
    this.ch.close();
  }
}
