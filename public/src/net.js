// Transporte entre navegadores, sem servidor próprio.
// Fala MQTT 3.1.1 (QoS 0) por WebSocket com vários brokers públicos ao mesmo tempo:
// basta um funcionar. Tudo é cifrado com AES-GCM; a chave nasce do código da sala,
// que vai depois do "#" no link e por isso nunca chega à Vercel nem aos brokers.
export const BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://public:public@public.cloud.shiftr.io", // porta 443: passa em redes corporativas; login público e documentado
];
const te = new TextEncoder(), td = new TextDecoder();

const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const str = s => { const b = te.encode(s); return concat([b.length >> 8, b.length & 255], b); };
export function packet(type, ...parts) {
  const body = concat(...parts), head = [type];
  let n = body.length;
  do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; head.push(d); } while (n);
  return concat(head, body);
}
/** Separa pacotes completos do buffer; devolve o que sobrou para a próxima leitura. */
export function parse(buf) {
  const packets = [];
  let at = 0;
  while (at + 2 <= buf.length) {
    let len = 0, mul = 1, p = at + 1, d;
    do { if (p >= buf.length) return { packets, rest: buf.subarray(at) }; d = buf[p++]; len += (d & 127) * mul; mul *= 128; } while (d & 128 && mul <= 2097152);
    if (p + len > buf.length) break;
    packets.push({ type: buf[at], body: buf.subarray(p, p + len) });
    at = p + len;
  }
  return { packets, rest: buf.subarray(at) };
}

export async function deriveRoom(code) {
  const base = await crypto.subtle.importKey("raw", te.encode(code), "PBKDF2", false, ["deriveBits"]);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: te.encode("e-se/sala/v1"), iterations: 150000 }, base, 512));
  const key = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]);
  const topic = "ese-jogo/v1/" + [...bits.slice(32, 48)].map(b => b.toString(16).padStart(2, "0")).join("");
  return { key, topic };
}

class Link {
  constructor(url, net) {
    const u = new URL(url);
    this.login = u.username ? [u.username, u.password] : [];
    u.username = u.password = "";
    this.url = u.href; this.net = net; this.tries = 0; this.ready = false; this.open(); }
  open() {
    if (this.net.closed) return;
    clearTimeout(this.timer);
    this.buf = new Uint8Array(0);
    this.rx = Date.now();
    let ws;
    try { ws = new WebSocket(this.url, "mqtt"); } catch { return this.retry(); }
    this.ws = ws;
    ws.binaryType = "arraybuffer";
    const id = "ese" + crypto.randomUUID().replace(/-/g, "").slice(0, 18);
    ws.onopen = () => ws.send(packet(0x10, str("MQTT"), [4, this.login.length ? 0xc2 : 2, 0, 40], str(id), ...this.login.map(str)));
    ws.onmessage = e => { if (ws === this.ws) this.data(new Uint8Array(e.data)); };
    ws.onclose = () => { if (ws === this.ws) this.retry(); };
    // conexão que não completa o aperto de mão não pode ficar pendurada
    this.guard = setTimeout(() => { if (!this.ready) this.recycle(); }, 9000);
  }
  data(chunk) {
    this.rx = Date.now();
    const { packets, rest } = parse(concat(this.buf, chunk));
    this.buf = rest;
    for (const { type, body } of packets) {
      const kind = type >> 4;
      if (kind === 2) {
        if (body[1] !== 0) return this.recycle();
        this.ws.send(packet(0x82, [0, 1], str(this.net.topic), [0]));
      } else if (kind === 9) {
        this.ready = true; this.tries = 0; clearTimeout(this.guard); this.net.changed();
      } else if (kind === 3) {
        const n = (body[0] << 8) | body[1];
        this.net.incoming(body.slice(2 + n + (type & 6 ? 2 : 0)));
      }
    }
  }
  send(pkt) { if (this.ready && this.ws.readyState === 1) this.ws.send(pkt); }
  check() {
    if (!this.ready) return;
    const idle = Date.now() - this.rx;
    if (idle > 24000) return this.recycle();
    if (idle > 10000) this.send(new Uint8Array([0xc0, 0]));
  }
  recycle() { const ws = this.ws; this.ws = null; try { ws?.close(); } catch {} this.retry(); }
  retry() {
    clearTimeout(this.guard); clearTimeout(this.timer);
    const was = this.ready; this.ready = false;
    if (was) this.net.changed();
    if (!this.net.closed) this.timer = setTimeout(() => this.open(), Math.min(15000, 600 * 2 ** this.tries++) + Math.random() * 400);
  }
}

export class Net {
  constructor({ topic, key, onmessage, onstatus = () => {}, brokers = BROKERS }) {
    Object.assign(this, { topic, key, onmessage, onstatus });
    this.seen = new Set();
    this.links = brokers.map(u => new Link(u, this));
  }
  get online() { return this.links.some(l => l.ready); }
  changed() { this.onstatus(this.online); }
  async send(msg) { this.flush(await this.seal(msg)); }
  flush(pkt) { for (const l of this.links) l.send(pkt); }
  /** Cifra sem enviar: ao fechar a página não há tempo para esperar a criptografia. */
  async seal(msg) {
    const id = crypto.getRandomValues(new Uint8Array(12)); // o IV também identifica a mensagem
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv: id }, this.key, te.encode(JSON.stringify(msg)));
    this.remember(id.join());
    return packet(0x30, str(this.topic), id, new Uint8Array(data));
  }
  remember(id) {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    if (this.seen.size > 1500) this.seen.delete(this.seen.values().next().value);
    return true;
  }
  async incoming(data) {
    if (data.length < 29 || data.length > 400000) return;
    const iv = data.slice(0, 12);
    if (!this.remember(iv.join())) return; // a mesma mensagem chega por vários brokers
    let msg;
    try { msg = JSON.parse(td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, this.key, data.slice(12)))); } catch { return; }
    if (msg && typeof msg === "object") this.onmessage(msg);
  }
  check() { for (const l of this.links) l.check(); }
  /** Ao voltar do segundo plano os sockets costumam estar mortos sem avisar. */
  wake() {
    for (const l of this.links) {
      if (!l.ready) { l.tries = 0; l.recycle(); continue; }
      const before = Date.now();
      l.send(new Uint8Array([0xc0, 0]));
      setTimeout(() => { if (l.ready && l.rx < before) l.recycle(); }, 2500);
    }
  }
  close() { this.closed = true; for (const l of this.links) { clearTimeout(l.timer); clearTimeout(l.guard); try { l.ws?.close(); } catch {} } }
}
