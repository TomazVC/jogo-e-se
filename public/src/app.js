import { CATEGORIES, byId } from "./questions.js";
import { Net, deriveRoom } from "./net.js";
import { Room, EMOJIS, DEFAULTS, MAX_ANSWER, MAX_PLAYERS, cleanName, countReactions, summarize } from "./room.js";

// ---------- utilidades ----------
const app = document.getElementById("app");
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k.startsWith("--")) el.style.setProperty(k, v);
    else if (k === "class" || k.includes("-") || k === "for" || k === "role") el.setAttribute(k, v);
    else el[k] = v;
  }
  el.append(...kids.flat(9).filter(k => k != null && k !== false));
  return el;
}
const text = (el, s) => { if (el.textContent !== String(s)) el.textContent = s; };
const store = (area, k, v) => { try { if (v === undefined) return JSON.parse(area.getItem(k)); v === null ? area.removeItem(k) : area.setItem(k, JSON.stringify(v)); } catch { return null; } };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function toast(msg) {
  const t = h("div", { class: "toast" }, msg);
  document.getElementById("toasts").replaceChildren(t);
  setTimeout(() => t.remove(), 3200);
}
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 8 }, () => { let b; do b = crypto.getRandomValues(new Uint8Array(1))[0]; while (b >= 248); return ALPHABET[b % 31]; }).join("");
/** Aceita o link inteiro, "abcd-2345" ou "ABCD2345". */
const readCode = s => { const c = String(s).split("#").pop().toUpperCase().replace(/[^A-Z0-9]/g, ""); return c.length === 8 && [...c].every(x => ALPHABET.includes(x)) ? c : ""; };
const showCode = c => c.slice(0, 4) + "-" + c.slice(4);

// ---------- personagens (a estrela do logo em 32 versões) ----------
const FILL = ["#ffe16b", "#ff98b7", "#91dfca", "#b8a5ff", "#ffb47c", "#98d9fa", "#c9e27a", "#f4b6f0"];
const MOUTH = ["M22 37Q32 49 43 36", "M24 41H41", "M23 43Q32 34 42 43", "M27 40a5.5 5 0 1 0 11 0a5.5 5 0 1 0-11 0"];
const AVATARS = 32;
function face(n, cls = "face") {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3 39 14 52 9 51 22 63 28 53 37 57 51 43 50 34 62 26 51 12 55 13 42 2 34 12 25 8 12 22 14Z" fill="${FILL[n % 8]}" stroke="#242039" stroke-width="3" stroke-linejoin="round"/><ellipse cx="25" cy="27" rx="3" ry="5" fill="#242039"/><ellipse cx="40" cy="27" rx="3" ry="5" fill="#242039"/><path d="${MOUTH[(n >> 3) % 4]}" fill="none" stroke="#242039" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  return t.content.firstChild;
}
const logo = () => h("div", { class: "logo" }, face(0, "brand"), h("span", {}, "E se", h("b", {}, "...?")));

// ---------- perfil ----------
const profile = Object.assign({ name: "", avatar: Math.floor(Math.random() * AVATARS) }, store(localStorage, "ese:perfil"));
const saveProfile = () => store(localStorage, "ese:perfil", profile);

function profileForm() {
  const pic = h("button", { type: "button", class: "avatar-pick", "aria-label": "Trocar personagem", onclick: () => { profile.avatar = (profile.avatar + 1 + Math.floor(Math.random() * (AVATARS - 1))) % AVATARS; saveProfile(); draw(); } });
  const draw = () => pic.replaceChildren(face(profile.avatar), h("span", {}, "trocar"));
  draw();
  const name = h("input", { id: "name", value: profile.name, maxLength: 18, autocomplete: "nickname", placeholder: "Ex.: Duda", enterKeyHint: "go", oninput: () => { profile.name = cleanName(name.value); saveProfile(); } });
  return { el: h("div", { class: "profile" }, pic, h("div", { class: "grow" }, h("label", { for: "name" }, "Seu nome"), name)),
    ok() { if (profile.name) return true; name.focus(); toast("Escreva seu nome para entrar"); return false; } };
}

