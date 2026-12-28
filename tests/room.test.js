import test from "node:test";
import assert from "node:assert/strict";
import { Room, cleanSettings, pickQuestions, summarize, MAX_PLAYERS } from "../public/src/room.js";
import { QUESTIONS } from "../public/src/questions.js";
import { packet, parse } from "../public/src/net.js";

// Rede de mentira com relógio próprio: horas de jogo rodam em milissegundos.
function world({ loss = 0 } = {}) {
  let t = 1e6, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const w = {
    peers: [], sent: [], loss, asleep: new Set(),
    add(id, opt = {}) {
      const r = new Room({ id, inst: id + "-" + t, born: t, profile: { name: id, avatar: 1 }, now: () => t, rnd, ...opt,
        send: m => { const c = JSON.stringify(m); w.sent.push(m); queueMicrotask(() => w.peers.forEach(p => { if (p !== r && !w.asleep.has(p) && rnd() >= w.loss) p.receive(JSON.parse(c)); })); } });
      w.peers.push(r); r.setOnline(true); return r;
    },
    kill(r, bye) { if (bye) r.leave(); w.peers = w.peers.filter(p => p !== r); },
    async run(ms) { for (let i = 0; i < ms; i += 250) { t += 250; for (const p of [...w.peers]) if (!w.asleep.has(p)) p.tick(); for (let k = 0; k < 12; k++) await null; } },
    async until(fn, max = 60000) { for (let i = 0; i < max; i += 250) { if (fn()) return; await w.run(250); } assert.fail("condição não atingida: " + fn); },
  };
  return w;
}
const phase = (w, p) => () => w.peers.every(r => r.state?.phase === p);

test("partida completa, reações, placar e nova partida sem repetir perguntas", async () => {
  const w = world(), a = w.add("ana", { creator: true }), b = w.add("bia"), c = w.add("caio");
  await w.until(() => w.peers.every(p => p.state?.players.length === 3));
  assert.ok(a.isLeader && !b.isLeader);
  b.command("start"); await w.run(1000);
  assert.equal(a.state.phase, "lobby", "quem não é líder não começa");
  a.command("set", { s: { ...a.state.settings, count: 6, answer: 20, read: 10 } });
  a.command("start");
  for (let i = 0; i < 6; i++) {
    await w.until(() => w.peers.every(p => p.state.phase === "answer" && p.state.idx === i));
    a.answer("resposta A" + i); b.answer("rascunho"); b.answer("resposta B" + i);
    await w.run(500);
    assert.equal(JSON.stringify(c.state.cur).includes("resposta"), false, "respostas não vazam antes da hora");
    if (i) c.answer("resposta C"); // na rodada 0 não responde: o tempo acaba sozinho
    await w.until(phase(w, "reveal"));
    assert.equal(c.state.cur.answers.bia, "resposta B" + i);
    assert.equal("caio" in c.state.cur.answers, i > 0);
    c.react("ana", 1); c.react("ana", 0); b.react("ana", 1); b.react("ana", 1); b.react("bia", 0);
  }
  await w.until(phase(w, "final"));
  assert.equal(c.state.past.length, 6);
  assert.deepEqual(summarize(c.state.past).ranking[0], ["ana", 12]);
  const first = c.state.qs;
  a.command("start"); await w.until(phase(w, "answer"));
  assert.equal(b.state.past.length, 0);
  assert.equal(b.state.qs.some(q => first.includes(q)), false);
});

test("todos prontos adianta; +15s estende; clique repetido não pula duas etapas", async () => {
  const w = world(), a = w.add("ana", { creator: true }), b = w.add("bia");
  await w.until(() => b.joined); a.command("start"); await w.until(phase(w, "answer"));
  a.answer("x"); b.answer("y"); await w.run(500);
  assert.equal(b.state.phase, "reveal");
  const before = b.remaining; a.command("more"); await w.run(250);
  assert.ok(b.remaining > before + 10000);
  a.ready(); b.ready(); await w.run(500);
  assert.equal(b.state.idx, 1); assert.equal(b.state.phase, "answer");
  const at = `${a.roundKey}:answer`;
  a.act({ a: "skip", at }); a.act({ a: "skip", at }); await w.run(250);
  assert.equal(b.state.phase, "reveal");
});

for (const bye of [true, false]) test(`coordenador sai no meio (${bye ? "avisando" : "sem avisar"}): respostas sobrevivem`, async () => {
  let screen = null;
  const w = world(), a = w.add("ana", { creator: true }), b = w.add("bia"), c = w.add("caio");
  b.onchange = () => (screen = b.leader);
  await w.until(() => c.joined && b.joined); a.command("start"); await w.until(phase(w, "answer"));
  b.answer("da bia"); await w.run(1000); w.kill(a, bye); await w.run(18000);
  assert.equal(b.leader, "bia"); assert.equal(screen, "bia", "a tela de quem assume é avisada");
  assert.equal([b, c].filter(p => p.leading).length, 1);
  assert.equal(b.state.players.includes("ana"), false);
  c.answer("do caio"); await w.until(phase(w, "reveal"));
  assert.deepEqual({ ...c.state.cur.answers }, { ...b.state.cur.answers });
  assert.equal(c.state.cur.answers.bia, "da bia"); assert.equal(c.state.cur.answers.caio, "do caio");
});

