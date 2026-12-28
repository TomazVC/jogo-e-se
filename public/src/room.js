// Regras da sala. Não conhece tela nem rede: recebe mensagens, devolve mensagens.
//
// Um navegador é o COORDENADOR: só ele muda o estado e o publica. Se ele some, outro
// participante assume com um "term" maior; estados de term menor são ignorados.
// O LÍDER (quem criou a sala) é quem configura e começa; pode não ser o coordenador.
import { QUESTIONS, byId, CATEGORIES } from "./questions.js";

export const EMOJIS = ["❤️", "😂", "🤯", "👏", "😱", "🤨"];
export const MAX_PLAYERS = 12;
export const MAX_ANSWER = 280;
export const DEFAULTS = { count: 5, answer: 45, read: 25, cats: [1, 2, 3, 4, 5, 6], twist: false, early: true };
const HELLO = 3000, BEAT = 2000, DROP = 13000, COORD_LOST = 9000, GAP = 5000, GRACE = 1500, READY = 4000;

const int = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
export function cleanSettings(s = {}) {
  const cats = CATEGORIES.map(c => c.id).filter(id => Array.isArray(s.cats) && s.cats.includes(id));
  return {
    count: +s.count === 0 ? 0 : int(s.count, 5, 10, DEFAULTS.count), // 0 = sorteia de 5 a 10
    answer: int(s.answer, 10, 180, DEFAULTS.answer),
    read: int(s.read, 5, 120, DEFAULTS.read),
    cats: cats.length ? cats : [...DEFAULTS.cats],
    twist: !!s.twist, early: s.early !== false,
  };
}
export const cleanName = n => String(n ?? "").replace(/\s+/g, " ").trim().slice(0, 18);
const cleanAnswer = t => String(t ?? "").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_ANSWER);
export function shuffle(list, rnd = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Sorteia perguntas sem repetir as já usadas na sala enquanto houver inéditas. */
export function pickQuestions(settings, used, rnd = Math.random) {
  const n = settings.count || 5 + Math.floor(rnd() * 6);
  const pool = QUESTIONS.filter(q => settings.cats.includes(q.cat)).map(q => q.id);
  const seen = new Set(used);
  return [...shuffle(pool.filter(id => !seen.has(id)), rnd), ...shuffle(pool.filter(id => seen.has(id)), rnd)].slice(0, n);
}
/** Placar da partida: total de reações recebidas e a resposta mais reagida. */
export function summarize(past) {
  const total = {}, cards = [];
  past.forEach((r, i) => {
    for (const [id, text] of Object.entries(r.answers)) {
      const counts = countReactions(r, id), sum = counts.reduce((a, b) => a + b, 0);
      total[id] = (total[id] || 0) + sum;
      cards.push({ id, text, q: r.q, i, counts, sum });
    }
  });
  const best = cards.filter(c => c.sum).sort((a, b) => b.sum - a.sum)[0] || null;
  const fun = cards.filter(c => c.counts[1] && c !== best).sort((a, b) => b.counts[1] - a.counts[1])[0] || null;
  return { total, best, fun, ranking: Object.entries(total).sort((a, b) => b[1] - a[1]) };
}
export function countReactions(round, target) {
  const out = EMOJIS.map(() => 0);
  for (const [from, map] of Object.entries(round.reactions || {})) if (from !== target) for (const e of map[target] || []) out[e]++;
  return out;
}
const newRound = q => ({ q, answered: {}, answers: {}, reactions: {}, ready: [] });

export class Room {
  constructor({ id, inst, born, profile, send, now = Date.now, onchange = () => {}, onconflict = () => {}, creator = false, saved = null, rnd = Math.random }) {
    Object.assign(this, { id, inst, born, profile, send, now, onchange, onconflict, creator, saved, rnd });
    this.state = null; this.leading = false; this.seen = {}; this.online = false;
    this.deadline = 0; this.answers = {}; this.mine = null; this.last = this.now();
    this.hold = 0; this.lastHello = 0; this.lastBeat = 0; this.coordSeen = this.now(); this.gone = false;
    if (creator && !saved) this.found(1);
  }

  // ---------- consultas para a interface ----------
  get joined() { return !!this.state?.players.includes(this.id); }
  get leader() { const s = this.state; return s && (s.players.includes(s.owner) ? s.owner : s.coord); }
  get isLeader() { return this.leader === this.id; }
  get remaining() { return Math.max(0, this.deadline - this.now()); }
  get roundKey() { const s = this.state; return s ? `${s.game}:${s.idx}` : ""; }
  /** Minhas escolhas nesta rodada, já valendo na tela antes da confirmação. */
  get my() {
    if (this.mine?.key !== this.roundKey) this.mine = { key: this.roundKey, text: "", done: false, v: 0, react: null, ready: false };
    return this.mine;
  }
  get myReactions() { return this.my.react ?? this.state?.cur?.reactions[this.id] ?? {}; }

  // ---------- ações da interface ----------
  answer(text, done = true) {
    if (this.state?.phase !== "answer") return;
    const m = this.my; m.text = cleanAnswer(text); m.done = done && !!m.text; m.v = Math.max(m.v + 1, this.now());
    this.pushMine(true);
  }
  react(target, emoji) {
    if (this.state?.phase !== "reveal" || target === this.id) return;
    const map = { ...this.myReactions }, list = map[target] || [];
    map[target] = list.includes(emoji) ? list.filter(e => e !== emoji) : [...list, emoji];
    this.my.react = map; this.pushMine(true); this.onchange();
  }
  ready() { this.my.ready = true; this.pushMine(true); this.onchange(); }
  command(a, data = {}) { this.act({ a, ...data, at: `${this.roundKey}:${this.state?.phase}` }); }
  act(body) {
    if (this.leading) this.handle(this.id, body);
    else this.post("act", { b: body });
  }
  /** Reenvia o que o coordenador ainda não confirmou (as mensagens podem se perder). */
  pushMine(force) {
    const s = this.state, m = this.mine;
    if (!s?.cur || m?.key !== this.roundKey || !this.joined) return;
    if (!force && this.now() - (this.lastPush || 0) < 1500) return;
    this.lastPush = this.now();
    if (s.phase === "answer" && m.v && s.cur.answered[this.id]?.v !== m.v) this.act({ a: "answer", key: m.key, text: m.text, done: m.done, v: m.v });
    if (s.phase === "reveal") {
      if (m.react && JSON.stringify(s.cur.reactions[this.id] || {}) !== JSON.stringify(m.react)) this.act({ a: "react", key: m.key, map: m.react });
      if (m.ready && !s.cur.ready.includes(this.id)) this.act({ a: "ready", key: m.key });
    }
  }
  setProfile(p) { this.profile = p; this.hello(); }
  setOnline(on) {
    if (on && !this.online) { this.coordSeen = this.now(); if (this.leading && this.lostAt) this.hold = this.now() + 2500; this.hello(); }
    if (!on) this.lostAt = this.now();
    this.online = on; this.onchange();
  }
  leave() { this.post("bye"); }

  // ---------- mensagens ----------
  post(k, extra = {}) { this.send({ k, f: this.id, i: this.inst, ...extra }); }
  hello() {
    this.lastHello = this.now();
    const s = this.state;
    this.post("hello", { b: this.born, n: this.profile.name, av: this.profile.avatar, t: s?.term ?? -1, c: s?.coord, r: s?.rev ?? -1, p: s ? s.past.length : -1 });
    if (this.leading) this.touch(this.id, this.profile);
  }
  receive(m) {
    if (typeof m.f !== "string" || m.f.length > 40) return;
    if (m.f === this.id) { if (m.i !== this.inst && m.k === "hello" && m.b < this.born) this.onconflict(); return; }
    const now = this.now();
    if (m.k === "bye") {
      if (this.seen[m.f]?.inst !== m.i) return;
      delete this.seen[m.f];
      if (this.leading) this.drop(m.f);
      else if (m.f === this.state?.coord) this.gone = true;
      return;
    }
    this.seen[m.f] = { at: now, inst: m.i };
    if (m.k === "hello") {
      if (!this.leading) return;
      this.touch(m.f, { name: m.n, avatar: m.av });
      const s = this.state;
      if (m.t > s.term) return;
      if (m.t !== s.term || m.c !== s.coord || m.r < s.rev || m.p !== s.past.length) this.publish(m.t !== s.term || m.c !== s.coord || m.p !== s.past.length);
    } else if (m.k === "act") {
      if (this.leading && now >= this.hold && this.state.players.includes(m.f)) this.handle(m.f, m.b || {});
    } else if (m.k === "beat" || m.k === "state") {
      const s = m.k === "state" ? m.s : m, cur = this.state;
      if (!s || typeof s.term !== "number" || s.coord !== m.f) return;
      const cmp = !cur ? 1 : s.term - cur.term || (s.coord === cur.coord ? 0 : s.coord < cur.coord ? 1 : -1);
      if (cmp < 0) { if (this.leading) this.publish(true); return; }
      if (cmp === 0) { this.coordSeen = now; this.gone = false; }
      if (m.k === "beat") { if ((cmp > 0 || s.rev > cur.rev) && now - this.lastHello > 400) this.hello(); return; }
      if (cmp === 0 && s.rev < cur.rev) return;
      this.adopt(s, m.p, m.rem);
    }
  }
  adopt(s, past, rem) {
    const cur = this.state, was = this.timerKey();
    s.past = past || (cur && cur.game === s.game ? cur.past : []);
    this.leading = false; this.state = s; this.coordSeen = this.now(); this.gone = false; this.saved = null;
    const at = this.now() + (rem || 0);
    this.deadline = this.timerKey() === was ? Math.min(this.deadline, at) : at;
    if (!this.joined) this.hello();
    this.pushMine(); this.onchange();
  }
  timerKey() { const s = this.state; return s ? `${s.term}.${s.game}.${s.idx}.${s.phase}.${s.ext}` : ""; }

  // ---------- papel de coordenador ----------
  found(term) {
    this.state = { term, coord: this.id, rev: 1, owner: this.id, game: 0, phase: "lobby", ext: 0, idx: 0, settings: cleanSettings(this.settings), players: [], roster: {}, qs: [], cur: null, past: [], used: [] };
    this.lead();
  }
  lead() { this.leading = true; this.gone = false; this.hold = 0; this.touch(this.id, this.profile); this.publish(true); this.onchange(); }
  takeover(base = this.state) {
    const old = base.coord, s = this.state = base;
    s.term++; s.coord = this.id; s.rev++; s.ext++;
    this.answers = {};
    if (s.phase === "answer") { s.cur.answered = {}; this.deadline = Math.max(this.deadline, this.now() + 6000); }
    if (s.phase === "reveal") this.deadline = Math.max(this.deadline, this.now() + 3000);
    if (old !== this.id && this.now() - (this.seen[old]?.at ?? 0) > 5000) s.players = s.players.filter(p => p !== old);
    this.lead();
  }
  publish(full) {
    this.full ||= !!full;
    if (this.queued) return;
    this.queued = true;
    // agrupa mudanças do mesmo instante numa mensagem só
    queueMicrotask(() => {
      this.queued = false;
      const f = this.full; this.full = false;
      if (!this.leading) return;
      const { past, ...s } = this.state;
      this.lastBeat = this.now();
      this.post("state", { s, rem: this.remaining, ...(f ? { p: past } : {}) });
    });
  }
  commit(full) { this.state.rev++; this.publish(full); this.onchange(); }
  touch(id, p) {
    const s = this.state, prev = s.roster[id], name = cleanName(p.name) || "Sem nome", avatar = int(p.avatar, 0, 31, 0);
    if (id !== this.id && !s.players.includes(id) && s.players.length >= MAX_PLAYERS) return;
    if (prev?.name === name && prev.avatar === avatar && s.players.includes(id)) return;
    s.roster = { ...s.roster, [id]: { name, avatar } };
    if (!s.players.includes(id)) s.players = [...s.players, id];
    this.commit();
  }
  drop(id) {
    const s = this.state;
    if (!s.players.includes(id)) return;
    s.players = s.players.filter(p => p !== id);
    this.commit(); this.checkAll();
  }
  handle(from, b) {
    const s = this.state, boss = from === this.leader, live = b.key === this.roundKey;
    if (b.a === "answer" && live && s.phase === "answer") {
      if ((s.cur.answered[from]?.v ?? -1) >= b.v || typeof b.v !== "number") return;
      this.answers[from] = cleanAnswer(b.text);
      s.cur.answered = { ...s.cur.answered, [from]: { v: b.v, done: !!b.done && !!this.answers[from] } };
      this.commit(); this.checkAll();
    } else if (b.a === "react" && live && s.phase === "reveal") {
      const map = {};
      for (const to of Object.keys(s.cur.answers)) {
        const list = b.map?.[to];
        if (to !== from && Array.isArray(list) && list.length) map[to] = [...new Set(list)].filter(e => Number.isInteger(e) && e >= 0 && e < EMOJIS.length);
        else if (to !== from && Array.isArray(list)) map[to] = [];
      }
      // mesma ordem de chaves de quem enviou, para a comparação de confirmação bater
      const ordered = Object.fromEntries(Object.keys(b.map || {}).filter(k => map[k]).map(k => [k, map[k]]));
      s.cur.reactions = { ...s.cur.reactions, [from]: ordered };
      this.commit();
    } else if (b.a === "ready" && live && s.phase === "reveal") {
      if (!s.cur.ready.includes(from)) { s.cur.ready = [...s.cur.ready, from]; this.commit(); this.checkAll(); }
    } else if (boss) {
      if (b.a === "set" && (s.phase === "lobby" || s.phase === "final")) { s.settings = cleanSettings(b.s); this.commit(); return; }
      if (b.at !== `${this.roundKey}:${s.phase}`) return; // clique atrasado de outra etapa
      if (b.a === "start" && (s.phase === "lobby" || s.phase === "final")) this.start();
      else if (b.a === "lobby" && s.phase === "final") this.go("lobby", 0);
      else if (b.a === "skip" && s.phase === "answer") this.reveal();
      else if (b.a === "skip" && s.phase === "reveal") this.next();
      else if (b.a === "more" && (s.phase === "reveal" || s.phase === "answer")) {
        s.ext++; this.deadline = Math.max(this.deadline, this.now()) + 15000; this.commit();
      }
    }
  }
  go(phase, ms, full = true) { const s = this.state; s.phase = phase; s.ext = 0; this.deadline = this.now() + ms; this.commit(full); }
  start() {
    const s = this.state;
    s.qs = pickQuestions(s.settings, s.used, this.rnd);
    s.used = [...s.used.filter(q => !s.qs.includes(q)), ...s.qs].slice(-80);
    s.game++; s.term += 10; s.idx = 0; s.past = []; s.cur = newRound(s.qs[0]); this.answers = {};
    this.go("ready", READY);
  }
  checkAll() {
    const s = this.state;
    if (!s.players.length) return;
    if (s.phase === "answer" && s.settings.early && s.players.every(p => s.cur.answered[p]?.done)) this.reveal();
    else if (s.phase === "reveal" && s.players.every(p => s.cur.ready.includes(p))) this.next();
  }
  reveal() {
    const s = this.state;
    s.cur.answers = Object.fromEntries(shuffle(Object.entries(this.answers).filter(([, t]) => t), this.rnd));
    this.go("reveal", s.settings.read * 1000);
  }
  next() {
    const s = this.state, { q, answers, reactions } = s.cur;
    s.past = [...s.past, { q, answers, reactions }];
    this.answers = {};
    if (s.idx + 1 >= s.qs.length) return this.go("final", 0);
    s.idx++; s.cur = newRound(s.qs[s.idx]);
    this.go("answer", s.settings.answer * 1000);
  }

  // ---------- relógio (chamado ~4x por segundo) ----------
  tick() {
    const now = this.now(), gap = now - this.last;
    this.last = now;
    if (gap > GAP) { // o aparelho dormiu: escuta a sala antes de voltar a mandar
      this.hold = now + 3000; this.coordSeen = now;
      for (const p of Object.values(this.seen)) p.at = now;
      this.hello();
    }
    if (!this.online) { this.coordSeen = now; for (const p of Object.values(this.seen)) p.at = now; }
    if (now - this.lastHello > HELLO) this.hello();
    this.pushMine();
    if (this.leading) { if (now >= this.hold) this.duty(now); return; }
    if (!this.online) return;
    const silent = now - this.coordSeen;
    if (!this.state) {
      if (this.saved && silent > 3500) { const s = this.saved; this.saved = null; this.deadline = now + (s.rem || 0); s.players = []; delete s.rem; this.takeover(s); }
      else if (silent > 7000 + (this.wait ??= this.rnd() * 2000)) this.found(0);
      return;
    }
    const line = this.state.players.filter(p => p !== this.state.coord && (p === this.id || now - (this.seen[p]?.at ?? 0) < 8000));
    const rank = line.includes(this.id) ? line.indexOf(this.id) : line.length + 1;
    if (silent > (this.gone ? 600 + rank * 1500 : COORD_LOST + rank * 2000)) this.takeover();
  }
  duty(now) {
    const s = this.state;
    for (const p of s.players) if (p !== this.id && now - (this.seen[p]?.at ?? (this.seen[p] = { at: now }).at) > DROP) this.drop(p);
    if (s.phase === "ready" && now >= this.deadline) this.go("answer", s.settings.answer * 1000);
    else if (s.phase === "answer" && now >= this.deadline + GRACE) this.reveal(); // folga para o envio automático
    else if (s.phase === "reveal" && now >= this.deadline) this.next();
    if (now - this.lastBeat > BEAT) { this.lastBeat = now; this.post("beat", { term: s.term, coord: s.coord, rev: s.rev }); }
  }
  snapshot() { return this.state && { ...this.state, rem: this.remaining }; }
}