// ---------- início ----------
function home() {
  const code = readCode(location.hash), form = profileForm();
  const enter = (c, creator) => { if (!form.ok()) return; store(sessionStorage, "ese:sala:" + c, { creator }); if (readCode(location.hash) !== c) history.pushState(null, "", "/#" + c); play(c); };
  const codeInput = h("input", { id: "code", placeholder: "ABCD-2345", maxLength: 120, autocomplete: "off", autocapitalize: "characters", spellcheck: false, enterKeyHint: "go" });
  const invited = () => h("form", { class: "panel", onsubmit: e => { e.preventDefault(); enter(code, false); } },
    h("h1", {}, "Te chamaram para jogar"), h("p", { class: "muted" }, "Sala ", h("strong", {}, showCode(code))),
    form.el, h("button", { class: "btn primary wide" }, "Entrar na sala"),
    h("a", { class: "textlink", href: "/" }, "Prefiro criar a minha sala"));
  const start = () => h("div", { class: "panel" },
    h("h1", {}, "O que seus amigos responderiam?"),
    h("p", { class: "muted" }, "Crie uma sala, mande o link e respondam juntos, cada um no seu celular."),
    h("form", { onsubmit: e => { e.preventDefault(); enter(newCode(), true); } }, form.el, h("button", { class: "btn primary wide" }, "Criar sala")),
    h("div", { class: "or" }, h("span", {}, "ou entre em uma")),
    h("form", { class: "joinrow", onsubmit: e => { e.preventDefault(); const c = readCode(codeInput.value); if (c) enter(c, false); else { codeInput.focus(); toast("O código tem 8 letras e números"); } } },
      h("label", { for: "code", class: "sr" }, "Código da sala"), codeInput, h("button", { class: "btn" }, "Entrar")));
  app.replaceChildren(h("div", { class: "home" }, h("header", {}, logo()), h("main", {}, code ? invited() : start()),
    h("footer", {}, h("a", { class: "textlink", href: "/presencial" }, "Todo mundo junto? Jogue em um celular só"))));
}