test("quem criou sai para mandar o link; amigo entra antes; o criador volta e segue líder", async () => {
  const w = world(), a = w.add("ana", { creator: true });
  await w.run(1000); w.asleep.add(a);
  const b = w.add("bia"); await w.run(20000);
  assert.ok(b.joined); w.asleep.delete(a); await w.run(10000);
  assert.equal(w.peers.filter(p => p.leading).length, 1);
  assert.deepEqual([...b.state.players].sort(), ["ana", "bia"]);
  assert.equal(b.leader, "ana"); assert.equal(a.leader, "ana");
});

test("coordenador dorme durante o jogo e volta sem atrapalhar", async () => {
  const w = world(), a = w.add("ana", { creator: true }), b = w.add("bia"), c = w.add("caio");
  await w.until(() => c.joined && b.joined); a.command("start"); await w.until(phase(w, "answer"));
  w.asleep.add(a); await w.run(60000); w.asleep.delete(a); await w.run(8000);
  assert.equal(w.peers.filter(p => p.leading).length, 1);
  assert.equal(new Set(w.peers.map(p => `${p.state.term}/${p.state.rev}/${p.state.phase}/${p.state.past.length}`)).size, 1);
  assert.ok(b.state.players.includes("ana")); assert.equal(b.leader, "ana");
});

test("recarregar a página sozinho restaura a sala", async () => {
  const w = world(), a = w.add("ana", { creator: true });
  await w.run(500); a.command("start"); await w.until(phase(w, "answer"));
  const saved = JSON.parse(JSON.stringify(a.snapshot())); w.kill(a, true);
  const a2 = w.add("ana", { creator: true, saved }); await w.run(5000);
  assert.equal(a2.state.phase, "answer"); assert.ok(a2.joined && a2.isLeader);
});

test("com 30% de perda de mensagens a partida ainda termina igual para todos", async () => {
  const w = world({ loss: .3 }), a = w.add("ana", { creator: true }), b = w.add("bia"), c = w.add("caio");
  await w.until(() => w.peers.every(p => p.joined)); a.command("start");
  for (let i = 0; i < 5; i++) {
    await w.until(() => w.peers.every(p => p.state.idx === i && p.state.phase === "answer"));
    w.peers.forEach(p => p.answer(p.id + i)); await w.until(phase(w, "reveal")); b.react("caio", 2);
    await w.run(5000);
  }
  await w.until(() => w.peers.every(p => p.state.phase === "final" && p.state.past.length === 5));
  assert.deepEqual(a.state.past, c.state.past); assert.equal(summarize(b.state.past).total.caio, 5);
  assert.equal(Object.keys(a.state.past[0].answers).length, 3);
});

test("limite de jogadores, identidade duplicada e entradas inválidas", async () => {
  const w = world(), a = w.add("ana", { creator: true });
  for (let i = 0; i < MAX_PLAYERS; i++) w.add("p" + i);
  await w.run(4000); assert.equal(a.state.players.length, MAX_PLAYERS);
  let conflict = false; await w.run(250);
  w.add("p1", { onconflict: () => (conflict = true) }); await w.run(4000); assert.ok(conflict);
  for (const m of [{}, { f: 1 }, { f: "z", k: "state" }, { f: "z", k: "act" }, { f: "p1", k: "act", b: { a: "react", map: 3 } }]) a.receive(m);
  const s = cleanSettings({ count: 99, answer: "x", read: -4, cats: [77] });
  assert.deepEqual([s.count, s.answer, s.read, s.cats.length], [10, 45, 5, 6]);
});

test("sorteio respeita quantidade e categoria", () => {
  assert.equal(QUESTIONS.length, 90);
  for (let i = 0; i < 200; i++) {
    const q = pickQuestions(cleanSettings({ count: 0, cats: [2] }), []);
    assert.ok(q.length >= 5 && q.length <= 10 && new Set(q).size === q.length && q.every(x => Math.floor(x / 1000) === 2));
  }
});

test("pacotes MQTT fragmentados são remontados", () => {
  const p = packet(0x30, new Uint8Array(300).fill(5)), two = new Uint8Array([...p, ...p]);
  for (const cut of [1, 2, 3, 200, p.length, p.length + 1]) {
    const x = parse(two.slice(0, cut)), y = parse(new Uint8Array([...x.rest, ...two.slice(cut)]));
    assert.equal(x.packets.length + y.packets.length, 2);
  }
});
