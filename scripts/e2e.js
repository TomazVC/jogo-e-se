// Partida real com 3 navegadores isolados, pelos brokers públicos.
// Uso: node scripts/e2e.js [url] [pasta-das-capturas]   (CHROME=caminho do Chrome, se preciso)
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const url = process.argv[2] || "http://localhost:4173", out = process.argv[3] || mkdtempSync(join(tmpdir(), "ese-")); mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--user-data-dir=" + mkdtempSync(join(tmpdir(), "ese-chrome-")), "about:blank"]);
const ws = new WebSocket(await new Promise(r => chrome.stderr.on("data", d => { const m = /ws:\/\/\S+/.exec(d); if (m) r(m[0]); })));
await new Promise(r => (ws.onopen = r));
let n = 0; const wait = new Map(), errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id) { const [ok, no] = wait.get(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); }
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error" && !/WebSocket/.test(m.params.entry.text)) errors.push(m.params.entry.text); };
const cdp = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
async function open(name, link) {
  const { browserContextId } = await cdp("Target.createBrowserContext");
  const { targetId } = await cdp("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  const c = (m, p) => cdp(m, p, sessionId), p = { name, targetId, c };
  p.js = async f => { const r = await c("Runtime.evaluate", { expression: f, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(f + " → " + r.exceptionDetails.exception?.description); return r.result.value; };
  p.until = async (f, ms = 25000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (await p.js(f).catch(() => 0)) return; await sleep(80); } throw new Error(`${name}: tempo esgotado em ${f}\n` + await p.js("document.body.innerText")); };
  p.click = t => p.js(`(()=>{const b=[...document.querySelectorAll("button")].find(b=>!b.hidden&&!b.disabled&&b.textContent.startsWith(${JSON.stringify(t)}));if(!b)throw new Error("sem botão ${t}");b.click()})()`);
  p.type = (sel, v) => p.js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event("input",{bubbles:true}))})()`);
  p.size = (w, h) => c("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 900 });
  // captura e confere: nada vaza na horizontal, nenhum alvo de toque menor que 44px
  p.shot = async (label, sizes) => { for (const [w, h] of sizes) { await p.size(w, h); await sleep(420);
    const bad = await p.js(`(()=>{const W=innerWidth,o=[];if(document.documentElement.scrollWidth>W)o.push("rolagem horizontal "+document.documentElement.scrollWidth);
      for(const e of document.querySelectorAll("button,input,textarea,.ans,.card,.panel,h1")){const r=e.getBoundingClientRect();if(!r.width)continue;if(r.left<-1||r.right>W+1)o.push("vaza: "+(e.textContent||e.id).slice(0,30));if(e.tagName==="BUTTON"&&!e.classList.contains("switch")&&(r.height<43||r.width<34))o.push("alvo pequeno: "+e.textContent.slice(0,30)+" "+Math.round(r.width)+"x"+Math.round(r.height));}
      return o})()`);
    if (bad.length) layout.push(`${label} ${w}x${h}: ${[...new Set(bad)].join(" | ")}`);
    writeFileSync(join(out, `${label}-${w}x${h}.png`), Buffer.from((await c("Page.captureScreenshot", { format: "png" })).data, "base64")); }
    await p.size(390, 844); };
  await c("Runtime.enable"); await c("Log.enable"); await c("Page.enable"); await p.size(390, 844);
  await c("Page.navigate", { url: link }); await p.until(`document.querySelector("#name")`);
  return p;
}
const layout = [], PHONES = [[320, 568], [390, 844]], ALL = [...PHONES, [844, 390], [820, 1180], [1366, 768]];
const guard = setTimeout(() => { console.log("FALHOU: passou de 110 s"); cdp("Browser.close").catch(() => {}); setTimeout(() => process.exit(1), 500); }, 110000); guard.unref();
try {
  const a = await open("Ana", url); await a.shot("inicio", ALL);
  await a.type("#name", "Ana"); await a.click("Criar sala");
  await a.until(`document.querySelector(".code")`); const link = await a.js("location.href");
  const b = await open("Bia", link); await b.shot("convite", PHONES);
  await b.type("#name", "Bia <b>x</b>"); await b.click("Entrar na sala");
  const c = await open("Maximiliano Augus", link); await c.type("#name", "Maximiliano Augusto"); await c.click("Entrar na sala");
  const t0 = Date.now(); await Promise.all([a, b, c].map(p => p.until(`document.querySelectorAll(".players li").length===3`))); console.log("todos na sala em", Date.now() - t0, "ms");
  assert.ok(await b.js(`[...document.querySelectorAll("button")].every(b=>!b.textContent.startsWith("Começar")||b.hidden)`));
  await a.js(`[...document.querySelectorAll(".opt")].slice(0,1).forEach(o=>{for(let i=0;i<5;i++)o.querySelectorAll(".step")[0].click()})`); // 45 → 20 s
  await a.js(`document.querySelectorAll(".switch")[0].click()`); // reviravolta
  await b.until(`document.querySelector("output").textContent==="20s"&&document.querySelector(".switch").getAttribute("aria-checked")==="true"`);
  await a.shot("sala", ALL); await a.click("Começar partida");
  for (let i = 0; i < 5; i++) {
    await Promise.all([a, b, c].map(p => p.until(`document.querySelector(".tlabel")&&document.querySelector("textarea")&&document.body.innerText.includes("Pergunta ${i + 1} de")`)));
    if (i === 0) { // ninguém aperta enviar no aparelho C: o rascunho vai sozinho no fim
      await a.type("textarea", "Eu venderia <img src=x onerror=alert(1)> pão de queijo"); await a.click("Enviar"); await c.type("textarea", "rascunho que não enviei");
      await b.shot("responder", ALL); await a.shot("enviada", PHONES);
      await b.until(`!document.querySelector(".twist").hidden`, 15000); await b.shot("reviravolta", [[320, 568], [390, 480]]);
    } else { await a.type("textarea", "Resposta da Ana número " + i); await a.click("Enviar"); await b.type("textarea", "x".repeat(140) + " " + "Uma resposta comprida para testar. ".repeat(4)); await b.click("Enviar"); await c.type("textarea", "Curta."); await c.click("Enviar"); }
    await Promise.all([a, b, c].map(p => p.until(`document.querySelector(".answers")`, 30000)));
    if (i === 0) { assert.ok(await a.js(`document.body.innerText.includes("rascunho que não enviei")&&document.body.innerText.includes("Sem resposta: Bia")&&!document.querySelector(".ans img")`)); }
    const react = (p, who, k) => p.js(`[...document.querySelectorAll(".ans")].find(x=>x.innerText.startsWith("${who}")).querySelectorAll(".react")[${k}].click()`);
    await react(b, "Ana", 1); await react(c, "Ana", 0); await react(a, "Maxi", 1);
    await a.until(`[...document.querySelectorAll(".ans")].find(x=>x.innerText.startsWith("Ana")).querySelectorAll(".has").length===2`);
    if (i === 1) await a.shot("respostas", ALL);
    if (i === 2) { // recarrega no meio e volta sozinha para o mesmo ponto
      await c.c("Page.reload"); await c.until(`document.querySelector(".answers")||document.querySelector("textarea")`, 15000);
      assert.equal(await c.js(`document.querySelector(".ans.mine")!==null||document.querySelector("textarea")!==null`), true); console.log("recarregar no meio: ok"); }
    if (i === 3) { // quem criou a sala some no meio; a partida segue com os outros
      await cdp("Target.closeTarget", { targetId: a.targetId }); const t = Date.now();
      await b.until(`[...document.querySelectorAll("button")].some(x=>!x.hidden&&x.textContent==="Pular")||0`, 20000).catch(async () => c.until(`[...document.querySelectorAll("button")].some(x=>!x.hidden&&x.textContent==="Pular")`, 3000)); console.log("sala assumida por outro em", Date.now() - t, "ms"); break; }
    await Promise.all([a, b, c].map(p => p.js(`[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Já li"))?.click()`)));
  }
  const rest = [b, c];
  await Promise.all(rest.map(p => p.click("Já li")));
  await Promise.all(rest.map(p => p.until(`document.querySelector("textarea")&&document.body.innerText.includes("Pergunta 5 de")`)));
  for (const p of rest) { await p.type("textarea", "final"); await p.click("Enviar"); }
  await Promise.all(rest.map(p => p.until(`document.querySelector(".answers")`))); await Promise.all(rest.map(p => p.click("Já li")));
  await Promise.all(rest.map(p => p.until(`document.querySelector(".rank")`)));
  assert.equal(await b.js(`document.querySelector(".results h1").textContent`), await c.js(`document.querySelector(".results h1").textContent`));
  assert.equal(await c.js(`document.querySelectorAll("details").length`), 5);
  await b.shot("final", ALL);
  const lead = await b.js(`[...document.querySelectorAll("button")].some(x=>!x.hidden&&x.textContent.startsWith("Jogar outra"))`) ? b : c;
  await lead.click("Jogar outra"); await Promise.all(rest.map(p => p.until(`document.querySelector(".count")||document.querySelector("textarea")`))); console.log("nova partida na mesma sala: ok");
  assert.deepEqual(errors, []); console.log("PASSOU. Erros de console: 0");
} catch (e) { console.log("FALHOU:", e.message, errors); process.exitCode = 1; }
console.log("Layout:", layout.length ? "\n" + layout.join("\n") : "sem problemas"); console.log(out);
await cdp("Browser.close").catch(() => {}); setTimeout(() => process.exit(), 500);