// ---------- sala ----------
let session = null;
async function play(code) {
  const key = "ese:sala:" + code, mem = store(sessionStorage, key) || {};
  mem.id ||= crypto.randomUUID(); store(sessionStorage, key, mem);
  const S = session = { code, view: null, viewKey: "", draft: "", link: location.origin + "/#" + code };
  const dot = h("span", { class: "dot", title: "Conexão" });
  S.top = h("header", { class: "top" }, logo(), h("div", { class: "tools" }, dot,
    h("button", { class: "btn small", onclick: invite, "aria-label": "Convidar amigos" }, "Convidar"),
    h("button", { class: "btn small ghost", onclick: askLeave }, "Sair")));
  S.warn = h("div", { class: "warn", role: "alert", hidden: true }, "Sem conexão. Tentando voltar…");
  S.main = h("main", {});
  app.replaceChildren(h("div", { class: "game" }, S.top, S.warn, S.main));

  if (!globalThis.crypto?.subtle) { S.main.append(h("p", {}, "Abra o jogo por um endereço https para jogar online.")); return; }
  const { topic, key: secret } = await deriveRoom(code);
  if (session !== S) return;
  let net;
  const room = S.room = new Room({
    id: mem.id, inst: crypto.randomUUID().slice(0, 8), born: Date.now(), profile, creator: !!mem.creator, saved: mem.snap || null,
    send: m => net?.send(m),
    onchange: () => { S.dirty = true; if (!S.queued) { S.queued = true; queueMicrotask(() => { S.queued = false; render(); }); } },
    onconflict: () => { store(sessionStorage, key, {}); location.reload(); }, // aba duplicada: vira outra pessoa
  });
  net = S.net = new Net({ topic, key: secret, onmessage: m => room.receive(m), onstatus: on => { if (on !== room.online) room.setOnline(on); dot.classList.toggle("on", on); if (on) S.offAt = 0; } });
  S.offAt = Date.now();
  const sealBye = async () => { S.bye = await net.seal({ k: "bye", f: room.id, i: room.inst }); };
  sealBye();
  S.pagehide = () => { save(); if (S.bye) net.flush(S.bye); S.bye = null; };
  S.pageshow = e => { if (e.persisted) { sealBye(); net.wake(); room.hello(); } };
  S.visible = () => {
    if (document.hidden) { sendDraft(false); save(); } else { net.wake(); awake(); }
  };
  addEventListener("pagehide", S.pagehide); addEventListener("pageshow", S.pageshow); document.addEventListener("visibilitychange", S.visible);
  function save() { if (room.state) { mem.snap = room.snapshot(); store(sessionStorage, key, mem); } }
  let n = 0;
  S.ticker = new Worker("/src/ticker.js");
  S.ticker.onmessage = () => {
    room.tick();
    if (++n % 20 === 0) net.check();
    if (n % 4 === 0 && S.dirty) { S.dirty = false; save(); }
    if (!room.online && !S.offAt) S.offAt = Date.now();
    S.warn.hidden = room.online || Date.now() - S.offAt < 4000;
    S.view?.tick?.();
  };
  S.stop = () => { S.ticker.terminate(); removeEventListener("pagehide", S.pagehide); removeEventListener("pageshow", S.pageshow); document.removeEventListener("visibilitychange", S.visible); store(sessionStorage, key, null); S.lock?.release?.().catch(() => {}); setTimeout(() => net.close(), 400); };
  render();
}
function quit() { const S = session; session = null; if (S?.bye) S.net.flush(S.bye); S?.stop?.(); history.replaceState(null, "", "/"); home(); }
function askLeave() {
  const d = h("dialog", { onclose: () => { if (d.returnValue === "sair") quit(); d.remove(); } }, h("form", { method: "dialog" },
    h("h2", {}, "Sair da sala?"), h("p", { class: "muted" }, session.room?.state?.players.length > 1 ? "A partida continua sem você. Dá para voltar pelo mesmo link." : "Só você está aqui: a sala deixa de existir."),
    h("div", { class: "row" }, h("button", { class: "btn grow", value: "" }, "Ficar"), h("button", { class: "btn danger grow", value: "sair" }, "Sair"))));
  document.body.append(d); d.showModal();
}
async function copyLink() {
  try { await navigator.clipboard.writeText(session.link); toast("Link copiado. Cole na conversa!"); }
  catch { prompt("Copie o link da sala:", session.link); }
}
async function invite() {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title: "E se...?", text: "Entra na minha sala do E se...?", url: session.link }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  copyLink();
}
async function awake() { // evita a tela apagar no meio da pergunta
  const S = session, live = S?.room?.state && !["lobby", "final"].includes(S.room.state.phase);
  if (live && !document.hidden && navigator.wakeLock && (!S.lock || S.lock.released)) S.lock = await navigator.wakeLock.request("screen").catch(() => null);
  if (!live && S?.lock) { S.lock.release().catch(() => {}); S.lock = null; }
}
function sendDraft(done) {
  const r = session?.room;
  if (r?.state?.phase !== "answer" || S_draftKey() !== r.roundKey) return;
  const d = session.draft.trim(), m = r.my;
  if (d !== m.text || (done && d && !m.done)) r.answer(session.draft, done || m.done);
}
const S_draftKey = () => session.draftKey;

function render() {
  const S = session, r = S?.room;
  if (!S) return;
  const s = r?.state;
  const key = !s ? "wait" : !r.joined ? (s.players.length >= MAX_PLAYERS ? "full" : "wait") : ["lobby", "final"].includes(s.phase) ? s.phase + s.game : `${s.phase}:${r.roundKey}`;
  if (key !== S.viewKey) {
    S.viewKey = key;
    S.view = (VIEWS[key.match(/^[a-z]+/)[0]])(r, s);
    S.main.className = "view-" + key.match(/^[a-z]+/)[0];
    S.main.replaceChildren(S.view.el);
    scrollTo(0, 0); awake();
  }
  S.view.update?.(); S.view.tick?.();
}
const who = (s, id) => s.roster[id] || { name: "Alguém", avatar: 0 };

const VIEWS = {
  wait: () => ({ el: h("div", { class: "center" }, face(profile.avatar, "face bob"), h("h1", {}, "Entrando na sala…"), h("p", { class: "muted" }, "Leva alguns segundos.")) }),
  full: () => ({ el: h("div", { class: "center" }, face(18, "face big"), h("h1", {}, "Sala cheia"), h("p", { class: "muted" }, `Cabem ${MAX_PLAYERS} pessoas. Se alguém sair, você entra sozinho.`)) }),
  lobby, ready, answer, reveal, final,
};

function lobby(r) {
  const list = h("ul", { class: "players" }), count = h("h2", {});
  const conf = settingsPanel(r), foot = h("div", { class: "dock" });
  const go = h("button", { class: "btn primary wide", onclick: () => r.command("start") }), wait = h("p", { class: "dockmsg" });
  foot.append(go, wait);
  const el = h("div", { class: "lobby" },
    h("section", { class: "panel ticket" }, h("p", { class: "muted" }, "Código da sala"), h("h1", { class: "code" }, showCode(session.code)),
      h("div", { class: "row" }, h("button", { class: "btn yellow grow", onclick: invite }, "Convidar amigos"), h("button", { class: "btn", onclick: copyLink }, "Copiar link")),
      count, list),
    conf.el, foot);
  return { el, update() {
    const s = r.state;
    text(count, plural(s.players.length, "pessoa na sala", "pessoas na sala"));
    list.replaceChildren(...s.players.map(id => h("li", {}, face(who(s, id).avatar), h("span", { class: "nm" }, who(s, id).name), id === r.id && h("em", {}, "você"), id === r.leader && h("em", { class: "lead" }, "líder"))));
    go.hidden = !r.isLeader; wait.hidden = r.isLeader;
    text(go, s.players.length > 1 ? "Começar partida" : "Começar sozinho");
    text(wait, `Esperando ${who(s, r.leader).name} começar`);
    conf.update();
  } };
}

function settingsPanel(r) {
  const cur = () => r.state.settings;
  let local = null, at = 0; // o toque vale na hora; o estado da sala confirma em seguida
  const val = () => (local && Date.now() - at < 2500 ? local : cur());
  const set = patch => { local = { ...val(), ...patch }; at = Date.now(); r.command("set", { s: local }); update(); };
  const stepper = (label, hint, k, lo, hi, step, fmt) => {
    const out = h("output", {});
    const b = (d, sign, name) => h("button", { type: "button", class: "step", "aria-label": `${name} ${label.toLowerCase()}`, onclick: () => set({ [k]: Math.min(hi, Math.max(lo, (Math.round(val()[k] / step) + d) * step)) }) }, sign);
    const less = b(-1, "−", "Diminuir"), more = b(1, "+", "Aumentar");
    return { el: h("div", { class: "opt" }, h("div", { class: "grow" }, h("strong", {}, label), h("small", {}, hint)), h("div", { class: "stepper" }, less, out, more)),
      update(on) { const v = val()[k]; text(out, fmt(v)); less.disabled = !on || v <= lo; more.disabled = !on || v >= hi; } };
  };
  const toggle = (label, hint, get, flip) => {
    const b = h("button", { type: "button", class: "switch", role: "switch", "aria-label": label, onclick: () => flip(!get()) });
    return { el: h("div", { class: "opt" }, h("div", { class: "grow" }, h("strong", {}, label), h("small", {}, hint)), b), update(on) { b.setAttribute("aria-checked", get()); b.disabled = !on; } };
  };
  const secs = v => v < 60 ? v + "s" : v % 60 ? `${Math.floor(v / 60)}m${v % 60}` : v / 60 + "min";
  const n = h("div", { class: "seg", role: "group", "aria-label": "Quantidade de perguntas" }, [5, 6, 7, 8, 9, 10, 0].map(v => h("button", { type: "button", value: v, onclick: () => set({ count: v }) }, v || "Surpresa")));
  const cats = h("div", { class: "chips", role: "group", "aria-label": "Categorias" }, CATEGORIES.map(c => h("button", { type: "button", class: "chip", value: c.id, "--c": c.color, onclick: () => {
    const has = val().cats.includes(c.id), next = has ? val().cats.filter(x => x !== c.id) : [...val().cats, c.id];
    if (next.length) set({ cats: next }); else toast("Deixe pelo menos uma categoria");
  } }, c.name)));
  const rows = [
    stepper("Tempo para responder", "por pergunta", "answer", 10, 180, 5, secs),
    stepper("Tempo para ler", "antes da próxima pergunta", "read", 5, 120, 5, secs),
    toggle("Reviravolta", "um detalhe muda tudo na metade do tempo", () => val().twist, v => set({ twist: v })),
    toggle("Adiantar", "mostra as respostas quando todos enviarem", () => val().early, v => set({ early: v })),
  ];
  const note = h("p", { class: "muted" });
  function update() {
    const on = r.isLeader, v = val();
    text(note, on ? "Só você, que lidera a sala, pode mudar." : `${who(r.state, r.leader).name} escolhe as regras.`);
    for (const b of n.children) { b.setAttribute("aria-pressed", +b.value === v.count); b.disabled = !on; }
    for (const b of cats.children) { b.setAttribute("aria-pressed", v.cats.includes(+b.value)); b.disabled = !on; }
    rows.forEach(x => x.update(on));
  }
  return { el: h("section", { class: "panel conf" }, h("h2", {}, "Regras da partida"), note, h("strong", { class: "lbl" }, "Perguntas"), n, rows.map(x => x.el), h("strong", { class: "lbl" }, "Categorias"), cats), update };
}

function ready(r, s) {
  const n = h("div", { class: "count", "aria-hidden": "true" });
  return { el: h("div", { class: "center" }, h("h1", {}, "Prepare-se"), n, h("p", { class: "muted" }, `${s.qs.length} perguntas, ${s.settings.answer} segundos para cada resposta`)), tick() { text(n, Math.max(1, Math.ceil(r.remaining / 1000))); } };
}

/** Barra de tempo comum às etapas de responder e ler. */
function clock(r, label) {
  const s = r.state, num = h("strong", { class: "secs" }), fill = h("i", {});
  let max = r.remaining;
  const el = h("div", { class: "clock" }, h("div", { class: "clockrow" }, h("span", {}, `Pergunta ${s.idx + 1} de ${s.qs.length}`), h("span", { class: "tlabel" }, label, " ", num)), h("div", { class: "track" }, fill));
  return { el, tick() { const m = r.remaining; max = Math.max(max, m, r.state.settings[r.state.phase === "answer" ? "answer" : "read"] * 1000); text(num, Math.ceil(m / 1000) + "s"); fill.style.transform = `scaleX(${max ? m / max : 0})`; el.classList.toggle("hurry", m < 6000); } };
}
function questionCard(q, small) {
  const c = CATEGORIES[q.cat - 1];
  return h("section", { class: "card" + (small ? " small" : "") }, h("span", { class: "tag", "--c": c.color }, c.name), h("h1", {}, q.text));
}

function answer(r, s) {
  const S = session, q = byId.get(s.cur.q), c = clock(r, "Faltam");
  if (S.draftKey !== r.roundKey) { S.draftKey = r.roundKey; S.draft = r.my.text; }
  const twist = h("p", { class: "twist", hidden: true, role: "status" }, h("b", {}, "Reviravolta! "), q.twist);
  const left = h("span", { class: "left" });
  const area = h("textarea", { id: "resp", rows: 3, maxLength: MAX_ANSWER, value: S.draft, placeholder: "Escreva sem pensar muito…", oninput: () => { S.draft = area.value; update(); },
    onkeydown: e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } } });
  const btn = h("button", { class: "btn primary wide" });
  const send = () => { if (area.value.trim()) { S.draft = area.value; r.answer(area.value, true); if (matchMedia("(pointer: coarse)").matches) area.blur(); update(); } };
  const status = h("ul", { class: "status", "aria-label": "Quem já respondeu" }), note = h("p", { class: "muted small" });
  const skip = h("button", { class: "textlink", onclick: () => { sendDraft(true); r.command("skip"); } }, "Encerrar o tempo agora");
  const card = questionCard(q); card.append(twist);
  const el = h("div", { class: "answer" }, c.el, h("div", { class: "deck" }, card),
    h("form", { class: "reply", onsubmit: e => { e.preventDefault(); send(); } }, h("div", { class: "lblrow" }, h("label", { for: "resp" }, "Sua resposta"), left), area, btn, note), status, skip);
  function update() {
    const s = r.state, m = r.my, same = m.done && area.value.trim() === m.text, over = r.remaining <= 0;
    text(left, MAX_ANSWER - area.value.length);
    text(btn, same ? "Resposta enviada ✓" : m.done ? "Atualizar resposta" : "Enviar resposta");
    btn.disabled = over || same || !area.value.trim(); btn.classList.toggle("sent", same); area.disabled = over;
    text(note, same ? "Mudou de ideia? É só editar antes do tempo acabar." : "O que estiver escrito vai sozinho quando o tempo acabar.");
    status.replaceChildren(...s.players.map(id => { const ok = s.cur.answered[id]?.done; return h("li", { class: ok ? "ok" : "", title: who(s, id).name, "aria-label": `${who(s, id).name}: ${ok ? "respondeu" : "pensando"}` }, face(who(s, id).avatar), h("span", {}, who(s, id).name)); }));
    skip.hidden = !r.isLeader;
  }
  let ended = false;
  return { el, update, tick() {
    c.tick();
    if (r.state.settings.twist && twist.hidden && r.remaining < r.state.settings.answer * 500) twist.hidden = false;
    const over = r.remaining <= 0;
    if (over && !ended) sendDraft(true);
    if (over !== ended) { ended = over; update(); }
  } };
}

function reveal(r, s) {
  const c = clock(r, "Próxima em"), q = byId.get(s.cur.q), ids = Object.keys(s.cur.answers), cards = {};
  if (s.idx + 1 === s.qs.length) c.el.querySelector(".tlabel").firstChild.textContent = "Resultado em";
  const grid = h("div", { class: "answers" }, ids.map((id, i) => {
    const p = who(s, id), mine = id === r.id;
    const btns = EMOJIS.map((e, n) => h("button", { class: "react", disabled: mine, "aria-label": `Reagir com ${e} à resposta de ${p.name}`, onclick: ev => { r.react(id, n); ev.currentTarget.classList.remove("pop"); void ev.currentTarget.offsetWidth; ev.currentTarget.classList.add("pop"); } }, h("span", {}, e), h("b", {})));
    cards[id] = btns;
    return h("article", { class: "ans" + (mine ? " mine" : ""), "--i": i }, h("header", {}, face(p.avatar), h("strong", {}, p.name), mine && h("em", {}, "você")), h("p", {}, s.cur.answers[id]), h("div", { class: "reacts" }, btns));
  }));
  const quiet = s.players.filter(id => !ids.includes(id)).map(id => who(s, id).name);
  const go = h("button", { class: "btn primary grow", onclick: () => r.ready() });
  const more = h("button", { class: "btn", onclick: () => r.command("more") }, "+15s"), skip = h("button", { class: "btn", onclick: () => r.command("skip") }, "Pular");
  const twist = s.settings.twist && h("p", { class: "twist" }, h("b", {}, "Reviravolta! "), q.twist);
  const card = questionCard(q, true); if (twist) card.append(twist);
  return { el: h("div", { class: "reveal" }, c.el, card,
    ids.length ? grid : h("div", { class: "center" }, face(9, "face big"), h("h2", {}, "Ninguém respondeu a tempo")),
    ids.length > 0 && quiet.length > 0 && h("p", { class: "muted quiet" }, "Sem resposta: " + quiet.join(", ")),
    h("div", { class: "dock row" }, more, skip, go)),
  tick: c.tick, update() {
    const s = r.state, mine = r.myReactions, round = { reactions: { ...s.cur.reactions, [r.id]: mine } };
    for (const [id, btns] of Object.entries(cards)) countReactions(round, id).forEach((n, i) => {
      const on = !!mine[id]?.includes(i);
      btns[i].classList.toggle("on", on); btns[i].classList.toggle("has", n > 0); btns[i].setAttribute("aria-pressed", on); text(btns[i].lastChild, n || "");
    });
    const ok = new Set(s.cur.ready); if (r.my.ready) ok.add(r.id);
    const total = s.players.filter(p => ok.has(p)).length;
    text(go, r.my.ready ? `Esperando ${total}/${s.players.length}` : total ? `Já li (${total}/${s.players.length})` : "Já li, próxima"); go.disabled = r.my.ready;
    more.hidden = skip.hidden = !r.isLeader;
  } };
}

function final(r, s) {
  const body = h("div", { class: "results" });
  const again = h("button", { class: "btn primary grow", onclick: () => r.command("start") }, "Jogar outra partida"), conf = h("button", { class: "btn", onclick: () => r.command("lobby") }, "Mudar regras"), wait = h("p", { class: "dockmsg" });
  let drawn = -1;
  const quote = (title, x) => x && h("section", { class: "card small prize" }, h("span", { class: "tag" }, title), h("blockquote", {}, x.text), h("p", { class: "by" }, face(who(r.state, x.id).avatar), h("strong", {}, who(r.state, x.id).name), h("span", { class: "tally" }, x.counts.map((n, i) => n ? `${EMOJIS[i]} ${n}` : "").filter(Boolean).join("  "))), h("small", { class: "muted" }, byId.get(x.q).text));
  function draw() {
    const s = r.state, { best, fun, ranking } = summarize(s.past), top = ranking[0]?.[1] || 0;
    const winners = top ? ranking.filter(x => x[1] === top).map(x => who(s, x[0]).name) : [];
    body.replaceChildren(
      h("div", { class: "center" }, h("h1", {}, winners.length === 1 ? `${winners[0]} levou essa!` : winners.length ? `Empate: ${winners.join(" e ")}` : "Fim de partida"), h("p", { class: "muted" }, top ? "Quem mais arrancou reações da galera." : "Ninguém ganhou reações desta vez.")),
      h("div", { class: "prizes" }, quote("Resposta da partida", best), quote("A mais engraçada", fun)),
      ranking.length > 0 && h("ol", { class: "rank" }, ranking.map(([id, n]) => h("li", { "--w": top ? n / top : 0 }, face(who(s, id).avatar), h("strong", {}, who(s, id).name), h("span", {}, plural(n, "reação", "reações"))))),
      h("section", { class: "recap" }, h("h2", {}, "Tudo que rolou"), s.past.map((round, i) => h("details", {}, h("summary", {}, `${i + 1}. ${byId.get(round.q).text}`),
        Object.entries(round.answers).map(([id, t]) => h("div", { class: "line" }, face(who(s, id).avatar), h("p", {}, h("strong", {}, who(s, id).name), " ", t, h("span", { class: "tally" }, " " + countReactions(round, id).map((n, i) => n ? `${EMOJIS[i]} ${n}` : "").filter(Boolean).join("  "))))),
        !Object.keys(round.answers).length && h("p", { class: "muted" }, "Ninguém respondeu.")))));
  }
  return { el: h("div", { class: "final" }, body, h("div", { class: "dock row" }, conf, again, wait)), update() {
    const s = r.state;
    if (drawn !== s.past.length) { drawn = s.past.length; draw(); }
    again.hidden = conf.hidden = !r.isLeader; wait.hidden = r.isLeader;
    text(wait, `Esperando ${who(s, r.leader).name} começar outra partida`);
  } };
}

// ---------- entrada ----------
function route() {
  const code = readCode(location.hash);
  if (session?.code === code && code) return;
  if (session) { const S = session; session = null; if (S.bye) S.net.flush(S.bye); S.stop?.(); }
  if (code && profile.name && store(sessionStorage, "ese:sala:" + code)) play(code); else home();
}
addEventListener("popstate", route); addEventListener("hashchange", route);
route();
