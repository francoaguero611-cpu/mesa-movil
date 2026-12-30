/* Dashboard Lorenzo — sin build. Backend: Edge Function app-movil (Codicia). */
"use strict";

const API = "https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/app-movil";
const URLP = new URLSearchParams(location.search);
const DEMO = URLP.get("demo") === "1";
const DRY_URL = URLP.get("dry") === "1";

// ---------- utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ls = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NF2 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NF0 = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const usd = (n) => (n == null || isNaN(n)) ? "—" : (n < 0 ? "−" : "") + "US$ " + NF2.format(Math.abs(n));
const usdG = (n) => (n == null || isNaN(n)) ? "—" : `${n < 0 ? "−" : ""}<span class="mon">US$</span>${NF2.format(Math.abs(n))}`;
const usd0 = (n) => (n == null || isNaN(n)) ? "—" : "US$ " + NF0.format(n);
const roasTx = (n) => (n == null || isNaN(n)) ? "—" : NF2.format(n);
const pct = (n) => (n == null || isNaN(n)) ? "—" : NF0.format(Math.round(n * 100)) + " %";
const ent = (n) => NF0.format(n || 0);
const hhmm = (iso) => { try { return new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Buenos_Aires" }); } catch { return "—"; } };
const reducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function colorRoas(r) {
  if (r == null || isNaN(r)) return "gris";
  if (r < 1.3) return "rojo";
  if (r < 1.5) return "naranja";
  if (r < 2) return "amarillo";
  if (r <= 2.5) return "verde";
  return "verde-fuerte";
}
const chipRoas = (r) => `<span class="roas ${colorRoas(r)} num">${roasTx(r)}</span>`;
// (10/10, Lorenzo) Hoy · Ayer · Últimos 3 días (con hoy) · Elegir fechas (calendario). 7 y 30 días casi no se usan.
const PERIODOS = [["hoy", "Hoy"], ["ayer", "Ayer"], ["3d", "Últimos 3 días"], ["rango", "Personalizado"]];
const esRango = (p) => /^r:\d{4}-\d{2}-\d{2}:\d{4}-\d{2}-\d{2}$/.test(p || "");
const periodoValido = (p) => ["hoy", "ayer", "3d"].includes(p) || esRango(p);
const dm = (iso) => { const [, m, d] = iso.split("-"); return `${+d}/${+m}`; };
const etiquetaPer = (k, t, actual) => k === "rango" && esRango(actual) ? (() => { const [, a, b] = actual.split(":"); return a === b ? dm(a) : `${dm(a)}–${dm(b)}`; })() : t;
const botonesPer = (attr, actual) => PERIODOS.map(([k, t]) => `<button type="button" class="btn chico${k === "rango" ? " per-rango" : ""}" ${attr}="${k}" aria-pressed="${k === actual || (k === "rango" && esRango(actual))}">${k === "rango" ? `<svg class="cal-ico" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M4.5 6.5 C 9 6, 15 6.3, 19.5 6.2 L 19.6 19 C 14 19.4, 9 19.2, 4.4 19.3 Z M4.6 10.4 C 10 10.2, 14 10.3, 19.4 10.2 M8.4 4 L 8.5 8 M15.6 4 L 15.5 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>` : ""}${esc(etiquetaPer(k, t, actual))}</button>`).join("");

// Calendario de rango, con la estética de la app. Devuelve «r:desde:hasta» o null.
const isoAR = (d) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
function elegirRango(actual) {
  return new Promise((ok) => {
    const hoy = isoAR(new Date());
    let [a, b] = esRango(actual) ? actual.split(":").slice(1) : [null, null];
    let mes = (b || hoy).slice(0, 7);
    let listo = false;
    const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const m = abrirModal("", { alCerrar: () => { if (!listo) ok(null); } });
    const dias = (x, y) => Math.round((Date.parse(y + "T12:00:00Z") - Date.parse(x + "T12:00:00Z")) / 86400e3) + 1;
    const pintar = () => {
      const [Y, M] = mes.split("-").map(Number);
      const primero = new Date(Date.UTC(Y, M - 1, 1)), n = new Date(Date.UTC(Y, M, 0)).getUTCDate();
      const off = (primero.getUTCDay() + 6) % 7; // lunes primero
      let celdas = "";
      for (let i = 0; i < off; i++) celdas += `<span class="cal-v"></span>`;
      for (let d = 1; d <= n; d++) {
        const iso = `${mes}-${String(d).padStart(2, "0")}`, fut = iso > hoy;
        const ini = iso === a, fin = iso === (b || a), dentro = a && b && iso > a && iso < b;
        celdas += `<button type="button" class="cal-d${ini || fin ? " sel" : ""}${dentro ? " en" : ""}${iso === hoy ? " hoy" : ""}" data-d="${iso}" ${fut ? "disabled" : ""} aria-pressed="${!!(ini || fin || dentro)}">${d}</button>`;
      }
      const largo = a ? dias(a, b || a) : 0, mucho = largo > 92;
      const prevOk = true, nextOk = mes < hoy.slice(0, 7);
      m.set(`<h3>Elegí las fechas</h3>
        <p class="mut cal-ayuda">${!a ? "Tocá el primer día." : !b ? "Ahora tocá el último día (o el mismo, para un solo día)." : `${dm(a)} → ${dm(b)} · ${largo} día${largo === 1 ? "" : "s"}${mucho ? " · máximo 92" : ""}`}</p>
        <div class="cal boceto">
          <div class="cal-cab"><button type="button" class="btn icono cal-nav" data-mes="-1" aria-label="Mes anterior" ${prevOk ? "" : "disabled"}>‹</button><b>${MESES[M - 1]} ${Y}</b><button type="button" class="btn icono cal-nav" data-mes="1" aria-label="Mes siguiente" ${nextOk ? "" : "disabled"}>›</button></div>
          <div class="cal-sem">${["lu", "ma", "mi", "ju", "vi", "sá", "do"].map((x) => `<span>${x}</span>`).join("")}</div>
          <div class="cal-grilla">${celdas}</div>
          <svg class="cal-garabato" viewBox="0 0 160 12" aria-hidden="true"><path d="M2 8 C 30 3, 52 11, 80 6 S 130 3, 158 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
        </div>
        <div class="cal-atajos"><button type="button" class="btn chico" data-ult="7">Últimos 7</button><button type="button" class="btn chico" data-ult="14">Últimos 14</button><button type="button" class="btn chico" data-ult="30">Últimos 30</button></div>
        <div class="botones"><button type="button" class="btn" data-x>Cancelar</button><button type="button" class="btn pri" data-ok ${a && !mucho ? "" : "disabled"}>Ver estas fechas</button></div>`);
      const dlg = m.dlg;
      $$("[data-d]", dlg).forEach((x) => x.onclick = () => { const d = x.dataset.d; if (!a || b) { a = d; b = null; } else if (d < a) { b = a; a = d; } else b = d; pintar(); });
      $$("[data-mes]", dlg).forEach((x) => x.onclick = () => { const [y, mm] = mes.split("-").map(Number); const t = new Date(Date.UTC(y, mm - 1 + Number(x.dataset.mes), 1)); mes = t.toISOString().slice(0, 7); pintar(); });
      $$("[data-ult]", dlg).forEach((x) => x.onclick = () => { b = hoy; a = isoAR(new Date(Date.now() - (Number(x.dataset.ult) - 1) * 86400e3)); mes = hoy.slice(0, 7); pintar(); });
      $("[data-x]", dlg).onclick = m.cerrar;
      $("[data-ok]", dlg).onclick = () => { listo = true; m.cerrar(); ok(`r:${a}:${b || a}`); };
    };
    pintar();
  });
}
const NIVEL = { campana: ["campaña", "campañas"], conjunto: ["conjunto", "conjuntos"], anuncio: ["anuncio", "anuncios"] };
const plural = (n, nivel) => `${n} ${NIVEL[nivel][n === 1 ? 0 : 1]}`;

// ---------- estado ----------
const S = {
  periodo: "hoy",
  idx: 0,
  datos: {},                 // periodo -> respuesta de dash
  cargando: false,
  error: null,
  det: new Map(),            // `${periodo}|${campId}` -> {st:'cargando'|'ok'|'error', data, error}
  open: new Set(),           // "c:id" | "s:id"
  sel: new Map(),            // "nivel:id" -> {id, act, nivel, nombre, estado}
  verApagadas: ls.get("dash_ver_apagadas") === "1",
  buscar: "",                // (16/10) filtro por nombre (campaña, conjunto o anuncio)
  soloSel: false,            // (16/10) mostrar solo lo seleccionado
  cuenta: ls.get("dash_cuenta", ""),   // (16/10) filtro por cuenta publicitaria (act); "" = todas
  dir: 0,
  vista: "dash",             // "dash" | "reglas" | "ranking" | "login"
};
const dryOn = () => DRY_URL || ls.get("dash_dry") === "1";
const clave = () => ls.get("dash_clave", "");

// ---------- API ----------
async function api(accion, { q = "", body = null, escritura = false } = {}) {
  if (escritura && dryOn()) q += "&dry=1";
  if (DEMO) { await cargarDemo(); return window.DemoAPI.handle(accion, q, body); }
  let r;
  try {
    r = await fetch(`${API}?accion=${accion}${q}`, {
      method: body ? "POST" : "GET",
      headers: { "x-app-clave": clave(), ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch (e) {
    const err = new Error("Sin conexión con el servidor"); err.code = 0; throw err;
  }
  if (r.status === 401) { const e = new Error("Clave incorrecta"); e.code = 401; throw e; }
  let j = null;
  try { j = await r.json(); } catch { /* vacío */ }
  if (!r.ok || (j && j.error && !Array.isArray(j))) {
    const e = new Error((j && j.error) || `Error ${r.status}`); e.code = r.status; e.data = j; throw e;
  }
  if (j && r.headers.get("x-sw-cache") === "1") j.__offline = r.headers.get("x-sw-fecha") || true;
  return j;
}
let demoP = null;
function cargarDemo() {
  if (window.DemoAPI) return Promise.resolve();
  if (!demoP) demoP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "demo.js?v=37"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  return demoP;
}

// ---------- toasts ----------
function toast(msg, tipo = "ok", ms = 5200) {
  const t = document.createElement("div");
  t.className = "toast" + (tipo === "error" ? " error" : "");
  t.setAttribute("role", tipo === "error" ? "alert" : "status");
  t.innerHTML = `<div>${msg}</div><button class="x" type="button" aria-label="Cerrar aviso">✕</button>`;
  $(".x", t).onclick = () => t.remove();
  $("#toasts").appendChild(t);
  if (ms) setTimeout(() => t.remove(), ms);
  return t;
}
// (08/11, Lorenzo) cartelito chico abajo a la derecha
function miniAviso(msg, tipo = "error", ms = 4500) {
  const t = document.createElement("div"); t.className = "mini-aviso" + (tipo === "error" ? " error" : ""); t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t); requestAnimationFrame(() => t.classList.add("ve"));
  setTimeout(() => { t.classList.remove("ve"); setTimeout(() => t.remove(), 300); }, ms);
}
// (08/11, Lorenzo) «Optimizador»: últimas 48 h (ayer + hoy), selecciona SOLO los anuncios prendidos con gasto ≥ US$ 20 y ROAS < 1,3
// que están dentro de conjuntos con ROAS < 1,3, dentro de campañas con ROAS < 1,3. No apaga nada: se revisa y se apaga desde la isla.
let optCorriendo = false;
async function optimizador() {
  if (optCorriendo) return; optCorriendo = true;
  const b = $("#b-opt"); if (b) { b.disabled = true; b.textContent = "Buscando…"; }
  try {
    const h = isoAR(new Date()), p = `r:${isoMenos(h, 2)}:${h}`; // (08/11) últimos 3 días, hoy incluido
    if (S.periodo !== p) { S.periodo = p; pintarTodo(); }
    if (!S.datos[p]) S.datos[p] = await api("dash", { q: `&periodo=${p}` });
    const MAL = 1.3;
    // (08/11, Lorenzo) gasto mínimo = medio ticket promedio (AOV) de la oferta en esos días; sin dato, US$ 10
    const aov = new Map((S.datos[p].grupos || []).map((g) => [g.clave, g.metricas?.ventas ? (+g.metricas.facturacion || 0) / g.metricas.ventas : null]));
    const minDe = (c) => { const a = aov.get(c.grupo); return a ? a / 2 : 10; };
    const enOferta = (c) => enG(c, grupoActual());
    const cs = (S.datos[p].campanas || []).filter((c) => prendido(c.estado) && deCuenta(c) && enOferta(c) && (+c.gasto || 0) >= minDe(c) && (c.roas ?? 0) < MAL);
    await Promise.all(cs.map((c) => cargarDetalle(c)));
    const elegidos = [];
    for (const c of cs) for (const st of detDe(c)) {
      if (!prendido(st.estado) || (st.roas ?? 0) >= MAL) continue;
      for (const a of st.anuncios || []) if (prendido(a.estado) && (+a.gasto || 0) >= minDe(c) && (a.roas ?? 0) < MAL) elegidos.push({ a, st, c });
    }
    if (!elegidos.length) { pintarTodo(); miniAviso("No hay anuncios para optimizar en los últimos 3 días."); return; }
    S.sel.clear();
    for (const { a, st, c } of elegidos) S.sel.set("anuncio:" + a.id, { id: a.id, act: c.act, nivel: "anuncio", nombre: a.nombre, estado: a.estado, camp: c.id, cj: st.id });
    // (08/11, Lorenzo) se ve TODO: los malos quedan tildados y sus campañas y conjuntos abiertos, para revisar y tildar más a mano
    S.soloSel = false;
    abrirPadresSel(); pintarTodo(); pintarSoloSel(); pintarBarra();
    toast(`${elegidos.length} anuncio${elegidos.length === 1 ? "" : "s"} tildado${elegidos.length === 1 ? "" : "s"} para optimizar (últimos 3 días: ROAS < 1,3 y gasto de al menos medio ticket promedio de su oferta, en conjuntos y campañas también < 1,3). Sus campañas quedaron abiertas; revisá, tildá o destildá lo que quieras y apagá desde la isla.`, "ok", 8000);
  } catch (e) { miniAviso(`No se pudo buscar: ${e.message}`); }
  finally { optCorriendo = false; if (b) { b.disabled = false; b.textContent = "Optimizador"; } }
}
// Traduce los errores de Meta a algo que se entienda.
function errorClaro(msg = "") {
  const m = String(msg);
  if (/estado de la cuenta|account status|operaciones de escritura|UNSETTLED/i.test(m)) return "la cuenta tiene un pago pendiente o está restringida: Meta no deja editar hasta que se resuelva";
  if (/permis|permission/i.test(m)) return "el Token no tiene permiso en esa cuenta";
  if (/too many|demasiad|rate limit|user request limit/i.test(m)) return "Meta frenó por muchos cambios seguidos: probá en unos minutos";
  return m.replace(/https?:\/\/\S+/g, "").replace(/[:\s]+$/, "").replace(/\s+/g, " ").trim().slice(0, 140) || "error de Meta";
}
function cuentaDe(act) {
  for (const per of Object.keys(S.datos)) { const c = (S.datos[per].campanas || []).find((y) => y.act === act && y.cuenta); if (c) return c.cuenta; }
  return act ? `act_${String(act).replace(/^act_/, "")}` : "Cuenta sin nombre";
}
// Aviso de fallos agrupado por cuenta y motivo, con botón para seleccionarlos en el tablero.
function avisoFallos({ okTx = "", mal, items, que }) {
  const filas = mal.map((x) => { const it = items.find((i) => i.id === x.id) || {}; return { ...x, nivel: it.nivel || x.nivel || "campana", act: it.act || x.act, nombre: x.nombre || it.nombre }; });
  const grupos = new Map();
  for (const f of filas) { const k = cuentaDe(f.act) + "\u0001" + errorClaro(f.error); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(f); }
  const t = toast(`${okTx ? `<p class="t-ok">${okTx}</p>` : ""}<p class="t-tit"><b>✕ ${que} ${filas.length}:</b></p>` +
    [...grupos].map(([k, fs]) => { const [cta, por] = k.split("\u0001"); return `<div class="t-grupo"><b>${esc(cta)}</b> · ${esc(por)}<ul>${fs.map((f) => `<li>${esc(f.nombre || f.id)}</li>`).join("")}</ul></div>`; }).join("") +
    `<button type="button" class="btn chico t-sel">Seleccionar ${filas.length === 1 ? "la que falló" : `las ${filas.length} que fallaron`}</button>`, "error", 0);
  $(".t-sel", t).onclick = () => {
    S.sel.clear();
    for (const f of filas) { const k = `${f.nivel}:${f.id}`, it = buscarItem(k) || f; S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj }); }
    t.remove(); pintarTabla(); pintarBarra();
    toast(`${S.sel.size} seleccionada${S.sel.size === 1 ? "" : "s"} en el tablero.`, "ok", 3000);
  };
}

// ---------- modal ----------
let modalActual = null;
function abrirModal(html, { ancho = false, bloqueado = () => false, alCerrar = null } = {}) {
  cerrarModal();
  const previo = document.activeElement;
  const velo = document.createElement("div");
  velo.className = "velo";
  velo.innerHTML = `<div class="dialogo boceto${ancho ? " ancho" : ""}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  const dlg = $(".dialogo", velo);
  const cerrar = () => { if (bloqueado()) return; velo.remove(); modalActual = null; document.removeEventListener("keydown", tecla, true); alCerrar && alCerrar(); try { previo && previo.focus(); } catch {} };
  const tecla = (e) => {
    if (e.key === "Escape") { e.preventDefault(); cerrar(); }
    if (e.key === "Tab") {
      const f = $$('button:not([disabled]), input, a[href], [tabindex="0"]', dlg);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  velo.addEventListener("pointerdown", (e) => { if (e.target === velo) cerrar(); });
  document.addEventListener("keydown", tecla, true);
  $("#modal-raiz").appendChild(velo);
  modalActual = { velo, dlg, cerrar, set(h) { dlg.innerHTML = h; enfocar(); } };
  const enfocar = () => { const f = $("[data-foco]", dlg) || $("button.pri, button", dlg) || dlg; f.focus({ preventScroll: true }); };
  enfocar();
  return modalActual;
}
function cerrarModal() { if (modalActual) { modalActual.velo.remove(); modalActual = null; } }

// ---------- tema ----------
function temaEfectivo() {
  const t = document.documentElement.getAttribute("data-theme");
  if (t) return t;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function pintarTema() {
  const osc = temaEfectivo() === "dark";
  $$('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", osc ? "#1b1a17" : "#f4efe2"));
}
function alternarTema() {
  const nuevo = temaEfectivo() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", nuevo);
  ls.set("dash_tema", nuevo);
  pintarTema();
}
function temaSistema() {
  document.documentElement.removeAttribute("data-theme");
  ls.del("dash_tema");
  pintarTema();
}

// ---------- badges + menú ----------
function pintarBadges() {
  $("#badges").innerHTML = (DEMO ? `<span class="badge demo" title="Datos falsos, nada toca Meta">DEMO</span>` : "") +
    (dryOn() ? `<span class="badge" title="Todas las escrituras van con dry=1: Meta no se toca">MODO PRUEBA</span>` : "");
}
function pintarMenu() {
  const m = $("#menu");
  const dry = dryOn();
  m.innerHTML = `
    <button class="item" role="menuitemcheckbox" aria-checked="${dry}" id="mi-dry" ${DRY_URL ? "disabled" : ""}>
      <span>Modo prueba<br><small>${DRY_URL ? "forzado por ?dry=1 en la dirección" : "las escrituras no tocan Meta"}</small></span>
      <span class="toggle-chico" aria-hidden="true" ${dry ? 'aria-checked="true"' : ""}><span class="mini"></span></span>
    </button>
    <button class="item" role="menuitemcheckbox" aria-checked="${temaEfectivo() === "dark"}" id="mi-oscuro">
      <span>Modo oscuro<br><small>${document.documentElement.getAttribute("data-theme") ? "elegido a mano" : "sigue al sistema"}</small></span>
      <span class="toggle-chico" aria-hidden="true" ${temaEfectivo() === "dark" ? 'aria-checked="true"' : ""}><span class="mini"></span></span>
    </button>
    <button class="item" role="menuitemcheckbox" aria-checked="${!document.documentElement.classList.contains("sin-tend")}" id="mi-tend">
      <span>Tendencias<br><small>gráfico en las métricas principales</small></span>
      <span class="toggle-chico" aria-hidden="true" ${!document.documentElement.classList.contains("sin-tend") ? 'aria-checked="true"' : ""}><span class="mini"></span></span>
    </button>
    <button class="item" role="menuitem" id="mi-reglas"><span>Reglas<br><small>ver y editar las automáticas</small></span><span aria-hidden="true">⚙</span></button>
    <button class="item" role="menuitem" id="mi-costos"><span>Costos<br><small>qué % cobra cada uno y el ROAS de equilibrio</small></span><span aria-hidden="true">%</span></button>
    <button class="item" role="menuitem" id="mi-log"><span>Registro de acciones<br><small>últimas 50</small></span><span aria-hidden="true">📜</span></button>
    <button class="item" role="menuitem" id="mi-avisos"><span>Activar avisos<br><small id="mi-avisos-tx">…</small></span><span aria-hidden="true">🔔</span></button>
    <button class="item" role="menuitem" id="mi-probar"><span>Probar aviso<br><small>${DEMO ? "muestra uno de ejemplo" : "manda uno a tus equipos"}</small></span><span aria-hidden="true">✉</span></button>
    ${DEMO ? `<button class="item" role="menuitem" id="mi-ejemplos"><span>Avisos de ejemplo<br><small>uno de cada tipo</small></span><span aria-hidden="true">✦</span></button>` : ""}
    <button class="item" role="menuitem" id="mi-sistema"><span>Tema del sistema<br><small>volver a claro/oscuro automático</small></span><span aria-hidden="true">◐</span></button>
    <hr>
    ${DEMO ? `<a class="item" role="menuitem" href="${location.pathname}"><span>Salir del demo</span><span aria-hidden="true">↩</span></a>` : `<button class="item" role="menuitem" id="mi-salir"><span>Salir</span><span aria-hidden="true">↩</span></button>`}`;
  $("#mi-dry").onclick = () => { if (DRY_URL) return; ls.set("dash_dry", dryOn() ? "0" : "1"); pintarBadges(); pintarMenu(); toast(dryOn() ? "Modo prueba prendido: las escrituras van con dry=1." : "Modo prueba apagado: las escrituras tocan Meta de verdad."); };
  $("#mi-tend").onclick = () => { const sin = document.documentElement.classList.toggle("sin-tend"); ls.set("ms_sin_tend", sin ? "1" : "0"); pintarMenu(); $("#mi-tend").focus(); };
  $("#mi-log").onclick = () => { cerrarMenu(); verRegistro(); };
  $("#mi-costos").onclick = () => { cerrarMenu(); verCostos(); };
  $("#mi-reglas").onclick = () => { cerrarMenu(); verReglas(); };
  $("#mi-sistema").onclick = () => { temaSistema(); cerrarMenu(); };
  $("#mi-oscuro").onclick = () => { alternarTema(); pintarMenu(); $("#mi-oscuro").focus(); };
  $("#mi-avisos").onclick = () => { cerrarMenu(); activarAvisos(); };
  $("#mi-probar").onclick = () => { cerrarMenu(); probarAviso(); };
  if ($("#mi-ejemplos")) $("#mi-ejemplos").onclick = () => { cerrarMenu(); avisosEjemplo(); };
  pintarEstadoAvisos();
  const s = $("#mi-salir");
  if (s) s.onclick = () => { ls.del("dash_clave"); ls.del("dash_usuario"); S.datos = {}; S.det.clear(); S.sel.clear(); RK.datos = {}; RK.sel.clear(); RK.fab = null; cerrarMenu(); pintarBarra(); login(); };
}
function abrirMenu() { pintarMenu(); $("#menu").hidden = false; $("#b-menu").setAttribute("aria-expanded", "true"); ($("#menu .item:not([disabled])") || $("#menu")).focus(); }
function cerrarMenu() { $("#menu").hidden = true; $("#b-menu").setAttribute("aria-expanded", "false"); }

async function verRegistro() {
  const m = abrirModal(`<h3>Registro de acciones</h3><p class="mut"><span class="cargador"></span>Cargando…</p>`, { ancho: true });
  try {
    const r = await api("dash_log");
    const xs = Array.isArray(r) ? r : (r.log || r.acciones || r.items || []);
    const fila = (x) => {
      const f = x.creado || x.created_at || x.fecha || x.ts;
      const quien = x.accion || x.tipo || "";
      const dry = x.dry ? ' <span class="estado-tx">prueba</span>' : "";
      const det = x.resumen || x.detalle || x.texto || "";
      return `<li><b>${esc(quien)}</b>${dry} <span class="mut">${f ? esc(new Date(f).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })) : ""}</span>${det ? `<div>${esc(typeof det === "string" ? det : JSON.stringify(det))}</div>` : ""}${!det ? `<div class="pre">${esc(JSON.stringify(x).slice(0, 400))}</div>` : ""}</li>`;
    };
    m.set(`<h3>Registro de acciones</h3>${xs.length ? `<ul class="lista-nombres registro">${xs.map(fila).join("")}</ul>` : `<p class="mut">Todavía no hay acciones registradas.</p>`}<div class="botones"><button class="btn pri" data-cerrar>Cerrar</button></div>`);
  } catch (e) {
    m.set(`<h3>Registro de acciones</h3><div class="err-box">${esc(e.message)}</div><div class="botones"><button class="btn pri" data-cerrar>Cerrar</button></div>`);
  }
  const b = $("[data-cerrar]", m.dlg); if (b) b.onclick = m.cerrar;
}


// ---------- Costos (01/11): qué % cobra cada uno (lo cargado y lo medido en ventas reales) y el ROAS de equilibrio.
// Backend: app-movil?accion=costos (SQL costos_tabla). Los valores se editan en Codicia → Costos, no acá.
const COSTOS_DIAS = [[7, "7 días"], [30, "30 días"], [90, "90 días"]];
const PASARELA_NOMBRE = { mercadopago: "Mercado Pago", card: "Mercado Pago (tarjeta)", stripe: "Stripe", whop: "Whop", impulpay: "Impul Pay" };
const banderaPais = (c) => /^[A-Z]{2}$/.test(c || "") && c !== "XX" ? String.fromCodePoint(...[...c].map((x) => 127397 + x.charCodeAt(0))) + " " + c : "";
const pctTx = (n) => n == null || isNaN(n) ? "—" : NF2.format(Number(n)).replace(/,00$/, "") + " %";
async function verCostos(dias = Number(ls.get("dash_costos_dias", "30")) || 30) {
  ls.set("dash_costos_dias", String(dias));
  const chips = `<div class="periodos" role="group" aria-label="Medido en">${COSTOS_DIAS.map(([k, t]) => `<button type="button" class="btn" data-cdias="${k}" aria-pressed="${k === dias}">${t}</button>`).join("")}</div>`;
  const cab = `<h3>Costos</h3><p class="mut">Lo que cobra cada uno por venta. «Medido» es lo que cobró de verdad en las ventas de los últimos ${dias} días.</p>${chips}`;
  const m = abrirModal(`${cab}<p class="mut"><span class="cargador"></span>Cargando…</p>`, { ancho: true });
  const enganchar = () => {
    $$("[data-cdias]", m.dlg).forEach((b) => b.onclick = () => verCostos(Number(b.dataset.cdias)));
    const c = $("[data-cerrar]", m.dlg); if (c) c.onclick = m.cerrar;
  };
  try {
    const r = await api("costos", { q: `&dias=${dias}` });
    const reglas = r.reglas || [];
    const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const fila = (t, sub, valor, medido) => `<tr><td>${t}${sub ? `<div class="mut">${sub}</div>` : ""}</td><td class="r"><b>${valor}</b></td><td class="r mut">${medido}</td></tr>`;
    const medTx = (x) => x.medido != null ? `${pctTx(x.medido)}<div class="mut">${NF0.format(x.ventas)} ventas</div>` : `<span class="mut">sin ventas</span>`;
    const deRegla = (x, titulo) => {
      const subs = [x.pais ? banderaPais(x.pais) : "", x.base === "net_after_previous" ? "sobre lo que queda" : "sobre el total cobrado",
        x.desde > hoy || (x.categoria === "ganancias" && x.desde) ? `desde el ${x.desde.split("-").reverse().join("/")}` : ""].filter(Boolean).join(" · ");
      const valor = x.tipo === "percentage" ? pctTx(x.valor) : `${x.moneda === "USD" ? "US$" : "$"} ${NF2.format(x.valor)} por venta`;
      return fila(titulo || esc(x.nombre), subs, valor, medTx(x));
    };
    const tabla = (titulo, filas, nota = "") => filas.length ? `<section class="c-bloque"><h4>${titulo}</h4>
      <table class="g-tabla"><thead><tr><th></th><th class="r">Cargado</th><th class="r">Medido</th></tr></thead><tbody>${filas.join("")}</tbody></table>${nota ? `<p class="mut g-nota">${nota}</p>` : ""}</section>` : "";
    const a = r.alquiler, ret = r.retenciones;
    const mp = [
      ...reglas.filter((x) => x.categoria === "payment_gateway" && ["mercadopago", "card"].includes(x.pasarela))
        .map((x) => deRegla(x, x.pasarela === "card" ? "Comisión con tarjeta" : "Comisión de Mercado Pago")),
      ...(a ? [fila("Alquiler de la cuenta (Tomi)", `tope ${a.moneda === "USD" ? "US$" : "$"} ${NF0.format(a.tope_diario)} por día · lo tocó ${NF0.format(a.dias_tope || 0)} de ${NF0.format(a.dias || 0)} días`, pctTx(a.porcentaje), a.medido != null ? pctTx(a.medido) : "—")] : []),
    ];
    const otrasP = ["stripe", "whop", "impulpay"].flatMap((p) => reglas.filter((x) => x.categoria === "payment_gateway" && x.pasarela === p)
      .sort((x, y) => (x.pais ? 0 : 1) - (y.pais ? 0 : 1) || (y.ventas || 0) - (x.ventas || 0))
      .map((x) => deRegla(x, `${PASARELA_NOMBRE[p]}${x.pais ? "" : " · otros países"}`)));
    const plataforma = reglas.filter((x) => x.categoria === "platform").map((x) => deRegla(x, "Impultienda"));
    const impuestos = [
      ...reglas.filter((x) => x.categoria === "ganancias").sort((x, y) => (y.ventas || 0) - (x.ventas || 0)).slice(0, 1)
        .map((x) => { const t = reglas.filter((y) => y.categoria === "ganancias"); const v = t.reduce((s, y) => s + (y.ventas || 0), 0);
          return fila("Ganancias 🇦🇷", `ventas en pesos por Mercado Pago · desde el ${x.desde.split("-").reverse().join("/")}`, pctTx(x.valor), v ? `${pctTx(x.valor)}<div class="mut">${NF0.format(v)} ventas</div>` : `<span class="mut">sin ventas</span>`); }),
      ...(ret && ret.medido != null ? [fila("Retenciones IIBB 🇦🇷", "las descuenta Mercado Pago, varía por provincia", "variable", `${pctTx(ret.medido)}<div class="mut">${NF0.format(ret.ventas)} ventas</div>`)] : []),
      ...reglas.filter((x) => x.categoria === "impuesto").map((x) => deRegla(x, `${esc(x.nombre)} · ${PASARELA_NOMBRE[x.pasarela] || "todas"}`)),
    ];
    const otros = reglas.filter((x) => !["payment_gateway", "platform", "impuesto", "ganancias"].includes(x.categoria)).map((x) => deRegla(x));
    const fijos = (r.fijos || []).map((x) => fila(esc(x.nombre), esc(x.nota || ""), `${x.moneda === "USD" ? "US$" : "$"} ${NF0.format(x.valor)} por mes`, ""));
    const be = (p) => p != null && p < 100 ? NF2.format(1 / (1 - p / 100)) : "—";
    const pas = (r.pasarelas || []).map((p) => `<tr><td>${esc(p.pasarela)}<div class="mut">${NF0.format(p.ventas)} ventas · ${usd0(p.vendido)}</div></td><td class="r">${pctTx(p.pct)}</td><td class="r"><b>${be(p.pct)}</b></td></tr>`);
    m.set(`${cab}
      <div class="g-kpis c-kpis">
        <div class="g-kpi"><div class="mut">Costo por venta (promedio)</div><div class="g-v">${pctTx(r.total_pct)}</div><div class="mut">sin contar la publicidad</div></div>
        <div class="g-kpi"><div class="mut">ROAS de equilibrio</div><div class="g-v">${be(r.total_pct)}</div><div class="mut">por debajo, se pierde plata</div></div>
      </div>
      <section class="c-bloque"><h4>Por medio de pago</h4>
        <table class="g-tabla"><thead><tr><th></th><th class="r">Se va</th><th class="r">Equilibrio</th></tr></thead><tbody>${pas.join("")}</tbody></table>
        <p class="mut g-nota">Suma de todo lo de abajo para cada medio de pago, con Ganancias al 8,5 % en todas las ventas en pesos.</p></section>
      ${tabla("Mercado Pago 🇦🇷", mp, "Cargado = respaldo cuando una venta no está conciliada. Lo que se descuenta es lo que cobró Mercado Pago en cada venta.")}
      ${tabla("Otras pasarelas", otrasP, (r.pasarelas || []).some((p) => p.pasarela === "Impul Pay") && !reglas.some((x) => x.pasarela === "impulpay" && x.categoria === "payment_gateway") ? `<span class="neg">Impul Pay no tiene comisión de pasarela cargada: hoy solo se descuenta el 2 % de Impultienda.</span>` : "")}
      ${tabla("Impultienda", plataforma)}
      ${tabla("Impuestos", impuestos)}
      ${tabla("Otros", otros)}
      ${fijos.length ? tabla("Costos fijos por mes", fijos) : `<section class="c-bloque"><h4>Costos fijos por mes</h4><p class="mut g-nota">No hay ninguno cargado (sueldos, herramientas, suscripciones).</p></section>`}
      <p class="mut g-nota">Medido del ${r.desde.split("-").reverse().join("/")} al ${r.hasta.split("-").reverse().join("/")}. Los porcentajes se cambian en Codicia → Costos.</p>
      <div class="botones"><button class="btn pri" data-cerrar>Cerrar</button></div>`);
  } catch (e) {
    m.set(`${cab}<div class="err-box">${esc(e.message)}</div><div class="botones"><button class="btn pri" data-cerrar>Cerrar</button></div>`);
  }
  enganchar();
}

// ---------- usuario (12/10): cada uno con su mail; título = sección actual ----------
const USUARIOS = { "lorenleiva7@gmail.com": { id: "lorenzo", nombre: "Lorenzo" }, "francoaguero611@gmail.com": { id: "franco", nombre: "Franco" } };
const usuarioActual = () => USUARIOS[ls.get("dash_usuario", "")] || null;
function pintarHola() {
  const h = $(".hola"); if (!h) return;
  const u = usuarioActual();
  h.textContent = u ? `Bienvenido, ${u.nombre}` : "Bienvenido";
}
function pintarTitulo(sec) {
  const t = $(".marca h1"); if (!t) return;
  t.textContent = (!sec && S.vista === "login") ? "Dashboard" : (seccionDe(sec || S.vista)?.nombre || "Dashboard");
}
// ---------- login ----------
const OJO = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
const OJO_NO = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7c2 0 3.7.7 5.1 1.6M22 12s-3.5 7-10 7c-2 0-3.7-.7-5.1-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>`;
function login(msg = "") {
  pararRanking(); S.vista = "login"; pintarTitulo();
  const nav = $("#secciones"); if (nav) nav.hidden = true;
  pintarBarra();
  $("#main").innerHTML = `
    <form class="login boceto" id="f-login" autocomplete="on">
      <h2>Entrar</h2>
      <p>Entrá con tu mail y tu contraseña.</p>
      <label class="sr" for="mail">Mail</label>
      <input class="campo" id="mail" name="email" type="email" autocomplete="username" placeholder="Mail" required data-foco>
      <label class="sr" for="clave">Contraseña</label>
      <div class="con-ojo">
        <input class="campo" id="clave" name="password" type="password" autocomplete="current-password" placeholder="Contraseña" required>
        <button type="button" class="ojo" id="b-ojo" aria-label="Mostrar contraseña" aria-pressed="false">${OJO}</button>
      </div>
      <button class="btn pri" type="submit" id="b-entrar">Entrar</button>
      <div class="error" id="login-err" role="alert">${esc(msg)}</div>
    </form>`;
  $("#mail").focus();
  $("#b-ojo").onclick = () => { // (28/10) ojito: ver lo que se escribe
    const c = $("#clave"), ver = c.type === "password";
    c.type = ver ? "text" : "password";
    const b = $("#b-ojo"); b.innerHTML = ver ? OJO_NO : OJO; b.setAttribute("aria-pressed", String(ver)); b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
  };
  $("#f-login").onsubmit = async (e) => {
    e.preventDefault();
    const mail = $("#mail").value.trim().toLowerCase(), pass = $("#clave").value;
    if (!mail || !pass) return;
    const v = `${mail}|${pass}`; // el servidor compara el hash de «mail|contraseña»
    ls.set("dash_usuario", mail); pintarHola();
    const b = $("#b-entrar"); b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Entrando…`;
    ls.set("dash_clave", v);
    try {
      const d = await api("dash", { q: "&periodo=hoy" });
      S.datos.hoy = d; S.periodo = "hoy"; S.idx = 0;
      abrirInicial();
      eventoPendiente();
    } catch (err) {
      if (err.code === 401) {
        // (07/11) usuarios que solo ven Atención al cliente (Tomi): van a su página
        const r = await fetch("https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/atc?accion=bots", { headers: { "x-app-clave": v } }).catch(() => null);
        if (r && r.ok) { ls.set("dash_rol", "atc"); location.href = "atencion.html"; return; }
        ls.del("dash_clave"); login("Mail o contraseña incorrectos");
      }
      else { login(err.message || "No se pudo conectar"); ls.set("dash_clave", v); }
    }
  };
}

// ---------- carga de datos ----------
async function cargar(forzar = false) {
  const per = S.periodo;
  S.cargando = true; S.error = null; pintarControles();
  if (!S.datos[per]) pintarTodo();
  try {
    const d = await api("dash", { q: `&periodo=${per}${forzar ? "&forzar=1" : ""}` });
    S.datos[per] = d;
    if (forzar) { for (const k of [...S.det.keys()]) if (k.startsWith(per + "|")) S.det.delete(k); cargarProblemas(true); cargarAcciones(true); cargarUltimos(true); }
  } catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    S.error = e.message;
    toast(esc(e.message), "error");
  }
  S.cargando = false;
  if (per !== S.periodo) return;
  ajustarIdx();
  pintarTodo();
  // recargar detalles abiertos
  for (const k of S.open) if (k.startsWith("c:")) { const c = campanaPorId(k.slice(2)); if (c) cargarDetalle(c); }
  if (S.soloSel) { abrirPadresSel(); pintarTabla(); }
}
function grupos() {
  const d = S.datos[S.periodo];
  if (!d?.grupos?.length) return [{ clave: "todas", etiqueta: "Todas", metricas: {} }];
  // (Lorenzo 09/10) «Todas» primero; después de mayor a menor ROAS; sin ROAS al final
  const r = (g) => (g.metricas?.roas == null || isNaN(g.metricas.roas)) ? -Infinity : g.metricas.roas;
  const todas = d.grupos.filter((g) => g.clave === "todas"), resto = d.grupos.filter((g) => g.clave !== "todas");
  return [...todas, ...resto.slice().sort((a, b) => r(b) - r(a))];
}
// (02/12 d, Lorenzo) S.ofSel = oferta entera elegida (todos sus mercados juntos): al abrirla o al cerrarla desde «Por oferta».
// Tocar un mercado o deslizar el carrusel la suelta; tocar la misma oferta otra vez vuelve a «Todas» (30/12).
function grupoActual() { if (S.ofSel) { const v = grupoOferta(S.ofSel); if (v) return v; if (S.datos[S.periodo]) S.ofSel = null; } return grupos()[S.idx] || grupos()[0]; }
const enG = (c, g) => !g || g.clave === "todas" || c.grupo === g.clave || (g.base && String(c.grupo).split("|")[0] === g.base);
function grupoOferta(base) {
  const ms = (S.datos[S.periodo]?.grupos || []).filter((g) => g.clave !== "todas" && String(g.clave).split("|")[0] === base); if (!ms.length) return null;
  const sm = (k) => ms.reduce((t, g) => t + (+g.metricas?.[k] || 0), 0), hay = (k) => ms.some((g) => g.metricas?.[k] != null);
  const r2 = (x) => Math.round(x * 100) / 100, r4 = (x) => Math.round(x * 10000) / 10000;
  const f = sm("facturacion"), ga = sm("ganancia"), gs = sm("gasto"), ov = sm("ventas_principales"), cb = sm("con_bump"), cp = sm("con_post");
  const m = { facturacion: r2(f), ganancia: r2(ga), margen: f ? r4(ga / f) : null, roas: gs ? r2(f / gs) : null, gasto: r2(gs), ventas: sm("ventas"),
    ventas_principales: ov, con_bump: cb, con_post: cp, pct_bump: ov ? r4(cb / ov) : null, pct_post: ov ? r4(cp / ov) : null };
  if (hay("usd_front")) { const uf = sm("usd_front"), up = sm("usd_post");
    Object.assign(m, { usd_front: r2(uf), usd_post: r2(up), post_x: uf ? r2((uf + up) / uf) : null, post_por_venta: ov ? r2(up / ov) : null, ticket_post: ov ? r2((uf + up) / ov) : null, pct_fact_post: uf + up ? r4(up / (uf + up)) : null }); }
  return { clave: "of:" + base, base, oferta: ms[0].oferta, mercado: null, etiqueta: ms[0].oferta || base, bandera: null, fuente: ms.every((g) => g.fuente === "real") ? "real" : "pixel", metricas: m, mercados: ms.length };
}
function ajustarIdx() {
  if (!S.datos[S.periodo]) return;   // (30/12) mientras carga el período no se pierde la oferta o el mercado elegido
  const g = grupos();
  const i = g.findIndex((x) => x.clave === S.grupoClave);
  S.idx = i >= 0 ? i : 0;
  S.grupoClave = g[S.idx].clave;
}
function campanaPorId(id) { return (S.datos[S.periodo]?.campanas || []).find((c) => c.id === id); }

async function cargarDetalle(c, forzar = false) {
  const k = `${S.periodo}|${c.id}`;
  const prev = S.det.get(k);
  if (prev && !forzar && prev.st !== "error") return;
  S.det.set(k, { st: "cargando" });
  pintarTabla();
  try {
    const d = await api("dash_detalle", { q: `&id=${encodeURIComponent(c.id)}&act=${encodeURIComponent(c.act)}&periodo=${S.periodo}` });
    S.det.set(k, { st: "ok", data: d });
  } catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    S.det.set(k, { st: "error", error: e.message });
  }
  pintarTabla();
}

// ---------- montaje ----------
function montar() {
  pararRanking(); S.vista = "dash"; ls.set("dash_seccion", "dash");
  cargarTechos();
  if (location.hash && seccionDe(location.hash.slice(1))) { try { history.replaceState(null, "", location.pathname + location.search); } catch {} }
  pintarNav();
  $("#main").innerHTML = `
    <div class="sel-grupo-caja boceto"><label class="sr" for="sel-grupo">Oferta y mercado</label><select id="sel-grupo" class="sel-grupo"></select><span class="sel-flecha" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5.5 9.5 C 8 12, 10.5 14, 12.2 15.5 C 14 13.6, 16.4 11.6, 18.6 9.2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
    <div class="controles">
      <div class="periodos" role="group" aria-label="Período">${botonesPer("data-per", S.periodo)}</div>
      <div class="hora" id="hora"></div>
      <div class="whop-mini" id="whop-barra" role="status" aria-live="polite"></div>
    </div>
    <div id="avisos"></div>
    <section class="carr" id="carr" aria-roledescription="carrusel" aria-label="Métricas por grupo">
      <button type="button" class="btn flecha prev" id="b-prev" aria-label="Grupo anterior"><span class="izq"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9.5 5.5 C 12 8, 14 10.5, 15.5 12.2 C 13.6 14, 11.6 16.4, 9.2 18.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>
      <div class="etiqueta" id="etiqueta" aria-live="polite"></div>
      <div class="tarjetas" id="tarjetas"></div>
      <button type="button" class="btn flecha next" id="b-next" aria-label="Grupo siguiente"><span class="der"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M9.5 5.5 C 12 8, 14 10.5, 15.5 12.2 C 13.6 14, 11.6 16.4, 9.2 18.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>
      <div class="pos" id="pos"></div>
    </section>
    <section class="mesa-of" id="mesa-of" aria-label="Resultados por oferta"></section>
    <section class="seccion-camp" aria-labelledby="t-camp">
      <div class="cab-tabla">
        <h2 id="t-camp">Campañas <small id="n-camp"></small></h2>
        <span class="cab-der"><span id="acc-barra"></span><button type="button" class="btn chico" id="b-opt" title="Tilda los anuncios que vienen mal en los últimos 3 días (ROAS < 1,3 y gasto de al menos medio ticket promedio de su oferta, en conjuntos y campañas también < 1,3). No apaga nada: revisás y apagás desde la isla.">Optimizador</button><button type="button" class="btn chico" id="b-cmp" aria-haspopup="dialog" title="Cada campaña día por día: gasto, ventas, ROAS, ganancia y CPM">Comparar días</button><button type="button" class="btn chico" id="b-malos" title="Tilda los conjuntos y anuncios con ROAS < 1,3 de las campañas con ROAS < 1,3 (últimos 3 días)">Lo que viene mal</button><button type="button" class="toggle-chico" role="switch" id="t-solosel" aria-checked="${S.soloSel}"><span class="mini" aria-hidden="true"></span><span id="t-solosel-tx">solo seleccionadas</span></button><button type="button" class="btn chico" id="b-cols" aria-haspopup="dialog">Columnas</button><button type="button" class="toggle-chico" role="switch" id="t-apagadas" aria-checked="${S.verApagadas}"><span class="mini" aria-hidden="true"></span><span id="t-apagadas-tx">ver apagadas</span></button></span>
      </div>
      <div class="filtro-camp"><label class="sr" for="f-buscar">Buscar por nombre</label><input type="search" id="f-buscar" class="campo f-buscar" placeholder="Buscar campaña, conjunto o anuncio…" autocomplete="off" value="${esc(S.buscar)}"><label class="sr" for="f-cuenta">Cuenta publicitaria</label><select id="f-cuenta" class="campo f-cuenta"></select></div>
      <div class="tabla-con-reloj"><div class="tabla-caja boceto"><div class="tabla-scroll" id="tabla-scroll"></div></div><div class="riel-reloj" id="riel-reloj" aria-label="Historial de cambios por campaña"></div></div>
    </section>
    <section class="seccion-prob" id="sec-prob" aria-labelledby="t-prob"></section>`;
  $$("[data-per]").forEach((b) => b.onclick = () => cambiarPeriodo(b.dataset.per));
  $("#sel-grupo").onchange = (e) => { const v = e.target.value; if (v.startsWith("of:")) { elegirOferta(v.slice(3)); pintarCarrusel(); pintarTabla(); } else irA(+v); };
  $("#b-prev").onclick = () => paso(-1);
  $("#b-next").onclick = () => paso(1);
  $("#b-cols").onclick = elegirColumnas; pintarBotonCols();
  $("#t-apagadas").onclick = () => { S.verApagadas = !S.verApagadas; ls.set("dash_ver_apagadas", S.verApagadas ? "1" : "0"); $("#t-apagadas").setAttribute("aria-checked", S.verApagadas); pintarTabla(); };
  $("#t-solosel").onclick = alternarSoloSel;
  $("#b-malos").onclick = () => seleccionarMalos();
  $("#b-cmp").onclick = () => compararDias();
  $("#b-opt").onclick = () => optimizador();
  $("#f-cuenta").onchange = (e) => { S.cuenta = e.target.value; ls.set("dash_cuenta", S.cuenta); pintarTabla(); pintarProblemas(); };
  let tb = null;
  $("#f-buscar").oninput = (e) => { clearTimeout(tb); tb = setTimeout(() => { S.buscar = e.target.value; pintarTabla(); }, 150); };
  // (06/11, Lorenzo) diseño Mesa: la oferta se elige solo desde la barra de arriba (sin deslizar ni flechas)
  $("#tabla-scroll").addEventListener("click", (e) => { // (24/10) chips de Acciones y nubecita
    const x = e.target.closest("[data-nube-x]"); if (x) { e.stopPropagation(); S.nube = null; pintarTabla(); return; }
    const ch = e.target.closest("[data-nube]"); if (!ch) return;
    e.stopPropagation(); const a = accionesDe(ch.dataset.nube)[+ch.dataset.nubeI]; if (!a) return;
    S.nube = S.nube && S.nube.id === a.id && S.nube.acc === a ? null : { id: a.id, acc: a }; pintarTabla();
  }, true);
  $("#tabla-scroll").addEventListener("click", clickTabla);
  $("#tabla-scroll").addEventListener("keydown", teclaTabla);
  pintarTodo();
  if (!S.datos[S.periodo]) cargar();
  cargarProblemas(); cargarAcciones(); cargarUltimos(); cargarUmbrales();
}
// (24/10, Lorenzo) «Acciones a realizar»: rectángulo arriba de las métricas; al entrar se abre solo (una vez por sesión) con la lista.
// Tocar una acción → la tabla con esa campaña / conjunto seleccionado y la nubecita con el porqué. Nada se aplica solo.
var ACC = { st: null, data: null, error: null }; // var: la tabla puede pintarse antes de esta línea
const ACC_ORDEN = ["testeo_matar", "reno_matar", "optimizar", "techo", "testeo_dia1", "surf_sug", "surf_espera", "reno_minimo", "lista_horizontal"];
const ACC_TIT = { surf_sug: "Surfeo", testeo_dia1: "Testeos: día 1 en pérdida", testeo_matar: "Testeos para apagar", reno_minimo: "Sacar el gasto mínimo", reno_matar: "Renovaciones para apagar",
  techo: "Techo de la cuenta", lista_horizontal: "Listas para escala horizontal", surf_espera: "Surfear más tarde", optimizar: "Vienen mal hace 48 h: optimizar" };
async function cargarAcciones(forzar = false) {
  if (ACC.st === "cargando") return;
  ACC.st = "cargando"; pintarAccBarra();
  try { ACC.data = await api("dash_acciones", { q: forzar ? "&forzar=1" : "" }); ACC.st = "ok"; }
  catch (e) { ACC.st = "error"; ACC.error = e.message; }
  pintarAccBarra(); pintarTabla();
  let visto = null; try { visto = sessionStorage.getItem("dash_acc_visto"); } catch {}
  const n = (ACC.data?.acciones || []).length;
  if (n && !visto && S.vista === "dash" && !eventoAbierto && !modalActual) {
    try { sessionStorage.setItem("dash_acc_visto", "1"); } catch {}
    // (06/11, Lorenzo) un solo pop-up al entrar: las acciones van como un renglón del pop-up de avisos (botón «Ver acciones»)
    const urg = (ACC.data?.acciones || []).filter((a) => /matar|techo/.test(a.tipo)).length;
    const item = { id: "acc:sesion", tipo: urg ? "error" : "info", titulo: `${n} acci${n === 1 ? "ón" : "ones"} a realizar${urg ? ` (${urg} urgente${urg === 1 ? "" : "s"})` : ""}`, texto: "Sugerencias del manual de la CBO. Nada se aplica solo.", accion: { tipo: "fn", t: "Ver acciones", fn: abrirAcciones } };
    const alPop = (k = 0) => window.AvisosPop ? window.AvisosPop.sumar([item]) : k < 40 ? setTimeout(() => alPop(k + 1), 150) : abrirAcciones();
    alPop();
  }
}
// (24/10 b, Lorenzo) lo que se hace afuera (Ads Manager) también saca la acción: el servidor lee estado, presupuesto y cambios de hoy
// en vivo (caché 5 min); acá se vuelve a pedir cada 5 min y al volver a la app.
setInterval(() => { if (!document.hidden && S.vista === "dash" && $("#carr")) { cargarAcciones(); cargarUltimos(); } }, 5 * 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && S.vista === "dash" && $("#carr")) { cargarAcciones(); cargarUltimos(); } });
// (24/10 b, Lorenzo) Columna «Última modificación»: el cambio más nuevo de cada campaña / conjunto / anuncio (dash_ultimos, 7 días).
var ULT = { st: null, data: null, local: {} };
// (29/10, Lorenzo) lo que se cambia desde el Dashboard aparece en «Última modificación» apenas Meta confirma, sin recargar;
// el registro de actividad de Meta tarda, así que se vuelve a pedir a los 2 y 6 min y gana el cambio más nuevo.
function marcarUltimo(it, e) {
  const t = new Date().toISOString(), ent = { t, quien: "vos (Dashboard)", objeto: it.nombre, nivel: it.nivel, ...e };
  ULT.local[it.id] = ent;
  if (it.nivel !== "campana" && it.camp) ULT.local["camp:" + it.camp] = ent;
}
function refrescarUltimosLuego() { clearTimeout(ULT._t1); clearTimeout(ULT._t2); ULT._t1 = setTimeout(() => cargarUltimos(true), 120000); ULT._t2 = setTimeout(() => cargarUltimos(true), 360000); }
const masNuevo = (a, b) => !a ? b : !b ? a : Date.parse(a.t) >= Date.parse(b.t) ? a : b;
async function cargarUltimos(forzar = false) {
  if (ULT.st === "cargando") return;
  ULT.st = "cargando";
  try { ULT.data = await api("dash_ultimos", { q: forzar ? "&forzar=1" : "" }); ULT.st = "ok"; } catch { ULT.st = "error"; }
  pintarTabla();
}
function ultimaCelda(x, nivel) {
  // (02/11, Lorenzo) solo cambios de PRESUPUESTO: cuándo y de cuánto a cuánto
  const esPres = (e) => e && /budget|presupuesto/i.test((e.tipo || "") + " " + (e.que || ""));
  const d = ULT.data || {}, loc = esPres(ULT.local[x.id]) ? ULT.local[x.id] : null;
  let e = masNuevo(esPres(d.ult?.[x.id]) ? d.ult[x.id] : null, loc), dentro = false;
  const p = nivel === "campana" ? DI.pres?.[String(x.id)] : null;
  if (p) { const ep = { t: p.t, tipo: "budget", que: "Presupuesto", antes: p.de, despues: p.a, quien: p.quien, nivel: "campana" }; if (!e || Date.parse(ep.t) > Date.parse(e.t)) e = ep; }
  if (!e) return ULT.st === "cargando" && !DI.ok ? `<span class="mut">…</span>` : `<span class="mut">—</span>`;
  const num = (v) => { const n = Number(v); return v != null && v !== "" && isFinite(n) ? NF2.format(n) : v; };
  let que;
  if (/budget|presupuesto/i.test(e.tipo + " " + e.que)) que = e.antes != null && e.despues != null ? `Presupuesto ${num(e.antes)} → ${num(e.despues)}` : "Presupuesto";
  else if (/run_status|estado/i.test(e.tipo + " " + e.que) && e.despues) que = /inactiv|pausad|apagad/i.test(e.despues) ? "Apagado" : "Prendido";
  else if (/bid/i.test(e.tipo)) que = e.antes != null && e.despues != null ? `Puja ${num(e.antes)} → ${num(e.despues)}` : "Puja";
  else que = String(e.que || e.tipo || "Cambio").slice(0, 32);
  const en = dentro && e.nivel && e.nivel !== "campana" ? ` <span class="mut">(en ${e.nivel === "anuncio" ? "anuncio" : "conjunto"})</span>` : "";
  const tit = [e.objeto, e.quien ? `por ${e.quien}` : "", new Date(e.t).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ");
  return `<span class="ult-mod" title="${esc(tit)}"><span class="ult-que">${esc(que)}${en}</span><span class="ult-cuando">${esc(haceTx(e.t))}</span></span>`;
}
function pintarAccBarra() {
  const b = $("#acc-barra"); if (!b) return;
  const xs = ACC.data?.acciones || [], n = xs.length;
  const urg = xs.filter((a) => /matar|techo/.test(a.tipo)).length;
  // (24/10 b) botón chico al lado de «Columnas» (antes un rectángulo amarillo grande arriba de las métricas)
  b.innerHTML = `<button type="button" class="btn chico acc-btn" id="b-acc" title="Acciones a realizar (manual de la CBO)" aria-label="Acciones a realizar: ${n}${urg ? `, ${urg} urgentes` : ""}">Acciones<span class="acc-n ${urg ? "mal" : n ? "hay" : ""}">${ACC.st === "cargando" && !ACC.data ? "…" : n}</span></button>`;
  $("#b-acc").onclick = abrirAcciones;
}
function abrirAcciones() {
  const xs = ACC.data?.acciones || [];
  const grupos = ACC_ORDEN.map((t) => [t, xs.filter((a) => a.tipo === t)]).filter(([, l]) => l.length);
  const cuerpo = !xs.length ? `<p class="mut">${ACC.st === "error" ? "No se pudo leer: " + esc(ACC.error) : ACC.data ? "Nada para hacer ahora. ✅" : "Revisando…"}</p>`
    : grupos.map(([t, l]) => `<h4 class="acc-grupo">${esc(ACC_TIT[t] || t)} <small>${l.length}</small></h4><ul class="acc-lista">${l.map((a) => `<li><button type="button" class="acc-it" data-acc-i="${xs.indexOf(a)}">
        <span class="chip-ac ${AC_COLOR[a.tipo]?.(a) || "acento"}">${esc(AC_TX[a.tipo]?.(a) || a.tipo)}</span>
        <span class="acc-nom"><span class="niv-tag niv-${a.nivel}">${NIVEL[a.nivel]?.[0] || ""}</span> ${esc(a.nombre || a.id)}</span>
        ${a.nivel !== "campana" && a.campana_nombre ? `<span class="acc-camp mut">en ${esc(a.campana_nombre)}</span>` : ""}
        <span class="acc-tx">${esc(a.texto || "")}</span><span class="acc-ir">ir ›</span></button></li>`).join("")}</ul>`).join("");
  const m = abrirModal(`<h3>Acciones a realizar</h3><p class="mut">Sugerencias del manual de la CBO de Santi. Tocá una y te llevo a la tabla con eso seleccionado. Nada se aplica solo.</p>
    <div class="acc-cuerpo">${cuerpo}</div><p class="mut acc-pie">${ACC.data?.generado ? `Calculado ${horaCorta(ACC.data.generado)}` : ""} <button class="link" type="button" data-acc-re>Recalcular</button></p>
    <div class="botones"><button type="button" class="btn pri" data-x data-foco>Cerrar</button></div>`, { ancho: true });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-acc-re]", m.dlg).onclick = async () => { m.cerrar(); await cargarAcciones(true); abrirAcciones(); };
  $$("[data-acc-i]", m.dlg).forEach((b) => b.onclick = () => { const a = xs[+b.dataset.accI]; m.cerrar(); irAAccion(a); });
}
async function irAAccion(a) {
  S.nube = { id: a.id, acc: a };
  const it = { n: a.nivel, id: a.id, c: a.campana, a: a.act, nom: a.nombre };
  await mostrarEnTabla(prepararEvento({ t: a.tipo, items: [it] }, [it]));
}
// (24/10, Lorenzo) Anuncios rechazados o con problemas en campañas prendidas. No gastan, así que en la tabla no se veían.
// Lista al fondo del dashboard; sale de dash_problemas (caché 10 min del servidor). Respeta el filtro de cuenta.
const PB = { st: null, data: null, error: null, abierto: ls.get("dash_prob_abierto") === "1" };
async function cargarProblemas(forzar = false) {
  if (PB.st === "cargando") return;
  PB.st = "cargando"; pintarProblemas();
  try { PB.data = await api("dash_problemas", { q: forzar ? "&forzar=1" : "" }); PB.st = "ok"; PB.error = null; }
  catch (e) { PB.st = "error"; PB.error = e.message; }
  pintarProblemas();
}
function pintarProblemas() {
  const sec = $("#sec-prob"); if (!sec) return;
  const xs = (PB.data?.anuncios || []).filter((a) => !S.cuenta || a.act === S.cuenta);
  const nRech = xs.filter((a) => a.estado === "DISAPPROVED").length;
  const cuenta = PB.st === "cargando" && !PB.data ? "…" : String(xs.length);
  const lm = (a) => `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${encodeURIComponent(a.act)}&selected_ad_ids=${encodeURIComponent(a.id)}`;
  const cuerpo = PB.st === "error" && !PB.data ? `<p class="mut">No se pudo leer: ${esc(PB.error)} <button class="link" type="button" data-prob-re>Reintentar</button></p>`
    : !xs.length ? `<p class="mut">${PB.data ? "Ningún anuncio rechazado ni con problemas en campañas prendidas. ✅" : "Revisando…"}</p>`
    : `<ul class="prob-lista">${xs.map((a) => `<li class="prob">
        <div class="prob-cab">${estadoConTx(a.estado)}<b class="prob-nom">${esc(a.nombre)}</b></div>
        <div class="prob-ruta mut">${esc(a.cuenta)} · ${esc(a.campana.nombre)}${a.conjunto?.nombre ? ` › ${esc(a.conjunto.nombre)}` : ""}</div>
        ${a.motivos?.length ? `<div class="prob-motivo">${a.motivos.map(esc).join(" · ")}</div>` : ""}
        <a class="prob-link" href="${lm(a)}" target="_blank" rel="noopener">Abrir en Ads Manager ↗</a>
      </li>`).join("")}</ul>`;
  const err = PB.data?.errores?.length ? `<p class="mut prob-err">⚠ No se pudieron revisar: ${esc(PB.data.errores.join(" · "))}</p>` : "";
  sec.innerHTML = `<details class="prob-det"${PB.abierto ? " open" : ""}>
    <summary><h2 id="t-prob">Anuncios rechazados o con problemas <small class="${xs.length ? "neg" : "mut"}">${cuenta}${nRech ? ` · ${nRech} rechazado${nRech === 1 ? "" : "s"}` : ""}</small></h2></summary>
    <div class="prob-cuerpo">${cuerpo}${err}<p class="mut prob-pie">Solo campañas prendidas · ${PB.data?.generado ? `revisado ${horaCorta(PB.data.generado)}` : ""} <button class="link" type="button" data-prob-re>Actualizar</button></p></div>
  </details>`;
  $("details", sec).ontoggle = (e) => { PB.abierto = e.target.open; ls.set("dash_prob_abierto", PB.abierto ? "1" : "0"); };
  $$("[data-prob-re]", sec).forEach((b) => b.onclick = () => cargarProblemas(true));
}
// (27/10, Lorenzo) Cuentas publicitarias y umbral. Arriba del dashboard: barra fina «Saldo en Whop» (se refresca cada minuto;
// la Mac lo lee de Whop cada 2 min). Al final: solo cuentas en uso (activas con campañas prendidas o gastando), una fila por cuenta
// con barra cuyo LARGO es proporcional al umbral y que se llena con lo gastado sin cobrar. Sale de la función cuentas-umbral.
// El umbral sale de los cobros reales (registro de Meta o tarjeta Whop propia); el lápiz lo pisa a mano.
const API_UMB = "https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/cuentas-umbral";
const UB = { st: null, data: null, error: null, edit: null, whop: null, timer: null, abierto: ls.get("dash_umb_abierto") !== "0" };
const DEMO_UMB = () => { const h = new Date(Date.now() - 3 * 60e3).toISOString(); return { necesita: 2249.5, en24: 70.5, actualizado: h, whop: { saldo: 2800.26, leido_en: h, rechazos: [], ret_hist: [[Date.now() / 1000 - 86400, 2200], [Date.now() / 1000 - 43200, 2820], [Date.now() / 1000, 3008]],
    retenciones: { total: 3008.24, n: 243, chicas: { n: 223, usd: 458.84 }, grandes: { n: 20, usd: 2549.4 }, liberadas24: 60, cobradas24: 757.67,
      proximas: Array.from({ length: 46 }, (_, i) => [Math.floor(Date.now() / 3600e3) * 3600 + (i + 1) * 3600, [14, 4, 0, 6, 58, 34, 62, 54][i % 8] * (i < 30 ? 1 : .4), i === 40 ? 2040 : i % 5 === 0 ? 43.43 : 0]) } },
  rechazadas: [{ act: "9", nombre: "CP20", portafolio: "Laboratorio Nexora", estado: 9, estado_txt: "Período de gracia: todavía gasta", deuda: 17.31, moneda: "USD", tarjeta: "VISA *2873", desde: new Date(Date.now() - 50 * 60e3).toISOString(), link: "https://business.facebook.com/billing_hub/accounts" },
    { act: "8", nombre: "CP23", portafolio: "Portafolio Europa", estado: 3, estado_txt: "Pago necesario: anuncios frenados", deuda: 25360.32, moneda: "ARS", tarjeta: "VISA *9022", desde: new Date(Date.now() - 4 * 3600e3).toISOString(), link: "https://business.facebook.com/billing_hub/accounts" }],
  cuentas: [{ act: "1", nombre: "COL ManualBid", moneda: "USD", saldo: 4.17, umbral: 20, origen: "cobros", falta: 15.83, gasto_dia: 494.2, cobra_en_h: 0.8, tarjeta: "VISA *7892" },
    { act: "2", nombre: "A1 WINNER", moneda: "USD", saldo: 2.03, umbral: 50.5, origen: "cobros", falta: 48.47, gasto_dia: 401.65, cobra_en_h: 2.9, tarjeta: "VISA *1941" },
    { act: "3", nombre: "AR y MX", moneda: "USD", saldo: 400, umbral: 900, origen: "manual", falta: 500, gasto_dia: 1650.2, cobra_en_h: 7.3, tarjeta: "VISA *9830" },
    { act: "4", nombre: "MX ManualBid", moneda: "USD", saldo: 70, umbral: 179, origen: "cobros", falta: 109, gasto_dia: 89.55, cobra_en_h: 37.1, tarjeta: "VISA *2804" },
    { act: "5", nombre: "TESTEOS", moneda: "USD", saldo: 100, umbral: 2000, origen: "cobros", falta: 1900, gasto_dia: 380, cobra_en_h: 47.4, tarjeta: "VISA *2447" },
    { act: "6", nombre: "CLEAN NUTRA", moneda: "USD", saldo: 0, umbral: null, origen: null, falta: null, gasto_dia: 401.65, cobra_en_h: null, tarjeta: "VISA *9095" }] }; };
async function apiUmb(accion, body = null) {
  if (DEMO) return DEMO_UMB();
  const r = await fetch(`${API_UMB}?accion=${accion}`, { method: body ? "POST" : "GET", cache: "no-store",
    headers: { "x-app-clave": clave(), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.error) throw new Error((j && j.error) || `Error ${r.status}`);
  return j;
}
async function cargarUmbrales(forzar = false) {
  if (UB.st === "cargando") return;
  UB.st = "cargando"; pintarUmbrales();
  try { UB.data = await apiUmb(forzar ? "ver&forzar=1" : "ver"); UB.ultVer = Date.now(); UB.whop = UB.data.whop; UB.st = "ok"; UB.error = null; }
  catch (e) { UB.st = "error"; UB.error = e.message; }
  pintarUmbrales(); pintarWhop(); avisarPagosNuevos();
  clearInterval(UB.timer); // la barra de Whop se refresca sola cada minuto mientras el Dashboard está abierto
  UB.timer = setInterval(async () => {
    if (!$("#whop-barra")) { clearInterval(UB.timer); UB.timer = null; return; } // (02/11) vive en el Dashboard (chiquito) y en Umbrales
    if (document.hidden) return;
    // (30/10) cada 5 min relee la sección entera para ver pagos rechazados nuevos (sin pisar un umbral que se está editando)
    if (!UB.edit && Date.now() - (UB.ultVer || 0) > 5 * 60e3) { try { UB.data = await apiUmb("ver"); UB.ultVer = Date.now(); UB.whop = UB.data.whop; pintarUmbrales(); pintarWhop(); avisarPagosNuevos(); return; } catch { /* sigue con Whop */ } }
    try { UB.whop = (await apiUmb("whop_ver")).whop; pintarWhop(); const h = $("#sec-umb .uz-heroe"); if (h && UB.data && !UB.edit) { h.outerHTML = heroeUmb(UB.data); contarUmb($("#sec-umb")); } } catch { /* queda el último */ }
  }, 60e3);
}
async function guardarUmbral(act, valor) {
  try { UB.data = await apiUmb("umbral", { act, umbral: valor }); UB.edit = null; toast("Umbral guardado"); }
  catch (e) { toast(esc(e.message), "error"); }
  pintarUmbrales(); pintarWhop();
}
const plataUmb = (n, mon) => { if (n == null) return "—"; const v = n < 100 ? NF2.format(n) : NF0.format(Math.round(n)); return String(mon || "USD").toUpperCase() === "USD" ? `US$ ${v}` : `${v} ${esc(mon)}`; }; // centavos solo en montos chicos
const haceUmb = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return !iso || isNaN(m) ? "" : m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} días`; };
const tiempoUmb = (h) => h == null ? "" : h < 1 ? "< 1 h" : h < 24 ? `~${Math.round(h)} h` : `~${Math.round(h / 24 * 10) / 10} días`.replace(".", ",");
function pintarWhop() {
  const el = $("#whop-barra"); if (!el) return;
  const w = UB.whop, d = UB.data;
  if (el.classList.contains("whop-mini")) { // (02/11) en el Dashboard: chiquito al costado; tocarlo abre Umbrales
    if (!w) { el.innerHTML = ""; return; }
    const viejoM = Date.now() - Date.parse(w.leido_en) > 10 * 60e3, mal = (d && d.necesita - w.saldo > 0) || (w.rechazos || []).length > 0;
    el.innerHTML = `<button type="button" class="wm${mal ? " mal" : ""}${viejoM ? " viejo" : ""}" title="${viejoM ? "Dato viejo: " + esc(haceUmb(w.leido_en)) : "Ver umbrales y pagos"}"><i class="wm-dot" aria-hidden="true"></i>Saldo EtherFi <b class="num">${usd(w.saldo)}</b></button>`;
    $("button", el).onclick = () => irASeccion("umbrales");
    return;
  }
  if (!w) { el.innerHTML = UB.st === "error" ? "" : `<span class="wb-et">Saldo en EtherFi</span><span class="mut">leyendo…</span>`; return; }
  const viejo = Date.now() - Date.parse(w.leido_en) > 10 * 60e3;
  const falta = d ? d.necesita - w.saldo : 0;
  const nRech = (w.rechazos || []).length;
  const ant = el.dataset.saldo;
  el.classList.toggle("mal", falta > 0 || nRech > 0);
  el.innerHTML = `<span class="wb-et">Saldo en EtherFi</span><b class="wb-saldo num">${usd(w.saldo)}</b>
    <span class="wb-tx">${d ? (falta > 0 ? `<span class="neg">⚠ faltan ${usd0(Math.ceil(falta))} para cubrir los umbrales</span>` : `<span class="wb-ok">✓ cubre todos los umbrales</span>`) : ""}${nRech ? ` · <span class="neg">${nRech} cobro${nRech === 1 ? "" : "s"} rechazado${nRech === 1 ? "" : "s"} hoy</span>` : ""}</span>
    ${w.retenciones ? `<span class="wb-tx">🔒 retenido <b class="num">${usd0(Math.round(w.retenciones.chicas?.usd ?? 0))}</b></span>` : ""}
    <span class="wb-hora mut${viejo ? " neg" : ""}">${viejo ? "⚠ dato viejo" : haceUmb(w.leido_en)}</span>`;
  if (ant && ant !== String(w.saldo)) { el.classList.remove("cambio"); void el.offsetWidth; el.classList.add("cambio"); }
  el.dataset.saldo = String(w.saldo);
}
// (15/11, Lorenzo) Umbrales v3: «el próximo cobro está bien, pero me interesa más saber cuánto me dura el saldo de EtherFi
// y a qué hora es el último cobro antes de quedarme sin saldo». Se simulan los cobros de cada cuenta que paga con EtherFi
// (primer cobro = cobra_en_h; después uno cada umbral ÷ ritmo) y se restan del saldo en orden hasta que uno no entra.
// Estilo sobrio: barras finas con el degradé de Ganancia neta (var(--torna)), sin emojis ni colores de semáforo.
const usdC = (n) => n == null ? "—" : "US$ " + (Math.abs(n) < 100 ? NF2.format(n) : NF0.format(Math.round(n)));
// Las 8 tarjetas de EtherFi (09/11, una por cuenta) comparten el mismo saldo. Otras (Whop, *2447, *9095…) no lo usan.
const TARJ_ETHERFI = ["9830", "7301", "2804", "8594", "7892", "1941", "0934", "6501"];
const l4Umb = (t) => (String(t || "").match(/(\d{4})\s*$/) || [])[1] || null;
const esEtherfi = (c) => TARJ_ETHERFI.includes(l4Umb(c.tarjeta));
const esUsd = (c) => String(c.moneda || "USD").toUpperCase() === "USD";
// «hoy 21:40», «mañana 03:15», «mar 17 09:00» en hora de Argentina
const diaAR = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
const hhmmAR = (ms) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
function cuandoAR(ms) {
  const d = diaAR(ms), hoy = diaAR(Date.now()), man = diaAR(Date.now() + 864e5);
  const pre = d === hoy ? "hoy" : d === man ? "mañana" : new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", weekday: "short", day: "numeric" }).format(ms).replace(".", "").replace(",", "");
  return `${pre} ${hhmmAR(ms)}`;
}
const durUmb = (h) => h == null ? "—" : h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h)} h` : `${NF0.format(Math.round(h / 24 * 10) / 10).replace(".", ",")} días`;
const faltaUmb = (h) => h == null ? "" : h < 1 / 60 ? "ya" : `en ${h < 1 ? Math.round(h * 60) + " min" : h < 48 ? (Math.round(h * 10) / 10).toString().replace(".", ",") + " h" : Math.round(h / 24) + " días"}`;
// Cobros futuros contra el saldo de EtherFi (7 días como máximo)
function simularSaldo(d, saldo) {
  const ahora = Date.now(), base = Date.parse(d?.actualizado) || ahora, fin = ahora + 7 * 864e5;
  const cs = (d?.cuentas || []).filter((c) => esEtherfi(c) && esUsd(c) && c.umbral > 0 && c.gasto_dia > 0 && c.cobra_en_h != null);
  const ev = [];
  for (const c of cs) {
    const paso = (c.umbral / (c.gasto_dia / 24)) * 36e5;
    let t = Math.max(ahora, base + c.cobra_en_h * 36e5);
    for (let i = 0; t <= fin && i < 400; i++, t += paso) ev.push({ t, c, m: c.umbral });
  }
  ev.sort((a, b) => a.t - b.t);
  let queda = saldo, ultimo = null, falla = null, n = 0;
  for (const e of ev) { if (queda + 0.005 >= e.m) { queda -= e.m; ultimo = e; n++; } else { falla = e; break; } }
  const en24 = ev.filter((e) => e.t <= ahora + 864e5).reduce((s, e) => s + e.m, 0);
  return { ev, ultimo, falla, n, queda, en24, cargar24: Math.max(0, Math.ceil(en24 - saldo)), gastoDia: cs.reduce((s, c) => s + c.gasto_dia, 0),
    dura_h: falla ? (falla.t - ahora) / 36e5 : null, nCuentas: cs.length };
}
// números que cuentan desde el valor anterior hasta el nuevo
function contarUmb(raiz) {
  $$("[data-cuenta]", raiz).forEach((el) => {
    const fin = Number(el.dataset.cuenta), ini = Number(UB.cuentas?.[el.dataset.k] ?? 0);
    (UB.cuentas ||= {})[el.dataset.k] = fin;
    if (reducido() || ini === fin) { el.textContent = usdC(fin); return; }
    const t0 = performance.now(), dur = 900;
    const paso = (t) => { const x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3); el.textContent = usdC(ini + (fin - ini) * e); if (x < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  });
}
// Bloque de arriba: saldo · cuánto dura · último cobro que se paga, y la línea de tiempo de los cobros
function heroeUmb(d) {
  const w = UB.whop || d?.whop;
  if (!w) return `<section class="uz-heroe"><div class="uz-b"><div class="uz-lbl">Saldo EtherFi</div><div class="uz-val mut">leyendo…</div></div></section>`;
  const s = simularSaldo(d, w.saldo), viejo = Date.now() - Date.parse(w.leido_en) > 10 * 60e3;
  const corto = s.dura_h != null && s.dura_h < 12;
  const bSaldo = `<div class="uz-b">
      <div class="uz-lbl">Saldo EtherFi</div>
      <div class="uz-val num" data-cuenta="${w.saldo}" data-k="saldo">${usdC(w.saldo)}</div>
      <div class="uz-sub${viejo ? " uz-aviso" : ""}">${viejo ? "dato viejo · " : ""}leído ${haceUmb(w.leido_en)}</div>
    </div>`;
  const bDura = `<div class="uz-b">
      <div class="uz-lbl">Te dura</div>
      <div class="uz-val">${s.falla ? `~${durUmb(s.dura_h)}` : s.nCuentas ? "+7 días" : "—"}</div>
      <div class="uz-sub">${s.falla ? `hasta ${cuandoAR(s.falla.t)} aprox.` : s.nCuentas ? `alcanza para los próximos ${s.n} cobros` : "ninguna cuenta prendida cobra de EtherFi"}</div>
    </div>`;
  const bUlt = `<div class="uz-b">
      <div class="uz-lbl">Último cobro que se paga</div>
      <div class="uz-val">${s.ultimo ? cuandoAR(s.ultimo.t) : s.falla ? "ninguno" : "—"}</div>
      <div class="uz-sub">${s.ultimo ? `${esc(s.ultimo.c.nombre)} · ${usdC(s.ultimo.m)}` : s.falla ? "el próximo cobro ya no entra" : ""}</div>
    </div>`;
  const nota = s.falla
    ? `<p class="uz-nota${corto ? " uz-urg" : ""}"><b>Cargá antes de ${cuandoAR(s.falla.t)}</b> — ahí cobra ${esc(s.falla.c.nombre)} (${usdC(s.falla.m)}) y el saldo ya no alcanza.${s.cargar24 ? ` Para cubrir las próximas 24 h hacen falta <b>${usdC(s.cargar24)}</b> más.` : ""}</p>`
    : s.nCuentas ? `<p class="uz-nota">El saldo cubre todos los cobros de la próxima semana al ritmo actual.</p>` : "";
  return `<section class="uz-heroe${corto ? " corto" : ""}">
    <div class="uz-tres">${bSaldo}${bDura}${bUlt}</div>
    ${lineaUmb(s)}
    ${nota}
    <div class="uz-pie-h"><span>Gastan <b class="num">${usdC(s.gastoDia)}</b>/día las ${s.nCuentas} cuentas con EtherFi</span><span>Cobros en 24 h: <b class="num">${usdC(s.en24)}</b></span></div>
  </section>`;
}
// Línea de tiempo: el tramo cubierto con el degradé, un punto por cobro y la marca de dónde se acaba
function lineaUmb(s) {
  if (!s.ev.length) return "";
  const ahora = Date.now();
  const H = Math.min(7 * 24, Math.max(24, s.falla ? Math.ceil(s.dura_h * 1.35 / 6) * 6 : 48)); // horas que muestra
  const x = (t) => Math.max(0, Math.min(100, ((t - ahora) / 36e5) / H * 100));
  const cub = s.falla ? x(s.falla.t) : 100;
  const paso = H <= 24 ? 6 : H <= 48 ? 12 : 24;
  const marcas = [];
  for (let h = paso; h < H; h += paso) marcas.push(`<span class="uz-tk" style="left:${(h / H * 100).toFixed(2)}%">${cuandoAR(ahora + h * 36e5).replace(/^hoy /, "")}</span>`);
  const pts = s.ev.filter((e) => e.t <= ahora + H * 36e5).slice(0, 160).map((e) => {
    const ok = !s.falla || e.t < s.falla.t;
    return `<i class="uz-pt${ok ? "" : " no"}" style="left:${x(e.t).toFixed(2)}%" title="${esc(`${e.c.nombre} · ${usdC(e.m)} · ${cuandoAR(e.t)}${ok ? "" : " · no alcanza"}`)}"></i>`;
  }).join("");
  return `<div class="uz-linea" aria-label="Cobros de las próximas ${H} h">
    <div class="uz-pista"><span class="uz-cub" style="width:${cub.toFixed(2)}%"></span>${pts}${s.falla ? `<span class="uz-fin" style="left:${cub.toFixed(2)}%"><em>se acaba</em></span>` : ""}</div>
    <div class="uz-eje"><span class="uz-tk uz-tk0">ahora</span>${marcas.join("")}</div>
  </div>`;
}
// Una fila por cuenta: nombre + tarjeta · barra (gastado / umbral) · cuándo cobra · ritmo · umbral editable
function filaUmb(c) {
  const u = c.umbral, pct = u ? Math.min(100, (c.saldo / u) * 100) : 0;
  const cobraMs = c.cobra_en_h != null ? Math.max(Date.now(), (Date.parse(UB.data?.actualizado) || Date.now()) + c.cobra_en_h * 36e5) : null;
  const hF = cobraMs ? (cobraMs - Date.now()) / 36e5 : null;
  const editando = UB.edit === c.act, l4 = l4Umb(c.tarjeta);
  const porDia = u && c.gasto_dia ? c.gasto_dia / u : null;
  const tip = [`${Math.floor(pct)} % del umbral`, porDia ? `~${NF2.format(porDia).replace(/,?0+$/, "")} cobros por día` : "",
    c.origen === "manual" ? "umbral cargado a mano" : c.origen === "cobros" ? "umbral según sus últimos cobros" : c.origen === "aprendido" ? "umbral aprendido" : "sin cobros todavía: tocá el umbral para cargarlo"].filter(Boolean).join(" · ");
  const ant = UB.pAnt?.[c.act] ?? 0;
  return `<li class="uz-fila${hF != null && hF < 1 ? " pronto" : ""}" title="${esc(tip)}">
    <span class="uz-nom"><b>${esc(c.nombre)}</b>${l4 ? `<small class="num">*${l4}</small>` : ""}</span>
    <span class="uz-barra${u ? "" : " sin"}" role="progressbar" aria-label="Gastado de ${esc(c.nombre)} sobre su umbral" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span class="uz-rel" data-p="${pct.toFixed(2)}" style="width:${ant}%"></span></span>
    <span class="uz-monto num">${plataUmb(c.saldo, c.moneda)} <span class="mut">/</span> <button type="button" class="uz-u" data-umb-edit="${esc(c.act)}" aria-label="Cambiar umbral de ${esc(c.nombre)}">${u ? plataUmb(u, c.moneda) : "umbral ?"}</button></span>
    <span class="uz-cobra">${cobraMs ? `<b class="num">${cuandoAR(cobraMs)}</b><small>${faltaUmb(hF)}</small>` : `<span class="mut">—</span>`}</span>
    <span class="uz-ritmo num">${c.gasto_dia ? `${plataUmb(c.gasto_dia, c.moneda)}<small>/día</small>` : `<span class="mut">—</span>`}</span>
    ${editando ? `<form class="umb-form uz-form" data-umb-form="${esc(c.act)}"><label class="sr" for="umb-in">Umbral</label><input id="umb-in" class="campo" type="number" min="0" step="0.01" inputmode="decimal" placeholder="Umbral ${esc(c.moneda)}" value="${c.origen === "manual" ? u : ""}"><button class="btn chico pri" type="submit">Guardar</button>${c.origen === "manual" ? `<button class="btn chico" type="button" data-umb-borrar="${esc(c.act)}">Automático</button>` : ""}<button class="btn chico" type="button" data-umb-cancelar>Cancelar</button><span class="mut">${esc(tip)}</span></form>` : ""}
  </li>`;
}
function listaUmb(xs, titulo, nota) {
  if (!xs.length) return "";
  return `<div class="uz-grupo"><div class="uz-gtit"><h3>${titulo}</h3>${nota ? `<span class="mut">${nota}</span>` : ""}</div>
    <div class="uz-cab" aria-hidden="true"><span>Cuenta</span><span>Avance al umbral</span><span>Gastado / umbral</span><span>Próximo cobro</span><span>Ritmo</span></div>
    <ul class="uz-lista">${xs.map(filaUmb).join("")}</ul></div>`;
}
// el relleno crece desde donde estaba (la primera vez, desde 0)
function crecerUmb(sec) {
  const rs = $$(".uz-rel", sec);
  requestAnimationFrame(() => requestAnimationFrame(() => rs.forEach((r) => { r.style.width = r.dataset.p + "%"; })));
  UB.pAnt = Object.fromEntries($$(".uz-fila", sec).map((li) => [$("[data-umb-edit]", li)?.dataset.umbEdit, Number($(".uz-rel", li)?.dataset.p || 0)]));
}
// (30/10, Lorenzo) «Pagos rechazados»: cuentas con pago pendiente (3 = frenada) o en período de gracia (9 = todavía gasta),
// arriba de los umbrales, con portafolio, deuda y link directo a Facturación y pagos. Las nuevas abren un pop-up (y llega push).
const plataPago = (n, mon) => String(mon || "USD").toUpperCase() === "USD" ? `US$ ${NF2.format(n)}` : `${NF2.format(n)} ${esc(mon)}`;
function filaPago(c) {
  return `<li class="pago${c.estado === 9 ? " gracia" : ""}">
    <span class="pago-nom"><b>${esc(c.nombre)}</b> <span class="mut">${esc(c.portafolio || "")}</span></span>
    <span class="pago-est"><i class="uz-dot${c.estado === 9 ? " gracia" : ""}" aria-hidden="true"></i>${esc(c.estado_txt || "")}${c.desde ? ` <span class="mut">· desde ${haceUmb(c.desde)}</span>` : ""}</span>
    <span class="pago-deuda num">${plataPago(c.deuda, c.moneda)}${c.tarjeta ? ` <span class="mut">${esc(c.tarjeta)}</span>` : ""}</span>
    <a class="btn chico pri" href="${esc(c.link)}" target="_blank" rel="noopener">Pagar</a>
  </li>`;
}
function pagosHTML(xs) {
  if (!xs.length) return `<div class="pagos ok"><h3>Pagos rechazados</h3><p class="mut">Ninguna cuenta con pagos rechazados</p></div>`;
  // (06/11, Lorenzo) plegados de entrada: lo primero que se ve en Umbrales es lo que hay que entender
  const tot = xs.reduce((a, c) => a + (String(c.moneda || "USD").toUpperCase() === "USD" ? +c.deuda || 0 : 0), 0);
  return `<details class="pagos pagos-pleg"><summary><h3>Pagos rechazados <small class="mut">${xs.length} cuenta${xs.length === 1 ? "" : "s"}${tot ? ` · US$ ${NF2.format(tot)}` : ""}</small></h3></summary><ul class="pagos-lista">${xs.map(filaPago).join("")}</ul></details>`;
}
function mostrarPagos(xs, titulo) {
  if (!xs.length) return;
  abrirModal(`<div class="ev ev-peligro">
      <div class="ev-rotulo">Pago rechazado</div>
      <h3 class="ev-titulo">${esc(titulo || (xs.length === 1 ? `Meta no pudo cobrar en ${xs[0].nombre}` : `Meta no pudo cobrar en ${xs.length} cuentas`))}</h3>
      <p class="mut">Entrá a Facturación y pagos y tocá «Pagar ahora».</p>
      <ul class="pagos-lista">${xs.map(filaPago).join("")}</ul>
    </div>
    <div class="botones"><button type="button" class="btn" data-foco data-cerrar-pagos>Listo</button></div>`);
  const b = $("[data-cerrar-pagos]"); if (b) b.onclick = () => cerrarModal();
}
// pop-up dentro de la app cuando aparece una cuenta nueva (o pasa de gracia a frenada) desde la última vez que se miró
function avisarPagosNuevos() {
  const xs = UB.data?.rechazadas; if (!Array.isArray(xs)) return;
  let vistos = {}; try { vistos = JSON.parse(ls.get("dash_pagos_vistos") || "{}"); } catch {}
  const primera = ls.get("dash_pagos_vistos") == null;
  const nuevas = xs.filter((c) => vistos[c.act] !== c.estado);
  ls.set("dash_pagos_vistos", JSON.stringify(Object.fromEntries(xs.map((c) => [c.act, c.estado]))));
  // la primera vez solo avisa lo de las últimas 24 h (no lo viejo)
  const mostrar = primera ? nuevas.filter((c) => c.desde && Date.now() - Date.parse(c.desde) < 864e5) : nuevas;
  if (!mostrar.length) return;
  // (06/11, Lorenzo) va al MISMO pop-up que los demás avisos (uno solo al entrar), no a una ventana aparte
  const alPop = (xs, n = 0) => window.AvisosPop ? window.AvisosPop.sumar(xs) : n < 40 ? setTimeout(() => alPop(xs, n + 1), 150) : (!eventoAbierto && !modalActual && mostrarPagos(mostrar));
  return alPop(mostrar.map((c) => ({ id: `pago:${c.act}:${c.estado}`, tipo: "saldo", titulo: `Pago rechazado: ${c.nombre}`,
    texto: `${c.estado === 9 ? "Período de gracia, todavía gasta" : "Anuncios frenados"} · debe ${String(c.moneda || "USD").toUpperCase() === "USD" ? `US$ ${NF2.format(c.deuda)}` : `${NF2.format(c.deuda)} ${c.moneda}`}${c.portafolio ? ` · ${c.portafolio}` : ""}`,
    accion: c.link ? { tipo: "link", u: c.link, t: "Pagar" } : null })));
}
// push «💳 Pago rechazado» (cuentas-umbral → ev.sec = "pagos", ev.pg = [{a, n, p, e, d, m, t, s, l}])
function mostrarEventoPagos(ev) {
  const xs = (ev.pg || []).map((x) => ({ act: x.a, nombre: x.n, portafolio: x.p, estado: x.e, estado_txt: x.e === 9 ? "Período de gracia: todavía gasta" : "Pago necesario: anuncios frenados", deuda: x.d, moneda: x.m, tarjeta: x.t, desde: x.s, link: x.l }));
  try { const v = JSON.parse(ls.get("dash_pagos_vistos") || "{}"); for (const c of xs) v[c.act] = c.estado; ls.set("dash_pagos_vistos", JSON.stringify(v)); } catch {}
  if (window.AvisosPop) return window.AvisosPop.sumar(xs.map((c) => ({ id: `pago:${c.act}:${c.estado}`, tipo: "saldo", titulo: `Pago rechazado: ${c.nombre}`,
    texto: `${c.estado_txt} · debe ${plataPago(c.deuda, c.moneda).replace(/&amp;/g, "&")}${c.portafolio ? ` · ${c.portafolio}` : ""}`, accion: c.link ? { tipo: "link", u: c.link, t: "Pagar" } : null }))); // (06/11) mismo pop-up único
  mostrarPagos(xs, ev.titulo);
}
function pintarUmbrales() {
  const sec = $("#sec-umb"); if (!sec) return;
  const d = UB.data, xs = d?.cuentas || [];
  const orden = (a, b) => (a.cobra_en_h ?? 1e9) - (b.cobra_en_h ?? 1e9);
  const ef = xs.filter(esEtherfi).sort(orden), otras = xs.filter((c) => !esEtherfi(c)).sort(orden);
  const cuerpo = UB.st === "error" && !d ? `<p class="mut">No se pudo leer: ${esc(UB.error)} <button class="link" type="button" data-umb-re>Reintentar</button></p>`
    : !d ? `<p class="mut">Leyendo cuentas…</p>`
    : `${pagosHTML(d.rechazadas || [])}${heroeUmb(d)}${!xs.length ? `<p class="mut">Ninguna cuenta activa con campañas prendidas.</p>`
      : listaUmb(ef, "Pagan con EtherFi", `${ef.length} cuenta${ef.length === 1 ? "" : "s"} · usan el saldo de arriba`) + listaUmb(otras, "Otras tarjetas", "no descuentan del saldo de EtherFi")}`;
  const pie = `${d?.errores?.length ? `<p class="mut prob-err">${esc(d.errores.join(" · "))}</p>` : ""}`;
  sec.innerHTML = `<header class="uz-top"><h2 class="umb-tit" id="t-umb">Cuentas y umbral <small class="mut">${d ? xs.length : "…"}</small></h2>
      <span class="mut uz-leido">${d?.actualizado ? `Meta leído ${haceUmb(d.actualizado)} · ` : ""}<button class="link" type="button" data-umb-re>Actualizar</button></span></header>
    <div class="prob-cuerpo">${cuerpo}${pie}</div>`;
  $$("[data-umb-re]", sec).forEach((b) => b.onclick = () => cargarUmbrales(true));
  $$("[data-umb-edit]", sec).forEach((b) => b.onclick = (e) => { e.stopPropagation(); UB.edit = UB.edit === b.dataset.umbEdit ? null : b.dataset.umbEdit; pintarUmbrales(); $("#umb-in", sec)?.focus(); });
  $$("[data-umb-cancelar]", sec).forEach((b) => b.onclick = () => { UB.edit = null; pintarUmbrales(); });
  $$("[data-umb-borrar]", sec).forEach((b) => b.onclick = () => guardarUmbral(b.dataset.umbBorrar, null));
  crecerUmb(sec); contarUmb(sec);
  $$("[data-umb-form]", sec).forEach((f) => f.onsubmit = (e) => { e.preventDefault(); const v = $("#umb-in", f).value.trim(); if (v === "") return; guardarUmbral(f.dataset.umbForm, Number(v.replace(",", "."))); });
}
const horaCorta = (iso) => { try { return new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }); } catch { return ""; } };
function pintarTodo() { pintarControles(); pintarAvisos(); pintarCarrusel(); pintarTabla(); pintarBarra(); }

function pintarControles() {
  const h = $("#hora"); if (!h) return;
  const pp = $(".controles .periodos"); if (pp) { pp.innerHTML = botonesPer("data-per", S.periodo); $$("[data-per]", pp).forEach((b) => b.onclick = () => cambiarPeriodo(b.dataset.per)); }
  const d = S.datos[S.periodo];
  const hora = d ? hhmm(d.cache?.hora || d.generado) : null;
  let tx = "";
  if (d?.__offline) tx = `<span class="aviso">Sin conexión: datos guardados de las ${hora}</span>`;
  else if (d?.cache?.de_cache) tx = `<span class="aviso" title="${esc(d.cache.aviso || "")}">Datos de las ${hora} (Meta sin cupo)</span>`;
  else if (d) tx = `<span>Datos de las <b class="num">${hora}</b></span>`;
  else tx = `<span>${S.cargando ? "Cargando…" : ""}</span>`;
  h.innerHTML = tx;
  const br = $("#b-ref"); if (br) br.classList.toggle("cargando", !!S.cargando);
}
function pintarAvisos() {
  const a = $("#avisos"); if (!a) return;
  const d = S.datos[S.periodo];
  let h = "";
  if (S.error && !d) h += `<div class="hint error boceto">No se pudieron traer los datos: ${esc(S.error)}. Tocá ↻ para reintentar.</div>`;
  if (d?.errores?.length) h += `<div class="hint boceto">⚠ Faltan datos: ${esc(d.errores.join(" · "))}</div>`;
  a.innerHTML = h;
}

// ---------- carrusel ----------
// (19/12, Lorenzo) «profit real»: en «Todas», a la ganancia se le descuentan los gastos de la sección Gastos (IA y herramientas:
// APIMart, ElevenLabs, Gemini, AWS, RunPod + suscripciones fijas) del mismo período. La sección Gastos queda igual.
// Por oferta/mercado no se descuenta (esos gastos son de toda la empresa). Se trae de la Edge Function «gastos» y se guarda 10 min.
const GIA = {};
function fechasPeriodo(p) {
  const h = isoAR(new Date()), menos = (n) => new Date(Date.parse(h + "T12:00:00Z") - n * 86400e3).toISOString().slice(0, 10);
  if (p === "hoy") return [h, h]; if (p === "ayer") return [menos(1), menos(1)]; if (p === "3d") return [menos(2), h];
  const r = /^r:(\d{4}-\d{2}-\d{2}):(\d{4}-\d{2}-\d{2})$/.exec(p || ""); return r ? [r[1], r[2]] : null;
}
function gastosIA(p) {
  const f = fechasPeriodo(p); if (!f) return null;
  const k = f.join(":"), c = GIA[k];
  if (c && (c.st === "cargando" || Date.now() - c.t < 600e3)) return c.st === "ok" ? c : null;
  GIA[k] = { st: "cargando", t: Date.now() };
  fetch(`https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/gastos?accion=ver&desde=${f[0]}&hasta=${f[1]}`, { cache: "no-store", headers: { "x-app-clave": clave() } })
    .then((r) => r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)))
    .then((d) => { GIA[k] = { st: "ok", t: Date.now(), total: +d.total || 0, servicios: (d.servicios || []).filter((x) => x.total > 0) }; if (S.periodo === p) pintarCarrusel(); })
    .catch(() => { GIA[k] = { st: "error", t: Date.now() - 540e3 }; }); // reintenta al minuto
  return null;
}
function metricasHTML(g) {
  // (06/11, Lorenzo) diseño «Mesa»: fila 1 grande (Ganancia neta, Facturación, ROAS, Margen) + fila 2 bajita (Gasto, CPA, Ticket, % Post-compra).
  // La comparación con ayer (window.MesaTend) aparece solo cuando hay datos de ayer a la misma hora; si no, no se muestra nada inventado.
  let m = g.metricas || {};
  const ganBruta = m.ganancia;
  const gia = g.clave === "todas" && !S.ofSel && ganBruta != null ? gastosIA(S.periodo) : null;
  if (gia) { const neta = Math.round((ganBruta - gia.total) * 100) / 100; m = { ...m, ganancia: neta, margen: m.facturacion ? neta / m.facturacion : m.margen }; }
  const gan = m.ganancia;
  const giaTit = gia ? esc(gia.servicios.map((x) => `${x.nombre} US$ ${NF2.format(x.total)}`).join(" · ")) : "";
  const giaSub = gia ? `<div class="sub num" title="${giaTit}">ya descontados ${usdG(gia.total)} de IA y herramientas (antes ${usdG(ganBruta)})</div>` : "";
  const tend = (campo, valor, neutro) => (window.MesaTend ? window.MesaTend(g, campo, valor, neutro) : "");
  const c = (lbl, val, cls, campo, valor, neutro) => `<div class="met boceto ${cls || ""}"><div class="lbl">${lbl}</div><div class="v-fila"><div class="val num">${val}</div>${campo ? tend(campo, valor, neutro) : ""}</div></div>`;
  return `
    <div class="mesa-fila1">
      ${c("Ganancia neta", usdG(gan), "heroe " + (gan == null ? "" : gan < 0 ? "neg" : "gana"), "ganancia", ganBruta)}
      ${c("Facturación", usdG(m.facturacion), "", "facturacion", m.facturacion)}
      ${c("ROAS", `<span class="roas chip-roas">${roasTx(m.roas)}</span>`, "k-blanca", "roas", m.roas)}
      ${c("Margen", pct(m.margen), "k-blanca", "margen", (g.metricas || {}).margen)}
    </div>
    <div class="mesa-fila2">
      ${c("Gasto en Meta", usdG(m.gasto), "ancha", "gasto", m.gasto, true)}
      ${c("CPA", m.ventas ? usdG(m.gasto / m.ventas) : "—")}
      ${c("Ticket promedio", m.ventas ? usdG(m.facturacion / m.ventas) : "—")}
      ${c("Ventas", m.ventas != null ? ent(m.ventas) : "—", "", "ventas", m.ventas).replace(/<\/div>$/, `<div class="sub num pv-sub">compras reales</div></div>`)}
    </div>
    ${S.secAbierto ? secundariasHTML(g) : ""}
    <div class="sec-fila"><button type="button" class="sec-link" data-sec aria-expanded="${!!S.secAbierto}">${S.secAbierto ? "Ocultar métricas secundarias" : "Ver métricas secundarias"}<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>`;
}
// (16/11, Lorenzo) fila 2: «Post-venta ×N» = (facturación front + post) ÷ front de esos clientes, con «+US$ X por venta»
const xTx = (n) => n == null || isNaN(n) ? "—" : "×" + NF2.format(n);
function postVentaHTML(m) {
  const sub = m.post_por_venta != null ? `+${usdG(m.post_por_venta)} por venta` : "";
  return `<div class="met boceto"><div class="lbl">Post-venta</div><div class="v-fila"><div class="val num">${xTx(m.post_x)}</div></div>${sub ? `<div class="sub num pv-sub">${sub}</div>` : ""}</div>`;
}
// (16/11, Lorenzo) «Conversión por paso» (solo por oferta × mercado): OTO = compras ÷ ventas front; DS = compras ÷ (ventas front − OTO del paso)
const nombreCorto = (t) => String(t || "").split(" · ")[0].replace(/\s*\([^)]*\)\s*$/, "").trim();
function pasosHTML(m) {
  const ps = (m.pasos || []).filter((p) => p.titulo || p.oto_n || p.ds_n);
  if (!ps.length) return "";
  const pc = (x) => x == null ? "—" : NF1.format(x * 100) + " %";
  const celda = (v, n) => `<td><span class="num">${pc(v)}</span><small class="num">${ent(n)}</small></td>`;
  return `<div class="met met-chica boceto pv-pasos"><div class="lbl">Conversión por paso</div>
    <table><thead><tr><th></th><th>OTO</th><th>DS</th></tr></thead><tbody>
    ${ps.map((p, i) => `<tr><th scope="row" title="${esc(p.titulo || "")}"><b>${i + 1}</b>${esc(nombreCorto(p.titulo) || "—")}</th>${celda(p.oto, p.oto_n)}${celda(p.ds, p.ds_n)}</tr>`).join("")}
    </tbody></table></div>`;
}
// (03/11, Lorenzo) métricas secundarias del grupo (las de Ads Manager que no están arriba), sumadas de sus campañas
function secundariasHTML(g) {
  const d = S.datos[S.periodo] || {};
  const cs = (d.campanas || []).filter((c) => enG(c, g) && deCuenta(c));
  const T = cs.reduce((t, c) => { t.g += +c.gasto || 0; t.imp += +c.impresiones || 0; t.cl += +c.clics || 0; t.vis += +c.visitas || 0; t.car += +c.carritos || 0; t.pi += +c.pagos_iniciados || 0; t.v += +c.ventas || 0;
    // frecuencia = impresiones ÷ alcance (Meta da el alcance exacto por campaña)
    if (c.frecuencia > 0 && c.impresiones) { t.fi += +c.impresiones; t.alc += c.alcance > 0 ? +c.alcance : c.impresiones / c.frecuencia; }
    if (c.retencion != null && c.impresiones) { t.rw += c.retencion * c.impresiones; t.ri += +c.impresiones; }
    if (c.retencion_3s != null && c.impresiones) { t.hw += c.retencion_3s * c.impresiones; t.hi += +c.impresiones; } return t; },
    { g: 0, imp: 0, cl: 0, vis: 0, car: 0, pi: 0, v: 0, fi: 0, alc: 0, rw: 0, ri: 0, hw: 0, hi: 0 });
  const dv = (a, b) => b ? a / b : null, n = (x) => x == null ? "—" : ent(Math.round(x)), p = (x) => x == null ? "—" : pct(x), u = (x) => x == null ? "—" : usdG(x);
  const m0 = g.metricas || {};
  // (06/11, Lorenzo) por orden de importancia
  // (16/11, Lorenzo) bloque post-venta después de Ventas: US$ post-venta, por venta, ticket con post-venta, % clientes, % de la facturación, % Order bump
  // (19/12, Lorenzo) «Ventas» pasó a la fila principal; acá van el Post-venta ×N y el costo de IA del período
  const gia = g.clave === "todas" && !S.ofSel ? gastosIA(S.periodo) : null;
  const M = [["Post-venta", xTx(m0.post_x), m0.post_por_venta != null ? `+${usdG(m0.post_por_venta)} por venta` : "(front + post) ÷ front"],
    ["Profit neto por venta", m0.ventas && m0.ganancia != null ? usdG(m0.ganancia / m0.ventas) : "—", "(facturación − comisiones − Meta) ÷ ventas"],
    ["Costo de IA", gia ? usdG(gia.total) : (g.clave === "todas" && !S.ofSel ? "…" : "—"), gia ? (gia.servicios.slice(0, 3).map((x) => `${x.nombre} ${NF0.format(x.total)}`).join(" · ") || "herramientas y suscripciones") : "solo en «Todas»"],
    ["US$ post-venta", u(m0.usd_post), "OTO + downsells"], ["Post-venta por venta", u(m0.post_por_venta), "post ÷ ventas front"],
    ["Ticket con post-venta", u(m0.ticket_post), "(front + post) ÷ ventas"],
    ["% clientes con post-venta", m0.pct_post != null ? pct1(m0.pct_post) : "—", m0.con_post != null ? `${ent(m0.con_post)} de ${ent(m0.ventas_principales ?? m0.ventas)} ventas` : ""],
    ["% de la facturación", m0.pct_fact_post != null ? pct1(m0.pct_fact_post) : "—", "post ÷ total"],
    ["% Order bump", m0.pct_bump != null ? pct(m0.pct_bump) : "—", m0.con_bump != null ? `${ent(m0.con_bump)} de ${ent(m0.ventas_principales ?? m0.ventas)} ventas` : ""],
    ["__pasos__"],
    ["Costo por pago iniciado", u(dv(T.g, T.pi)), "gasto ÷ pagos iniciados"],
    ["Conv. de la landing", p(dv(T.v, T.vis)), "ventas ÷ visitas"], ["Costo por carrito", u(dv(T.g, T.car)), "gasto ÷ carritos"],
    ["CTR", p(dv(T.cl, T.imp)), "clics ÷ impresiones"], ["CPM", u(T.imp ? (T.g / T.imp) * 1000 : null), "costo por mil"], ["CPC", u(dv(T.g, T.cl)), "costo por clic"],
    ["Retención 3 s", p(T.hi ? T.hw / T.hi : null), "vieron los primeros 3 s"], ["Conv. del checkout", p(dv(T.v, T.pi)), "ventas ÷ pagos iniciados"],
    ["Costo por visita", u(dv(T.g, T.vis)), "gasto ÷ visitas"], ["Pagos iniciados", n(T.pi), "llegaron al checkout"], ["Carritos", n(T.car), "agregaron al carrito"],
    ["Visitas a la landing", n(T.vis), "cargaron la página"], ["Frecuencia", T.alc ? NF2.format(T.fi / T.alc) : "—", "veces que lo ve cada uno"], ["Impresiones", n(T.imp), "veces que se mostró"],
    ["Clics", n(T.cl), "en el enlace"], ["Video completo", p(T.ri ? T.rw / T.ri : null), "ThruPlay ÷ impresiones"]];
  return `<div class="sec-grid">${M.map(([l, v, sub]) => l === "__pasos__" ? (g.clave !== "todas" ? pasosHTML(m0) : "")
    : `<div class="met met-chica boceto"><div class="lbl">${l}</div><div class="val num">${v}</div><div class="sub">${sub}</div></div>`).join("")}</div>`;
}
// (24/11, Lorenzo) switch «Tendencias» en el menú de hamburguesa: saca/pone el gráfico de las métricas principales; se recuerda en este navegador
try { if (localStorage.getItem("ms_sin_tend") === "1") document.documentElement.classList.add("sin-tend"); } catch {}
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sec]"); if (!b) return; S.secAbierto = !S.secAbierto; pintarCarrusel(); });
function pintarCarrusel() {
  const t = $("#tarjetas"); if (!t) return;
  const gs = grupos(); const g = grupoActual(); const n = gs.length;
  const d = S.datos[S.periodo];
  const al = aliasPriv(gs), P = modoPriv();
  $("#etiqueta").innerHTML = `${g.bandera && !P ? `<span class="ban" aria-hidden="true">${esc(g.bandera)}</span>` : ""}<h2>${esc(P ? al(g) : g.etiqueta || g.oferta || "Todas")}</h2>${g.clave === "todas" ? `<small>general</small>` : g.base ? `<small>${g.mercados} ${g.mercados === 1 ? "mercado" : "mercados"}</small>` : ""}`;
  if (!d) t.innerHTML = `<div class="met boceto esqueleto" style="grid-column:1/-1"></div>`;
  else t.innerHTML = metricasHTML(g);
  if (S.dir && !reducido()) { t.classList.remove("entra-der", "entra-izq"); void t.offsetWidth; t.classList.add(S.dir > 0 ? "entra-der" : "entra-izq"); }
  S.dir = 0;
  $("#b-prev").disabled = !S.ofSel && S.idx <= 0;
  $("#b-next").disabled = S.idx >= n - 1;
  $("#pos").innerHTML = (n > 1 && n <= 16 ? `<div class="puntos">${gs.map((x, i) => `<button type="button" class="punto" data-ir="${i}" aria-label="Ir a ${esc(P ? al(x) : x.etiqueta)}" ${i === S.idx && !S.ofSel ? 'aria-current="true"' : ""}></button>`).join("")}</div>` : "") + `<span class="contador num">${S.ofSel ? "oferta" : `${S.idx + 1} / ${n}`}</span>`;
  $$("[data-ir]").forEach((b) => b.onclick = () => irA(+b.dataset.ir));
  pintarOfertasMesa(gs);
  const sg = $("#sel-grupo");
  if (sg) {
    // (30/12, Lorenzo) el desplegable siempre muestra lo elegido: Todas, una oferta entera o un mercado
    const op = (v, tx, on) => `<option value="${esc(v)}"${on ? " selected" : ""}>${esc(tx)}</option>`;
    const ofs = ofertasJuntas(gs), tx = (x) => P ? al(x) : (x.bandera ? x.bandera + " " : "") + (x.etiqueta || x.oferta || "Todas");
    sg.innerHTML = gs.map((x, i) => x.clave === "todas" ? op(i, tx(x), !S.ofSel && i === S.idx) : "").join("")
      + ofs.map((o, k) => { const nom = P ? "Oferta " + (k + 1) : o.nombre;
        return `<optgroup label="${esc(nom)}">${op("of:" + o.base, `${nom} · ${o.mercados.length === 1 ? "1 mercado" : "todos los mercados"}`, S.ofSel === o.base)}${o.mercados.map((m) => op(m.i, tx(m.g), !S.ofSel && m.i === S.idx)).join("")}</optgroup>`; }).join("");
  }
}
// (25/11, Lorenzo) modo grabación (ojito al lado de «Resultados en vivo»): sin nombres de ofertas, banderas, campañas ni avisos;
// cada oferta pasa a «Oferta 1, 2…» según su ganancia. Solo quedan los números.
function modoPriv() { return document.documentElement.classList.contains("modo-priv"); }
function aliasPriv(gs) {
  const m = new Map();
  gs.filter((g) => g.clave !== "todas").sort((a, b) => (b.metricas?.ganancia ?? -Infinity) - (a.metricas?.ganancia ?? -Infinity)).forEach((g, k) => m.set(g.clave, "Oferta " + (k + 1)));
  return (g) => g.clave === "todas" ? "Todas" : m.get(g.clave) || "Oferta";
}
window.MesaPriv = () => { try { pintarCarrusel(); } catch {} };
// (06/11, Lorenzo) «Por oferta»: una tarjeta por oferta con su ganancia, ROAS y gasto
// (02/12, Lorenzo) una tarjeta por OFERTA con todos sus mercados sumados (sin bandera: puntito verde si gana, rojo si pierde).
// Tocar la tarjeta despliega abajo sus mercados (las tarjetas de antes, con bandera); tocar un mercado lo muestra arriba.
// Link «Desglosar por mercado» abajo a la derecha: abre todas las ofertas a la vez («Juntar por oferta» las cierra).
// (02/12 c, Lorenzo) una sola oferta abierta a la vez; la animación de apertura corre solo al tocar (no en cada repintado)
const OF_ABIERTAS = new Set(); let OF_NACE = null;
// (02/12 g, Lorenzo) cambio fluido entre ofertas: OF_PEND = repintado pendiente (se hace al terminar la animación); OF_QUIETO = no repintar «Por oferta»
let OF_PEND = null, OF_QUIETO = false;
const baseOf = (g) => String(g.clave).split("|")[0];
function ofertasJuntas(gs) {
  const m = new Map();
  gs.forEach((g, i) => { if (g.clave === "todas") return; const k = baseOf(g);
    const e = m.get(k) ?? { base: k, nombre: g.oferta || g.etiqueta || k, mercados: [], gan: null, gasto: 0, fact: 0 }; m.set(k, e);
    const x = g.metricas || {}; e.mercados.push({ g, i });
    if (x.ganancia != null && isFinite(x.ganancia)) e.gan = (e.gan ?? 0) + +x.ganancia;
    e.gasto += +x.gasto || 0; e.fact += +x.facturacion || 0; });
  return [...m.values()].map((e) => ({ ...e, roas: e.gasto ? e.fact / e.gasto : null,
    mercados: e.mercados.sort((a, b) => (b.g.metricas?.ganancia ?? -Infinity) - (a.g.metricas?.ganancia ?? -Infinity)) }))
    .sort((a, b) => (b.gan ?? -Infinity) - (a.gan ?? -Infinity));
}
function pintarOfertasMesa(gs) {
  const box = $("#mesa-of"); if (!box || OF_QUIETO) return;
  const ofs = ofertasJuntas(gs);
  if (!ofs.length || !S.datos[S.periodo]) { box.innerHTML = ""; return; }
  const scroll = $(".mesa-of-lista", box)?.scrollLeft || 0;
  const al = aliasPriv(gs), P = modoPriv();
  const alOf = new Map(ofs.map((o, k) => [o.base, "Oferta " + (k + 1)]));
  // (30/12, Lorenzo) la oferta desplegada es SIEMPRE la elegida (acá, en el desplegable o deslizando); sin oferta elegida, ninguna
  const act = grupoActual(), actBase = act && act.clave !== "todas" ? (act.base || baseOf(act)) : null;
  OF_ABIERTAS.clear(); if (actBase) OF_ABIERTAS.add(actBase);
  const abierta = ofs.find((o) => OF_ABIERTAS.has(o.base)) || null, nace = OF_NACE; OF_NACE = null;
  const pt = (v) => `<span class="mo-pt ${v == null ? "" : v < 0 ? "neg" : "gana"}" aria-hidden="true"></span>`;
  const tarjMerc = ({ g, i }) => { const m = g.metricas || {}, gan = m.ganancia;
    return `<button type="button" class="mesa-of-t merc${i === S.idx ? " act" : ""}" data-ir-of="${i}"><span class="mo-cab">${g.bandera && !P ? `<span class="ban" aria-hidden="true">${esc(g.bandera)}</span>` : ""}<b>${esc(P ? al(g) : g.mercado || g.etiqueta || "")}</b></span>
      <span class="mo-e">Ganancia</span><span class="mo-v num ${gan == null ? "" : gan < 0 ? "neg" : "gana"}">${usdG(gan)}</span>
      <span class="mo-pills"><span class="roas ${colorRoas(m.roas)}">${roasTx(m.roas)}</span><span class="mo-g num">${usdG(m.gasto)} gastados</span></span>${window.MesaOfTend ? window.MesaOfTend(g.clave) : ""}</button>`; };
  const panelIn = (o) => `<div class="mo-merc-in"><div class="mo-merc-cab"><b>${esc(P ? alOf.get(o.base) : o.nombre)}</b> <small>por mercado</small></div>
      <div class="mesa-of-lista">${o.mercados.map((x, k) => tarjMerc(x).replace('<button ', `<button style="--k:${k}" `).replace(" act\"", S.ofSel ? "\"" : " act\"")).join("")}</div></div>`;
  box.innerHTML = `<div class="mesa-of-cab"><h3>Por <b class="mo-nom" data-text="oferta">oferta</b> <small>${ofs.length} ofertas</small></h3><span class="mesa-of-fl"><button type="button" class="btn icono chico" data-of="-1" aria-label="Ofertas anteriores">‹</button><button type="button" class="btn icono chico" data-of="1" aria-label="Más ofertas">›</button></span></div>
    <div class="mesa-of-lista${abierta ? " con-abierta" : ""}">${ofs.map((o) => { const ab = OF_ABIERTAS.has(o.base), n = o.mercados.length;
      return `<button type="button" class="mesa-of-t of-gen${ab ? " abierta" : ""}${o.base === actBase ? " act" : ""}" data-of-base="${esc(o.base)}" aria-expanded="${ab}" title="Tocá para ver cada mercado"><span class="mo-cab"><b class="mo-nom" data-text="${esc(P ? alOf.get(o.base) : o.nombre)}">${esc(P ? alOf.get(o.base) : o.nombre)}</b><small class="mo-nm">${n} ${n === 1 ? "mercado" : "mercados"}<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></small></span>
        <span class="mo-e">Ganancia</span><span class="mo-v num ${o.gan == null ? "" : o.gan < 0 ? "neg" : "gana"}">${usdG(o.gan)}</span>
        <span class="mo-pills"><span class="roas ${colorRoas(o.roas)}">${roasTx(o.roas)}</span><span class="mo-g num">${usdG(o.gasto)} gastados</span></span>${window.MesaOfTend ? window.MesaOfTend(o.mercados.map((x) => x.g.clave)) : ""}</button>`; }).join("")}</div>
    ${[abierta].filter(Boolean).map((o) => `<div class="mesa-of-merc${nace === o.base ? " nace" : ""}">${panelIn(o)}</div>`).join("")}
    <div class="sec-fila"><button type="button" class="sec-link" data-of-desg aria-expanded="${!!abierta}">${abierta ? "Cerrar mercados" : "Desglosar por mercado"}<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div>`;
  const lista = $(".mesa-of-lista", box); lista.scrollLeft = scroll;
  // (02/12 f, Lorenzo) los mercados también se van con animación: se pliegan y recién ahí se repinta
  const conSalida = (fn) => { const m = $(".mesa-of-merc", box); if (!m || reducido() || m.classList.contains("sale")) return fn();
    m.classList.remove("nace"); m.classList.add("sale"); $(".mesa-of-lista.con-abierta", box)?.classList.add("cerrando");
    $$(".mesa-of-t.of-gen.abierta", box).forEach((x) => x.classList.remove("abierta"));
    let hecho = false; const ir = () => { if (hecho) return; hecho = true; fn(); };
    m.addEventListener("animationend", (e) => { if (e.target === m) ir(); }); setTimeout(ir, 600); };
  // repintado pesado (carrusel de arriba + tabla de campañas) DESPUÉS de la animación, para que no la trabe
  // ms = cuándo se repinta lo pesado (sin tocar «Por oferta», que ya está bien); limpiar = cuándo se repinta «Por oferta» para sacar el selector y la vieja
  const alFinal = (ms, limpiar) => { let pesado = false, t1, t2;
    const hacerPesado = () => { if (pesado) return; pesado = true; OF_QUIETO = true; try { pintarCarrusel(); } finally { OF_QUIETO = false; } requestAnimationFrame(() => pintarTabla()); };
    const fin = () => { clearTimeout(t1); clearTimeout(t2); if (OF_PEND === fin) OF_PEND = null; hacerPesado(); if (limpiar) pintarOfertasMesa(grupos()); };
    OF_PEND = fin; t1 = setTimeout(hacerPesado, ms); t2 = setTimeout(fin, limpiar || ms); };
  const abrirEnSitio = (k) => { OF_ABIERTAS.clear(); OF_ABIERTAS.add(k); OF_NACE = k; elegirOferta(k); pintarOfertasMesa(grupos());
    requestAnimationFrame(() => { const m = $(".mesa-of-merc", box); if (m && m.getBoundingClientRect().bottom > innerHeight) m.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "nearest" }); });
    alFinal(560, 0); };
  // pasar de una oferta abierta a otra: el selector se desliza, los mercados viejos se van y los nuevos entran a la vez
  const cambiarA = (k) => {
    const o = ofs.find((x) => x.base === k), m = $(".mesa-of-merc", box), A = $(".mesa-of-t.of-gen.abierta", box), B = $(`[data-of-base="${CSS.escape(k)}"]`, box);
    if (!o || !m || !A || !B || reducido()) { OF_ABIERTAS.clear(); OF_ABIERTAS.add(k); elegirOferta(k); OF_PEND = null; pintarCarrusel(); pintarTabla(); return; }
    OF_ABIERTAS.clear(); OF_ABIERTAS.add(k); elegirOferta(k);
    // 1) selector
    const sel = document.createElement("span"); sel.className = "mo-sel"; sel.setAttribute("aria-hidden", "true");
    const pon = (el, dy) => { sel.style.width = el.offsetWidth + "px"; sel.style.height = el.offsetHeight + "px"; sel.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop + dy}px)`; };
    lista.classList.add("moviendo"); pon(A, -3); lista.appendChild(sel); sel.getBoundingClientRect();
    A.classList.remove("abierta", "act"); A.setAttribute("aria-expanded", "false"); B.classList.add("abierta", "act"); B.setAttribute("aria-expanded", "true");
    requestAnimationFrame(() => pon(B, -3));
    B.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    // 2) mercados: la vieja se apaga encima, la nueva entra, la fila cambia de alto suave
    const h0 = m.offsetHeight, viejo = $(".mo-merc-in", m);
    m.classList.remove("nace", "sale"); m.classList.add("cambia"); m.style.height = h0 + "px";
    viejo.classList.add("vieja"); viejo.style.top = viejo.offsetTop + "px";
    m.insertAdjacentHTML("beforeend", panelIn(o)); const nuevo = m.lastElementChild; nuevo.classList.add("nueva");
    m.style.height = "auto"; const h1 = m.offsetHeight; m.style.height = h0 + "px"; m.getBoundingClientRect(); m.style.height = h1 + "px";
    alFinal(520, 900);
  };
  $$("[data-of-base]", box).forEach((b) => b.onclick = () => {
    if (OF_PEND) { const k0 = b.dataset.ofBase; OF_PEND(); $(`[data-of-base="${CSS.escape(k0)}"]`, box)?.click(); return; }
    const k = b.dataset.ofBase, ya = OF_ABIERTAS.has(k);
    if (ya) return conSalida(verTodas);   // (30/12, Lorenzo) tocar de nuevo la oferta la suelta: vuelven las métricas generales
    if (abierta) return cambiarA(k);
    abrirEnSitio(k); });
  // (02/12 e, Lorenzo) tocar el mercado que ya está elegido lo suelta: vuelve a la oferta entera (todos sus mercados)
  $$("[data-ir-of]", box).forEach((b) => b.onclick = () => { const i = +b.dataset.irOf;
    if (abierta && i === S.idx && !S.ofSel) { elegirOferta(abierta.base); pintarCarrusel(); pintarTabla(); return; }
    irA(i); $("#carr")?.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "start" }); });
  $$("[data-of]", box).forEach((b) => b.onclick = () => lista.scrollBy({ left: +b.dataset.of * lista.clientWidth * 0.8, behavior: reducido() ? "auto" : "smooth" }));
  const dg = $("[data-of-desg]", box); if (dg) dg.onclick = () => { if (OF_PEND) OF_PEND();
    if (abierta) return conSalida(verTodas);
    abrirEnSitio(actBase && ofs.some((o) => o.base === actBase) ? actBase : ofs[0].base); };
}
// oferta entera: el índice vuelve a «Todas» para que no quede un mercado viejo elegido por detrás
function elegirOferta(k) { S.ofSel = k; S.idx = 0; S.grupoClave = "todas"; }
function verTodas() { S.ofSel = null; S.idx = 0; S.grupoClave = "todas"; OF_ABIERTAS.clear(); pintarCarrusel(); pintarTabla(); }
function irA(i) {
  const n = grupos().length, habia = S.ofSel; S.ofSel = null;
  i = Math.max(0, Math.min(n - 1, i));
  if (i === S.idx) { if (habia) { pintarCarrusel(); pintarTabla(); return true; } return false; }
  S.dir = i > S.idx ? 1 : -1;
  S.idx = i; S.grupoClave = grupos()[i].clave;
  pintarCarrusel(); pintarTabla();
  return true;
}
const paso = (d) => irA(S.idx + d);

function gestosCarrusel(el) {
  // Trackpad: deslizamiento horizontal con dos dedos (wheel con deltaX dominante).
  let acum = 0, bloqueado = false, finTimer = null;
  el.addEventListener("wheel", (e) => {
    const ax = Math.abs(e.deltaX), ay = Math.abs(e.deltaY);
    if (ax <= ay * 1.2 || ax < 1) return;          // vertical: dejar pasar el scroll
    e.preventDefault();                               // evita el «atrás» del navegador
    clearTimeout(finTimer);
    finTimer = setTimeout(() => { bloqueado = false; acum = 0; }, 180);   // fin del gesto (incluye inercia)
    if (bloqueado) return;
    acum += e.deltaMode === 1 ? e.deltaX * 16 : e.deltaX;
    if (Math.abs(acum) >= 55) { paso(acum > 0 ? 1 : -1); bloqueado = true; acum = 0; }
  }, { passive: false });
  // Swipe táctil / lápiz / arrastre con mouse.
  let x0 = null, y0 = 0, t0 = 0, id = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || e.target.closest("button")) return;
    x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); id = e.pointerId;
  });
  const fin = (e) => {
    if (x0 == null || e.pointerId !== id) return;
    const dx = e.clientX - x0, dy = e.clientY - y0, dt = Date.now() - t0;
    x0 = null;
    if (e.type === "pointercancel") return;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 900) paso(dx < 0 ? 1 : -1);
  };
  el.addEventListener("pointerup", fin);
  el.addEventListener("pointercancel", fin);
}
document.addEventListener("keydown", (e) => {
  if (modalActual || !$("#carr")) return;
  if (e.key === "Escape" && !$("#menu").hidden) { cerrarMenu(); $("#b-menu").focus(); return; }
  const tag = (e.target.tagName || "").toLowerCase();
  if (tag === "input" || tag === "textarea" || e.target.isContentEditable || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.target.closest && e.target.closest(".tabla-scroll")) return;   // en la tabla las flechas no mueven el carrusel
  if (e.key === "ArrowLeft") { e.preventDefault(); paso(-1); }
  if (e.key === "ArrowRight") { e.preventDefault(); paso(1); }
});

async function cambiarPeriodo(p) {
  if (p === "rango") { const r = await elegirRango(S.periodo); if (!r) return; p = r; }
  if (p === S.periodo) return;
  S.periodo = p;   // (16/10) la selección se mantiene al cambiar de fecha
  if (S.datos[p]) { ajustarIdx(); pintarTodo(); }
  else { pintarTodo(); cargar(); }
  for (const k of S.open) if (k.startsWith("c:") && S.datos[p]) { const c = campanaPorId(k.slice(2)); if (c) cargarDetalle(c); }
  if (S.soloSel && S.datos[p]) { abrirPadresSel(); pintarTabla(); }
}

// ---------- tabla ----------
const ordenRoas = (a, b) => (b.roas ?? -1) - (a.roas ?? -1) || (b.gasto || 0) - (a.gasto || 0);
const prendido = (e) => e === "ACTIVE";
const ESTRAT = { COST_CAP: "CostCap", LOWEST_COST_WITH_BID_CAP: "BidCap", BID_CAP: "BidCap", LOWEST_COST_WITHOUT_CAP: "menor costo", LOWEST_COST_WITH_MIN_ROAS: "ROAS mín." };
const estrat = (e) => esc(ESTRAT[e] || String(e).replace(/_/g, " ").toLowerCase());
const ESTADOS = { PAUSED: "apagado", CAMPAIGN_PAUSED: "campaña apagada", ADSET_PAUSED: "conjunto apagado", WITH_ISSUES: "con problemas", DISAPPROVED: "rechazado", PENDING_REVIEW: "en revisión", IN_PROCESS: "procesando", ARCHIVED: "archivado", DELETED: "borrado" };
function dotEstado(e) {
  const on = prendido(e);
  const cls = on ? "on" : (e === "DISAPPROVED" || e === "WITH_ISSUES") ? "raro mal" : (e === "PAUSED" || e === "CAMPAIGN_PAUSED" || e === "ADSET_PAUSED" || e === "ARCHIVED") ? "off" : "raro";
  return `<span class="dot ${cls}" role="img" aria-label="${on ? "prendido" : esc(ESTADOS[e] || String(e || "").toLowerCase())}" title="${on ? "Prendido" : esc(ESTADOS[e] || e)}"></span>`;
}
// (24/10, Lorenzo) Columna Estado: activo / aprendizaje / limitado / rechazado / en revisión / en preparación / apagado
const ESTADO_COL = { DISAPPROVED: ["rechazado", "mal"], WITH_ISSUES: ["con problemas", "mal"], PENDING_REVIEW: ["en revisión", "raro"], IN_PROCESS: ["en preparación", "raro"],
  PAUSED: ["apagado", "off"], CAMPAIGN_PAUSED: ["apagado", "off"], ADSET_PAUSED: ["apagado", "off"], ARCHIVED: ["archivado", "off"], DELETED: ["borrado", "off"] };
function estadoTxt(x) {
  let [t, c] = ESTADO_COL[x.estado] || (prendido(x.estado) ? ["activo", "on"] : [String(x.estado || "—").toLowerCase(), "off"]);
  if (prendido(x.estado) && x.aprendizaje === "aprendizaje") [t, c] = ["aprendizaje", "apr"];
  if (prendido(x.estado) && x.aprendizaje === "limitado") [t, c] = ["aprendizaje limitado", "raro"];
  if (prendido(x.estado) && x.aprendizaje === "sin_conjuntos") [t, c] = ["sin conjuntos activos", "off"]; // (24/10 b) campaña prendida que no entrega
  return `<span class="est-col ${c}">${esc(t)}</span>`;
}
// (24/10, Lorenzo) Columna Acciones: lo que sugiere el manual de la CBO (dash_acciones) + días del testeo / del mínimo + techo.
// Tocar un chip abre la nubecita con el porqué. Nada se aplica solo: la acción la hace uno con la barra de siempre.
const AC_TX = { surf_sug: (a) => a.ac === "s-30" ? "bajar 30 %" : "surfear +30 %", testeo_dia1: () => "bajar 30 %", testeo_matar: () => "apagar", reno_minimo: () => "sacar mínimo",
  reno_matar: () => "apagar", techo: () => "bajar y techo", lista_horizontal: () => "escala horizontal",
  surf_espera: (a) => `surfear en ${a.horas ?? "?"} h`, optimizar: () => "optimizar" }; // (08/11) reglas de margen
const AC_COLOR = { surf_sug: (a) => a.ac === "s-30" ? "naranja" : "ok", testeo_dia1: () => "naranja", testeo_matar: () => "mal", reno_minimo: () => "acento", reno_matar: () => "mal", techo: () => "naranja", lista_horizontal: () => "ok", surf_espera: () => "acento", optimizar: () => "mal" };
const diaDe = (iso) => { if (!iso) return null; const hoy = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" })); const d = new Date(new Date(iso).toLocaleString("en-US", { timeZone: "America/Argentina/Buenos_Aires" }));
  hoy.setHours(12, 0, 0, 0); d.setHours(12, 0, 0, 0); return Math.round((hoy - d) / 86400e3) + 1; };
function accionesDe(id) { return (ACC.data?.acciones || []).filter((a) => a.id === id); }
function accionesCelda(x, nivel) {
  const chips = accionesDe(x.id).map((a, i) => `<button type="button" class="chip-ac ${AC_COLOR[a.tipo]?.(a) || "acento"}" data-nube="${esc(x.id)}" data-nube-i="${i}" data-nosel>${esc(AC_TX[a.tipo]?.(a) || a.tipo)}</button>`);
  const info = [];
  if (nivel === "campana" && /testeo/i.test(x.nombre) && prendido(x.estado)) { const n = diaDe(x.inicio); if (n && n <= 3) info.push(`testeo día ${n}/3`); }
  if (nivel === "conjunto" && x.minimo && prendido(x.estado)) { const n = diaDe(x.inicio); info.push(n && n > 3 ? "mín. vencido" : `mín. día ${n ?? "?"}/3`); }
  const tch = accionesDe(x.id).find((a) => a.tipo === "techo" && a.techo); // (08/11) el techo se muestra solo si hay acción de techo
  if (nivel === "campana" && tch) info.push(`techo ${NF0.format(tch.techo)}`);
  if (!chips.length && !info.length) return "";
  return `<div class="qh">${chips.join("")}${info.map((t) => `<span class="ac-info">${esc(t)}</span>`).join("")}</div>`;
}
// (24/10, Lorenzo) estado en texto chiquito al lado del punto; rechazado / con problemas en rojo
function estadoConTx(e) {
  const on = prendido(e), mal = e === "DISAPPROVED" || e === "WITH_ISSUES";
  const tx = on ? "activo" : (ESTADOS[e] || String(e || "?").toLowerCase());
  return `<span class="est">${dotEstado(e)}<span class="est-tx${mal ? " mal" : on ? "" : " off"}" aria-hidden="true">${esc(tx)}</span></span>`;
}
// (16/10) Filtros: «solo seleccionadas» (ignora grupo y apagadas: muestra todo lo tildado) y búsqueda por nombre.
const normTx = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// (16/10) cuentas del período para el selector, con cuántas campañas tiene cada una
function pintarCuentas() {
  const sel = $("#f-cuenta"); if (!sel) return;
  const m = new Map();
  for (const c of S.datos[S.periodo]?.campanas || []) { const e = m.get(c.act) || { nom: c.cuenta || c.act, n: 0 }; e.n++; m.set(c.act, e); }
  if (S.cuenta && !m.has(S.cuenta)) m.set(S.cuenta, { nom: ls.get("dash_cuenta_nom", S.cuenta), n: 0 });
  const ops = [...m].sort((a, b) => a[1].nom.localeCompare(b[1].nom, "es"));
  sel.innerHTML = `<option value="">Todas las cuentas</option>` + ops.map(([act, e]) => `<option value="${esc(act)}"${act === S.cuenta ? " selected" : ""}>${esc(e.nom)} (${e.n})</option>`).join("");
  if (S.cuenta && m.get(S.cuenta)?.n) ls.set("dash_cuenta_nom", m.get(S.cuenta).nom);
  sel.classList.toggle("activo", !!S.cuenta);
}
const deCuenta = (c) => !S.cuenta || c.act === S.cuenta;
const coincide = (x) => !S.buscar.trim() || normTx(x.nombre).includes(normTx(S.buscar.trim()));
const detDe = (c) => S.det.get(`${S.periodo}|${c.id}`)?.data?.conjuntos || [];
const selAd = (a) => S.sel.has("anuncio:" + a.id);
const selCj = (s) => S.sel.has("conjunto:" + s.id) || [...S.sel.values()].some((v) => v.nivel === "anuncio" && v.cj === s.id) || (s.anuncios || []).some(selAd);
const selCamp = (c) => S.sel.has("campana:" + c.id) || [...S.sel.values()].some((v) => v.camp === c.id) || detDe(c).some(selCj);
// conjuntos/anuncios a mostrar dentro de una campaña/conjunto abiertos
function filtrarConjuntos(c, cjs) {
  if (S.soloSel && !S.sel.has("campana:" + c.id)) cjs = cjs.filter(selCj);
  if (S.buscar.trim() && !coincide(c)) cjs = cjs.filter((s) => coincide(s) || (s.anuncios || []).some(coincide));
  return cjs;
}
function filtrarAnuncios(c, s, ads) {
  if (S.soloSel && !S.sel.has("campana:" + c.id) && !S.sel.has("conjunto:" + s.id)) ads = ads.filter(selAd);
  if (S.buscar.trim() && !coincide(c) && !coincide(s)) ads = ads.filter(coincide);
  return ads;
}
function alternarSoloSel() {
  if (!S.soloSel && !S.sel.size) return toast("Primero tocá las campañas, conjuntos o anuncios que querés ver.", "error");
  S.soloSel = !S.soloSel;
  if (S.soloSel) abrirPadresSel();
  pintarSoloSel(); pintarTabla();
}
// abre las campañas/conjuntos que tienen algo tildado adentro, para que se vea
function abrirPadresSel() {
  for (const c of S.datos[S.periodo]?.campanas || []) {
    if (S.sel.has("campana:" + c.id) || !selCamp(c)) continue;
    if (!S.open.has("c:" + c.id)) { S.open.add("c:" + c.id); cargarDetalle(c); }
    for (const s of detDe(c)) if (!S.sel.has("conjunto:" + s.id) && (s.anuncios || []).some(selAd)) S.open.add("s:" + s.id);
  }
}
function pintarSoloSel() {
  if (S.soloSel && !S.sel.size) S.soloSel = false;
  const t = $("#t-solosel"); if (!t) return;
  t.setAttribute("aria-checked", S.soloSel);
  $("#t-solosel-tx").textContent = `solo seleccionadas${S.sel.size ? ` (${S.sel.size})` : ""}`;
}
function campanasVisibles() {
  const d = S.datos[S.periodo]; if (!d) return { xs: [], ocultas: 0 };
  if (S.soloSel) return { xs: (d.campanas || []).filter(selCamp).filter(deCuenta).filter((c) => !S.buscar.trim() || coincide(c) || detDe(c).some((s) => coincide(s) || (s.anuncios || []).some(coincide))).sort(ordenRoas), ocultas: 0, filtro: true };
  const g = grupoActual();
  const delGrupo = (d.campanas || []).filter((c) => enG(c, g) && deCuenta(c));
  const xs = delGrupo.filter((c) => S.verApagadas || prendido(c.estado)).filter((c) => !S.buscar.trim() || coincide(c) || detDe(c).some((s) => coincide(s) || (s.anuncios || []).some(coincide))).sort(ordenRoas);
  return { xs, ocultas: delGrupo.length - delGrupo.filter((c) => prendido(c.estado)).length, filtro: !!S.buscar.trim() || !!S.cuenta };
}
const NF1 = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nulo = (n) => n == null || (typeof n === "number" && isNaN(n));
const entN = (n) => nulo(n) ? "—" : NF0.format(n);
const pctN = (n) => nulo(n) ? "—" : NF0.format(Math.round(n * 100)) + " %";
const pct1 = (n) => nulo(n) ? "—" : NF1.format(n * 100) + " %";
const dec2 = (n) => nulo(n) ? "—" : NF2.format(n);
const signo = (n) => nulo(n) || n === 0 ? "" : n < 0 ? "neg pierde" : "gana";
const cpaDe = (x) => x.cpa !== undefined ? x.cpa : (x.ventas ? x.gasto / x.ventas : null);
const aovDe = (x) => x.ticket_promedio !== undefined ? x.ticket_promedio : (x.ventas ? x.facturacion / x.ventas : null);
// (25/10, Lorenzo) facturado por visita / costo por visita (WIKI/metricas-y-kpis)
const porVisita = (x) => !x.visitas ? "—" : `${usdG(nulo(x.facturacion) ? null : x.facturacion / x.visitas)} / ${usdG(nulo(x.gasto) ? null : x.gasto / x.visitas)}`;
// [clave, título, formato(x) -> html, clase extra(x)]
// (25/10, Lorenzo) sin ROI; orden fijo de métricas. Las que no pidió quedan ocultas de arranque (se prenden en «Columnas»).
const COLS = [
  // (06/11, Lorenzo) orden del diseño Mesa: Presupuesto, ROAS, Ganancia, Gasto, Facturación y después el resto
  // (08/11, Lorenzo) «Última modificación» a la izquierda de Presupuesto, siempre visible
  ["ultima", "Última modificación", (x, nivel) => nivel ? ultimaCelda(x, nivel) : ""], // (02/11) solo presupuesto, justo antes de Presupuesto
  ["presupuesto", "Presupuesto", (x, nivel) => nivel === "campana" && x.tipo_presupuesto === "ABO" ? `<span class="chip-tp" title="Presupuesto por conjunto: abrí la campaña para verlo y cambiarlo">Presupuesto ABO</span>` : `<span class="pres-c"><span class="pres-n">${usdG(x.presupuesto)}${editaPres(x, nivel) ? ` <button type="button" class="lapiz" data-pres="${esc(nivel + ":" + x.id)}" aria-label="Cambiar presupuesto de ${esc(x.nombre)}" title="Cambiar presupuesto"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z M14 6l4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg></button>` : ""}</span>${x.tipo_presupuesto ? `<span class="chip-tp">${esc(x.tipo_presupuesto)}</span>` : ""}</span>`], // (26/10, Lorenzo) antes de Ventas
  ["roas", "ROAS", (x, nivel) => `<span class="roas-f">${chipRoas(x.roas)}${nivel === "campana" ? flechaRoas(x) : ""}</span>`],
  ["ganancia", "Ganancia / pérdida", (x) => usdG(x.ganancia), (x) => signo(x.ganancia)],
  ["gasto", "Importe gastado", (x) => usdG(x.gasto)],
  ["facturacion", "Facturación", (x) => usdG(x.facturacion)],          // (06/11, Lorenzo) diseño Mesa
  ["ventas", "Ventas", (x) => entN(x.ventas)],
  ["margen", "Margen %", (x) => pctN(x.margen), (x) => signo(x.margen ?? x.ganancia)],
  ["cpa", "CPA", (x) => usdG(cpaDe(x))],
  ["ticket_promedio", "AOV", (x) => usdG(aovDe(x))],
  ["estado", "Estado", (x, nivel) => nivel ? estadoTxt(x) : ""],          // (24/10, Lorenzo)
  ["costo_pago_iniciado", "C/pago iniciado", (x) => usdG(x.costo_pago_iniciado)],
  ["retencion", "Retención %", (x) => pct1(x.retencion)], // (24/10 b) thruplays ÷ impresiones (WIKI/metricas-y-kpis: Santi pide > 10 %)
  ["ctr", "CTR", (x) => pct1(x.ctr)],
  ["conv_visitas", "Conversión", (x) => pct1(x.conv_visitas)],
  ["por_visita", "Facturado / costo por visita", porVisita],
  ["costo_carrito", "Costo x carrito", (x) => usdG(x.costo_carrito)],
  ["pagos_iniciados", "Pagos iniciados", (x) => entN(x.pagos_iniciados)],
  ["carritos", "Carritos", (x) => entN(x.carritos)],
  ["visitas", "Visitas", (x) => entN(x.visitas)],
  ["clics", "Clics", (x) => entN(x.clics)],
  ["cpc", "CPC", (x) => usdG(x.cpc)],
  ["cpm", "CPM", (x) => usdG(x.cpm)],
  ["impresiones", "Impresiones", (x) => entN(x.impresiones)],
  ["frecuencia", "Frecuencia", (x) => dec2(x.frecuencia)],
  ["que_hacer", "Qué hacer", (x, nivel) => accionesCelda(x, nivel)],   // (06/11, Lorenzo) diseño Mesa: fija a la derecha
];
const COLS_EXTRA = ["costo_carrito", "pagos_iniciados", "carritos", "visitas", "clics", "cpc", "cpm", "impresiones", "frecuencia"];
// (26/10) Presupuesto pasa a verse siempre: se saca de lo oculto que cada dispositivo tenía guardado
const colsOcultas = (() => { try { const v = ls.get("dash_cols_ocultas3", null) ?? ls.get("dash_cols_ocultas2", null); const o = new Set(v == null ? COLS_EXTRA : JSON.parse(v)); if (ls.get("dash_cols_ocultas3", null) == null) o.delete("presupuesto"); if (ls.get("dash_cols_ultima", null) == null) { o.delete("ultima"); ls.set("dash_cols_ultima", "1"); try { ls.set("dash_cols_ocultas3", JSON.stringify([...o])); } catch {} } return o; } catch { return new Set(COLS_EXTRA); } })();
const colsVisibles = () => COLS.filter((c) => !colsOcultas.has(c[0]));
const nCols = () => 1 + colsVisibles().length;
// (14/10) lapicito: campaña CBO o conjunto ABO (donde vive el presupuesto diario)
const editaPres = (x, nivel) => x.presupuesto != null && ((nivel === "campana" && x.tipo_presupuesto === "CBO") || (nivel === "conjunto" && x.tipo_presupuesto === "ABO"));
function celdas(x, nivel) {
  return colsVisibles().map(([k, , f, cl]) => `<td class="num c-${k} ${cl ? cl(x) : ""}">${f(x, nivel)}</td>`).join("");
}
function elegirColumnas() {
  const pinta = () => `<h3>Columnas</h3><p class="mut">Se recuerda en este dispositivo. La de nombre queda siempre.</p>
    <div class="cols-lista">${COLS.map(([k, t]) => `<label class="col-op"><input type="checkbox" data-col="${k}" ${colsOcultas.has(k) ? "" : "checked"}> ${esc(t)}</label>`).join("")}</div>
    <div class="botones"><button type="button" class="btn chico" data-todas>Mostrar todas</button><button type="button" class="btn pri" data-x>Listo</button></div>`;
  const m = abrirModal(pinta());
  const guardar = () => { ls.set("dash_cols_ocultas3", JSON.stringify([...colsOcultas])); pintarTabla(); pintarBotonCols(); };
  const enlazar = () => {
    $$("[data-col]", m.dlg).forEach((c) => c.onchange = () => { c.checked ? colsOcultas.delete(c.dataset.col) : colsOcultas.add(c.dataset.col); guardar(); });
    $("[data-todas]", m.dlg).onclick = () => { colsOcultas.clear(); guardar(); m.set(pinta()); enlazar(); };
    $("[data-x]", m.dlg).onclick = m.cerrar;
  };
  enlazar();
}
function pintarBotonCols() { const b = $("#b-cols"); if (b) b.textContent = colsOcultas.size ? `Columnas (${COLS.length - colsOcultas.size}/${COLS.length})` : "Columnas"; }
function filaNube(x) {
  if (!S.nube || S.nube.id !== x.id) return "";
  const a = S.nube.acc;
  return `<tr class="fila-nube"><td colspan="${nCols()}"><div class="nube" role="note"><button type="button" class="nube-x" data-nube-x aria-label="Cerrar">✕</button>
    <b>${esc(AC_TX[a.tipo]?.(a) || "Sugerencia")}${a.antes != null && a.despues != null ? ` · ${usdG(a.antes)} → ${usdG(a.despues)}` : ""}</b>
    <p>${esc(a.texto || "")}</p><p class="mut">${esc(a.porque || "")}</p>
    <p class="mut nube-pie">Hacelo con la barra de abajo (ya quedó seleccionado). Nada se aplica solo.</p></div></td></tr>`;
}
function fila({ nivel, n, x, act, sub, abrible, abierto, extraEstado }) {
  const k = `${nivel}:${x.id}`;
  const sel = S.sel.has(k);
  const etiquetaTg = nivel === "campana" ? "conjuntos" : "anuncios";
  return `<tr class="fila nivel-${n}${abierto ? " abierta" : ""}${sel ? " sel" : ""}" data-k="${esc(k)}" data-act="${esc(act)}" tabindex="0" aria-selected="${sel}">
    <td class="nom">${dotEstado(x.estado).replace('class="dot ', 'class="dot dot-esq ')}<div class="nomwrap">
      ${abrible ? `<button type="button" class="tg" data-tg="${esc((nivel === "campana" ? "c:" : "s:") + x.id)}" aria-expanded="${abierto}" aria-label="${abierto ? "Ocultar" : "Ver"} ${etiquetaTg} de ${esc(x.nombre)}"><span aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9.5 5.5 C 12 8, 14 10.5, 15.5 12.2 C 13.6 14, 11.6 16.4, 9.2 18.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>` : `<span class="tg-hueco" aria-hidden="true"></span>`}
      ${nivel === "anuncio" ? portadaAd(x, act) : ""}<div class="txt"><span class="niv-tag niv-${nivel}">${NIVEL[nivel][0]}</span><div class="n">${nivel === "campana" ? tagTecho(x) : ""}${esc(x.nombre)}</div>${sub ? `<div class="sub">${sub}</div>` : ""}</div>
    </div></td>${celdas(x, nivel)}</tr>${filaNube(x)}`;
}
// (04/11, Lorenzo) portada del anuncio a la izquierda (como en Meta): al tocarla se abre el anuncio en vertical en el medio
const portadaAd = (x, act) => `<button type="button" class="ad-portada" data-ver-ad="${esc(x.id)}" data-ver-act="${esc(act)}" data-nosel aria-label="Ver el anuncio ${esc(x.nombre)}" title="Ver el anuncio">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy" decoding="async">` : `<span class="ad-sin" aria-hidden="true">▶</span>`}<span class="ad-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg></span></button>`;
async function verAnuncio(id, act, nombre, desde) {
  document.querySelector(".ad-ver")?.remove();
  const thumb = desde?.querySelector("img")?.src || "";
  const v = document.createElement("div"); v.className = "ad-ver"; v.setAttribute("role", "dialog"); v.setAttribute("aria-modal", "true"); v.setAttribute("aria-label", "Anuncio " + nombre);
  v.innerHTML = `<div class="ad-ver-caja"><div class="ad-ver-cab"><b>${esc(nombre)}</b><button type="button" class="ad-ver-x" aria-label="Cerrar">✕</button></div>
    <div class="ad-ver-marco cargando">${thumb ? `<img class="ad-ver-poster" src="${esc(thumb)}" alt="">` : ""}<span class="ad-ver-spin" aria-hidden="true"></span></div>
    <div class="ad-ver-pie"></div></div>`;
  document.body.append(v);
  // arranca desde la portada tocada (se agranda hasta el centro)
  const r0 = desde?.getBoundingClientRect(), caja = v.querySelector(".ad-ver-caja");
  requestAnimationFrame(() => {
    v.classList.add("visible");
    if (r0 && !reducido()) { const r1 = caja.getBoundingClientRect(); caja.animate([{ transform: `translate(${r0.left + r0.width / 2 - (r1.left + r1.width / 2)}px, ${r0.top + r0.height / 2 - (r1.top + r1.height / 2)}px) scale(${Math.max(0.08, r0.width / r1.width)})`, opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" }); }
  });
  const cerrarV = () => { v.classList.remove("visible"); setTimeout(() => v.remove(), 220); document.removeEventListener("keydown", tecla); desde?.focus({ preventScroll: true }); };
  const tecla = (e) => { if (e.key === "Escape") cerrarV(); };
  document.addEventListener("keydown", tecla);
  v.addEventListener("click", (e) => { if (e.target === v || e.target.closest(".ad-ver-x")) cerrarV(); });
  v.querySelector(".ad-ver-x").focus({ preventScroll: true });
  const marco = v.querySelector(".ad-ver-marco"), pie = v.querySelector(".ad-ver-pie");
  let m;
  try { m = DEMO ? { imagen: thumb, aviso: thumb ? null : "En la demo no hay anuncios reales." } : await api("anuncio_media", { q: `&id=${encodeURIComponent(id)}&act=${encodeURIComponent(act)}` }); }
  catch (e) { m = { aviso: "No pude traer el anuncio: " + e.message }; }
  if (!v.isConnected) return;
  marco.classList.remove("cargando");
  if (m.video) marco.innerHTML = `<video src="${esc(m.video)}" ${m.poster ? `poster="${esc(m.poster)}"` : ""} controls autoplay playsinline></video>`;
  else if (m.vista) { marco.classList.add("meta"); marco.innerHTML = `<iframe src="${esc(m.vista.src)}" title="Vista previa del anuncio" allow="autoplay; encrypted-media" loading="eager"></iframe>`; }
  else if (m.imagen || m.poster) marco.innerHTML = `<img src="${esc(m.imagen || m.poster)}" alt="">`;
  else marco.innerHTML = `<p class="ad-ver-aviso">${esc(m.aviso || "Meta no devolvió una vista previa de este anuncio.")}</p>`;
  if (m.link) pie.innerHTML = `<a href="${esc(m.link)}" target="_blank" rel="noopener">Abrir en Facebook ↗</a>`;
}
function subCampana(c) {
  const p = [];
  if (c.cuenta) p.push(esc(c.cuenta));
  if (c.estrategia) p.push(estrat(c.estrategia));
  const h = [chipHora(c), chipPaises(c)].filter(Boolean).join(`<span class="chip-sep" aria-hidden="true">·</span>`);
  return p.join(" · ") + (h ? `<br>${h}` : "");
}
function subConjunto(s) {
  const p = [];
  if (s.bid) p.push(`bid US$ ${NF2.format(s.bid)}`); // (25/10) exacto, con centavos
  if (s.estrategia) p.push(estrat(s.estrategia));
  return p.join(" · ");
}
// (10/10, Lorenzo) Encabezado de columnas pegado arriba al bajar por las campañas (y vuelve a su lugar al subir).
// Es una copia del <thead> en un div fijo: mismos anchos que la tabla real y se mueve con su scroll horizontal.
function armarCabFlotante() {
  const sc = $("#tabla-scroll"), tb = $("table.camp", sc || document);
  let f = $("#cab-flotante");
  if (!sc || !tb) { if (f) f.hidden = true; return; }
  if (!f) { f = document.createElement("div"); f.id = "cab-flotante"; f.className = "cab-flotante"; f.setAttribute("aria-hidden", "true"); document.body.appendChild(f); }
  const th = $$("thead th", tb);
  f.innerHTML = `<table class="camp"><thead><tr>${th.map((x) => `<th class="${x.className}">${x.innerHTML}</th>`).join("")}</tr></thead></table>`;
  if (!sc.dataset.cabFlot) {
    sc.dataset.cabFlot = "1";
    sc.addEventListener("scroll", ubicarCabFlotante, { passive: true });
  }
  ubicarCabFlotante();
}
function ubicarCabFlotante() {
  const f = $("#cab-flotante"), sc = $("#tabla-scroll"), tb = sc && $("table.camp", sc);
  if (!f || !tb || S.vista !== "dash") { if (f) f.hidden = true; return; }
  const th = $$("thead th", tb), tr = $("thead", tb).getBoundingClientRect(), r = sc.getBoundingClientRect();
  const top = parseFloat(getComputedStyle(document.documentElement).paddingTop) || 0; // zona segura del iPhone
  const visible = tr.top < top && tb.getBoundingClientRect().bottom > top + tr.height + 40;
  f.hidden = !visible; if (!visible) return;
  f.style.top = top + "px"; f.style.left = r.left + "px"; f.style.width = sc.clientWidth + "px";
  // (08/11, Lorenzo) cada título se copia en la posición y el ancho REALES de su columna en pantalla: así no se corre
  // aunque la tabla tenga espacio entre filas o columnas fijas (Campaña a la izquierda, Qué hacer a la derecha)
  const ft = $("table", f), fth = $$("th", f);
  f.style.height = tr.height + "px";
  ft.style.cssText = `position:relative;width:${sc.clientWidth}px;height:${tr.height}px;transform:none;table-layout:auto;border-collapse:separate;border-spacing:0`;
  th.forEach((x, i) => { const c = fth[i]; if (!c) return; const b = x.getBoundingClientRect();
    const fija = /\bnom\b|c-que_hacer/.test(x.className);
    c.style.cssText = `position:absolute;top:0;left:${b.left - r.left}px;width:${b.width}px;min-width:${b.width}px;max-width:${b.width}px;height:${b.height}px;box-sizing:border-box;transform:none;z-index:${fija ? 3 : 1}`; });
}
// (14/10, Lorenzo) Fila de resultados totales al final, como en Meta, y pegada abajo de la pantalla (celu y compu).
// Suma las campañas que se ven (respeta grupo y «ver apagadas»); las tasas se recalculan con los totales.
function totalesDe(xs) {
  const t = {};
  for (const k of ["gasto", "facturacion", "ganancia", "ventas", "presupuesto", "pagos_iniciados", "carritos", "visitas", "clics", "impresiones"])
    t[k] = xs.some((x) => !nulo(x[k])) ? xs.reduce((s, x) => s + (+x[k] || 0), 0) : null;
  const div = (a, b, f = 1) => nulo(a) || !b ? null : (a / b) * f;
  t.roas = div(t.facturacion, t.gasto);
  t.margen = div(t.ganancia, t.facturacion);
  t.cpa = div(t.gasto, t.ventas);
  t.ticket_promedio = div(t.facturacion, t.ventas);
  t.costo_pago_iniciado = div(t.gasto, t.pagos_iniciados);
  t.costo_carrito = div(t.gasto, t.carritos);
  t.conv_visitas = div(t.ventas, t.visitas);
  t.ctr = div(t.clics, t.impresiones);
  { const con = xs.filter((x) => !nulo(x.retencion) && x.impresiones); const imp = con.reduce((s, x) => s + x.impresiones, 0);
    t.retencion = imp ? con.reduce((s, x) => s + x.retencion * x.impresiones, 0) / imp : null; } // ponderada por impresiones
  t.cpc = div(t.gasto, t.clics);
  t.cpm = div(t.gasto, t.impresiones, 1000);
  t.frecuencia = null; // el alcance no se puede sumar entre campañas
  return t;
}
// (15/10, Lorenzo) Hora local del mercado de cada campaña: línea chiquita «ahora 22:10–05:10 ›» debajo del nombre (del país más
// temprano al más tarde) y al tocarla la hora de cada país, para no leer como «viene mal» algo que allá es de madrugada. Países = banderas del nombre de la campaña
// (🌎 = LATAM); si no tiene, la bandera del grupo (oferta × mercado). Países grandes con varias zonas: la del este y la del oeste.
const ZONAS_PAIS = {
  AR: ["America/Argentina/Buenos_Aires"], MX: ["America/Mexico_City"], CO: ["America/Bogota"], PE: ["America/Lima"], CL: ["America/Santiago"], EC: ["America/Guayaquil"],
  BO: ["America/La_Paz"], VE: ["America/Caracas"], UY: ["America/Montevideo"], PY: ["America/Asuncion"], GT: ["America/Guatemala"], CR: ["America/Costa_Rica"],
  SV: ["America/El_Salvador"], HN: ["America/Tegucigalpa"], NI: ["America/Managua"], PA: ["America/Panama"], DO: ["America/Santo_Domingo"], PR: ["America/Puerto_Rico"],
  CU: ["America/Havana"], ES: ["Europe/Madrid"], US: ["America/New_York", "America/Los_Angeles"], CA: ["America/Toronto", "America/Vancouver"], GB: ["Europe/London"],
  IE: ["Europe/Dublin"], AU: ["Australia/Sydney", "Australia/Perth"], NZ: ["Pacific/Auckland"], ZA: ["Africa/Johannesburg"], KE: ["Africa/Nairobi"], GH: ["Africa/Accra"],
  NG: ["Africa/Lagos"], UG: ["Africa/Kampala"], TZ: ["Africa/Dar_es_Salaam"], ZM: ["Africa/Lusaka"], BW: ["Africa/Gaborone"], NA: ["Africa/Windhoek"], RW: ["Africa/Kigali"],
  ZW: ["Africa/Harare"], MW: ["Africa/Blantyre"], ET: ["Africa/Addis_Ababa"], SA: ["Asia/Riyadh"], AE: ["Asia/Dubai"], KW: ["Asia/Kuwait"], QA: ["Asia/Qatar"], BH: ["Asia/Bahrain"],
  OM: ["Asia/Muscat"], EG: ["Africa/Cairo"], MA: ["Africa/Casablanca"], DZ: ["Africa/Algiers"], TN: ["Africa/Tunis"], JO: ["Asia/Amman"], LB: ["Asia/Beirut"], IQ: ["Asia/Baghdad"],
  FR: ["Europe/Paris"], BE: ["Europe/Brussels"], LU: ["Europe/Luxembourg"], MC: ["Europe/Monaco"], CH: ["Europe/Zurich"], IT: ["Europe/Rome"], SM: ["Europe/San_Marino"], MT: ["Europe/Malta"],
  DE: ["Europe/Berlin"], AT: ["Europe/Vienna"], LI: ["Europe/Vaduz"], BR: ["America/Sao_Paulo"], PT: ["Europe/Lisbon"], AO: ["Africa/Luanda"], MZ: ["Africa/Maputo"], NL: ["Europe/Amsterdam"],
  SE: ["Europe/Stockholm"], DK: ["Europe/Copenhagen"], NO: ["Europe/Oslo"], FI: ["Europe/Helsinki"], IS: ["Atlantic/Reykjavik"], PH: ["Asia/Manila"], MY: ["Asia/Kuala_Lumpur"],
  SG: ["Asia/Singapore"], ID: ["Asia/Jakarta"], TH: ["Asia/Bangkok"], IN: ["Asia/Kolkata"], PL: ["Europe/Warsaw"], RO: ["Europe/Bucharest"], GR: ["Europe/Athens"], TR: ["Europe/Istanbul"],
  IL: ["Asia/Jerusalem"], JP: ["Asia/Tokyo"], KR: ["Asia/Seoul"], CN: ["Asia/Shanghai"], TW: ["Asia/Taipei"], HK: ["Asia/Hong_Kong"], CZ: ["Europe/Prague"], HU: ["Europe/Budapest"],
};
const LATAM_PAISES = ["MX", "CO", "PE", "CL", "AR", "ES"];
const banderasDe = (txt) => {
  const out = [];
  for (const m of String(txt || "").matchAll(/([\u{1F1E6}-\u{1F1FF}])([\u{1F1E6}-\u{1F1FF}])/gu)) out.push(String.fromCharCode(m[1].codePointAt(0) - 0x1F1E6 + 65, m[2].codePointAt(0) - 0x1F1E6 + 65));
  if (/🌎|🌍|🌏/u.test(String(txt || ""))) out.push(...LATAM_PAISES);
  return [...new Set(out)];
};
// (19/10) si el nombre no tiene bandera («19.10 BIDCAP CUERO JAPON»), el país escrito con palabras
const PAIS_PALABRA = [[/jap[oó]n|japan/i, "JP"], [/francia|france/i, "FR"], [/alemania|germany/i, "DE"], [/italia|italy/i, "IT"], [/polonia|poland/i, "PL"], [/rumania|romania/i, "RO"], [/portugal/i, "PT"], [/brasil|brazil/i, "BR"], [/m[eé]xico/i, "MX"], [/argentina/i, "AR"], [/espa[nñ]a|spain/i, "ES"], [/chile/i, "CL"], [/colombia/i, "CO"], [/per[uú]\b/i, "PE"], [/\busa\b|estados unidos/i, "US"], [/corea|korea/i, "KR"], [/australia/i, "AU"], [/canad[aá]/i, "CA"], [/reino unido|\buk\b/i, "GB"]];
function paisesCampana(c) {
  let ps = banderasDe(c.nombre).filter((p) => ZONAS_PAIS[p]);
  if (!ps.length) ps = PAIS_PALABRA.filter(([re]) => re.test(c.nombre || "")).map(([, p]) => p).filter((p) => ZONAS_PAIS[p]);
  if (!ps.length) { const g = (S.datos[S.periodo]?.grupos || []).find((x) => x.clave === c.grupo); ps = banderasDe(g?.bandera).filter((p) => ZONAS_PAIS[p]); }
  return ps;
}
const FMT_HORA = new Map();
const horaEn = (zona, d) => { let f = FMT_HORA.get(zona); if (!f) { f = new Intl.DateTimeFormat("es-AR", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); FMT_HORA.set(zona, f); } return f.format(d); };
const minutosEn = (zona, d) => { const [h, m] = horaEn(zona, d).split(":").map(Number); return h * 60 + m; };
// diferencia en minutos con la hora de AR (puede cruzar el día: se ordena por diferencia, no por reloj)
function difConAR(zona, d) { const ar = minutosEn("America/Argentina/Buenos_Aires", d); let x = minutosEn(zona, d) - ar; if (x > 720) x -= 1440; if (x < -720) x += 1440; return x; }
const NOMBRE_PAIS = (() => { try { return new Intl.DisplayNames(["es"], { type: "region" }); } catch { return null; } })();
const nomPais = (p) => { try { return NOMBRE_PAIS?.of(p) || p; } catch { return p; } };
function horasCampana(c) {
  const ps = paisesCampana(c); if (!ps.length) return null;
  const d = new Date();
  const zs = ps.flatMap((p) => ZONAS_PAIS[p].map((z) => ({ p, z, dif: difConAR(z, d), h: horaEn(z, d) }))).sort((a, b) => a.dif - b.dif);
  return { zs, ini: zs[0], fin: zs[zs.length - 1] };
}
// línea chiquita debajo del nombre: «ahora 22:10–05:10 ›»; al tocarla, la hora de cada país
function txtHora(c) { const H = horasCampana(c); if (!H) return ""; return `ahora ${H.ini.h === H.fin.h ? H.ini.h : `${H.ini.h}–${H.fin.h}`}`; }
function chipHora(c) { const t = txtHora(c); return t ? `<button type="button" class="hora-chip" data-hora="${esc(c.id)}" aria-label="Hora en cada país de ${esc(c.nombre)}">${t} ›</button>` : ""; }
// burbuja al lado de la línea (horas o países): se va con la X, al sacar el mouse, tocando afuera, scroll o Escape
let burbujaHoras = null;
function cerrarHoras() { if (burbujaHoras) { burbujaHoras.remove(); burbujaHoras = null; } }
function ubicarBurbuja(b) {
  const r = b._ancla.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight;
  const left = Math.min(Math.max(8, r.left), window.innerWidth - bw - 8);
  let top = r.bottom + 2; if (top + bh > window.innerHeight - 8) top = Math.max(8, r.top - bh - 2);
  b.style.left = left + "px"; b.style.top = top + "px";
}
function abrirBurbuja(ancla, clave, html, clase = "") {
  if (burbujaHoras && burbujaHoras.dataset.k === clave) { cerrarHoras(); return null; } // tocar de nuevo la misma línea la cierra
  cerrarHoras();
  const b = document.createElement("div");
  b.className = "burbuja-horas " + clase; b.setAttribute("role", "dialog"); b.dataset.k = clave; b._ancla = ancla;
  b.innerHTML = `<button type="button" class="bh-x" aria-label="Cerrar">✕</button><div class="bh-cuerpo">${html}</div>`;
  document.body.appendChild(b); burbujaHoras = b; ubicarBurbuja(b);
  $(".bh-x", b).onclick = (e) => { e.stopPropagation(); cerrarHoras(); };
  b.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") cerrarHoras(); });
  return b;
}
// (19/10, Lorenzo) Relojito a la derecha de cada campaña, fuera de la tabla: historial de modificaciones (registro de
// actividad de Meta, 7 días) con métricas del día hasta la hora del cambio vs. desde el cambio hasta el siguiente (o ahora).
const CACHE_HIST = new Map();
const RELOJ_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12.5" r="8.6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7.6 V12.6 L15.4 14.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IRMETA_SVG = `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M13.5 4.5 H19.5 V10.5 M19.2 4.8 L11 13 M17 14 V18.5 A1.5 1.5 0 0 1 15.5 20 H5.5 A1.5 1.5 0 0 1 4 18.5 V8.5 A1.5 1.5 0 0 1 5.5 7 H10" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function pintarRiel() {
  const riel = $("#riel-reloj"), cont = $("#tabla-scroll"); if (!riel || !cont) return;
  const base = riel.getBoundingClientRect().top;
  riel.innerHTML = $$("tr.fila.nivel-0", cont).map((tr) => {
    const id = tr.dataset.k.slice(tr.dataset.k.indexOf(":") + 1), c = campanaPorId(id); if (!c) return "";
    const r = tr.getBoundingClientRect();
    // (19/12, Lorenzo) en el lugar del relojito: ícono «abrir afuera» que lleva a la campaña en el Administrador de anuncios de Meta
    const act = String(c.act || "").replace(/^act_/, "");
    const url = `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${encodeURIComponent(act)}&selected_campaign_ids=${encodeURIComponent(id)}`;
    return `<a class="btn-reloj btn-irmeta" href="${esc(url)}" target="_blank" rel="noopener" style="top:${Math.round(r.top - base + r.height / 2 - 15)}px" aria-label="Abrir ${esc(c.nombre)} en el Administrador de Meta" title="Abrir en Meta">${IRMETA_SVG}</a>`;
  }).join("");
}
window.addEventListener("resize", () => pintarRiel());
document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-reloj]"); if (b) { const c = campanaPorId(b.dataset.reloj); if (c) verHistorial(c, b); } });
function haceTx(iso) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60e3);
  if (m < 1) return "recién"; if (m < 60) return `hace ${m} min`; const h = Math.round(m / 60); if (h < 48) return `hace ${h} h`; return `hace ${Math.round(h / 24)} días`;
}
// (19/10 c) pop-up ancho y centrado: última modificación, métricas en fila (deslizar Antes ↔ Después) y dos frases cortas
function cerrarHist() { const m = $("#pop-hist"); if (m) m.remove(); document.removeEventListener("keydown", escHist); }
function escHist(e) { if (e.key === "Escape") cerrarHist(); }
function frasesHist(g) {
  const a = g.antes, d = g.despues;
  const verbo = g.cambios.some((x) => /budget|presupuesto/i.test(x.tipo + x.que)) ? "surfeaste" : "lo modificaste";
  if (d.horas < 2) return g.hasta ? ["Lo volviste a modificar antes de las 2 horas: no alcanza para comparar.", "Mirá la modificación siguiente."] : [`Lo cambiaste ${haceTx(g.t)}: todavía no hay horas completas para comparar.`, "Esperá a que junte datos."];
  const v = d.ventas, ra = a.roas ?? 0, rd = d.roas ?? 0, dif = Math.round((rd - ra) * 100) / 100, n = NF2.format(Math.abs(dif));
  const roasTx2 = Math.abs(dif) < 0.2 ? `el ROAS se mantuvo (${dif < 0 ? "bajó" : "subió"} solo ${n})` : dif < 0 ? `el ROAS bajó ${n} puntos (${NF2.format(ra)} → ${NF2.format(rd)})` : `el ROAS subió ${n} puntos (${NF2.format(ra)} → ${NF2.format(rd)})`;
  const ventasTx = v ? `tiró ${v} venta${v === 1 ? "" : "s"} más` : "no cayó ninguna venta más";
  const pero = (v > 0) === (dif >= -0.2) ? "y" : "pero";
  const f1 = `Desde que ${verbo}, ${ventasTx}, ${pero} ${roasTx2}.`;
  const ga = a.gasto_h, gd = d.gasto_h;
  const f2 = ga && gd ? `Gasta ${NF2.format(gd)} por hora (antes ${NF2.format(ga)})${d.cpa ? `, cada venta sale ${NF2.format(d.cpa)}` : ""}.` : `Lleva ${NF2.format(d.gasto)} gastados en ${d.horas} h.`;
  return [f1, f2];
}
async function verHistorial(c, ancla, forzar = false, sel = 0) {
  cerrarHoras(); cerrarHist();
  const m = document.createElement("div"); m.id = "pop-hist"; m.className = "pop-hist-fondo";
  m.innerHTML = `<div class="pop-hist boceto" role="dialog" aria-modal="true" aria-label="Historial de cambios"><button type="button" class="ph-x" aria-label="Cerrar">✕</button><div class="ph-cuerpo"><div class="bh-cargando"><span class="cargador"></span>Cargando…</div></div></div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".ph-x")) cerrarHist(); });
  document.addEventListener("keydown", escHist);
  let d = CACHE_HIST.get(c.id);
  if (forzar || !d || Date.now() - d.t > 2 * 60e3) {
    try { const rr = await fetch(`https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/reportes?accion=surfeos_campana&id=${encodeURIComponent(c.id)}`, { headers: { "x-app-clave": clave() }, cache: "no-store" });
      if (!rr.ok) throw new Error("HTTP " + rr.status); d = { t: Date.now(), r: await rr.json() }; CACHE_HIST.set(c.id, d); }
    catch (e) { const cu = $(".ph-cuerpo", m); if (cu) cu.innerHTML = `<div class="neg">No se pudo: ${esc(e.message)}</div>`; return; }
  }
  if (!document.body.contains(m)) return;
  pintarHist(m, c, d.r, sel);
}
// (19/10 d) acción en palabras: «Bajó el presupuesto de 200,55 a 150», «Apagó el anuncio X», «Creó 5 anuncios»
const NIV_TX = { campana: "la campaña", conjunto: "el conjunto", anuncio: "el anuncio" };
function accionesHist(g) {
  const out = [], creados = {};
  for (const x of g.cambios) {
    const quien = x.nivel === "campana" ? NIV_TX.campana : `${NIV_TX[x.nivel]} <i>${esc(x.objeto)}</i>`;
    const na = Number(x.antes), nd = Number(x.despues);
    if (/budget/i.test(x.tipo) && isFinite(na) && isFinite(nd) && x.antes != null) out.push(`${nd > na ? "Subió" : "Bajó"} el presupuesto de ${quien} de <b>${NF2.format(na)}</b> a <b>${NF2.format(nd)}</b>`);
    else if (/run_status/i.test(x.tipo)) out.push(`${/inactiv|paus|desactiv|apag/i.test(x.despues ?? "") ? "Apagó" : "Prendió"} ${quien}`);
    else if (/^create_/i.test(x.tipo)) creados[x.nivel] = (creados[x.nivel] || 0) + 1;
    else if (/bid/i.test(x.tipo)) out.push(`Cambió la puja de ${quien}${x.despues ? ` a <b>${esc(x.despues)}</b>` : ""}`);
    else out.push(`${esc(x.que)}${x.nivel !== "campana" ? ` <span class="mut">(${esc(x.objeto)})</span>` : ""}`);
  }
  for (const [n, k] of Object.entries(creados)) out.push(`Creó ${k === 1 ? (n === "anuncio" ? "1 anuncio" : n === "conjunto" ? "1 conjunto" : "la campaña") : `${k} ${n === "anuncio" ? "anuncios" : "conjuntos"}`}`);
  return [...new Set(out)];
}
// (02/11 noche, Lorenzo) relojito por días: cada cambio de presupuesto de la campaña (↑ Surfeo / ↓ Tirón de oreja) con
// cómo estaba al cambiarlo, cómo cerró ese día, cada día siguiente, hoy hasta ahora y el total desde el cambio. Sale de
// rep_surfeos (reportes), los MISMOS datos y la MISMA regla que la flechita del ROAS: nunca se contradicen.
const COLS_HIST = [["roas", "ROAS"], ["presupuesto", "Presupuesto"], ["ganancia", "Ganancia"], ["ventas", "Ventas"], ["gasto", "Importe gastado"], ["aov", "AOV"]];
function celdaHist(k, mm) {
  const v = mm[k];
  if (k === "roas") return `<span class="roas ${colorRoas(mm.ventas ? v : null)} chip-roas">${mm.ventas ? roasTx(v) : "—"}</span>`;
  if (nulo(v)) return "—";
  if (k === "ventas") return new Intl.NumberFormat("es-AR").format(v);
  if (k === "ganancia") return `<span class="${v >= 0 ? "pos" : "neg"}">${NF2.format(v)}</span>`;
  return NF2.format(v);
}
const metH = (x, pres) => x ? ({ gasto: x.g ?? 0, ventas: x.v ?? 0, valor: x.val ?? 0, roas: x.g > 0 ? x.roas ?? Math.round((x.val / x.g) * 100) / 100 : null, aov: x.v > 0 ? x.val / x.v : null, ganancia: x.gan ?? null, presupuesto: pres ?? x.p ?? null }) : null;
const TEND_TX = { mejoro: "Mejoró.", empeoro: "Empeoró.", estable: "Se mantuvo parejo.", pronto: "Todavía es pronto para saber." };
function listaSurfeos(c, r) {
  const xs = [...(r.surfeos || [])], p = DI.pres?.[String(c.id)];
  // un cambio recién hecho desde el Dashboard que el bot todavía no levantó (corre cada 30 min)
  if (p && !xs.some((x) => Math.abs(Date.parse(x.t) - Date.parse(p.t)) <= 40 * 60e3)) xs.unshift({ t: p.t, de: p.de, a: p.a, dir: p.dir, tend: "pronto", dias: null, post: null, nuevo: true });
  return xs.sort((a, b) => Date.parse(b.t) - Date.parse(a.t));
}
function pintarHist(m, c, r, sel) {
  const gs = listaSurfeos(c, r), cu = $(".ph-cuerpo", m);
  if (!gs.length) { cu.innerHTML = `<div class="ph-tit">${esc(c.nombre)}</div><div class="mut">Sin cambios de presupuesto en los últimos 8 días.</div>`; return; }
  sel = Math.min(sel, gs.length - 1);
  const s = gs[sel], sube = s.a > s.de, dias = s.dias || [];
  const fh = (iso) => new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)).replace(",", "");
  const filaH = (t, sub, mm, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><th scope="row">${t}${sub ? `<small>${sub}</small>` : ""}</th>${COLS_HIST.map(([k]) => `<td>${celdaHist(k, mm)}</td>`).join("")}</tr>`;
  const filas = [];
  if (dias.length) {
    // (02/11 noche, Lorenzo) solo: el momento del cambio, el cierre de cada día y, al final, ahora (la hora en que se mira)
    const dm = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}`, ahoraTx = fh(new Date().toISOString()).slice(6);
    filas.push(filaH(`${sube ? "Surfeo" : "Tirón"} ${dias[0].hora ?? fh(s.t).slice(6)}`, dm(dias[0].dia), metH(dias[0], s.de)));
    // (07/11, Lorenzo) la fila de hoy = lo MISMO que el Dashboard en pantalla (antes era la foto de hace hasta 30 min)
    const hoyIso = isoAR(new Date()), cv = (S.datos[cmpPer(hoyIso)]?.campanas || S.datos.hoy?.campanas || []).find((y) => String(y.id) === String(c.id));
    const vivo = cv ? { g: cv.gasto, v: cv.ventas, val: cv.facturacion, gan: cv.ganancia, p: cv.presupuesto } : null;
    dias.slice(1).forEach((d) => filas.push(d.final ? filaH("Cierre", dm(d.dia), metH(d)) : filaH(`Ahora ${ahoraTx}`, dm(d.dia), metH(d.dia === hoyIso && vivo ? vivo : d), "ph-ahora")));
  }
  const A = metH(dias[0]), N = metH(s.post), txt = [];
  if (A) txt.push(`Antes del cambio venía con ${A.ventas} venta${A.ventas === 1 ? "" : "s"} y ROAS ${A.ventas ? NF2.format(A.roas) : "—"}, con presupuesto ${NF2.format(s.de)}.`);
  if (N) txt.push(N.gasto < 1 ? "Desde el cambio casi no gastó." : `Desde el cambio gastó ${NF2.format(N.gasto)} más y tiró ${N.ventas} venta${N.ventas === 1 ? "" : "s"} más: ROAS ${N.ventas ? NF2.format(N.roas) : "—"}.`);
  if (s.tend === "pronto") txt.push(`Para opinar tiene que gastar al menos ${NF2.format(DI.cfg.gasto_min)} desde el cambio.`);
  if (s.tend === "estable" && A?.roas != null && N?.roas != null && N.roas < A.roas) txt.push(`Bajó un poco, pero sigue rentable (ROAS ${NF2.format(N.roas)}).`);
  const cls = s.tend === "mejoro" ? "mejoro" : s.tend === "empeoro" ? "empeoro" : "igual";
  cu.innerHTML = `<div class="ph-tit">${esc(c.nombre)}</div>
    <div class="ph-ultima"><span class="lbl">${sel ? "Cambio del" : "Último cambio"}</span>
      <div class="ph-cuando"><b>${fh(s.t)}</b> <span class="mut">· ${haceTx(s.t)}</span></div></div>
    <div class="ph-mod"><span class="ph-tipo ${sube ? "sube" : "baja"}">${sube ? "↑ Surfeo" : "↓ Tirón de oreja"}</span> Presupuesto de <b>${NF2.format(s.de)}</b> a <b>${NF2.format(s.a)}</b>${dias.length && dias[dias.length - 1].p != null && Math.abs(dias[dias.length - 1].p - s.a) > 0.5 ? ` <span class="mut">· hoy: ${NF2.format(dias[dias.length - 1].p)}</span>` : ""}</div>
    ${filas.length ? `<div class="ph-tabla-wrap"><table class="ph-tabla num"><thead><tr><th></th>${COLS_HIST.map(([, t]) => `<th>${esc(t)}</th>`).join("")}</tr></thead><tbody>${filas.join("")}</tbody></table></div>`
      : `<div class="mut">Recién cambiado: las métricas por día aparecen en unos minutos.</div>`}
    <div class="ph-frases v-${cls}"><span class="lbl">Resumen</span><p class="ph-ver">${TEND_TX[s.tend] ?? TEND_TX.pronto}</p>${txt.map((t) => `<p>${esc(t)}</p>`).join("")}</div>
    ${gs.length > 1 ? `<div class="ph-otros"><span class="mut">Otros cambios:</span> ${gs.map((x, i) => `<button type="button" class="ph-chip${i === sel ? " on" : ""}" data-sel="${i}">${x.a > x.de ? "↑" : "↓"} ${fh(x.t)}</button>`).join("")}</div>` : ""}`;
  $$("[data-sel]", cu).forEach((b) => b.onclick = () => pintarHist(m, c, r, Number(b.dataset.sel)));
}
function verHoras(c, ancla) {
  const H = horasCampana(c); if (!H) return;
  const zona = (z) => z.split("/").pop().replace(/_/g, " ");
  const filas = H.zs.map((x) => `<li><span>${esc(nomPais(x.p))}${ZONAS_PAIS[x.p].length > 1 ? ` <small>(${esc(zona(x.z))})</small>` : ""}</span><b>${x.h}</b></li>`).join("");
  const b = abrirBurbuja(ancla, "h:" + c.id, `<ul>${filas}</ul>${H.zs.some((x) => x.p === "AR") ? "" : `<div class="bh-ar">Argentina <b>${horaEn("America/Argentina/Buenos_Aires", new Date())}</b></div>`}`);
  if (b) b.setAttribute("aria-label", "Hora en cada país");
}
// (15/10, Lorenzo) «países ›»: en campañas de varios países, gasto, ventas y ROAS por país (backend dash_paises: Meta por país +
// ventas reales de Impultienda por país del comprador, la mayor). En rojo los que gastan sin vender o con ROAS < 1.
const CACHE_PAISES = new Map();
function chipPaises(c) { return paisesCampana(c).length > 1 ? `<button type="button" class="hora-chip" data-paises="${esc(c.id)}" aria-label="Ventas por país de ${esc(c.nombre)}">países ›</button>` : ""; }
async function verPaises(c, ancla) {
  const k = `${S.periodo}|${c.id}`;
  const b = abrirBurbuja(ancla, "p:" + c.id, `<div class="bh-cargando"><span class="cargador"></span>Cargando países…</div>`, "bh-paises");
  if (!b) return;
  b.setAttribute("aria-label", "Ventas por país");
  let d = CACHE_PAISES.get(k);
  if (!d || Date.now() - d.t > 5 * 60e3) {
    try { d = { t: Date.now(), r: await api("dash_paises", { q: `&id=${encodeURIComponent(c.id)}&act=${encodeURIComponent(c.act)}&periodo=${encodeURIComponent(S.periodo)}` }) }; CACHE_PAISES.set(k, d); }
    catch (e) { if (burbujaHoras === b) { $(".bh-cuerpo", b).innerHTML = `<div class="neg">No se pudo: ${esc(e.message)}</div>`; ubicarBurbuja(b); } return; }
  }
  if (burbujaHoras !== b) return;
  const ps = d.r.paises || [];
  const mal = (p) => p.gasto > 0 && (!p.ventas || (p.roas ?? 0) < 1);
  const roasTx2 = (r) => nulo(r) ? "—" : NF2.format(r);
  $(".bh-cuerpo", b).innerHTML = ps.length ? `<table class="bh-tabla"><thead><tr><th>País</th><th>Gasto</th><th>Ventas</th><th>ROAS</th></tr></thead><tbody>
      ${ps.map((p) => `<tr class="${mal(p) ? "mal" : ""}"><td>${esc(nomPais(p.pais))}</td><td>${NF2.format(p.gasto)}</td><td>${p.ventas}</td><td>${p.ventas ? roasTx2(p.roas) : "—"}</td></tr>`).join("")}</tbody></table>
      <div class="bh-pie">En rojo: gasta sin vender o ROAS menor a 1. Ventas: la mayor entre pixel e Impultienda.</div>`
    : `<div class="mut">Sin gasto por país en este período.</div>`;
  ubicarBurbuja(b);
}
// con mouse: si se aleja de la línea y de la burbuja (sin entrar a la burbuja), también se cierra
document.addEventListener("pointermove", (e) => {
  if (!burbujaHoras || e.pointerType !== "mouse") return;
  const dentro = (r, m) => e.clientX >= r.left - m && e.clientX <= r.right + m && e.clientY >= r.top - m && e.clientY <= r.bottom + m;
  if (!dentro(burbujaHoras.getBoundingClientRect(), 4) && !dentro(burbujaHoras._ancla.getBoundingClientRect(), 8)) cerrarHoras();
}, { passive: true });
document.addEventListener("pointerdown", (e) => { if (burbujaHoras && !burbujaHoras.contains(e.target) && !e.target.closest("[data-hora], [data-paises], [data-reloj]")) cerrarHoras(); }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarHoras(); });
window.addEventListener("scroll", cerrarHoras, { passive: true });
setInterval(() => {
  if (document.hidden || S.vista !== "dash") return;
  for (const b of $$("#tabla-scroll .hora-chip")) { const c = campanaPorId(b.dataset.hora); if (c) b.textContent = `${txtHora(c)} ›`; }
}, 60000);
function filaTotal(xs) {
  const n = xs.length;
  return `<tr class="fila-total"><td class="nom"><div class="nomwrap"><div class="txt"><div class="n">Resultados totales</div><div class="sub">${n} campaña${n === 1 ? "" : "s"}</div></div></div></td>${celdas(totalesDe(xs))}</tr>`;
}
function armarPieFlotante() {
  const sc = $("#tabla-scroll"), tf = sc && $("table.camp tfoot", sc);
  let f = $("#pie-flotante");
  if (!tf) { if (f) f.hidden = true; return; }
  if (!f) { f = document.createElement("div"); f.id = "pie-flotante"; f.className = "pie-flotante"; f.setAttribute("aria-hidden", "true"); document.body.appendChild(f); }
  f.innerHTML = `<table class="camp"><tfoot>${tf.innerHTML}</tfoot></table>`;
  if (!sc.dataset.pieFlot) { sc.dataset.pieFlot = "1"; sc.addEventListener("scroll", ubicarPieFlotante, { passive: true }); }
  ubicarPieFlotante();
}
function ubicarPieFlotante() {
  const f = $("#pie-flotante"), sc = $("#tabla-scroll"), tb = sc && $("table.camp", sc), tf = tb && $("tfoot", tb);
  if (!f || !tf || S.vista !== "dash") { if (f) f.hidden = true; return; }
  const barra = $("#barra");
  const segura = parseFloat(getComputedStyle(document.documentElement).paddingBottom) || 0;
  const abajo = barra && !barra.hidden ? window.innerHeight - barra.getBoundingClientRect().top + 8 : segura;
  const limite = window.innerHeight - abajo;
  const rf = tf.getBoundingClientRect(), rt = tb.getBoundingClientRect(), r = sc.getBoundingClientRect();
  const visible = rf.bottom > limite && rt.top + 80 < limite; // la fila real todavía no entró en pantalla
  f.hidden = !visible; if (!visible) return;
  f.style.bottom = abajo + "px"; f.style.left = r.left + "px"; f.style.width = sc.clientWidth + "px";
  const ft = $("table", f), td = $$("td", tf), ftd = $$("td", f);
  ft.style.width = rt.width + "px";
  td.forEach((x, i) => { if (ftd[i]) { const w = x.getBoundingClientRect().width + "px"; ftd[i].style.width = w; ftd[i].style.minWidth = w; ftd[i].style.maxWidth = w; } });
  ft.style.transform = `translateX(${-sc.scrollLeft}px)`;
  if (ftd[0]) ftd[0].style.transform = `translateX(${sc.scrollLeft}px)`;
}
window.addEventListener("scroll", () => { ubicarCabFlotante(); ubicarPieFlotante(); }, { passive: true });
window.addEventListener("resize", () => { ubicarCabFlotante(); ubicarPieFlotante(); });
function pintarTabla() {
  const cont = $("#tabla-scroll"); if (!cont) return;
  const d = S.datos[S.periodo];
  const { xs, ocultas, filtro } = campanasVisibles();
  pintarSoloSel(); pintarCuentas();
  $("#n-camp").textContent = d ? (S.soloSel ? `${xs.length} seleccionada${xs.length === 1 ? "" : "s"}` : `${xs.length} ${S.verApagadas ? "" : "prendida" + (xs.length === 1 ? "" : "s")}`.trim()) : "";
  $("#t-apagadas-tx").textContent = `ver apagadas${ocultas ? ` (${ocultas})` : ""}`;
  if (!d || !xs.length) { const pf = $("#pie-flotante"); if (pf) pf.hidden = true; }
  if (!d) { cont.innerHTML = `<div class="vacio">${S.cargando ? `<span class="cargador"></span>Cargando campañas…` : "Sin datos."}</div>`; return; }
  if (!xs.length && (filtro || S.soloSel)) { cont.innerHTML = `<div class="vacio">${S.soloSel ? "Lo seleccionado no tiene datos en este período." : (S.cuenta && !S.buscar.trim() ? "Esta cuenta no tiene campañas en este grupo y período." : "Ninguna campaña coincide con los filtros.")} <button class="link" type="button" id="b-sin-filtro">Quitar filtros</button></div>`; $("#b-sin-filtro").onclick = quitarFiltros; return; }
  if (!xs.length) { cont.innerHTML = `<div class="vacio">${ocultas ? `No hay campañas prendidas en este grupo. <button class="link" type="button" id="b-ver-ap">Ver las ${ocultas} apagadas</button>` : "No hay campañas en este grupo para este período."}</div>`; const b = $("#b-ver-ap"); if (b) b.onclick = () => $("#t-apagadas").click(); return; }
  let h = `<table class="camp"><thead><tr><th class="nom" scope="col">Campaña</th>${colsVisibles().map(([k, t]) => `<th scope="col" class="c-${k}">${esc(t)}</th>`).join("")}</tr></thead><tbody>`;
  for (const c of xs) {
    const ab = S.open.has("c:" + c.id);
    h += fila({ nivel: "campana", n: 0, x: c, act: c.act, sub: subCampana(c), abrible: true, abierto: ab });
    if (!ab) continue;
    const det = S.det.get(`${S.periodo}|${c.id}`);
    if (!det || det.st === "cargando") { h += `<tr class="fila-info"><td colspan="${nCols()}"><div class="nomwrap"><span class="cargador"></span>Cargando conjuntos…</div></td></tr>`; continue; }
    if (det.st === "error") { const lim = /limit|cupo|too many|request limit/i.test(det.error || ""); h += `<tr class="fila-info"><td colspan="${nCols()}"><div class="nomwrap"><span class="neg">${lim ? "Meta está sin cupo de consultas en esta cuenta. Probá en unos minutos." : "No se pudo cargar: " + esc(det.error)}</span> <button class="link" type="button" data-reint="${esc(c.id)}">Reintentar</button></div></td></tr>`; continue; }
    if (det.data?.aviso) h += `<tr class="fila-info"><td colspan="${nCols()}"><div class="nomwrap"><span class="mut">⚠ ${esc(det.data.aviso)}${det.data.cache?.hora && !/datos de las/i.test(det.data.aviso) ? ` · datos de las ${esc(String(det.data.cache.hora))}` : ""}</span> <button class="link" type="button" data-reint="${esc(c.id)}">Reintentar</button></div></td></tr>`;
    const cjs = filtrarConjuntos(c, [...(det.data.conjuntos || [])]).sort(ordenRoas);
    if (!cjs.length) h += `<tr class="fila-info"><td colspan="${nCols()}"><div class="nomwrap">Sin conjuntos con datos en este período.</div></td></tr>`;
    for (const s of cjs) {
      const abS = S.open.has("s:" + s.id);
      h += fila({ nivel: "conjunto", n: 1, x: s, act: c.act, sub: subConjunto(s), abrible: true, abierto: abS });
      if (!abS) continue;
      const ads = filtrarAnuncios(c, s, [...(s.anuncios || [])]).sort(ordenRoas);
      if (!ads.length) h += `<tr class="fila-info"><td colspan="${nCols()}"><div class="nomwrap">Sin anuncios con datos.</div></td></tr>`;
      for (const a of ads) {
        const sub = a.post ? `<a href="https://www.facebook.com/${esc(a.post)}" target="_blank" rel="noopener" data-nosel>ver post ↗</a>` : "";
        h += fila({ nivel: "anuncio", n: 2, x: a, act: c.act, sub, abrible: false });
      }
    }
  }
  cont.innerHTML = h + `</tbody><tfoot>${filaTotal(xs)}</tfoot></table>`;
  armarCabFlotante(); armarPieFlotante(); pintarRiel();
}
function quitarFiltros() { S.soloSel = false; S.buscar = ""; S.cuenta = ""; ls.set("dash_cuenta", ""); const f = $("#f-buscar"); if (f) f.value = ""; pintarTabla(); }
function buscarItem(k) {
  const [nivel, id] = [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)];
  const d = S.datos[S.periodo];
  if (nivel === "campana") { const c = campanaPorId(id); return c && { nivel, id, act: c.act, nombre: c.nombre, estado: c.estado, ref: c }; }
  for (const c of d?.campanas || []) {
    const det = S.det.get(`${S.periodo}|${c.id}`);
    for (const s of det?.data?.conjuntos || []) {
      if (nivel === "conjunto" && s.id === id) return { nivel, id, act: c.act, nombre: s.nombre, estado: s.estado, ref: s, camp: c.id };
      if (nivel === "anuncio") { const a = (s.anuncios || []).find((y) => y.id === id); if (a) return { nivel, id, act: c.act, nombre: a.nombre, estado: a.estado, ref: a, camp: c.id, cj: s.id }; }
    }
  }
  return null;
}
function alternarSel(tr) {
  const k = tr.dataset.k;
  if (S.sel.has(k)) S.sel.delete(k);
  else { const it = buscarItem(k); if (it) S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj }); }
  const sel = S.sel.has(k);
  tr.classList.toggle("sel", sel); tr.setAttribute("aria-selected", sel);
  if (S.soloSel) pintarTabla(); else pintarSoloSel();
  pintarBarra();
}
function clickTabla(e) {
  const reint = e.target.closest("[data-reint]");
  if (reint) { const c = campanaPorId(reint.dataset.reint); if (c) cargarDetalle(c, true); return; }
  const hb = e.target.closest("[data-hora]");
  if (hb) { const c = campanaPorId(hb.dataset.hora); if (c) verHoras(c, hb); return; }
  const pb = e.target.closest("[data-paises]");
  if (pb) { const c = campanaPorId(pb.dataset.paises); if (c) verPaises(c, pb); return; }
  const va = e.target.closest("[data-ver-ad]");
  if (va) { const tr = va.closest("tr"); verAnuncio(va.dataset.verAd, va.dataset.verAct, tr?.querySelector(".n")?.textContent || "Anuncio", va); return; }
  const lp = e.target.closest("[data-pres]");
  if (lp) { const it = buscarItem(lp.dataset.pres); if (it) editarPresupuesto(it); return; }
  const tg = e.target.closest("[data-tg]");
  if (tg) {
    const k = tg.dataset.tg;
    if (S.open.has(k)) S.open.delete(k);
    else { S.open.add(k); if (k.startsWith("c:")) { const c = campanaPorId(k.slice(2)); if (c) { cargarDetalle(c); } } }
    pintarTabla();
    const nuevo = $(`[data-tg="${CSS.escape(k)}"]`); if (nuevo) nuevo.focus({ preventScroll: true });
    return;
  }
  if (e.target.closest("a, [data-nosel], button")) return;
  const tr = e.target.closest("tr.fila");
  if (!tr) return;
  if (window.getSelection && String(window.getSelection()).length > 2 && !e.shiftKey) return;
  // (06/11, Lorenzo) Shift + clic: de la última tocada hasta esta, todas seleccionadas
  const fs = $$("tr.fila", $("#tabla-scroll")), a = fs.findIndex((f) => f.dataset.k === S.ultK);
  if (e.shiftKey && a >= 0) {
    window.getSelection?.().removeAllRanges?.();
    const b = fs.indexOf(tr);
    for (const f of fs.slice(Math.min(a, b), Math.max(a, b) + 1)) { const k = f.dataset.k; if (S.sel.has(k)) continue; const it = buscarItem(k); if (!it) continue;
      S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj }); f.classList.add("sel"); f.setAttribute("aria-selected", "true"); }
    if (S.soloSel) pintarTabla(); else pintarSoloSel();
    pintarBarra();
  } else alternarSel(tr);
  S.ultK = tr.dataset.k;
}
function teclaTabla(e) {
  const tr = e.target.closest && e.target.closest("tr.fila");
  if (!tr || e.target !== tr) return;
  if (e.key === " " || e.key === "Enter") { e.preventDefault(); alternarSel(tr); }
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const b = $(".tg", tr); if (b && (b.getAttribute("aria-expanded") === "true") !== (e.key === "ArrowRight")) { e.preventDefault(); b.click(); } }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const fs = $$("tr.fila", $("#tabla-scroll")); const i = fs.indexOf(tr) + (e.key === "ArrowDown" ? 1 : -1); if (fs[i]) fs[i].focus(); }
}

// ---------- barra flotante ----------
function estadoSel() {
  const its = [...S.sel.values()];
  const on = its.filter((i) => prendido(i.estado)).length;
  return on === its.length ? "true" : on === 0 ? "false" : "mixed";
}
function resumenNiveles(its) {
  const c = { campana: 0, conjunto: 0, anuncio: 0 };
  its.forEach((i) => c[i.nivel]++);
  return Object.entries(c).filter(([, n]) => n).map(([k, n]) => plural(n, k)).join(" · ");
}
function pintarBarra() { pintarBarraBase(); requestAnimationFrame(ubicarPieFlotante); }
function pintarBarraBase() {
  if (S.vista === "ranking" && $("#rk")) return pintarBarraRanking();
  if (S.vista === "cazador") { const b = $("#barra"); b.hidden = true; b.innerHTML = ""; return window.Cazador?.pintarBarra(); }
  if (S.vista === "workspace") { const b = $("#barra"); b.hidden = true; b.innerHTML = ""; return; }
  const b = $("#barra");
  const its = [...S.sel.values()];
  if (!its.length || !$("#carr")) { b.hidden = true; b.innerHTML = ""; return; }
  const est = estadoSel();
  const soloAds = its.every((i) => i.nivel === "anuncio");
  const conPres = its.some((i) => i.nivel !== "anuncio");
  const conCamp = its.some((i) => i.nivel === "campana");
  const unaCamp = its.length === 1 && its[0].nivel === "campana" && campanaPorId(its[0].id); // (24/10 b) relojito en el celular
  const lbl = est === "true" ? "Prendido" : est === "false" ? "Apagado" : "Mixto";
  const yaVisible = !b.hidden;
  b.hidden = false;
  b.className = "barra boceto";
  if (yaVisible) b.style.animation = "none";
  b.innerHTML = `
    <div class="cuenta">${its.length} seleccionado${its.length === 1 ? "" : "s"}<small>${resumenNiveles(its)}</small></div>
    <button type="button" class="btn chico" id="b-limpiar">limpiar</button>
    <span class="sp"></span>
    <div class="acciones-sel">
    ${conPres ? `<button type="button" class="btn chico" id="b-pres"><span class="t-pc">Modificar presupuesto</span><span class="t-cel">Presupuesto</span></button>` : ""}
    ${unaCamp ? `<button type="button" class="btn chico b-reloj-sel" id="b-reloj-sel" aria-label="Historial de cambios de la campaña">${RELOJ_SVG}<span>Historial</span></button>` : ""}
    ${conCamp ? `<button type="button" class="btn chico" id="b-hz" title="CBO 1-1 con los anuncios que elijas en otras cuentas"><span class="t-pc">Escala horizontal</span><span class="t-cel">Escala</span></button>` : ""}
    ${soloAds ? `<span class="caps">${its.length === 1 ? `<button type="button" class="btn chico" id="b-aislada">Aislada</button>` : ""}<button type="button" class="btn chico" id="b-bidcap">BidCap</button><button type="button" class="btn chico" id="b-costcap">CostCap</button><button type="button" class="btn chico" id="b-horizontal" title="Madre topada: CBO 1-1-winners en otra cuenta">Escala</button></span>` : ""}
    <div class="grupo-sw"><span class="sw-lbl" id="sw-lbl">${lbl}</span>
      <button type="button" class="switch" role="switch" id="sw" aria-checked="${est}" aria-labelledby="sw-lbl" aria-describedby="sw-ayuda"><span class="perilla" aria-hidden="true"></span></button>
      <span class="sr" id="sw-ayuda">Deslizá o tocá para ${est === "true" ? "apagar" : est === "false" ? "prender" : "prender o apagar"} lo seleccionado en Meta. Pide confirmación.</span>
    </div></div>`;
  $("#b-limpiar").onclick = () => { S.sel.clear(); pintarTabla(); pintarBarra(); };
  if (conPres) $("#b-pres").onclick = modificarPresupuesto;
  if (conCamp) $("#b-hz").onclick = escalaCampanas;
  if (unaCamp) $("#b-reloj-sel").onclick = (e) => verHistorial(unaCamp, e.currentTarget);
  if (soloAds) { $("#b-bidcap").onclick = () => quizCap("bidcap"); $("#b-costcap").onclick = () => quizCap("costcap"); $("#b-horizontal").onclick = () => quizCap("horizontal"); const ba = $("#b-aislada"); if (ba) ba.onclick = () => quizCap("aislada"); }
  switchArrastrable($("#sw"), est);
}
function switchArrastrable(sw, est) {
  const per = $(".perilla", sw);
  const base = est === "true" ? 36 : est === "mixed" ? 18 : 0;
  let x0 = null, dx = 0, movio = false;
  sw.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; movio = false; sw.setPointerCapture(e.pointerId); sw.classList.add("arrastrando"); });
  sw.addEventListener("pointermove", (e) => {
    if (x0 == null) return;
    dx = e.clientX - x0; if (Math.abs(dx) > 4) movio = true;
    per.style.transform = `translateX(${Math.max(0, Math.min(36, base + dx))}px)`;
  });
  const soltar = (e) => {
    if (x0 == null) return;
    x0 = null; sw.classList.remove("arrastrando");
    const fin = Math.max(0, Math.min(36, base + dx));
    per.style.transform = "";
    if (e.type === "pointercancel") return;
    let destino = null;
    if (!movio) destino = est === "true" ? "PAUSED" : est === "false" ? "ACTIVE" : null;
    else if (fin >= 26 && est !== "true") destino = "ACTIVE";
    else if (fin <= 10 && est !== "false") destino = "PAUSED";
    else return;
    pedirEstado(destino, sw, fin);
  };
  sw.addEventListener("pointerup", soltar);
  sw.addEventListener("pointercancel", soltar);
  sw.addEventListener("click", (e) => { if (e.detail === 0) pedirEstado(est === "true" ? "PAUSED" : est === "false" ? "ACTIVE" : null, sw); }); // teclado
}
function pedirEstado(destino, sw, fin) {
  const its = [...S.sel.values()];
  if (sw && fin != null && destino) $(".perilla", sw).style.transform = `translateX(${destino === "ACTIVE" ? 36 : 0}px)`;
  const lista = `<ul class="lista-nombres">${its.map((i) => `<li><span class="niv">${NIVEL[i.nivel][0]}</span><span>${dotEstado(i.estado)} ${esc(i.nombre)}</span></li>`).join("")}</ul>`;
  const modoTx = DEMO ? `<p class="mut">Demo: se simula en el navegador, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> se manda con dry=1, Meta no se toca.</p>` : "";
  const reset = () => { if (sw) $(".perilla", sw).style.transform = ""; };
  if (!destino) {
    const m = abrirModal(`<h3>¿Qué hago con ${its.length} seleccionado${its.length === 1 ? "" : "s"}?</h3><p class="mut">Hay prendidos y apagados mezclados.</p>${lista}${modoTx}
      <div class="botones"><button class="btn" data-x>Cancelar</button><button class="btn" data-e="PAUSED">Apagar todos</button><button class="btn pri" data-e="ACTIVE">Prender todos</button></div>`, { alCerrar: reset });
    $("[data-x]", m.dlg).onclick = m.cerrar;
    $$("[data-e]", m.dlg).forEach((b) => b.onclick = () => { m.cerrar(); pedirEstado(b.dataset.e, sw); });
    return;
  }
  // (01/11) Rechazado, con problemas, en revisión o pausado por el padre siguen PRENDIDOS en Meta (status ACTIVE): al apagar se mandan igual.
  // Antes se tomaban como «ya apagados» y no se mandaban (33 tildados → 14 apagados).
  const apagadoReal = (e) => ["PAUSED", "ARCHIVED", "DELETED"].includes(e);
  const afectados = its.filter((i) => destino === "ACTIVE" ? !prendido(i.estado) : !apagadoReal(i.estado));
  const verbo = destino === "ACTIVE" ? "Prender" : "Apagar";
  const objetivo = afectados.length ? afectados : its;
  const m = abrirModal(`<h3>¿${verbo} ${resumenNiveles(objetivo).replace(/ · /g, " y ")} en Meta?</h3>
    ${afectados.length < its.length ? `<p class="mut">${its.length - afectados.length} ya ${destino === "ACTIVE" ? "estaban prendidos" : "estaban apagados"}: no se tocan.</p>` : ""}
    <ul class="lista-nombres">${objetivo.map((i) => `<li><span class="niv">${NIVEL[i.nivel][0]}</span><span>${esc(i.nombre)}</span></li>`).join("")}</ul>${modoTx}
    <div class="botones"><button class="btn" data-x>Cancelar</button><button class="btn ${destino === "PAUSED" ? "peligro" : "pri"}" data-ok data-foco>${verbo}</button></div>`, { alCerrar: reset, bloqueado: () => enviando });
  let enviando = false;
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (e) => {
    enviando = true;
    const b = e.currentTarget; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> ${verbo === "Apagar" ? "Apagando" : "Prendiendo"}…`;
    await aplicarEstado(destino, objetivo);
    enviando = false; m.cerrar();
  };
}
async function aplicarEstado(estado, items) {
  try {
    const r = await api("estado", { body: { estado, items: items.map(({ id, act, nivel, nombre }) => ({ id, act, nivel, nombre })) }, escritura: true });
    const res = r.resultados || [];
    const ok = res.filter((x) => x.ok), mal = res.filter((x) => !x.ok);
    const simulado = r.dry || res.some((x) => x.simulado);
    const v = estado === "ACTIVE" ? "prendid" : "apagad";
    if (simulado) {
      toast(`<b>Modo prueba${DEMO ? " (demo)" : ""}:</b> Meta no se tocó. Se habrían ${estado === "ACTIVE" ? "prendido" : "apagado"} ${ok.length}${mal.length ? `; ${mal.length} con error: ${esc(mal.map((x) => `${x.nombre || ""} (${cuentaDe((items.find((i) => i.id === x.id) || {}).act)}): ${errorClaro(x.error)}`).join(" · "))}` : ""}.`, mal.length ? "error" : "ok", 7000);
    } else {
      for (const x of ok) { actualizarEstadoLocal(x.id, x.estado || estado); const it = items.find((i) => i.id === x.id); if (it) marcarUltimo(it, { tipo: "run_status", que: "estado", despues: (x.estado || estado) === "ACTIVE" ? "Prendido" : "Apagado" }); }
      if (ok.length) refrescarUltimosLuego();
      if (mal.length) avisoFallos({ okTx: ok.length ? `✓ ${ok.length} ${v}o${ok.length === 1 ? "" : "s"} bien.` : "", mal, items, que: estado === "ACTIVE" ? "No se prendieron" : "No se apagaron" });
      else toast(`✓ ${ok.length} ${v}o${ok.length === 1 ? "" : "s"} en Meta${DEMO ? " (demo)" : ""}.`, "ok", 7000);
    }
    S.sel.clear();
  } catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    toast(`No se pudo: ${esc(e.message)}`, "error", 8000);
  }
  pintarCarrusel(); pintarTabla(); pintarBarra();
}
function actualizarEstadoLocal(id, estado) {
  for (const per of Object.keys(S.datos)) for (const c of S.datos[per].campanas || []) if (c.id === id) c.estado = estado;
  for (const v of S.det.values()) for (const s of v.data?.conjuntos || []) {
    if (s.id === id) s.estado = estado;
    for (const a of s.anuncios || []) if (a.id === id) a.estado = estado;
  }
}

// ---------- presupuesto (14/10, Lorenzo) ----------
// Lapicito por campaña CBO / conjunto ABO y «Modificar presupuesto» en lote: subir (+10/15/30/50/100 %), bajar (−10/15/30/50 %)
// o un monto fijo igual para todas. Siempre terminado en ,55. Las campañas ABO no se tocan desde la campaña (no se sabe a qué conjunto):
// se abren y se eligen los conjuntos. Acá es la vista previa; el monto final lo calcula app-movil con el presupuesto actual de Meta.
const PCTS_PRES = { subir: [10, 15, 30, 50, 100], bajar: [10, 15, 30, 50] };
const a55 = (n, min = 0) => { let x = Math.floor(n) + 0.55; if (min && x <= min) x = Math.floor(min) + 1.55; return Math.round(x * 100) / 100; };
const a55Baja = (n, max) => { let x = Math.floor(n) + 0.55; if (x >= max) x = Math.floor(max) - 0.45; return Math.max(1.55, Math.round(x * 100) / 100); };
const montoTx = (n) => nulo(n) ? "—" : NF2.format(n);
function itemsPres() {
  return [...S.sel.keys()].map(buscarItem).filter((i) => i && i.nivel !== "anuncio");
}
// por qué no se puede tocar (null = se puede)
function motivoNoPres(i) {
  const r = i.ref || {};
  if (i.nivel === "campana" && r.tipo_presupuesto === "ABO") return "ABO: el presupuesto es por conjunto. Abrí la campaña y elegí los conjuntos";
  if (i.nivel === "conjunto" && r.tipo_presupuesto !== "ABO") return "sin presupuesto propio (es CBO): se cambia desde la campaña";
  if (r.presupuesto == null) return "sin presupuesto diario";
  return null;
}
function nuevoPres(antes, modo, pct, fijo) {
  if (modo === "fijo") return fijo;
  return modo === "bajar" ? a55Baja(antes * (1 - pct / 100), antes) : a55(antes * (1 + pct / 100), antes);
}
function modificarPresupuesto() {
  const todos = itemsPres();
  if (!todos.length) return toast("Elegí campañas o conjuntos para cambiarles el presupuesto.", "error");
  const its = todos.filter((i) => !motivoNoPres(i)), fuera = todos.filter((i) => motivoNoPres(i));
  let modo = "subir", pct = null, fijo = null, enviando = false;
  const listo = () => modo === "fijo" ? !!fijo : !!pct;
  const verbo = () => modo === "fijo" ? `ponerle ${montoTx(fijo)} a ${its.length === 1 ? "la campaña" : `las ${its.length}`}` : `${modo === "bajar" ? "bajarlo −" : "subirlo +"}${pct} %`;
  const modoTx = DEMO ? `<p class="mut">Demo: se simula en el navegador, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> se manda con dry=1, Meta no se toca.</p>` : "";
  const lista = () => `<ul class="lista-nombres">${its.map((i) => { const a = i.ref.presupuesto;
      return `<li><span class="niv">${NIVEL[i.nivel][0]}</span><span>${esc(i.nombre)}<br><small class="mut">${listo() ? `${montoTx(a)} → <b>${montoTx(nuevoPres(a, modo, pct, fijo))}</b>` : `hoy ${montoTx(a)}`}</small></span></li>`; }).join("")}
    ${fuera.map((i) => `<li><span class="niv">${NIVEL[i.nivel][0]}</span><span>${esc(i.nombre)}<br><small class="neg">No se toca: ${esc(motivoNoPres(i))}</small></span></li>`).join("")}</ul>${totalTx()}`;
  // (02/11 noche, Lorenzo) abajo de todo: cuánto gasto diario se sube y se baja en total
  const difs = () => listo() ? its.map((i) => nuevoPres(i.ref.presupuesto, modo, pct, fijo) - i.ref.presupuesto) : [];
  const totalTx = () => { const d = difs(); if (!d.length) return "";
    const sube = d.filter((x) => x > 0).reduce((t, x) => t + x, 0), baja = -d.filter((x) => x < 0).reduce((t, x) => t + x, 0);
    return `<div class="pres-total">${sube ? `<span class="pos">↑ Sube <b>${montoTx(sube)}</b> de gasto diario</span>` : ""}${baja ? `<span class="neg">↓ Baja <b>${montoTx(baja)}</b> de gasto diario</span>` : ""}</div>`; };
  const preguntaTotal = () => { const d = difs(), sube = d.filter((x) => x > 0).reduce((t, x) => t + x, 0), baja = -d.filter((x) => x < 0).reduce((t, x) => t + x, 0);
    return [sube ? `subir <b>${montoTx(sube)}</b>` : "", baja ? `bajar <b>${montoTx(baja)}</b>` : ""].filter(Boolean).join(" y "); };
  const m = abrirModal("", { bloqueado: () => enviando });
  const paso1 = () => {
    const ps = PCTS_PRES[modo] || [];
    m.set(`<h3>Modificar presupuesto</h3><p class="mut">${its.length} para cambiar${fuera.length ? ` · ${fuera.length} no se tocan` : ""}. Siempre queda terminado en ,55.</p>
      <div class="pct-pres" role="radiogroup" aria-label="Qué hacer">${[["subir", "Subir %"], ["bajar", "Bajar %"], ["fijo", "✏️ Monto fijo"]].map(([k, t]) => `<button type="button" class="btn chico${k === modo ? " pri" : ""}" role="radio" aria-checked="${k === modo}" data-modo="${k}">${t}</button>`).join("")}</div>
      ${modo === "fijo" ? `<div class="pres-fijo"><label class="w-lbl" for="pres-fijo">Mismo presupuesto para ${its.length === 1 ? "la seleccionada" : `las ${its.length}`}</label>
        <input class="campo num" id="pres-fijo" inputmode="decimal" autocomplete="off" placeholder="ej. 70" value="${fijo ? esc(NF2.format(fijo)) : ""}"><div class="mut" id="pres-fijo-tx"></div></div>`
        : `<div class="pct-pres" role="radiogroup" aria-label="Porcentaje">${ps.map((p) => `<button type="button" class="btn chico${p === pct ? " pri" : ""}" role="radio" aria-checked="${p === pct}" data-pct="${p}">${modo === "bajar" ? "−" : "+"}${p} %</button>`).join("")}</div>`}
      <div id="pres-lista">${lista()}</div>
      <div class="botones"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-sig ${listo() && its.length ? "" : "disabled"}>Continuar</button></div>`);
    $("[data-x]", m.dlg).onclick = m.cerrar;
    $$("[data-modo]", m.dlg).forEach((b) => b.onclick = () => { modo = b.dataset.modo; if (pct && !(PCTS_PRES[modo] || []).includes(pct)) pct = null; paso1(); const f = $("#pres-fijo", m.dlg); (f || $(`[data-modo="${modo}"]`, m.dlg)).focus(); });
    $$("[data-pct]", m.dlg).forEach((b) => b.onclick = () => { pct = +b.dataset.pct; paso1(); $(`[data-pct="${pct}"]`, m.dlg).focus(); });
    const inp = $("#pres-fijo", m.dlg);
    if (inp) {
      const pinta = () => { const v = parseFloat(inp.value.replace(/\./g, "").replace(",", ".")); fijo = v >= 1 ? a55(v) : null;
        $("#pres-fijo-tx", m.dlg).innerHTML = fijo ? `Queda en <b>${montoTx(fijo)}</b>` : inp.value ? `<span class="neg">Poné un monto válido (ej. 70)</span>` : "";
        $("#pres-lista", m.dlg).innerHTML = lista(); $("[data-sig]", m.dlg).disabled = !(fijo && its.length); };
      inp.oninput = pinta; pinta();
      inp.onkeydown = (e) => { if (e.key === "Enter" && fijo) paso2(); };
    }
    $("[data-sig]", m.dlg).onclick = () => listo() && its.length && paso2();
  };
  const paso2 = () => {
    const puedeTecho = its.some((i) => i.nivel === "campana") && (modo === "bajar" || (modo === "fijo" && its.every((i) => fijo < (i.ref.presupuesto ?? 0))));
    m.set(`<h3>¿Seguro que querés ${verbo()}?</h3>${lista()}${preguntaTotal() ? `<p class="pres-pregunta">¿Estás seguro que querés ${preguntaTotal()} al gasto diario?</p>` : ""}${avisoTecho(its, modo)}${puedeTecho ? casillaTecho("pres-techo") : ""}${modoTx}
      <div class="botones"><button class="btn" data-atras>Atrás</button><button class="btn pri" data-ok data-foco>Sí, ${modo === "fijo" ? `poner ${montoTx(fijo)}` : `${modo === "bajar" ? "bajar −" : "subir +"}${pct} %`}</button></div>`);
    $("[data-atras]", m.dlg).onclick = paso1;
    $("[data-ok]", m.dlg).onclick = async (e) => {
      enviando = true;
      const b = e.currentTarget; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Guardando…`;
      const techo = !!$("#pres-techo", m.dlg)?.checked;
      await aplicarPresupuesto(modo === "fijo" ? { items: its.map((i) => ({ ...i, monto: fijo })), lote: true, techo } : { pct: modo === "bajar" ? -pct : pct, items: its, techo });
      enviando = false; m.cerrar();
    };
  };
  paso1();
}
function editarPresupuesto(it) {
  const r = it.ref || {};
  let enviando = false;
  const m = abrirModal(`<h3>Presupuesto diario</h3><p class="mut">${NIVEL[it.nivel][0]} · ${esc(it.nombre)}</p>
    <label class="w-lbl" for="pres-ed">Nuevo presupuesto (hoy ${montoTx(r.presupuesto)})</label>
    <input class="campo num" id="pres-ed" inputmode="decimal" autocomplete="off" value="${esc(NF2.format(r.presupuesto ?? 0))}" data-foco>
    <p class="mut" id="pres-queda"></p>${avisoTecho([it], "fijo")}${it.nivel === "campana" ? `<div id="pres-ed-techo" hidden>${casillaTecho("pres-techo1")}</div>` : ""}
    ${DEMO ? `<p class="mut">Demo: se simula en el navegador, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> Meta no se toca.</p>` : ""}
    <div class="botones"><button class="btn" data-x>Cancelar</button><button class="btn pri" data-ok>Guardar</button></div>`, { bloqueado: () => enviando });
  const inp = $("#pres-ed", m.dlg), ok = $("[data-ok]", m.dlg), queda = $("#pres-queda", m.dlg);
  const valor = () => { const v = parseFloat(inp.value.replace(/\./g, "").replace(",", ".")); return v >= 1 ? a55(v) : null; };
  const pinta = () => { const v = valor(); queda.innerHTML = v ? `Queda en <b>${montoTx(v)}</b> (siempre termina en ,55)` : `<span class="neg">Poné un monto válido (ej. 45,55)</span>`; ok.disabled = !v; ok.textContent = v ? `Guardar ${montoTx(v)}` : "Guardar";
    const ct = $("#pres-ed-techo", m.dlg); if (ct) ct.hidden = !(v && v < (r.presupuesto ?? 0)); };
  inp.oninput = pinta; pinta(); inp.select();
  inp.onkeydown = (e) => { if (e.key === "Enter" && valor()) ok.click(); };
  $("[data-x]", m.dlg).onclick = m.cerrar;
  ok.onclick = async () => {
    const v = valor(); if (!v) return;
    enviando = true; ok.classList.add("cargando"); ok.innerHTML = `<span class="gira">↻</span> Guardando…`;
    await aplicarPresupuesto({ items: [{ ...it, monto: v }], techo: !!$("#pres-techo1", m.dlg)?.checked && !$("#pres-ed-techo", m.dlg)?.hidden });
    enviando = false; m.cerrar();
  };
}
async function aplicarPresupuesto({ pct = null, items, lote = false, techo = false }) {
  try {
    const r = await api("presupuesto", { body: { ...(pct ? { pct } : {}), items: items.map(({ id, act, nivel, nombre, monto }) => ({ id, act, nivel, nombre, ...(monto ? { monto } : {}) })) }, escritura: true });
    const res = r.resultados || [], ok = res.filter((x) => x.ok), mal = res.filter((x) => !x.ok);
    const simulado = r.dry || res.some((x) => (x.cambios || []).some((c) => c.simulado));
    const det = (x) => (x.cambios || []).filter((c) => c.ok).map((c) => `${montoTx(c.antes)} → ${montoTx(c.despues)}`).join(", ");
    const errTx = mal.length ? ` Fallaron ${mal.length}: ${esc(mal.map((x) => `${x.nombre} (${cuentaDe((items.find((i) => i.id === x.id) || {}).act)}): ${errorClaro(x.error)}`).join(" · "))}` : "";
    if (simulado) toast(`<b>Modo prueba${DEMO ? " (demo)" : ""}:</b> Meta no se tocó. Habría quedado: ${esc(ok.map((x) => `${x.nombre} ${det(x)}`).join(" · "))}.${errTx}`, mal.length ? "error" : "ok", 9000);
    else {
      for (const x of ok) {
        actualizarPresLocal(x);
        const it = items.find((i) => i.id === x.id) || x, c = (x.cambios || []).filter((c) => c.ok);
        const antes = c.length ? c.reduce((s, y) => s + y.antes, 0) : x.antes, despues = c.length ? c.reduce((s, y) => s + y.despues, 0) : x.despues;
        marcarUltimo(it, { tipo: "budget", que: "presupuesto", antes, despues });
      }
      if (ok.length) refrescarUltimosLuego();
      if (techo && ok.length) await marcarTechos(ok);
      if (ok.length) setTimeout(() => cargarTechos(true), 1500);
      const okTx = ok.length ? `✓ Presupuesto ${pct ? `${pct > 0 ? "+" : "−"}${Math.abs(pct)} %` : "cambiado"} en ${ok.length}: ${esc(ok.map((x) => `${x.nombre} ${det(x)}`).join(" · "))}.` : "";
      if (mal.length) avisoFallos({ okTx, mal, items, que: pct > 0 ? "No se surfearon" : "No se cambiaron" });
      else toast(okTx, "ok", 9000);
    }
    if ((pct || lote) && !mal.length) S.sel.clear();
  } catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    toast(`No se pudo: ${esc(e.message)}`, "error", 8000);
  }
  pintarTabla(); pintarBarra();
}
// Refleja en pantalla lo que cambió (todas las copias del período y del detalle).
function actualizarPresLocal(x) {
  const nuevo = new Map((x.cambios || []).filter((c) => c.ok).map((c) => [String(c.id), c]));
  const delta = [...nuevo.values()].reduce((s, c) => s + (c.despues - c.antes), 0);
  for (const per of Object.keys(S.datos)) for (const c of S.datos[per].campanas || []) {
    if (c.id === x.id) c.presupuesto = c.tipo_presupuesto === "CBO" ? x.despues : Math.round(((c.presupuesto || 0) + delta) * 100) / 100;
  }
  for (const [k, v] of S.det) for (const s of v.data?.conjuntos || []) {
    const cid = k.slice(k.indexOf("|") + 1);
    if (x.nivel === "campana" && cid === x.id && s.tipo_presupuesto === "CBO") { s.presupuesto = x.despues; (s.anuncios || []).forEach((a) => a.presupuesto = x.despues); }
    const c = nuevo.get(String(s.id));
    if (c && s.tipo_presupuesto === "ABO") { s.presupuesto = c.despues; (s.anuncios || []).forEach((a) => a.presupuesto = c.despues); }
    if (x.nivel === "conjunto" && s.id === x.id) for (const per of Object.keys(S.datos)) { const cp = (S.datos[per].campanas || []).find((y) => y.id === cid); if (cp && cp.tipo_presupuesto === "ABO") cp.presupuesto = Math.round(((cp.presupuesto || 0) + delta) * 100) / 100; }
  }
}

// ---------- escala horizontal desde campañas (14/10, Lorenzo) ----------
// Una o varias campañas → por cada una: anuncios por Post ID (de mejor a peor ROAS, con métricas; vienen tildados los winners o los
// 10 mejores), presupuesto (US$/día, queda en ,55) y una o varias cuentas con pago andando. Al final: plan de cada campaña × cuenta
// (cap_plan, tipo horizontal) → «¿Seguro?» → cap_crear de a uno. Misma lógica Santi que el botón «Escala» de anuncios.
const HZ_MAX = 10;
const esperarDetalleHz = async (c) => {
  await cargarDetalle(c);
  for (let i = 0; i < 120; i++) { const d = S.det.get(`${S.periodo}|${c.id}`); if (d && d.st !== "cargando") return d; await new Promise((ok) => setTimeout(ok, 500)); }
  return S.det.get(`${S.periodo}|${c.id}`);
};
function postsDeCampana(det) {
  const por = new Map();
  for (const s of det?.data?.conjuntos || []) for (const a of s.anuncios || []) {
    const k = a.post || "sin-post:" + a.id;
    const e = por.get(k) || { post: a.post, ad: a, nombre: a.nombre, gasto: 0, ventas: 0, facturacion: 0, estado: a.estado, nAds: 0 };
    e.gasto += a.gasto || 0; e.ventas += a.ventas || 0; e.facturacion += a.facturacion || 0; e.nAds++;
    if ((a.gasto || 0) > (e.ad.gasto || 0)) { e.ad = a; e.nombre = a.nombre; }
    if (prendido(a.estado)) e.estado = "ACTIVE";
    por.set(k, e);
  }
  return [...por.values()].map((e) => ({ ...e, roas: e.gasto ? e.facturacion / e.gasto : null, cpa: e.ventas ? e.gasto / e.ventas : null }))
    .sort((x, y) => (y.roas ?? -1) - (x.roas ?? -1) || y.ventas - x.ventas || y.gasto - x.gasto);
}
const esWinner = (p) => p.ventas > 4 && (p.roas ?? 0) > 2; // definicion-winner
function escalaCampanas() {
  const camps = [...S.sel.keys()].filter((k) => k.startsWith("campana:")).map((k) => campanaPorId(k.slice(8))).filter(Boolean);
  if (!camps.length) return toast("Elegí una o varias campañas.", "error");
  const PER = (PERIODOS.find(([k]) => k === S.periodo) || [])[1] || String(S.periodo).replace(/^r:/, "").replace(":", " a ");
  // estado por campaña: { c, posts, elegidos:Set(ad_id), pres, cuentas:Set(act), lista }
  const E = camps.map((c) => ({ c, posts: null, elegidos: new Set(), pres: 50.55, cuentas: new Set(), lista: null }));
  let ocupado = false;
  const m = abrirModal("", { ancho: true, bloqueado: () => ocupado });
  const err = (h, volver) => { ocupado = false; m.set(`<h3>No se pudo</h3><div class="err-box">${esc(h)}</div><div class="botones">${volver ? `<button class="btn" data-v>Volver</button>` : ""}<button class="btn pri" data-x>Cerrar</button></div>`); $("[data-x]", m.dlg).onclick = m.cerrar; if (volver) $("[data-v]", m.dlg).onclick = volver; };
  const cab = (i, paso) => `<h3>Escala horizontal${E.length > 1 ? ` · campaña ${i + 1} de ${E.length}` : ""}</h3><p class="mut"><b>${esc(E[i].c.nombre)}</b> · ${esc(E[i].c.cuenta || E[i].c.act)} · paso ${paso} de 3</p>`;
  // Paso A: anuncios
  const pasoAnuncios = async (i) => {
    const e = E[i];
    if (!e.posts) {
      ocupado = true; m.set(`${cab(i, 1)}<p class="mut"><span class="cargador"></span>Cargando anuncios…</p>`);
      const d = await esperarDetalleHz(e.c);
      ocupado = false;
      if (!d || d.st !== "ok") return err(`No pude cargar los anuncios: ${d?.error || "sin datos"}`, i ? () => pasoCuentas(i - 1) : null);
      e.posts = postsDeCampana(d);
      const w = e.posts.filter((p) => p.post && esWinner(p));
      const base = w.length ? w : e.posts.filter((p) => p.post && p.ventas >= 1);
      base.slice(0, HZ_MAX).forEach((p) => e.elegidos.add(p.ad.id));
    }
    const fila = (p) => { const id = p.ad.id, on = e.elegidos.has(id), sinPost = !p.post;
      return `<label class="hz-ad${on ? " on" : ""}${sinPost ? " off" : ""}"><input type="checkbox" data-ad="${esc(id)}" ${on ? "checked" : ""} ${sinPost ? "disabled" : ""}>
        <span class="hz-nom">${dotEstado(p.estado)} ${esc(p.nombre)}${esWinner(p) ? ` <span class="chip-tp">WINNER</span>` : ""}${sinPost ? ` <span class="neg">sin Post ID</span>` : ""}${p.nAds > 1 ? ` <span class="mut">(${p.nAds} anuncios, mismo post)</span>` : ""}</span>
        <span class="hz-met num">${chipRoas(p.roas)} · ${entN(p.ventas)} ventas · gasto ${usdG(p.gasto)} · CPA ${usdG(p.cpa)}</span></label>`; };
    m.set(`${cab(i, 1)}<p class="mut">Anuncios por Post ID de mejor a peor ROAS (período: ${esc(String(PER))}). Vienen tildados ${e.posts.some((p) => p.post && esWinner(p)) ? "los winners" : "los mejores con ventas"} (hasta ${HZ_MAX}).</p>
      <div class="hz-acc"><button type="button" class="btn chico" data-top>Los ${HZ_MAX} mejores</button><button type="button" class="btn chico" data-nada>Ninguno</button><span class="mut" id="hz-n"></span></div>
      <div class="hz-lista">${e.posts.map(fila).join("") || `<p class="mut">Sin anuncios con datos en este período.</p>`}</div>
      <div class="mut" id="hz-err" role="alert"></div>
      <div class="botones"><button class="btn" data-v>${i ? "Volver" : "Cancelar"}</button><button class="btn pri" data-sig>Siguiente</button></div>`);
    const cuenta = () => { $("#hz-n", m.dlg).textContent = `${e.elegidos.size} elegido${e.elegidos.size === 1 ? "" : "s"}`; };
    cuenta();
    $$("[data-ad]", m.dlg).forEach((x) => x.onchange = () => { x.checked ? e.elegidos.add(x.dataset.ad) : e.elegidos.delete(x.dataset.ad); x.closest(".hz-ad").classList.toggle("on", x.checked); cuenta(); });
    $("[data-top]", m.dlg).onclick = () => { e.elegidos.clear(); e.posts.filter((p) => p.post).slice(0, HZ_MAX).forEach((p) => e.elegidos.add(p.ad.id)); pasoAnuncios(i); };
    $("[data-nada]", m.dlg).onclick = () => { e.elegidos.clear(); pasoAnuncios(i); };
    $("[data-v]", m.dlg).onclick = i ? () => pasoCuentas(i - 1) : m.cerrar;
    $("[data-sig]", m.dlg).onclick = () => { if (!e.elegidos.size) { $("#hz-err", m.dlg).textContent = "Elegí al menos un anuncio."; return; } if (e.elegidos.size > 50) { $("#hz-err", m.dlg).textContent = "Máximo 50 anuncios."; return; } pasoPres(i); };
  };
  // Paso B: presupuesto
  const pasoPres = (i) => {
    const e = E[i];
    m.set(`${cab(i, 2)}<label class="w-lbl" for="hz-pres">Presupuesto diario de la escala (US$/día, en cada cuenta)</label>
      <input class="campo num" id="hz-pres" inputmode="decimal" autocomplete="off" value="${esc(NF2.format(e.pres))}" data-foco>
      <p class="mut" id="hz-queda"></p><p class="mut">Si la cuenta es en otra moneda, se convierte y también queda en ,55.</p>
      <div class="botones"><button class="btn" data-v>Volver</button><button class="btn pri" data-sig>Siguiente</button></div>`);
    const inp = $("#hz-pres", m.dlg), sig = $("[data-sig]", m.dlg);
    const val = () => { const v = parseFloat(inp.value.replace(/\./g, "").replace(",", ".")); return v >= 1 ? a55(v) : null; };
    const pinta = () => { const v = val(); $("#hz-queda", m.dlg).innerHTML = v ? `Queda en <b>US$ ${montoTx(v)}</b> por día` : `<span class="neg">Poné un monto válido (ej. 100,55)</span>`; sig.disabled = !v; };
    inp.oninput = pinta; pinta(); inp.select();
    inp.onkeydown = (ev) => { if (ev.key === "Enter" && val()) sig.click(); };
    $("[data-v]", m.dlg).onclick = () => pasoAnuncios(i);
    sig.onclick = () => { e.pres = val(); pasoCuentas(i); };
  };
  // Paso C: cuentas (una o varias)
  const pasoCuentas = async (i) => {
    const e = E[i];
    if (!e.lista) {
      ocupado = true; m.set(`${cab(i, 3)}<p class="mut"><span class="cargador"></span>Buscando cuentas activas con método de pago…</p>`);
      try { e.lista = (await api("cap_cuentas", { q: `&act=${encodeURIComponent(e.c.act)}` })).cuentas || []; }
      catch (x) { if (x.code === 401) { ocupado = false; m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); } return err(x.message, () => pasoPres(i)); }
      ocupado = false;
    }
    const ok = e.lista.filter((c) => c.elegible), no = e.lista.filter((c) => !c.elegible);
    const op = (c) => `<label class="hz-ad${e.cuentas.has(c.act) ? " on" : ""}"><input type="checkbox" data-cta="${esc(c.act)}" ${e.cuentas.has(c.act) ? "checked" : ""}>
      <span class="hz-nom"><b>${esc(c.nombre)}</b></span><span class="hz-met">${esc(c.act)}${c.moneda ? ` · ${esc(c.moneda)}` : ""}${c.pago ? ` · ${esc(c.pago)}` : ""}${c.vigilada ? " · ya vigilada" : ""}${c.aviso ? ` · ${esc(c.aviso)}` : ""}</span></label>`;
    m.set(`${cab(i, 3)}<p class="mut">Elegí una o varias cuentas (activas y con pago; nunca la de la madre). En cada una sale una CBO 1-1 con ${plural(e.elegidos.size, "anuncio")} por Post ID y US$ ${montoTx(e.pres)}/día.</p>
      <div class="hz-lista">${ok.map(op).join("") || `<p class="mut">No hay cuentas elegibles.</p>`}</div>
      ${no.length ? `<details class="log"><summary>${no.length} cuenta${no.length === 1 ? "" : "s"} que no sirven</summary><ul class="lista-nombres">${no.map((c) => `<li><span>${esc(c.nombre)} <span class="mut">· ${esc(c.motivo || "")}</span></span></li>`).join("")}</ul></details>` : ""}
      <div class="mut" id="hz-err" role="alert"></div>
      <div class="botones"><button class="btn" data-v>Volver</button><button class="btn pri" data-sig>${i < E.length - 1 ? "Siguiente campaña" : "Ver resumen"}</button></div>`);
    $$("[data-cta]", m.dlg).forEach((x) => x.onchange = () => { x.checked ? e.cuentas.add(x.dataset.cta) : e.cuentas.delete(x.dataset.cta); x.closest(".hz-ad").classList.toggle("on", x.checked); });
    $("[data-v]", m.dlg).onclick = () => pasoPres(i);
    $("[data-sig]", m.dlg).onclick = () => { if (!e.cuentas.size) { $("#hz-err", m.dlg).textContent = "Elegí al menos una cuenta."; return; } i < E.length - 1 ? pasoAnuncios(i + 1) : resumen(); };
  };
  const cuerpo = (e, act) => ({ tipo: "horizontal", act: e.c.act, ads: [...e.elegidos], act_destino: act, presupuesto: e.pres });
  const nomCta = (e, act) => (e.lista || []).find((c) => c.act === act)?.nombre || act;
  // Resumen: plan de cada campaña × cuenta
  const resumen = async () => {
    const pares = E.flatMap((e) => [...e.cuentas].map((act) => ({ e, act })));
    ocupado = true; m.set(`<h3>Escala horizontal · resumen</h3><p class="mut"><span class="cargador"></span>Calculando ${pares.length} plan${pares.length === 1 ? "" : "es"} con los datos reales…</p>`);
    for (let k = 0; k < pares.length; k += 3) await Promise.all(pares.slice(k, k + 3).map(async (p) => { try { p.plan = await api("cap_plan", { body: cuerpo(p.e, p.act) }); } catch (x) { p.error = x.message; } }));
    ocupado = false;
    const buenos = pares.filter((p) => p.plan), real = !DEMO && !dryOn();
    m.set(`<h3>¿Seguro que querés escalar?</h3><p class="mut">${buenos.length} de ${pares.length} campaña${pares.length === 1 ? "" : "s"} nueva${pares.length === 1 ? "" : "s"} listas para crear.</p>
      <div class="hz-lista">${pares.map((p) => { const P = p.plan || {}, pm = P.presupuesto_moneda;
        return `<div class="hz-res ${p.error ? "mal" : ""}"><b>${esc(p.e.c.nombre)}</b> → <b>${esc(nomCta(p.e, p.act))}</b>
          ${p.error ? `<div class="neg">✕ ${esc(p.error)}</div>` : `<div class="mut">${esc(P.nombre_campana)} · US$ ${montoTx(P.presupuesto_campana)}/día${pm && pm.moneda !== "USD" ? ` (${NF2.format(pm.monto)} ${esc(pm.moneda)})` : ""} · ${plural((P.origen?.posts || []).length, "anuncio")} por Post ID · inicio ${esc(P.inicio?.ar || "")}</div>
          ${(P.avisos || []).filter((a) => !/ciclo de vida/.test(a)).length ? `<ul class="avisos">${P.avisos.filter((a) => !/ciclo de vida/.test(a)).map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}`}</div>`; }).join("")}</div>
      ${DEMO ? `<p class="mut">Demo: se simula, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> manda dry=1, no crea nada.</p>` : ""}
      ${real && buenos.length ? `<div class="confirmar-escrito"><label for="conf-crear">Esto crea y activa ${buenos.length} campaña${buenos.length === 1 ? "" : "s"} real${buenos.length === 1 ? "" : "es"}. Escribí <b>crear</b> para confirmar:</label><input class="campo" id="conf-crear" autocomplete="off" autocapitalize="off" spellcheck="false" data-foco></div>` : ""}
      <div class="botones"><button class="btn" data-v>Volver</button>${buenos.length ? `<button class="btn pri" data-crear ${real ? "disabled" : ""}>Sí, crear ${buenos.length}</button>` : ""}</div>`);
    $("[data-v]", m.dlg).onclick = () => pasoCuentas(E.length - 1);
    const bc = $("[data-crear]", m.dlg);
    if (bc && real) $("#conf-crear").oninput = (ev) => { bc.disabled = ev.target.value.trim().toLowerCase() !== "crear"; };
    if (bc) bc.onclick = () => crear(buenos);
  };
  const crear = async (pares) => {
    ocupado = true;
    for (let k = 0; k < pares.length; k++) {
      const p = pares[k];
      m.set(`<h3>Creando ${k + 1} de ${pares.length}…</h3><p class="mut"><span class="cargador"></span>${esc(p.e.c.nombre)} → ${esc(nomCta(p.e, p.act))}</p>`);
      try { p.r = await api("cap_crear", { body: { ...cuerpo(p.e, p.act), confirmar: true }, escritura: true }); } catch (x) { if (x.code === 401) { ocupado = false; m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); } p.r = { ok: false, error: x.message }; }
    }
    ocupado = false;
    const bien = pares.filter((p) => p.r?.ok || p.r?.dry);
    m.set(`<h3>${bien.length === pares.length ? (pares[0].r?.dry ? "Modo prueba: no se creó nada" : "Escalas creadas") : "Terminó con problemas"}</h3>
      <div class="hz-lista">${pares.map((p) => { const r = p.r || {};
        return `<div class="hz-res ${r.ok || r.dry ? "" : "mal"}"><b>${esc(p.e.c.nombre)}</b> → <b>${esc(nomCta(p.e, p.act))}</b>
          <div class="${r.ok || r.dry ? "mut" : "neg"}">${r.dry ? "✓ validada (dry)" : r.ok ? `✓ ${esc(r.nombre_campana || "")} · ${plural((r.ads || []).length, "anuncio")}${r.activa ? " · activa" : " · quedó en pausa"}` : `✕ ${esc(r.error || "falló")}`}</div>
          ${r.link_ads_manager ? `<a class="link" href="${esc(r.link_ads_manager)}" target="_blank" rel="noopener">Abrir en el Administrador ↗</a>` : ""}
          ${(r.issues || []).length ? `<ul class="avisos">${r.issues.map((x) => `<li>${esc(x.nombre)}: ${esc(x.problemas.join(" / ") || x.estado)}</li>`).join("")}</ul>` : ""}
          ${(r.log || []).length ? `<details class="log"><summary>Log</summary><pre>${esc(r.log.join("\n"))}</pre></details>` : ""}</div>`; }).join("")}</div>
      ${bien.some((p) => p.r?.falta_ciclo_de_vida) ? `<ul class="avisos"><li>Falta «todos los públicos» (ciclo de vida): lo aplica el proceso local.</li></ul>` : ""}
      <div class="botones"><button class="btn pri" data-x data-foco>Listo</button></div>`);
    $("[data-x]", m.dlg).onclick = m.cerrar;
    toast(`${bien.length} de ${pares.length} escala${pares.length === 1 ? "" : "s"} ${pares[0].r?.dry ? "validadas (modo prueba)" : "creadas"}.`, bien.length === pares.length ? "ok" : "error", 8000);
    if (bien.length === pares.length && !pares[0].r?.dry) { S.sel.clear(); pintarTabla(); pintarBarra(); }
  };
  pasoAnuncios(0);
}

// ---------- quiz BidCap / CostCap ----------
function quizCap(tipo) {
  const ads = [...S.sel.values()].filter((i) => i.nivel === "anuncio");
  const acts = [...new Set(ads.map((a) => a.act))];
  const T = tipo === "bidcap" ? "BidCap" : tipo === "aislada" ? "CBO aislada" : tipo === "horizontal" ? "Escala horizontal" : "CostCap";
  const AIS = tipo === "aislada";
  // (12/10 b) método Santi: CBO 1-1-winners por Post ID en OTRA cuenta (la elegís acá) y presupuesto en tickets del front
  const RT = tipo === "horizontal" ? { min: 5, max: 20, def: 10 } : { min: 20, max: 30, def: 20 };
  const nomEsc = () => AIS ? "1 anuncio por Post ID" : tipo === "costcap" ? "front ÷ 2 × 1,3" : tipo === "bidcap" ? "front × 1,3" : "CBO 1-1-winners";
  let presupuesto = 30.55, destino = null, tickets = RT.def;
  if (acts.length > 1) {
    const m = abrirModal(`<h3>Son de cuentas distintas</h3><p>Para armar una ${T} los anuncios tienen que ser de la misma cuenta publicitaria. Elegiste de ${acts.length} cuentas:</p>
      <ul class="lista-nombres">${ads.map((a) => `<li><span class="niv">${esc(a.act)}</span><span>${esc(a.nombre)}</span></li>`).join("")}</ul>
      <div class="botones"><button class="btn pri" data-x>Entendido</button></div>`);
    $("[data-x]", m.dlg).onclick = m.cerrar;
    return;
  }
  const act = acts[0];
  const body = { tipo, act, ads: ads.map((a) => a.id) };
  let ocupado = false;
  const m = abrirModal("", { ancho: true, bloqueado: () => ocupado });
  const paso1 = async () => {
    if (AIS) return paso2(null);
    ocupado = true;
    m.set(`<h3>${T} con ${plural(ads.length, "anuncio")}</h3><p class="mut"><span class="cargador"></span>Buscando cuentas con pago andando…</p>`);
    let lista;
    try { lista = await api("cap_cuentas", { q: `&act=${encodeURIComponent(act)}` }); }
    catch (e) {
      ocupado = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      m.set(`<h3>No se pudo</h3><div class="err-box">${esc(e.message)}</div><div class="botones"><button class="btn pri" data-x>Cerrar</button></div>`); $("[data-x]", m.dlg).onclick = m.cerrar; return;
    }
    ocupado = false;
    const cs = lista.cuentas || [];
    m.set(`<h3>${T} con ${plural(ads.length, "anuncio")}</h3>
      <p class="mut">Método Santi: CBO 1-1-winners por Post ID en <b>otra cuenta</b> (nunca la de la madre)${tipo === "costcap" ? ", puja = front ÷ 2 × 1,3" : tipo === "bidcap" ? ", puja = front × 1,3" : ", sin puja"}. Elegí la cuenta:</p>
      <div class="opciones">${cs.map((c) => `<button type="button" class="opcion" data-cta="${esc(c.act)}" ${c.elegible ? "" : "disabled"}><b>${esc(c.nombre)}</b><span>${esc(c.act)}${c.moneda ? ` · ${esc(c.moneda)}` : ""}${c.pago ? ` · ${esc(c.pago)}` : ""}${c.vigilada ? " · ya vigilada" : ""}${c.motivo ? ` · ${esc(c.motivo)}` : ""}${c.aviso ? ` · ${esc(c.aviso)}` : ""}</span></button>`).join("") || `<p class="mut">No hay cuentas.</p>`}</div>
      <div class="pres-ais"><label for="tickets">Presupuesto en tickets del front (${RT.min} a ${RT.max})</label><input class="campo num" id="tickets" inputmode="numeric" value="${tickets}"></div>
      <div class="mut" id="tk-err" role="alert"></div>
      <div class="botones"><button type="button" class="btn" data-x>Cancelar</button></div>`);
    $("[data-x]", m.dlg).onclick = m.cerrar;
    $$("[data-cta]", m.dlg).forEach((b) => b.onclick = () => {
      const v = Number(String($("#tickets").value).trim().replace(",", "."));
      if (!(v >= RT.min && v <= RT.max)) { $("#tk-err").textContent = `Poné entre ${RT.min} y ${RT.max} tickets.`; $("#tickets").focus(); return; }
      tickets = v; destino = b.dataset.cta; paso2(null);
    });
  };
  const paso2 = async (escalera) => {
    ocupado = true;
    m.set(`<h3>${T} · ${nomEsc(escalera)}</h3><p class="mut"><span class="cargador"></span>Calculando el plan con los datos reales…</p>`);
    let plan;
    try { plan = await api("cap_plan", { body: AIS ? { ...body, presupuesto } : { ...body, act_destino: destino, tickets } }); }
    catch (e) {
      ocupado = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      m.set(`<h3>No se pudo calcular</h3><div class="err-box">${esc(e.message)}</div><div class="botones"><button class="btn" data-v>Volver</button><button class="btn pri" data-x>Cerrar</button></div>`);
      $("[data-v]", m.dlg).onclick = AIS ? m.cerrar : paso1; $("[data-x]", m.dlg).onclick = m.cerrar; return;
    }
    ocupado = false;
    mostrarPlan(escalera, plan);
  };
  const mostrarPlan = (escalera, p) => {
    const real = !DEMO && !dryOn();
    const c = p.calculo || {};
    const ini = p.inicio || {};
    const o = p.origen || {};
    const posts = o.posts || [];
    const formula = c.texto || "";
    const cd = p.cuenta_destino || {}, pm = p.presupuesto_moneda;
    const nConj = p.conjuntos ?? 3;
    const bloqueCalc = AIS ? `<div class="calculo">
        <div class="formula">CBO con ${ent(nConj)} conjuntos, el mismo anuncio por Post ID en cada uno</div>
        ${formula ? `<div class="mut num">${esc(formula)}</div>` : ""}
        ${c.gasto != null ? `<div class="mut num">Gasto ${usd(c.gasto)} · ${ent(c.compras)} compras · CPA prom. ${usd(c.cpa_promedio)}${c.ventana ? ` · ${esc(c.ventana)}` : ""}</div>` : ""}
        <div class="pres-ais"><label for="pres-ais">Presupuesto de la campaña (US$/día)</label>
          <input class="campo num" id="pres-ais" inputmode="decimal" value="${NF2.format(p.presupuesto_campana ?? p.presupuesto ?? presupuesto)}"></div>
        <div class="mut" id="pres-err" role="alert"></div>
      </div>` : null;
    m.set(`<h3>${T} · ${nomEsc(escalera)}</h3>
      ${bloqueCalc ?? `<div class="calculo">
        <div class="formula num">${esc(formula)}</div>
        <div class="mut num">Gasto ${usd(c.gasto)} · ${ent(c.compras)} compras · CPA prom. ${usd(c.cpa_promedio)}${c.ticket ? ` · ticket ${usd(c.ticket)}` : ""}${c.ventana ? ` · ${esc(c.ventana)}` : ""}</div>
        ${c.ticket_fuente ? `<div class="mut">Ticket: ${esc(c.ticket_fuente)}</div>` : ""}
        <div class="chips" aria-label="Puja">${(p.bids || []).map((b) => `<span class="chip num">puja US$ ${esc(b)}${p.bid_moneda && cd.moneda && cd.moneda !== "USD" ? ` = ${esc(p.bid_moneda)} ${esc(cd.moneda)}` : ""}</span>`).join("")}</div>
        <div class="num"><b>CBO 1-1 · ${usd(p.presupuesto_campana)} por día${pm && pm.moneda !== "USD" ? ` (${NF2.format(pm.monto)} ${esc(pm.moneda)})` : ""}${c.tickets ? ` · ${ent(c.tickets)} tickets` : ""}</b></div>
      </div>`}
      <dl class="datos">
        ${cd.nombre ? `<dt>Cuenta</dt><dd><b>${esc(cd.nombre)}</b> <span class="mut num">${esc(cd.act)}</span>${cd.vigilada ? "" : `<div class="mut">Se suma a la vigilancia (PUJA → cuentas extra)</div>`}</dd>` : ""}
        <dt>Campaña</dt><dd><b>${esc(p.nombre_campana)}</b>${(p.nombres_conjuntos || []).length ? `<div class="mut">${esc(p.nombres_conjuntos.join(" · "))}</div>` : ""}</dd>
        <dt>Inicio</dt><dd>${esc(ini.ar || ini.iso || "—")}${(ini.locales || []).length ? `<div class="mut">${ini.locales.map((l) => `${esc(l.pais)} ${esc(l.hora)}`).join(" · ")}</div>` : ""}${ini.regla ? `<div class="mut">${esc(ini.regla)}</div>` : ""}</dd>
        <dt>Países</dt><dd>${esc((o.paises || []).join(", ") || "—")}</dd>
        <dt>Página</dt><dd>${esc(o.pagina || "—")}</dd>
        ${o.pixel ? `<dt>Pixel</dt><dd class="num">${esc(o.pixel)}</dd>` : ""}
        ${o.campana ? `<dt>Origen</dt><dd>${esc(o.campana)}</dd>` : ""}
        <dt>Posts</dt><dd>${posts.length ? posts.map((x) => `<div>${esc(x.nombre || x.ad_id)} <span class="mut num">${esc(x.post || "sin post")}</span></div>`).join("") : "—"}</dd>
      </dl>
      ${(p.avisos || []).length ? `<ul class="avisos">${p.avisos.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
      ${DEMO ? `<p class="mut">Demo: «Crear» se simula, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> «Crear» manda dry=1 y solo muestra los pasos.</p>` : ""}
      ${real ? `<div class="confirmar-escrito"><label for="conf-crear">Esto crea y activa una campaña real. Escribí <b>crear</b> para confirmar:</label><input class="campo" id="conf-crear" autocomplete="off" autocapitalize="off" spellcheck="false" data-foco></div>` : ""}
      <div class="botones"><button type="button" class="btn" data-v>${AIS ? "Cancelar" : "Volver"}</button><button type="button" class="btn pri" data-crear ${real ? "disabled" : ""}>Crear campaña</button></div>`);
    $("[data-v]", m.dlg).onclick = AIS ? m.cerrar : paso1;
    const bc = $("[data-crear]", m.dlg);
    if (real) $("#conf-crear").oninput = (e) => { bc.disabled = e.target.value.trim().toLowerCase() !== "crear"; };
    bc.onclick = () => {
      if (AIS) {
        const v = Number(String($("#pres-ais").value).trim().replace(/\./g, "").replace(",", "."));
        if (!(v >= 1)) { $("#pres-err").textContent = "Poné un presupuesto válido (ej. 30,55)."; $("#pres-ais").focus(); return; }
        presupuesto = Math.round(v * 100) / 100;
      }
      crear(escalera);
    };
  };
  const crear = async (escalera) => {
    ocupado = true;
    const bc = $("[data-crear]", m.dlg); bc.classList.add("cargando"); bc.innerHTML = `<span class="gira">↻</span> Creando…`;
    $("[data-v]", m.dlg).disabled = true;
    let r;
    try { r = await api("cap_crear", { body: AIS ? { ...body, presupuesto, confirmar: true } : { ...body, act_destino: destino, tickets, confirmar: true }, escritura: true }); }
    catch (e) {
      ocupado = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      toast(`No se pudo crear: ${esc(e.message)}`, "error", 9000);
      m.set(`<h3>No se pudo crear</h3><div class="err-box">${esc(e.message)}</div>${e.data?.log ? `<details class="log" open><summary>Log</summary><pre>${esc(e.data.log.join("\n"))}</pre></details>` : ""}<div class="botones"><button class="btn pri" data-x>Cerrar</button></div>`);
      $("[data-x]", m.dlg).onclick = m.cerrar; return;
    }
    ocupado = false;
    const pasos = r.pasos || [];
    const log = r.log || [];
    if (r.dry) {
      m.set(`<h3>Modo prueba: no se creó nada</h3><div class="ok-box">El backend validó el plan. Esto es lo que haría:</div>
        ${pasos.length ? `<ol class="lista-nombres" style="list-style:decimal;padding-left:22px">${pasos.map((x) => `<li>${esc(typeof x === "string" ? x : JSON.stringify(x))}</li>`).join("")}</ol>` : ""}
        ${log.length ? `<details class="log"><summary>Log</summary><pre>${esc(log.join("\n"))}</pre></details>` : ""}
        <div class="botones"><button class="btn pri" data-x data-foco>Listo</button></div>`);
      toast(`<b>Modo prueba:</b> ${T} validada, no se creó nada.`);
    } else {
      m.set(`<h3>${r.ok ? "Campaña creada" : "Terminó con problemas"}</h3>
        <div class="${r.ok ? "ok-box" : "err-box"}">${r.ok ? "✓" : "⚠"} ${esc(r.campaign_id ? `Campaña ${r.campaign_id}` : "")} · ${plural((r.adsets || []).length, "conjunto")} · ${plural((r.ads || []).length, "anuncio")}${DEMO ? " (demo)" : ""}</div>
        ${r.falta_ciclo_de_vida ? `<ul class="avisos"><li>Falta «todos los públicos» (ciclo de vida): lo aplica el proceso local.</li></ul>` : ""}
        ${r.link_ads_manager ? `<p><a class="link" href="${esc(r.link_ads_manager)}" target="_blank" rel="noopener">Abrir en el Administrador de anuncios ↗</a></p>` : ""}
        ${log.length ? `<details class="log"><summary>Log (${log.length})</summary><pre>${esc(log.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join("\n"))}</pre></details>` : ""}
        <div class="botones"><button class="btn pri" data-x data-foco>Listo</button></div>`);
      toast(r.ok ? `✓ ${T} creada${DEMO ? " (demo)" : ""}: ${plural((r.adsets || []).length, "conjunto")}.${r.falta_ciclo_de_vida ? " Falta ciclo de vida." : ""}` : `La ${T} terminó con problemas: mirá el log.`, r.ok ? "ok" : "error", 8000);
      if (r.ok) { S.sel.clear(); pintarTabla(); pintarBarra(); }
    }
    $("[data-x]", m.dlg).onclick = m.cerrar;
  };
  paso1();
}

// ---------- reglas (ver y editar las automáticas) ----------
const RG = { datos: null, cargando: false, error: null, draft: new Map(), msg: new Map(), campoMal: new Map() };
const GRUPOS_REGLAS = [["cortes_testeos", "Cortes de testeos"], ["cortes_caps", "Cortes de CostCap/BidCap"], ["revivir", "Revivir"], ["surfeo", "Surfeo"], ["madres", "Madres"], ["escalado", "Escalado"], ["mis_reglas", "Mis reglas"]];
const METRICAS_R = {
  gasto: ["Gasto", "USD"], ventas: ["Ventas", ""], ventas_reales: ["Ventas reales", ""], ventas_pixel: ["Ventas pixel", ""],
  roas: ["ROAS", ""], roas_real: ["ROAS real", ""], roas_pixel: ["ROAS pixel", ""], cpa: ["CPA", "USD"],
  pagos_iniciados: ["Pagos iniciados", ""], costo_pago_iniciado: ["Costo x pago iniciado", "USD"],
  dias_desde_inicio: ["Días desde el inicio", "días"], presupuesto: ["Presupuesto", "USD"],
  tipo_campana: ["Tipo de campaña", ""], nombre: ["Nombre", ""], hora: ["Hora (AR)", "h"],
};
const METS_NUEVA = ["gasto", "ventas_reales", "ventas_pixel", "roas_real", "roas_pixel", "cpa", "pagos_iniciados", "costo_pago_iniciado", "dias_desde_inicio", "presupuesto", "tipo_campana", "nombre", "hora"];
const OPS_NUM = [">", ">=", "<", "<=", "=", "!="];
const OPS_R = { ">": ">", ">=": "≥", "<": "<", "<=": "≤", "=": "=", "!=": "≠", es: "es", contiene: "contiene", no_contiene: "no contiene" };
const ENTEROS_R = new Set(["ventas", "ventas_reales", "ventas_pixel", "pagos_iniciados", "dias_desde_inicio", "hora"]);
const MODOS_R = [["auto", "Auto"], ["avisar", "Solo avisar"], ["simular", "Simular"]];
const MODO_TX = { auto: "Auto (actúa sola)", avisar: "Solo avisar", simular: "Simular" };
const ACC_R = { apagar: "Apagar", prender: "Prender", subir_presupuesto: "Subir presupuesto", bajar_presupuesto: "Bajar presupuesto", fijar_presupuesto: "Fijar presupuesto", avisar: "Avisar", crear: "Crear", otro: "Otro" };
const NIV_R = { anuncio: "anuncio", conjunto: "conjunto", campana: "campaña" };
const CAMP_R = { testeos: "testeos", costcap_bidcap: "CostCap/BidCap", madres: "madres", cbo_surfeo: "CBO de surfeo", todas: "todas" };
const VENT_R = { hoy: "hoy", "3d": "últimos 3 días", "4d": "últimos 4 días", "7d": "últimos 7 días" };
const CANAL_R = { discord: "Discord", push: "el celular", ambos: "Discord y el celular" };
const NFR = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
const clon = (x) => x == null ? x : JSON.parse(JSON.stringify(x));
const delNivel = (n) => n === "campana" ? "de la campaña" : `del ${NIV_R[n] || n}`;
const siNo = (b) => b == null ? "—" : b ? "activa" : "inactiva";
const fechaAR = (iso) => { try { return new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); } catch { return "—"; } };

function metR(k) {
  const x = (RG.datos?.metricas || []).find((m) => (m && m.id) === k);
  if (x) return [x.nombre || x.etiqueta || METRICAS_R[k]?.[0] || k, x.unidad ?? METRICAS_R[k]?.[1] ?? ""];
  return METRICAS_R[k] || [String(k || "").replace(/_/g, " "), ""];
}
function valTx(def) {
  if (!def || def.valor == null || def.valor === "") return "—";
  const v = def.valor;
  if (Array.isArray(v)) return v.join(", ");
  if (def.tipo === "pct") return `${NFR.format(v)} %`;
  if (def.tipo === "hora") return typeof v === "string" ? v : `${v} h`;
  if (typeof v === "number") return `${NFR.format(v)}${def.unidad ? " " + def.unidad : ""}`;
  return String(v);
}
function fijoTx(v, metrica) {
  if (v == null) return "—";
  if (Array.isArray(v)) return v.join(" / ");
  if (typeof v === "number") { const u = metR(metrica)[1]; return `${NFR.format(v)}${u ? " " + u : ""}`; }
  return metrica === "nombre" ? `«${v}»` : String(v);
}
const esTexto = (c) => c.metrica === "texto" || (!c.metrica && c.texto != null);
function condTexto(r, c) {
  if (esTexto(c)) return c.texto || "";
  const op = OPS_R[c.op] || c.op || "";
  const v = c.var ? valTx((r.variables || {})[c.var]) : fijoTx(c.valor, c.metrica);
  return `${metR(c.metrica)[0]} ${op} ${v}`;
}
function accionBase(a) {
  if (!a) return "?";
  if (a.texto) return a.texto;
  const t = ACC_R[a.tipo] || a.tipo || "?";
  if (a.tipo === "apagar" || a.tipo === "prender") return `${t} ${NIV_R[a.nivel] || a.nivel || ""}`.trim();
  if (/presupuesto/.test(a.tipo || "")) return `${t}${a.nivel ? " " + delNivel(a.nivel) : ""}`;
  if (a.tipo === "avisar") return `Avisar${a.canal ? " por " + (CANAL_R[a.canal] || a.canal) : ""}`;
  return t;
}
const accionTexto = (r) => { const a = r.accion || {}; return accionBase(a) + (a.var ? " " + valTx((r.variables || {})[a.var]) : ""); };
const fraseTexto = (r) => `Si ${(r.condiciones || []).map((c) => condTexto(r, c)).join(" y ") || "…"} → ${accionTexto(r)}`;
function alcanceTx(r) {
  const a = r?.alcance || {};
  if (a.texto && r.origen !== "lorenzo") return a.texto;
  const p = [];
  if (a.nivel) p.push(`por ${NIV_R[a.nivel] || a.nivel}`);
  if (a.campanas) p.push(`campañas: ${CAMP_R[a.campanas] || a.campanas}`);
  if (a.tipo_campana?.length) p.push(a.tipo_campana.join("/"));
  if (a.nombre_contiene) p.push(`nombre contiene «${a.nombre_contiene}»`);
  if (a.ventana) p.push(`ventana: ${VENT_R[a.ventana] || a.ventana}`);
  return p.join(" · ") || a.texto || "—";
}
function diffRegla(a, b) {
  a = a || {}; b = b || {};
  const out = [];
  const va = a.variables || {}, vb = b.variables || {};
  for (const k of new Set([...Object.keys(va), ...Object.keys(vb)])) {
    if (JSON.stringify(va[k]?.valor) === JSON.stringify(vb[k]?.valor)) continue;
    const def = vb[k] || va[k];
    out.push([def.etiqueta || k, valTx(va[k]), valTx(vb[k])]);
  }
  if (("activa" in a || "activa" in b) && a.activa !== b.activa) out.push(["Estado", siNo(a.activa), siNo(b.activa)]);
  if ((a.modo || b.modo) && a.modo !== b.modo) out.push(["Modo", MODO_TX[a.modo] || a.modo || "—", MODO_TX[b.modo] || b.modo || "—"]);
  for (const [k, t] of [["nombre", "Nombre"], ["descripcion", "Descripción"]]) if ((k in a || k in b) && (a[k] || "") !== (b[k] || "")) out.push([t, a[k] || "—", b[k] || "—"]);
  if ((a.condiciones || b.condiciones) && (JSON.stringify(a.condiciones || null) !== JSON.stringify(b.condiciones || null) || JSON.stringify(a.accion || null) !== JSON.stringify(b.accion || null))) {
    const fa = a.condiciones ? fraseTexto(a) : "—", fb = b.condiciones ? fraseTexto(b) : "—";
    if (fa !== fb) out.push(["Regla", fa, fb]);
  }
  if ((a.alcance || b.alcance) && JSON.stringify(a.alcance || null) !== JSON.stringify(b.alcance || null)) out.push(["Alcance", a.alcance ? alcanceTx(a) : "—", b.alcance ? alcanceTx(b) : "—"]);
  return out;
}
const tablaDiff = (filas) => `<table class="r-diff"><thead><tr><th scope="col">Qué</th><th scope="col">Antes</th><th scope="col">Después</th></tr></thead><tbody>${filas.map(([q, x, y]) => `<tr><th scope="row">${esc(q)}</th><td class="antes">${esc(x)}</td><td class="desp">→ ${esc(y)}</td></tr>`).join("")}</tbody></table>`;

const reglaOrig = (id) => (RG.datos?.reglas || []).find((r) => r.id === id);
const reglaVista = (id) => RG.draft.get(id) || reglaOrig(id);
function getDraft(id) { if (!RG.draft.has(id)) RG.draft.set(id, clon(reglaOrig(id))); return RG.draft.get(id); }
function limpiarDraft(id) { const d = RG.draft.get(id), o = reglaOrig(id); if (d && o && !diffRegla(o, d).length) RG.draft.delete(id); }
const esSucia = (o) => RG.draft.has(o.id) && diffRegla(o, RG.draft.get(o.id)).length > 0;
const cardEl = (id) => $(`.regla[data-id="${CSS.escape(id)}"]`);

function vchip(r, o, k, maloK) {
  const def = (r.variables || {})[k];
  if (!def) return `<span class="vchip roto" title="La variable ${esc(k)} no está definida">${esc(k)}?</span>`;
  const cambio = o && JSON.stringify(o.variables?.[k]?.valor) !== JSON.stringify(def.valor);
  const rango = def.min != null || def.max != null ? ` (entre ${def.min ?? "—"} y ${def.max ?? "—"})` : "";
  return `<button type="button" class="vchip num${cambio ? " cambio" : ""}${maloK === k ? " mal" : ""}" data-var="${esc(k)}" aria-label="${esc(def.etiqueta || k)}: ${esc(valTx(def))}${esc(rango)}. Tocá para cambiarlo" title="${esc((def.etiqueta || k) + rango)}">${esc(valTx(def))}</button>`;
}
function tarjetaRegla(o) {
  const r = reglaVista(o.id) || o;
  const sis = o.origen !== "lorenzo";
  const usadas = new Set();
  const mal = RG.campoMal.get(o.id);
  const conds = (r.condiciones || []).map((c) => {
    if (esTexto(c)) return `<span class="cond-tx">${esc(c.texto || "")}</span>`;
    const lbl = `${esc(metR(c.metrica)[0])} ${esc(OPS_R[c.op] || c.op || "")}`;
    if (c.var) { usadas.add(c.var); return `<span class="cond">${lbl} ${vchip(r, o, c.var, mal)}</span>`; }
    return `<span class="cond fija" title="Valor fijo${sis ? " (es parte de la lógica)" : ""}">${lbl} <b class="num">${esc(fijoTx(c.valor, c.metrica))}</b></span>`;
  }).join(`<span class="y">y</span>`);
  const a = r.accion || {};
  if (a.var) usadas.add(a.var);
  const acc = `<span class="acc">${esc(accionBase(a))}${a.var ? " " + vchip(r, o, a.var, mal) : ""}</span>`;
  const libres = Object.keys(r.variables || {}).filter((k) => !usadas.has(k));
  const sucia = esSucia(o);
  const msg = RG.msg.get(o.id) || ""; RG.msg.delete(o.id);
  const meta = [alcanceTx(r), r.horario].filter(Boolean).map(esc).join(" · ");
  return `<article class="regla boceto${r.activa === false ? " inactiva" : ""}${sucia ? " sucia" : ""}" data-id="${esc(o.id)}" aria-labelledby="rt-${esc(o.id)}">
    <div class="r-cab">
      <div class="r-tit"><h4 id="rt-${esc(o.id)}">${esc(r.nombre || o.id)}</h4><span class="r-id">${esc(o.id)}</span>${sis ? "" : `<span class="r-tag">mía</span>`}</div>
      <button type="button" class="toggle-chico r-activa" role="switch" aria-checked="${r.activa !== false}" data-act aria-label="Regla ${esc(r.nombre || o.id)} ${r.activa !== false ? "activa" : "inactiva"}"><span class="mini" aria-hidden="true"></span><span aria-hidden="true">${r.activa !== false ? "activa" : "inactiva"}</span></button>
    </div>
    ${r.descripcion ? `<p class="r-desc">${esc(r.descripcion)}</p>` : ""}
    <p class="r-frase"><span class="si">Si</span>${conds || `<span class="cond-tx">(sin condiciones)</span>`}<span class="flecha-r" aria-label="entonces">→</span>${acc}</p>
    ${libres.length ? `<div class="r-vars"><span class="r-lbl">Variables</span>${libres.map((k) => `<span class="vpar">${esc(r.variables[k].etiqueta || k)} ${vchip(r, o, k, mal)}</span>`).join("")}</div>` : ""}
    ${meta ? `<div class="r-meta">${meta}</div>` : ""}
    ${o.notas ? `<details class="r-notas"><summary>Notas</summary><p>${esc(o.notas)}</p></details>` : ""}
    <div class="r-pie">
      <div class="modos" role="group" aria-label="Modo">${MODOS_R.map(([k, t]) => `<button type="button" class="modo m-${k}" data-modo="${k}" aria-pressed="${r.modo === k}">${t}</button>`).join("")}</div>
      <span class="sp"></span>
      <button type="button" class="btn chico" data-probar>Probar con datos de hoy</button>
      <button type="button" class="btn chico" data-hist>Historial</button>
      ${sis ? "" : `<button type="button" class="btn chico" data-editar>Editar</button><button type="button" class="btn chico" data-borrar aria-label="Borrar regla ${esc(r.nombre || o.id)}">Borrar</button>`}
    </div>
    ${sucia ? `<div class="r-guardar"><span>Cambios sin guardar</span><button type="button" class="btn chico" data-desc>Descartar</button><button type="button" class="btn chico pri" data-guardar>Guardar cambios</button></div>` : ""}
    <div class="r-msg" role="alert">${esc(msg)}</div>
  </article>`;
}
function repintarRegla(id, foco) {
  const el = cardEl(id), o = reglaOrig(id);
  if (!el || !o) return;
  el.outerHTML = tarjetaRegla(o);
  if (foco) { const f = $(foco, cardEl(id)); if (f) f.focus({ preventScroll: true }); }
}
function setMsgRegla(id, t) { const m = $(".r-msg", cardEl(id)); if (m) m.textContent = t; }

function gruposReglas() {
  const g = RG.datos?.grupos;
  const base = Array.isArray(g) && g.length ? g.map((x) => [x.id, x.nombre || x.id]) : GRUPOS_REGLAS.slice();
  for (const r of RG.datos?.reglas || []) if (!base.some(([k]) => k === r.grupo)) base.push([r.grupo, r.grupo]);
  if (!base.some(([k]) => k === "mis_reglas")) base.push(["mis_reglas", "Mis reglas"]);
  return base;
}
function pintarReglas() {
  const L = $("#r-lista"); if (!L) return;
  const I = $("#r-indice");
  if (!RG.datos) {
    I.innerHTML = "";
    L.innerHTML = RG.error ? `<div class="hint error boceto">No se pudieron traer las reglas: ${esc(RG.error)} <button type="button" class="link" data-recargar>Reintentar</button></div>`
      : `<div class="vacio"><span class="cargador"></span>Cargando reglas…</div>`;
    return;
  }
  const reglas = (RG.datos.reglas || []).slice().sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999));
  const gs = gruposReglas();
  I.innerHTML = gs.map(([k, n]) => { const c = reglas.filter((r) => r.grupo === k).length; return `<button type="button" class="btn chico" data-ir-g="${esc(k)}">${esc(n)} <span class="cuenta-g num">${c}</span></button>`; }).join("");
  L.innerHTML = gs.map(([k, n]) => {
    const xs = reglas.filter((r) => r.grupo === k);
    const vacio = k === "mis_reglas" ? `<div class="vacio chico">Todavía no armaste ninguna. <button type="button" class="link" data-nueva>+ Nueva regla</button></div>` : `<div class="vacio chico">Sin reglas en este grupo.</div>`;
    return `<section class="r-grupo" id="g-${esc(k)}" aria-labelledby="gh-${esc(k)}"><h3 id="gh-${esc(k)}">${esc(n)} <small>${xs.length} regla${xs.length === 1 ? "" : "s"}${xs.length ? ` · ${xs.filter((r) => r.activa !== false).length} activa${xs.filter((r) => r.activa !== false).length === 1 ? "" : "s"}` : ""}</small></h3>
      ${xs.length ? `<div class="r-lista-g">${xs.map(tarjetaRegla).join("")}</div>` : vacio}</section>`;
  }).join("");
}
async function cargarReglas() {
  RG.cargando = true; RG.error = null;
  if (!RG.datos) pintarReglas();
  try { RG.datos = await api("reglas_list"); }
  catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
    RG.error = e.message;
    if (RG.datos) toast(`No se pudieron actualizar las reglas: ${esc(e.message)}`, "error");
  }
  RG.cargando = false;
  if (S.vista === "reglas") pintarReglas();
}
function verReglas() {
  cerrarMenu(); pararRanking();
  S.vista = "reglas"; pintarNav();
  try { history.replaceState(null, "", location.pathname + location.search + "#reglas"); } catch {}
  $("#main").innerHTML = `
    <section class="reglas-vista" aria-labelledby="t-reglas">
      <div class="r-top">
        <button type="button" class="btn chico" id="r-volver">← Volver</button>
        <h2 id="t-reglas">Reglas</h2>
        <span class="sp"></span>
        <button type="button" class="btn pri" id="r-nueva">+ Nueva regla</button>
      </div>
      <p class="r-intro">Las automáticas que cuidan las campañas. En las del sistema cambiás los números (tocá el valor resaltado), las prendés o apagás y elegís si actúan solas, solo avisan o simulan. Las tuyas se editan enteras.</p>
      <nav class="r-indice" id="r-indice" aria-label="Grupos de reglas"></nav>
      <div id="r-lista"></div>
    </section>`;
  pintarBarra();
  $("#r-volver").onclick = volverDeReglas;
  $("#r-nueva").onclick = () => armador(null);
  $(".reglas-vista").addEventListener("click", clickReglas);
  window.scrollTo(0, 0);
  pintarReglas();
  cargarReglas();
  $("#r-volver").focus({ preventScroll: true });
}
function volverDeReglas() {
  const sucias = (RG.datos?.reglas || []).filter(esSucia);
  const salir = () => { RG.draft.clear(); RG.campoMal.clear(); S.vista = "dash"; try { history.replaceState(null, "", location.pathname + location.search); } catch {} montar(); window.scrollTo(0, 0); };
  if (!sucias.length) return salir();
  const m = abrirModal(`<h3>Tenés cambios sin guardar</h3><p>En ${sucias.length === 1 ? "la regla" : `${sucias.length} reglas`}: ${sucias.map((r) => `<b>${esc(r.nombre || r.id)}</b>`).join(", ")}. Si salís, se pierden.</p>
    <div class="botones"><button type="button" class="btn" data-x data-foco>Quedarme</button><button type="button" class="btn peligro" data-ok>Salir sin guardar</button></div>`);
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = () => { m.cerrar(); salir(); };
}
document.addEventListener("keydown", (e) => {
  if (S.vista !== "reglas" || modalActual || e.key !== "Escape") return;
  if (!$("#menu").hidden) { cerrarMenu(); $("#b-menu").focus(); return; }
  if (e.target.closest && e.target.closest(".vedit")) return;
  volverDeReglas();
});

function clickReglas(e) {
  const t = e.target;
  if (t.closest("[data-recargar]")) return cargarReglas();
  if (t.closest("[data-nueva]")) return armador(null);
  const ir = t.closest("[data-ir-g]");
  if (ir) { const s = $(`#g-${CSS.escape(ir.dataset.irG)}`); if (s) { s.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "start" }); const h = $("h3", s); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } return; }
  const card = t.closest(".regla"); if (!card) return;
  const id = card.dataset.id, o = reglaOrig(id); if (!o) return;
  const v = t.closest("[data-var]");
  if (v) return editarVar(id, v);
  if (t.closest("[data-act]")) { const d = getDraft(id); d.activa = d.activa === false; limpiarDraft(id); return repintarRegla(id, "[data-act]"); }
  const mo = t.closest("[data-modo]");
  if (mo) { const d = getDraft(id); d.modo = mo.dataset.modo; limpiarDraft(id); return repintarRegla(id, `[data-modo="${mo.dataset.modo}"]`); }
  if (t.closest("[data-desc]")) { RG.draft.delete(id); RG.campoMal.delete(id); return repintarRegla(id, "[data-probar]"); }
  if (t.closest("[data-guardar]")) return confirmarGuardar(id);
  if (t.closest("[data-probar]")) return probarModal(reglaVista(id));
  if (t.closest("[data-hist]")) return historialRegla(o);
  if (t.closest("[data-editar]")) return armador(reglaVista(id));
  if (t.closest("[data-borrar]")) return borrarRegla(o);
}

function validarVar(def, raw) {
  const s = String(raw ?? "").trim();
  const t = def.tipo || (typeof def.valor === "number" ? "numero" : "texto");
  if (t === "texto") return s ? { ok: true, valor: s } : { ok: false, msg: "no puede quedar vacío" };
  if (t === "lista") { const xs = s.split(",").map((x) => x.trim()).filter(Boolean); return xs.length ? { ok: true, valor: xs } : { ok: false, msg: "poné al menos un valor" }; }
  if (t === "hora" && typeof def.valor === "string") {
    const m = s.match(/^(\d{1,2}):(\d{2})$/);
    if (!m || +m[1] > 23 || +m[2] > 59) return { ok: false, msg: "poné una hora tipo 23:20" };
    return { ok: true, valor: `${m[1].padStart(2, "0")}:${m[2]}` };
  }
  if (!s) return { ok: false, msg: "no puede quedar vacío" };
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  if (!isFinite(n)) return { ok: false, msg: "tiene que ser un número" };
  if ((t === "entero" || t === "hora") && !Number.isInteger(n)) return { ok: false, msg: "tiene que ser un número entero" };
  const min = def.min ?? (t === "hora" ? 0 : null), max = def.max ?? (t === "hora" ? 23 : null);
  if (min != null && n < min) return { ok: false, msg: `el mínimo es ${NFR.format(min)}` };
  if (max != null && n > max) return { ok: false, msg: `el máximo es ${NFR.format(max)}` };
  return { ok: true, valor: n };
}
function editarVar(id, btn) {
  const k = btn.dataset.var;
  const r = reglaVista(id), def = (r.variables || {})[k];
  if (!def) return;
  const esHora = def.tipo === "hora" && typeof def.valor === "string";
  const numerico = ["numero", "entero", "pct"].includes(def.tipo) || (def.tipo === "hora" && !esHora) || (!def.tipo && typeof def.valor === "number");
  const raw = def.valor == null ? "" : Array.isArray(def.valor) ? def.valor.join(", ") : typeof def.valor === "number" ? String(def.valor).replace(".", ",") : String(def.valor);
  const uni = def.tipo === "pct" ? "%" : def.tipo === "hora" && !esHora ? "h" : def.unidad || "";
  const rango = def.min != null || def.max != null ? `entre ${def.min ?? "—"} y ${def.max ?? "—"}` : "";
  const span = document.createElement("span");
  span.className = "vedit";
  span.innerHTML = `<input class="vin num" type="${esHora ? "time" : "text"}" ${numerico ? `inputmode="${def.tipo === "entero" || def.tipo === "hora" ? "numeric" : "decimal"}"` : ""} value="${esc(raw)}" size="${Math.max(3, Math.min(18, raw.length + 1))}" aria-label="${esc(def.etiqueta || k)}${rango ? ", " + rango : ""}. Enter guarda, Escape cancela" title="${esc(rango)}" autocomplete="off" spellcheck="false">${uni ? `<span class="uni">${esc(uni)}</span>` : ""}`;
  btn.replaceWith(span);
  const inp = $("input", span);
  inp.focus(); try { inp.select(); } catch {}
  let hecho = false;
  const fin = (commit, desdeEnter) => {
    if (hecho) return;
    if (!commit) { hecho = true; return repintarRegla(id, `[data-var="${CSS.escape(k)}"]`); }
    const v = validarVar(def, inp.value);
    if (!v.ok) {
      if (desdeEnter) { inp.setAttribute("aria-invalid", "true"); setMsgRegla(id, `${def.etiqueta || k}: ${v.msg}.`); return; }
      hecho = true; RG.msg.set(id, `${def.etiqueta || k}: ${v.msg}. Quedó el valor anterior.`); return repintarRegla(id);
    }
    hecho = true;
    const d = getDraft(id);
    d.variables[k] = { ...d.variables[k], valor: v.valor };
    if (RG.campoMal.get(id) === k) RG.campoMal.delete(id);
    limpiarDraft(id);
    repintarRegla(id, `[data-var="${CSS.escape(k)}"]`);
  };
  inp.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); fin(true, true); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); fin(false); }
  });
  inp.addEventListener("blur", () => setTimeout(() => fin(true, false), 0));
}

function payloadRegla(o, d) {
  if (o && o.origen !== "lorenzo") return { id: o.id, variables: d.variables, activa: d.activa, modo: d.modo };
  const { actualizado, actualizado_por, ...resto } = d;
  return resto;
}
function campoDeError(e) { const c = e?.data?.campo; return c ? String(c).split(".").pop() : null; }
function confirmarGuardar(id) {
  const o = reglaOrig(id), d = RG.draft.get(id);
  if (!o || !d) return;
  const filas = diffRegla(o, d);
  const aAuto = d.modo === "auto" && o.modo !== "auto";
  let enviando = false;
  const m = abrirModal(`<h3>¿Guardar cambios?</h3><p class="mut">${esc(o.nombre || id)} · <span class="r-id">${esc(id)}</span></p>
    ${tablaDiff(filas)}
    ${aAuto ? `<div class="alerta-auto" role="alert"><b>Esta regla va a tocar Meta sola.</b>Desde que guardes, ${esc(accionTexto(d).toLowerCase())} sin preguntarte cada vez que se cumpla. Si no la probaste, tocá «Probar con datos de hoy» antes.</div>` : ""}
    <div class="err-box" id="r-g-err" role="alert" hidden></div>
    <div class="botones"><button type="button" class="btn" data-x>Cancelar</button><button type="button" class="btn ${aAuto ? "peligro" : "pri"}" data-ok data-foco>${aAuto ? "Sí, que actúe sola" : "Guardar"}</button></div>`, { bloqueado: () => enviando });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (ev) => {
    const b = ev.currentTarget;
    enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Guardando…`;
    try {
      const r = await api("reglas_guardar", { body: { regla: payloadRegla(o, d), confirmar: d.modo === "auto", por: "lorenzo" } });
      const nueva = r?.regla ? r.regla : { ...o, ...d, actualizado: new Date().toISOString(), actualizado_por: "lorenzo" };
      const xs = RG.datos.reglas; xs[xs.findIndex((x) => x.id === id)] = nueva;
      RG.draft.delete(id); RG.campoMal.delete(id);
      enviando = false; m.cerrar();
      repintarRegla(id, "[data-probar]");
      toast(`✓ Guardada: ${esc(nueva.nombre || id)}${DEMO ? " (demo)" : ""}.`);
    } catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
      const campo = campoDeError(e);
      if (campo) RG.campoMal.set(id, campo);
      const box = $("#r-g-err", m.dlg); box.hidden = false;
      box.textContent = `No se guardó: ${e.message}${campo ? ` (campo: ${(d.variables?.[campo]?.etiqueta) || campo})` : ""}`;
      b.classList.remove("cargando"); b.textContent = "Reintentar";
      repintarRegla(id);
    }
  };
}

function pruebaHTML(r) {
  const xs = r?.afectaria || [];
  const ev = r?.evaluados != null ? `Evaluados: ${ent(r.evaluados)}` : "";
  const nota = [ev, r?.nota].filter(Boolean).map(esc).join(" · ");
  if (!xs.length) return `<div class="ok-box">Con los datos de hoy no afectaría nada.</div>${nota ? `<p class="mut">${nota}</p>` : ""}`;
  const fmtMet = (k, v) => {
    if (v == null) return "—";
    if (typeof v !== "number") return esc(String(v));
    if (/roas/.test(k)) return roasTx(v);
    return metR(k)[1] === "USD" ? usd(v) : NFR.format(v);
  };
  return `<p><b>Afectaría ${xs.length === 1 ? "a 1" : `a ${xs.length}`}:</b> <span class="mut">${nota}</span></p>
    <ul class="r-afecta">${xs.map((x) => `<li>
      <div class="r-af-cab"><span class="niv">${esc(NIV_R[x.nivel] || x.nivel || "")}</span><b>${esc(x.nombre || x.id)}</b></div>
      ${x.campana || x.cuenta ? `<div class="mut">${esc([x.campana, x.cuenta].filter(Boolean).join(" · "))}</div>` : ""}
      ${x.metricas ? `<div class="r-mets">${Object.entries(x.metricas).map(([k, v]) => `<span class="mchip num">${esc(metR(k)[0])}: <b>${fmtMet(k, v)}</b></span>`).join("")}</div>` : ""}
      <div class="r-af-acc">→ ${esc(x.accion || "")}</div></li>`).join("")}</ul>`;
}
async function pintarPrueba(cont, regla) {
  cont.innerHTML = `<p class="mut"><span class="cargador"></span>Probando con los datos de hoy… (no toca Meta)</p>`;
  try { const r = await api("reglas_probar", { body: { regla } }); cont.innerHTML = pruebaHTML(r); }
  catch (e) {
    if (e.code === 401) { cerrarModal(); ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
    cont.innerHTML = `<div class="err-box">No se pudo probar: ${esc(e.message)}</div>`;
  }
}
function probarModal(regla) {
  const m = abrirModal(`<h3>Probar: ${esc(regla.nombre || regla.id)}</h3><p class="mut">${esc(fraseTexto(regla))}</p><p class="mut">${esc(alcanceTx(regla))}</p><div id="r-prueba"></div>
    <div class="botones"><button type="button" class="btn pri" data-x>Cerrar</button></div>`, { ancho: true });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  pintarPrueba($("#r-prueba", m.dlg), regla);
}
async function historialRegla(o) {
  const m = abrirModal(`<h3>Historial: ${esc(o.nombre || o.id)}</h3><p class="mut"><span class="cargador"></span>Cargando…</p>`, { ancho: true });
  let html;
  try {
    const r = await api("reglas_historial", { q: `&id=${encodeURIComponent(o.id)}` });
    const xs = r?.historial || [];
    html = xs.length ? `<ul class="lista-nombres r-hist">${xs.map((h) => {
      const filas = h.antes ? diffRegla(h.antes, h.despues) : [["Regla", "—", "creada"]];
      return `<li><div><b>${esc(fechaAR(h.fecha))}</b> <span class="mut">· ${esc(h.cambiado_por || "?")}</span></div>
        ${filas.length ? filas.map(([q, a, b]) => `<div class="r-h-fila"><span class="mut">${esc(q)}:</span> <span class="antes">${esc(a)}</span> → <b>${esc(b)}</b></div>`).join("") : `<div class="mut">Sin cambios visibles.</div>`}</li>`;
    }).join("")}</ul>` : `<p class="mut">Todavía no hay cambios registrados para esta regla.</p>`;
  } catch (e) {
    if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
    html = `<div class="err-box">${esc(e.message)}</div>`;
  }
  m.set(`<h3>Historial: ${esc(o.nombre || o.id)}</h3><p class="mut"><span class="r-id">${esc(o.id)}</span></p>${html}<div class="botones"><button type="button" class="btn pri" data-x>Cerrar</button></div>`);
  $("[data-x]", m.dlg).onclick = m.cerrar;
}
function borrarRegla(o) {
  let enviando = false;
  const m = abrirModal(`<h3>¿Borrar «${esc(o.nombre || o.id)}»?</h3><p>${esc(fraseTexto(o))}</p><p class="mut">No se puede deshacer. Si solo querés que no actúe, apagala con el interruptor.</p>
    <div class="err-box" id="r-b-err" role="alert" hidden></div>
    <div class="botones"><button type="button" class="btn" data-x data-foco>Cancelar</button><button type="button" class="btn peligro" data-ok>Borrar</button></div>`, { bloqueado: () => enviando });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (ev) => {
    const b = ev.currentTarget; enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Borrando…`;
    try {
      await api("reglas_borrar", { body: { id: o.id } });
      RG.datos.reglas = RG.datos.reglas.filter((x) => x.id !== o.id); RG.draft.delete(o.id);
      enviando = false; m.cerrar(); pintarReglas(); toast(`Regla borrada: ${esc(o.nombre || o.id)}.`);
    } catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
      const box = $("#r-b-err", m.dlg); box.hidden = false; box.textContent = `No se pudo borrar: ${e.message}`;
      b.classList.remove("cargando"); b.textContent = "Reintentar";
    }
  };
}

// ----- armador de reglas nuevas (y edición completa de las mías) -----
function metsNueva() { const m = RG.datos?.metricas; return Array.isArray(m) && m.length ? m.map((x) => (x && x.id) || x) : METS_NUEVA; }
function opsPara(met) {
  if (met === "tipo_campana") return ["es"];
  if (met === "nombre") return ["contiene", "no_contiene"];
  const desde = (RG.datos?.operadores || []).map((o) => (o && o.id) || o).filter((o) => OPS_NUM.includes(o));
  return desde.length ? desde : OPS_NUM;
}
function wDesde(o) {
  if (!o) return { id: null, nombre: "", descripcion: "", modo: "avisar", activa: true, horario: "",
    alcance: { nivel: "anuncio", campanas: "testeos", tipo_campana: [], nombre_contiene: "", ventana: "hoy" },
    filas: [{ metrica: "gasto", op: ">=", valor: "" }], accion: { tipo: "apagar", pct: 30, canal: "discord" } };
  const al = o.alcance || {};
  return { id: o.id, nombre: o.nombre || "", descripcion: o.descripcion || "", modo: o.modo || "avisar", activa: o.activa !== false, horario: o.horario || "",
    alcance: { nivel: al.nivel || o.accion?.nivel || "anuncio", campanas: al.campanas || "todas", tipo_campana: al.tipo_campana || [], nombre_contiene: al.nombre_contiene || "", ventana: al.ventana || "hoy" },
    filas: (o.condiciones || []).filter((c) => !esTexto(c)).map((c) => ({ metrica: c.metrica, op: c.op, valor: c.var ? o.variables?.[c.var]?.valor : c.valor })),
    accion: { tipo: o.accion?.tipo || "apagar", pct: o.accion?.var ? o.variables?.[o.accion.var]?.valor : 30, canal: o.accion?.canal || "discord" } };
}
function wARegla(w) {
  const variables = {};
  const condiciones = w.filas.map((f, i) => {
    if (f.metrica === "tipo_campana" || f.metrica === "nombre") return { metrica: f.metrica, op: f.op, valor: f.valor };
    const k = `c${i + 1}`, [lbl, u] = metR(f.metrica);
    variables[k] = { valor: f.valor, tipo: ENTEROS_R.has(f.metrica) ? "entero" : "numero", unidad: u, min: 0, max: f.metrica === "hora" ? 23 : 100000, etiqueta: lbl };
    return { metrica: f.metrica, op: f.op, var: k };
  });
  const t = w.accion.tipo;
  const accion = { tipo: t, nivel: w.alcance.nivel };
  if (t === "subir_presupuesto" || t === "bajar_presupuesto") { accion.var = "pct"; variables.pct = { valor: w.accion.pct, tipo: "pct", unidad: "%", min: 1, max: 500, etiqueta: t === "subir_presupuesto" ? "Cuánto sube" : "Cuánto baja" }; }
  if (t === "avisar") accion.canal = w.accion.canal;
  accion.texto = accionBase(accion);
  const al = { nivel: w.alcance.nivel, campanas: w.alcance.campanas, ventana: w.alcance.ventana };
  if (w.alcance.tipo_campana.length) al.tipo_campana = w.alcance.tipo_campana.slice();
  if (w.alcance.nombre_contiene.trim()) al.nombre_contiene = w.alcance.nombre_contiene.trim();
  return { ...(w.id ? { id: w.id } : {}), grupo: "mis_reglas", origen: "lorenzo", funcion: "motor", nombre: w.nombre.trim(), descripcion: w.descripcion.trim(),
    condiciones, accion, alcance: al, horario: w.horario || "lo evalúa el motor de reglas", variables, activa: w.activa, modo: w.modo };
}
function armador(base) {
  const orig = base ? reglaOrig(base.id) : null;
  const w = wDesde(base);
  let paso = 1, guardando = false;
  const PASOS = ["Alcance", "Condiciones", "Acción", "Modo y nombre", "Resumen"];
  const m = abrirModal("", { ancho: true, bloqueado: () => guardando });
  const segs = (name, opts, val, tipo = "radio") => `<div class="segs">${opts.map(([k, t]) => `<label class="seg"><input type="${tipo}" name="${name}" value="${esc(k)}" ${tipo === "radio" ? (val === k ? "checked" : "") : (val.includes(k) ? "checked" : "")}><span>${t}</span></label>`).join("")}</div>`;
  const valorCtl = (f, i) => {
    if (f.metrica === "tipo_campana") return `<select class="campo c-val" id="w-v-${i}" data-i="${i}" data-c="valor">${["CBO", "ABO", "CostCap", "BidCap"].map((x) => `<option ${f.valor === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
    if (f.metrica === "nombre") return `<input class="campo c-val" id="w-v-${i}" data-i="${i}" data-c="valor" value="${esc(f.valor ?? "")}" placeholder="texto" autocomplete="off">`;
    const u = metR(f.metrica)[1];
    return `<span class="c-val-wrap"><input class="campo c-val num" id="w-v-${i}" data-i="${i}" data-c="valor" inputmode="${ENTEROS_R.has(f.metrica) ? "numeric" : "decimal"}" value="${esc(f.valor == null ? "" : String(f.valor).replace(".", ","))}" placeholder="valor" autocomplete="off">${u ? `<span class="uni">${esc(u)}</span>` : ""}</span>`;
  };
  const cuerpo = () => {
    const A = w.alcance;
    if (paso === 1) return `
      <fieldset class="w-campo"><legend>¿Sobre qué actúa?</legend>${segs("w-nivel", [["anuncio", "Anuncio"], ["conjunto", "Conjunto"], ["campana", "Campaña"]], A.nivel)}</fieldset>
      <fieldset class="w-campo"><legend>¿Qué campañas mira?</legend>${segs("w-camp", [["testeos", "Testeos"], ["costcap_bidcap", "CostCap/BidCap"], ["madres", "Madres"], ["todas", "Todas"]], A.campanas)}</fieldset>
      <fieldset class="w-campo"><legend>Tipo de campaña <span class="w-ayuda">(opcional; ninguno = cualquiera)</span></legend>${segs("w-tipo", [["CBO", "CBO"], ["ABO", "ABO"], ["CostCap", "CostCap"], ["BidCap", "BidCap"]], A.tipo_campana, "checkbox")}</fieldset>
      <div class="w-campo"><label class="w-lbl" for="w-nom-c">El nombre de la campaña contiene <span class="w-ayuda">(opcional)</span></label><input class="campo" id="w-nom-c" value="${esc(A.nombre_contiene)}" placeholder="ej. GLP-1" autocomplete="off"></div>
      <fieldset class="w-campo"><legend>Con los datos de</legend>${segs("w-vent", Object.entries(VENT_R).map(([k, t]) => [k, t[0].toUpperCase() + t.slice(1)]), A.ventana)}</fieldset>`;
    if (paso === 2) return `<p class="mut">Se tienen que cumplir todas (se leen unidas por «y»). Ventana: ${esc(VENT_R[A.ventana])}.</p>
      <div class="w-conds">${w.filas.map((f, i) => `${i ? `<div class="y-fila" aria-hidden="true">y</div>` : ""}<div class="cond-fila">
        <label class="sr" for="w-m-${i}">Métrica de la condición ${i + 1}</label>
        <select class="campo c-met" id="w-m-${i}" data-i="${i}" data-c="metrica">${metsNueva().map((k) => `<option value="${esc(k)}" ${f.metrica === k ? "selected" : ""}>${esc(metR(k)[0])}</option>`).join("")}</select>
        <label class="sr" for="w-o-${i}">Operador de la condición ${i + 1}</label>
        <select class="campo c-op" id="w-o-${i}" data-i="${i}" data-c="op">${opsPara(f.metrica).map((o) => `<option value="${esc(o)}" ${f.op === o ? "selected" : ""}>${esc(OPS_R[o] || o)}</option>`).join("")}</select>
        <label class="sr" for="w-v-${i}">Valor de la condición ${i + 1}</label>
        ${valorCtl(f, i)}
        <button type="button" class="btn chico w-quitar" data-quitar="${i}" aria-label="Quitar condición ${i + 1}" ${w.filas.length === 1 ? "disabled" : ""}>✕</button>
      </div>`).join("")}</div>
      <button type="button" class="btn chico" id="w-mas">+ agregar condición</button>`;
    if (paso === 3) {
      const t = w.accion.tipo, pres = t === "subir_presupuesto" || t === "bajar_presupuesto";
      return `<fieldset class="w-campo"><legend>Entonces…</legend>${segs("w-acc", [["apagar", `Apagar ${NIV_R[A.nivel]}`], ["prender", `Prender ${NIV_R[A.nivel]}`], ["subir_presupuesto", "Subir presupuesto %"], ["bajar_presupuesto", "Bajar presupuesto %"], ["avisar", "Solo avisar"]], t)}</fieldset>
        ${t === "prender" ? `<p class="mut">«Prender» mira lo que está apagado.</p>` : ""}
        ${pres ? `<div class="w-campo"><label class="w-lbl" for="w-pct">¿Cuánto? (%)</label><span class="c-val-wrap"><input class="campo num w-pct" id="w-pct" inputmode="decimal" value="${esc(w.accion.pct ?? "")}" autocomplete="off"><span class="uni">%</span></span><div class="w-ayuda">Entre 1 y 500. ${A.nivel === "anuncio" ? "Ojo: el presupuesto vive en el conjunto o la campaña." : ""}</div></div>` : ""}
        ${t === "avisar" ? `<fieldset class="w-campo"><legend>¿Por dónde aviso?</legend>${segs("w-canal", [["discord", "Discord"], ["push", "Celular"], ["ambos", "Los dos"]], w.accion.canal)}</fieldset>` : ""}`;
    }
    if (paso === 4) return `
      <fieldset class="w-campo"><legend>Modo</legend>${segs("w-modo", [["avisar", "Solo avisar"], ["simular", "Simular"], ["auto", "Auto"]], w.modo)}
        <div class="w-ayuda">Solo avisar: te manda el aviso y no toca nada. Simular: anota qué hubiera hecho. Auto: actúa en Meta sola.</div></fieldset>
      ${w.modo === "auto" ? `<div class="alerta-auto" role="alert"><b>Esta regla va a tocar Meta sola.</b>Lo recomendable es que nazca en «Solo avisar» y la pases a Auto cuando veas que acierta.</div>` : ""}
      <div class="w-campo"><label class="w-lbl" for="w-nombre">Nombre</label><input class="campo" id="w-nombre" value="${esc(w.nombre)}" placeholder="ej. Aviso CPA alto en GLP-1" autocomplete="off" required></div>
      <div class="w-campo"><label class="w-lbl" for="w-desc">Descripción <span class="w-ayuda">(opcional)</span></label><textarea class="campo" id="w-desc" rows="2" placeholder="Para qué sirve, en una frase">${esc(w.descripcion)}</textarea></div>`;
    const r = wARegla(w);
    const dif = orig ? diffRegla(orig, r) : [];
    return `<div class="calculo"><div class="formula">${esc(fraseTexto(r))}</div><div class="mut">${esc(alcanceTx(r))}</div><div class="mut">Modo: ${esc(MODO_TX[r.modo])} · ${r.activa ? "activa" : "inactiva"}</div></div>
      ${orig ? (dif.length ? tablaDiff(dif) : `<p class="mut">No cambiaste nada todavía.</p>`) : ""}
      ${r.modo === "auto" && (!orig || orig.modo !== "auto") ? `<div class="alerta-auto" role="alert"><b>Esta regla va a tocar Meta sola.</b>Desde que la guardes, ${esc(accionTexto(r).toLowerCase())} sin preguntarte.</div>` : ""}
      <div id="w-prueba" class="w-prueba"></div>`;
  };
  const leer = () => {
    const d = m.dlg, val = (n) => $(`input[name="${n}"]:checked`, d)?.value;
    if (paso === 1) { w.alcance.nivel = val("w-nivel"); w.alcance.campanas = val("w-camp"); w.alcance.ventana = val("w-vent"); w.alcance.tipo_campana = $$('input[name="w-tipo"]:checked', d).map((x) => x.value); w.alcance.nombre_contiene = $("#w-nom-c", d).value; }
    if (paso === 2) $$("[data-c]", d).forEach((el) => { w.filas[+el.dataset.i][el.dataset.c] = el.value; });
    if (paso === 3) { w.accion.tipo = val("w-acc"); const p = $("#w-pct", d); if (p) w.accion.pct = p.value; const c = val("w-canal"); if (c) w.accion.canal = c; }
    if (paso === 4) { w.modo = val("w-modo"); w.nombre = $("#w-nombre", d).value; w.descripcion = $("#w-desc", d).value; }
  };
  const validar = () => {
    if (paso === 2) {
      if (!w.filas.length) return ["Agregá al menos una condición.", null];
      for (let i = 0; i < w.filas.length; i++) {
        const f = w.filas[i];
        if (f.metrica === "tipo_campana") continue;
        if (f.metrica === "nombre") { if (!String(f.valor || "").trim()) return [`Condición ${i + 1}: poné el texto.`, `#w-v-${i}`]; f.valor = String(f.valor).trim(); continue; }
        const v = validarVar({ tipo: ENTEROS_R.has(f.metrica) ? "entero" : "numero", min: 0, max: f.metrica === "hora" ? 23 : 100000 }, f.valor);
        if (!v.ok) return [`Condición ${i + 1} (${metR(f.metrica)[0]}): ${v.msg}.`, `#w-v-${i}`];
        f.valor = v.valor;
      }
    }
    if (paso === 3) {
      if (/presupuesto/.test(w.accion.tipo)) { const v = validarVar({ tipo: "pct", min: 1, max: 500 }, w.accion.pct); if (!v.ok) return [`Porcentaje: ${v.msg}.`, "#w-pct"]; w.accion.pct = v.valor; }
    }
    if (paso === 4 && !w.nombre.trim()) return ["Ponele un nombre.", "#w-nombre"];
    return null;
  };
  const pintar = (foco) => {
    m.set(`<h3>${orig ? `Editar: ${esc(orig.nombre || orig.id)}` : "Nueva regla"}</h3>
      <ol class="pasos-w" aria-label="Pasos">${PASOS.map((t, i) => `<li ${i + 1 === paso ? 'aria-current="step"' : ""} class="${i + 1 < paso ? "hecho" : ""}">${i + 1}. ${t}</li>`).join("")}</ol>
      <div class="w-cuerpo">${cuerpo()}</div>
      <div class="r-msg" id="w-msg" role="alert"></div>
      <div class="botones">
        ${paso > 1 ? `<button type="button" class="btn" data-atras>Volver</button>` : `<button type="button" class="btn" data-x>Cancelar</button>`}
        ${paso < 5 ? `<button type="button" class="btn pri" data-sig>Siguiente</button>` : `<button type="button" class="btn" data-probar-w>Probar con datos de hoy</button><button type="button" class="btn ${w.modo === "auto" && (!orig || orig.modo !== "auto") ? "peligro" : "pri"}" data-guardar-w>${orig ? "Guardar cambios" : "Guardar regla"}</button>`}
      </div>`);
    const d = m.dlg;
    const f = foco && $(foco, d);
    if (f) f.focus({ preventScroll: true });
    else { const pri = $(".w-cuerpo input:not([type=radio]):not([type=checkbox]), .w-cuerpo input:checked, .w-cuerpo select", d); if (pri) pri.focus({ preventScroll: true }); }
    const x = $("[data-x]", d); if (x) x.onclick = m.cerrar;
    const at = $("[data-atras]", d); if (at) at.onclick = () => { leer(); paso--; pintar(); };
    const sig = $("[data-sig]", d); if (sig) sig.onclick = () => { leer(); const e = validar(); if (e) { $("#w-msg", d).textContent = e[0]; if (e[1]) $(e[1], d)?.focus(); return; } paso++; pintar(); };
    if (paso === 2) {
      $$(".c-met", d).forEach((s) => s.onchange = () => { leer(); const f = w.filas[+s.dataset.i]; const ops = opsPara(f.metrica); if (!ops.includes(f.op)) f.op = ops[0]; if (f.metrica === "tipo_campana") f.valor = "CostCap"; else if (f.metrica === "nombre" || typeof f.valor !== "number") f.valor = f.metrica === "nombre" ? "" : f.valor; pintar(`#w-m-${s.dataset.i}`); });
      $$("[data-quitar]", d).forEach((b) => b.onclick = () => { leer(); w.filas.splice(+b.dataset.quitar, 1); pintar("#w-mas"); });
      $("#w-mas", d).onclick = () => { leer(); w.filas.push({ metrica: "ventas_reales", op: "=", valor: 0 }); pintar(`#w-m-${w.filas.length - 1}`); };
    }
    if (paso === 3) $$('input[name="w-acc"]', d).forEach((r) => r.onchange = () => { leer(); pintar(`input[name="w-acc"][value="${r.value}"]`); });
    if (paso === 4) $$('input[name="w-modo"]', d).forEach((r) => r.onchange = () => { leer(); pintar(`input[name="w-modo"][value="${r.value}"]`); });
    if (paso === 5) {
      $("[data-probar-w]", d).onclick = () => { const c = $("#w-prueba", d); pintarPrueba(c, wARegla(w)); };
      $("[data-guardar-w]", d).onclick = (ev) => guardarArmado(ev.currentTarget);
    }
  };
  const guardarArmado = async (b) => {
    const regla = wARegla(w);
    guardando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Guardando…`;
    try {
      const r = await api("reglas_guardar", { body: { regla, confirmar: regla.modo === "auto", por: "lorenzo" } });
      const nueva = r?.regla || { ...regla, id: regla.id || "L-" + Date.now() };
      const xs = RG.datos.reglas, i = xs.findIndex((x) => x.id === nueva.id);
      if (i >= 0) xs[i] = nueva; else xs.push(nueva);
      RG.draft.delete(nueva.id); RG.campoMal.delete(nueva.id);
      guardando = false; m.cerrar();
      pintarReglas();
      const el = cardEl(nueva.id);
      if (el) { el.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "center" }); const p = $("[data-probar]", el); if (p) p.focus({ preventScroll: true }); }
      toast(`✓ ${orig ? "Guardada" : "Creada"}: ${esc(nueva.nombre)}${nueva.modo === "avisar" ? " (solo avisa)" : ""}${DEMO ? " (demo)" : ""}.`);
    } catch (e) {
      guardando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); S.vista = "dash"; return login("Clave incorrecta"); }
      const campo = campoDeError(e);
      $("#w-msg", m.dlg).textContent = `No se guardó: ${e.message}${campo ? ` (campo: ${campo})` : ""}`;
      b.classList.remove("cargando"); b.textContent = "Reintentar";
    }
  };
  pintar();
}

// ---------- avisos push: suscripción ----------
const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const esInstalada = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const pushSoportado = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
async function estadoAvisos() {
  if (!pushSoportado()) return esIOS() && !esInstalada() ? "instalar" : "no";
  if (Notification.permission === "denied") return "bloqueados";
  if (Notification.permission !== "granted") return "apagados";
  try { const reg = await navigator.serviceWorker.getRegistration(); const sub = reg && await reg.pushManager.getSubscription(); return sub ? "activados" : "apagados"; } catch { return "apagados"; }
}
const AVISO_TX = {
  activados: "✓ activados en este equipo",
  apagados: "pide permiso y te suscribe",
  bloqueados: "bloqueados: habilitalos en Ajustes",
  instalar: "en iPhone: primero agregá la app a inicio",
  no: "este navegador no los soporta",
};
async function pintarEstadoAvisos() {
  const s = $("#mi-avisos-tx"); if (!s) return;
  const e = await estadoAvisos();
  if (!$("#mi-avisos-tx")) return;
  s.textContent = AVISO_TX[e];
  const b = $("#mi-avisos"); if (b) b.dataset.estado = e;
}
function claveVapid(k) {
  const b = k.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (k.length % 4)) % 4);
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
}
async function activarAvisos() {
  if (DEMO) return toast("Demo: los avisos no se activan de verdad. Probá «Avisos de ejemplo».");
  const e = await estadoAvisos();
  if (e === "instalar") return toast("En iPhone los avisos solo andan con la app en la pantalla de inicio: en Safari tocá <b>Compartir → Agregar a inicio</b> y abrila desde el ícono (iOS 16.4 o más).", "error", 11000);
  if (e === "no") return toast("Este navegador no soporta avisos push.", "error");
  if (e === "bloqueados") return toast("Los avisos están bloqueados para esta app. Habilitalos en los ajustes del navegador / del celular y volvé a tocar.", "error", 9000);
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { toast("No diste permiso para avisos.", "error"); return pintarEstadoAvisos(); }
    const reg = await navigator.serviceWorker.ready;
    const { clave: k } = await api("vapid");
    if (!k) throw new Error("el servidor no devolvió la clave de avisos");
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveVapid(k) }));
    await api("suscribir", { body: { suscripcion: sub.toJSON(), quien: ls.get("dash_quien", "Lorenzo") } });
    toast("✓ Avisos activados. Este equipo va a recibir los avisos de las reglas.");
  } catch (err) {
    if (err.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    toast(`No se pudieron activar los avisos: ${esc(err.message)}`, "error", 8000);
  }
  pintarEstadoAvisos();
}
async function probarAviso() {
  if (DEMO) { await cargarDemo(); return mostrarEvento(window.DemoAPI.ejemplo("surf_sube")); }
  try {
    const r = await api("probar", { body: {} });
    const n = r?.enviados ?? 0;
    toast(n ? `Aviso de prueba enviado a ${n} equipo${n === 1 ? "" : "s"}.` : "No hay equipos suscriptos todavía: tocá «Activar avisos».", n ? "ok" : "error");
  } catch (err) {
    if (err.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    toast(`No se pudo mandar la prueba: ${esc(err.message)}`, "error");
  }
}
async function avisosEjemplo() {
  await cargarDemo();
  const tipos = ["apagar", "varios", "campana_apagada", ...Object.keys(EV_TIPOS).filter((t) => t !== "apagar")];
  const m = abrirModal(`<h3>Avisos de ejemplo</h3><p class="mut">Tocá uno para ver cómo llega: primero el pop-up, después la tabla con lo que tocó la regla.</p>
    <div class="ev-ejemplos">${tipos.map((t) => `<button type="button" class="btn chico" data-ej="${t}">${({ varios: "apagar · varios", campana_apagada: "apagar · campaña" })[t] || esc(t)}</button>`).join("")}</div>
    <div class="botones"><button type="button" class="btn pri" data-x>Cerrar</button></div>`);
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $$("[data-ej]", m.dlg).forEach((b) => b.onclick = () => { m.cerrar(); mostrarEvento(window.DemoAPI.ejemplo(b.dataset.ej)); });
}

// ---------- avisos: el pop-up al abrir uno ----------
// Trazos a mano (viewBox 64): cada string es un path; se dibujan en orden.
const EV_ICO = {
  x: ["M33 7 C 48 6, 58 17, 57 32 C 57 47, 46 57, 31 57 C 16 57, 7 46, 7 31 C 8 18, 18 8, 35 8", "M21 20 C 28 28, 36 37, 44 45", "M44 19 C 37 27, 29 36, 20 46"],
  sube: ["M4 58 C 22 57, 42 58, 60 57", "M7 57 V48 H19 V39 H31 V30 H43 V21 H57 V57", "M9 36 C 19 28, 31 18, 46 8", "M35 8 C 39 8, 43 7, 47 7 C 47 11, 46 15, 46 19"],
  baja: ["M4 58 C 22 57, 42 58, 60 57", "M7 57 V21 H21 V30 H33 V39 H45 V48 H57 V57", "M24 7 C 34 15, 45 25, 56 33", "M56 21 C 56 25, 57 29, 57 34 C 53 34, 49 35, 45 35"],
  balanza: ["M32 11 C 32 25, 33 40, 32 53", "M20 56 C 27 54, 37 54, 44 56", "M9 18 C 22 15, 42 15, 55 18", "M12 18 L6 34 M12 18 L18 34", "M3 34 C 7 41, 16 41, 21 34", "M52 18 L46 34 M52 18 L58 34", "M43 34 C 47 41, 56 41, 61 34", "M29 8 C 30 5, 35 5, 35 8 C 35 11, 30 12, 29 8"],
  vuelve: ["M17 19 C 25 9, 42 8, 51 19 C 59 30, 55 47, 42 54 C 30 60, 15 54, 10 42", "M7 10 C 10 14, 13 17, 17 20 C 20 16, 22 12, 24 8"],
  latido: ["M32 54 C 18 44, 6 34, 7 22 C 8 12, 20 7, 28 14 C 30 16, 31 18, 32 20 C 34 15, 40 9, 48 10 C 58 12, 60 24, 55 33 C 50 42, 42 48, 32 54", "M3 33 H17 L22 23 L29 43 L35 26 L39 34 H61"],
  salvavidas: ["M32 7 C 46 7, 57 18, 57 32 C 57 46, 46 57, 32 57 C 18 57, 7 46, 7 32 C 7 18, 18 7, 34 8", "M32 21 C 38 21, 43 26, 43 32 C 43 38, 38 43, 32 43 C 26 43, 21 38, 21 32 C 21 26, 26 21, 33 21", "M24 24 L14 14 M40 24 L50 14", "M40 40 L50 50 M24 40 L14 50"],
  estrella: ["M32 9 L38 25 C 44 25, 50 24, 55 25 L42 35 L47 52 L32 42 L17 52 L22 35 L9 25 C 14 24, 20 25, 26 25 Z", "M54 4 V14 M49 9 H59", "M9 46 V56 M4 51 H14"],
  trofeo: ["M18 9 C 27 8, 37 8, 46 9 C 47 26, 42 36, 32 38 C 22 36, 17 26, 18 9", "M18 14 C 8 13, 7 26, 20 28", "M46 14 C 56 13, 57 26, 44 28", "M32 38 V47", "M22 47 C 29 46, 35 46, 42 47 L45 56 C 36 55, 28 55, 19 56 Z", "M25 20 L30 26 L40 15"],
  copa: ["M18 9 C 27 8, 37 8, 46 9 C 47 26, 42 36, 32 38 C 22 36, 17 26, 18 9", "M18 14 C 8 13, 7 26, 20 28", "M46 14 C 56 13, 57 26, 44 28", "M32 38 V47", "M22 47 C 29 46, 35 46, 42 47 L45 56 C 36 55, 28 55, 19 56 Z", "M32 15 L34 21 L40 21 L35 25 L37 31 L32 27 L27 31 L29 25 L24 21 L30 21 Z", "M56 4 V12 M52 8 H60", "M7 4 V10 M4 7 H10"],
  cohete: ["M32 5 C 43 13, 45 28, 40 43 C 35 42, 29 42, 24 43 C 19 28, 21 13, 32 5", "M28 21 C 28 17, 36 17, 36 21 C 36 25, 28 26, 28 21", "M24 33 L15 45 L24 44 M40 33 L49 45 L40 44", "M28 47 C 28 52, 30 56, 32 61 C 34 56, 36 52, 36 47"],
  etiqueta: ["M34 7 C 41 7, 48 7, 55 8 C 56 15, 56 23, 56 30 L31 56 L8 33 Z", "M43 18 C 43 15, 48 15, 48 18 C 48 21, 43 22, 43 18", "M22 33 L32 43"],
  triangulo: ["M32 6 C 41 22, 50 38, 59 54 C 41 55, 23 55, 5 54 C 14 38, 23 22, 33 7", "M32 23 C 32 28, 32 33, 32 38", "M32 46 L32 47.5"],
  reloj: ["M32 6 C 47 6, 58 17, 58 32 C 58 47, 47 58, 32 58 C 17 58, 6 47, 6 32 C 6 17, 17 6, 34 7", "M32 15 C 32 21, 32 27, 32 32 L43 39", "M32 9 V11 M55 32 H53 M32 55 V53 M9 32 H11"],
  grafico: ["M6 57 C 24 56, 42 57, 60 56", "M14 54 V40 M26 54 V30 M38 54 V36 M50 54 V20", "M10 32 L25 19 L37 25 L54 8", "M45 8 L55 7 L54 17"],
  tilde: ["M32 7 C 47 7, 57 18, 57 32 C 57 46, 46 57, 32 57 C 18 57, 7 46, 7 32 C 7 18, 18 7, 34 8", "M18 33 C 22 37, 25 40, 28 44 C 34 35, 41 26, 48 19"],
  fabrica: ["M4 57 C 22 56, 42 56, 60 57", "M8 56 V31 C 12 33, 16 36, 20 39 V31 C 24 33, 28 36, 32 39 V31 C 36 33, 40 36, 44 39 V13 C 47 13, 50 13, 54 13 V56", "M48 9 C 45 6, 49 3, 52 4 C 55 1, 60 3, 58 7", "M14 47 H20 M26 47 H32 M38 47 H44", "M49 22 V26 M49 31 V35"],
  fiesta: ["M7 58 C 11 48, 15 38, 20 28 C 26 34, 31 40, 37 45 C 27 50, 17 54, 7 58 Z", "M24 25 C 22 18, 30 16, 28 9", "M40 41 C 47 39, 49 47, 57 43", "M31 33 C 37 26, 43 23, 52 20", "M40 8 V14 M37 11 H43", "M54 30 V34 M52 32 H56", "M14 18 C 15 17, 17 17, 17 19 C 17 21, 14 20, 14 18"],
  campana: ["M19 44 C 20 32, 17 15, 32 14 C 47 15, 44 32, 45 44", "M13 45 C 25 44, 39 44, 51 45", "M27 51 C 28 56, 36 56, 37 51", "M32 8 V13"],
};
// tipo -> [ícono, color, rótulo]
const EV_TIPOS = {
  apagar: ["x", "peligro", "Cortes"],
  surf_sube: ["sube", "ok", "Surfeo"],
  surf_baja: ["baja", "naranja", "Surfeo"],
  base: ["balanza", "acento", "Base de madres"],
  reset: ["vuelve", "acento", "Reset a la base"],
  revivir: ["latido", "ok", "Revivir"],
  rescate: ["salvavidas", "ok", "Rescate"],
  venta: ["estrella", "ok", "Primera venta"],
  validacion: ["trofeo", "ok", "Validación"],
  winner: ["copa", "ok", "Winner"],
  winner_hoy: ["copa", "ok", "Winner de hoy"],          // (11/10) avisos de escala de app-movil
  reno_hoy: ["copa", "ok", "Renovación de hoy"],
  winner_2d: ["trofeo", "ok", "Winner de 2 días"],
  costcap_campana: ["cohete", "ok", "Para CostCap"],
  margen: ["triangulo", "peligro", "Margen"],
  campana_topada: ["grafico", "ok", "Campaña topada"],      // (11/10 tarde) avisos de escala nuevos
  escala_funciona: ["cohete", "ok", "La escala funciona"],
  winner_fatiga: ["vuelve", "naranja", "Winner cansado"],
  surf_sug: ["sube", "ok", "Surfeo sugerido"],               // (24/10) manual de la CBO
  testeo_dia1: ["baja", "naranja", "Testeo día 1"],
  testeo_matar: ["x", "peligro", "Testeo para apagar"],
  reno_minimo: ["reloj", "acento", "Gasto mínimo vencido"],
  reno_matar: ["x", "peligro", "Renovación para apagar"],
  techo: ["grafico", "naranja", "Techo de la cuenta"],
  lista_horizontal: ["cohete", "ok", "Lista para horizontal"],
  escala: ["cohete", "ok", "Escala"],
  categoria: ["etiqueta", "acento", "Categoría de testeo"],
  alerta: ["triangulo", "peligro", "Alerta"],
  cola: ["reloj", "naranja", "Cola"],
  reporte: ["grafico", "acento", "Reporte"],
  prueba: ["tilde", "ok", "Prueba"],
  fabrica: ["fabrica", "acento", "Fábrica de creativos"],
  fabrica_lista: ["fiesta", "ok", "Fábrica de creativos"],
  fabrica_lanzada: ["cohete", "ok", "Fábrica de creativos"],
};
function icoEvento(nombre) {
  const ps = EV_ICO[nombre] || EV_ICO.campana;
  return `<svg class="ev-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ps.map((d, i) => `<path d="${d}" pathLength="1" style="--i:${i}"/>`).join("")}</svg>`;
}
const ART = { campana: "la campaña", conjunto: "el conjunto", anuncio: "el anuncio" };
const NIV_DE = { campana: "de la campaña", conjunto: "del conjunto", anuncio: "del anuncio" };
const numOk = (n) => typeof n === "number" && isFinite(n);
function cambioTx(it, sube) {
  if (!it || !numOk(it.antes) || !numOk(it.despues) || !it.antes) return "";
  const f = it.despues / it.antes;
  if (sube && Math.abs(f - Math.round(f)) < 0.04 && Math.round(f) >= 2) return `×${Math.round(f)}`;
  const p = Math.round((f - 1) * 100);
  return p ? `${p > 0 ? "+" : "−"}${Math.abs(p)} %` : "";
}
function cuantas(its) {
  const nivs = new Set(its.map((i) => i.n));
  return nivs.size === 1 && NIVEL[its[0].n] ? plural(its.length, its[0].n) : `${its.length} cosas`;
}
function tituloEvento(ev) {
  const its = ev.items, n = its.length, i0 = its[0] || {}, art = ART[i0.n] || "eso";
  const varios = n > 1 ? cuantas(its) : null;
  switch (ev.t) {
    case "apagar": return n ? `Apagué ${varios || art}` : "Apagué cosas";
    case "revivir": return n ? `Reviví ${varios || art}` : "Reviví cosas";
    case "rescate": {
      const salva = its.find((i) => i.n === "campana") || its.find((i) => i.n === "conjunto");
      const malos = its.filter((i) => i.n === "anuncio").length;
      return salva ? `Salvé ${ART[salva.n]}${malos ? ` y apagué ${plural(malos, "anuncio")}` : ""}` : `Apagué ${malos ? plural(malos, "anuncio") : "los malos"} y la campaña sigue`;
    }
    case "surf_sube": { const c = cambioTx(i0, true); return n > 1 ? `Surfeé ${varios}${c ? " " + c : ""}` : `Surfeé ${art}${c ? " " + c : ""}`; }
    case "surf_baja": { const c = cambioTx(i0, false) || "−30 %"; return n > 1 ? `Bajé el presupuesto de ${varios} ${c}` : `Bajé el presupuesto ${NIV_DE[i0.n] || ""} ${c}`.replace(/\s+/g, " "); }
    case "base": {
      const c = cambioTx(i0, false);
      const v = c.startsWith("+") ? "Subí" : c.startsWith("−") ? "Bajé" : "Cambié";
      return n > 1 ? `${v} la base de ${varios}${c ? " " + c : ""}` : `${v} la base ${NIV_DE[i0.n] || ""}${c ? " " + c : ""}`.replace(/\s+/g, " ");
    }
    case "reset": return n > 1 ? `Volví ${varios} a su base` : `Volví ${art} a su base`;
    case "venta": return "¡Primera venta!";
    case "validacion": return n > 1 ? `Validé ${varios}` : "Testeo validado";
    case "winner": return n > 1 ? `${varios} winners` : "¡Hay winner!";
    case "winner_hoy": return n > 1 ? `¡${n} winners de hoy!` : "¡Winner de hoy!";
    case "reno_hoy": return n > 1 ? `${n} renovaciones de hoy son winner` : `Renovación de hoy: ${ent(i0.ventas)} venta${i0.ventas === 1 ? "" : "s"}, ROAS ${numOk(i0.roas) ? NF2.format(i0.roas) : "—"}`;
    case "winner_2d": return n > 1 ? `${n} winners de 2 días` : "Winner de 2 días";
    case "costcap_campana": return "Varios winners: meté una CostCap";
    case "margen": return "Te está comiendo margen";
    case "campana_topada": return n > 1 ? `${n} campañas topadas: subiles presupuesto o metele BidCap` : "Topada: subile presupuesto o metele BidCap";
    case "escala_funciona": return n > 1 ? `${n} escalas funcionando: duplicalas o sumales Pocket` : "La escala funciona: duplicala o sumale Pocket";
    case "surf_sug": return n > 1 ? `Surfeo: ${n} campañas para mover` : i0.ac === "s-30" ? "Bajá 30 % esta campaña" : "Surfeá +30 % esta campaña";
    case "testeo_dia1": return n > 1 ? `${n} testeos con día 1 en pérdida: bajá 30 %` : "Día 1 en pérdida: bajá 30 %";
    case "testeo_matar": return n > 1 ? `${n} testeos sin ganancia en 3 días: apagalos` : "3 días sin ganancia: apagá este testeo";
    case "reno_minimo": return n > 1 ? `Sacale el mínimo a ${n} conjuntos` : "Sacale el mínimo a este conjunto";
    case "reno_matar": return n > 1 ? `${n} renovaciones sin ventas en 3 días: apagalas` : "Renovación sin ventas en 3 días: apagala";
    case "techo": return n > 1 ? `${n} campañas pasaron el techo de su cuenta` : "Pasó el techo de la cuenta: bajá 30 % o escalá horizontal";
    case "lista_horizontal": return n > 1 ? `${n} campañas listas para escala horizontal` : "Lista para escala horizontal";
    case "winner_fatiga": return n > 1 ? `${n} winners cansados: pedí 5 renos de cada uno` : "Winner cansado: pedí 5 renos de este";
    case "escala": return n ? `${cuantas(its)} ${n === 1 ? "listo" : "listos"} para escalar` : "Hay para escalar";
    case "categoria": return "Nueva categoría de testeo";
    case "alerta": return "Ojo con esto";
    case "cola": return "Quedó en cola / se aplicó tarde";
    case "reporte": return "Reporte";
    case "prueba": return "Aviso de prueba";
    case "fabrica": return ev.titulo || "La fábrica avanzó";
    case "fabrica_lista": return "¡Se terminó todo!";
    case "fabrica_lanzada": return ev.titulo && !/^dashboard$/i.test(ev.titulo) ? ev.titulo : "¡Ya está en Meta!";
    default: return "Aviso";
  }
}
// (11/10) Métricas de HOY y AYER en cada item: vienen en el push (h / y = [gasto, ventas, roas, pagos iniciados])
// o se piden a app-movil?accion=metricas al abrir el pop-up (que además trae el estado para Apagar / Prender).
const EV_ESCALA = new Set(["winner", "winner_hoy", "reno_hoy", "winner_2d", "costcap_campana", "escala"]);
const metDeSerie = (x) => Array.isArray(x) && x.length >= 3 ? { gasto: x[0], ventas: x[1], roas: x[2], ic: x[3], cpa: x[1] ? x[0] / x[1] : null } : null;
function tablaMetHTML(h, y, cargando) {
  if (!h && !y) return cargando ? `<div class="ev-met-carga mut"><span class="cargador"></span>Trayendo hoy y ayer…</div>` : "";
  const v = (m, k, fmt) => m && numOk(m[k]) ? fmt(m[k]) : "—";
  const fila = (lbl, f) => `<tr><th scope="row">${lbl}</th><td>${f(h)}</td><td>${f(y)}</td></tr>`;
  return `<table class="ev-met num"><thead><tr><th></th><th scope="col">Hoy</th><th scope="col">Ayer</th></tr></thead><tbody>
    ${fila("Gasto", (m) => v(m, "gasto", usd))}${fila("Ventas", (m) => v(m, "ventas", ent))}
    ${fila("ROAS", (m) => m && numOk(m.roas) && m.gasto ? chipRoas(m.roas) : "—")}${fila("CPA", (m) => v(m, "cpa", usd))}
    ${fila("Pagos inic.", (m) => v(m, "ic", ent))}</tbody></table>`;
}
function botonEstadoHTML(it) {
  if (!NIVEL[it.n] || !it.a) return "";
  const e = it.estado || (it.e === "A" ? "ACTIVE" : it.e === "P" ? "PAUSED" : "");
  if (e === "ACTIVE") return `<button type="button" class="btn chico peligro" data-estado="PAUSED">Apagar</button>`;
  if (e === "PAUSED") return `<button type="button" class="btn chico" data-estado="ACTIVE">Prender</button>`;
  if (e === "ADSET_PAUSED") return `<span class="mut">apagado por su conjunto</span>`;
  if (e === "CAMPAIGN_PAUSED") return `<span class="mut">apagado por su campaña</span>`;
  return "";
}
function itemEventoHTML(it, i, pedir) {
  const nv = NIVEL[it.n] ? it.n : null;
  const datos = [];
  if (numOk(it.antes) || numOk(it.despues)) datos.push(`<span class="ev-presu num">${numOk(it.antes) ? usd(it.antes) : "—"} <span class="ev-flecha" aria-label="pasó a">→</span> <b>${numOk(it.despues) ? usd(it.despues) : "—"}</b></span>`);
  if (numOk(it.roas)) datos.push(`<span class="ev-dato">ROAS ${chipRoas(it.roas)}</span>`);
  if (numOk(it.ventas)) datos.push(`<span class="ev-dato num">${ent(it.ventas)} venta${it.ventas === 1 ? "" : "s"}</span>`);
  if (numOk(it.gasto)) datos.push(`<span class="ev-dato num">gastó ${usd(it.gasto)}</span>`);
  const conMet = nv && it.a;
  return `<li data-i="${i ?? ""}">
    <div class="ev-it-cab">${nv ? `<span class="niv-tag niv-${nv}">${NIVEL[nv][0]}</span>` : ""}<span class="ev-it-nom">${esc(it.nom || it.id || "—")}</span></div>
    ${it.cn && it.n !== "campana" ? `<div class="ev-it-cn">en <b>${esc(it.cn)}</b></div>` : ""}
    ${datos.length ? `<div class="ev-it-datos">${datos.join("")}</div>` : ""}
    ${it.r ? `<div class="ev-it-r">${esc(it.r)}</div>` : ""}
    ${conMet ? `<div class="ev-met-caja" data-met>${tablaMetHTML(metDeSerie(it.h), metDeSerie(it.y), pedir)}</div><div class="ev-it-acc" data-acc>${botonEstadoHTML(it)}</div>` : ""}
  </li>`;
}
function normalizarEvento(ev) {
  if (!ev || typeof ev !== "object") return null;
  const items = (Array.isArray(ev.items) ? ev.items : []).filter((i) => i && typeof i === "object" && i.id).map((i) => ({ ...i, id: String(i.id), c: i.c != null ? String(i.c) : undefined, s: i.s != null ? String(i.s) : undefined }));
  return { ...ev, t: String(ev.t || ""), r: ev.r ? String(ev.r) : "", items };
}
let eventoAbierto = false;
function mostrarEvento(evRaw) {
  const ev = normalizarEvento(evRaw);
  if (!ev) return;
  const [ico, color, rotulo] = EV_TIPOS[ev.t] || ["campana", "acento", "Aviso"];
  if (/^fabrica/.test(ev.t)) return mostrarEventoFabrica(ev, ico, color, rotulo);
  const navegables = ev.items.filter((i) => NIVEL[i.n] && (i.n === "campana" || i.c || i.s));
  // en segundo plano, mientras se lee el pop-up: traer «hoy» y abrir lo necesario
  const prep = navegables.length ? prepararEvento(ev, navegables) : null;
  // (11/10) métricas hoy/ayer + estado (para Apagar / Prender) de cada item, y escalas sugeridas en los avisos de winner
  const pedibles = ev.items.map((it, i) => [it, i]).filter(([it]) => NIVEL[it.n] && it.a);
  const pedir = pedibles.length > 0 && (DEMO || !!clave());
  const adsEsc = EV_ESCALA.has(ev.t) ? ev.items.filter((i) => i.n === "anuncio" && i.a) : [];
  let caps = adsEsc.length ? [...new Set(adsEsc.flatMap((i) => [...(i.sg || "cb" + (adsEsc.length === 1 ? "a" : ""))]))] : [];
  if (adsEsc.length !== 1) caps = caps.filter((c) => c !== "a"); // la aislada es de 1 solo anuncio
  const CAP = { c: ["costcap", "CostCap"], b: ["bidcap", "BidCap"], a: ["aislada", "Aislada"] };
  let escalarCon = null, hzCon = false;
  const campsHz = ["techo", "lista_horizontal", "campana_topada"].includes(ev.t) ? ev.items.filter((i) => i.n === "campana") : []; // (24/10)
  const html = `<div class="ev ev-${color}">
      <div class="ev-ico boceto">${icoEvento(ico)}</div>
      <div class="ev-rotulo">${esc(rotulo)}</div>
      <h3 class="ev-titulo">${esc(tituloEvento(ev))}</h3>
      <svg class="ev-garabato" viewBox="0 0 160 12" aria-hidden="true"><path d="M2 8 C 30 3, 52 11, 80 6 S 130 3, 158 7" pathLength="1"/></svg>
      ${ev.r ? `<div class="ev-por"><span class="ev-por-lbl">por qué</span><p>${esc(ev.r)}</p></div>` : ""}
      ${ev.items.length ? `<ul class="ev-items">${ev.items.map((it, i) => itemEventoHTML(it, i, pedir)).join("")}</ul>` : ""}
      ${caps.length ? `<p class="ev-sig">Escalá ${adsEsc.length === 1 ? "este anuncio" : `estos ${adsEsc.length} anuncios`} por Post ID: elegís la estructura, te muestro el cálculo y confirmás antes de crear.</p>` : ""}
    </div>
    <div class="botones">${["c", "b", "a"].filter((c) => caps.includes(c)).map((c) => `<button type="button" class="btn" data-cap="${CAP[c][0]}">${CAP[c][1]}</button>`).join("")}${campsHz.length ? `<button type="button" class="btn" data-hz>Escala horizontal</button>` : ""}<button type="button" class="btn pri" data-ver data-foco>${navegables.length ? "Ver en la tabla" : "Listo"}</button></div>`;
  eventoAbierto = true;
  const m = abrirModal(html, { alCerrar: () => {
    eventoAbierto = false;
    if (escalarCon) return escalarDesdeAviso(escalarCon, adsEsc);
    if (hzCon && prep) return mostrarEnTabla(prep).then(() => { S.sel.clear(); for (const i of campsHz) { const c = campanaPorId(i.id); if (c) S.sel.set("campana:" + c.id, { id: c.id, act: c.act, nivel: "campana", nombre: c.nombre, estado: c.estado }); } pintarTodo(); escalaCampanas(); });
    if (prep) mostrarEnTabla(prep); else irAlDash();
  } });
  m.dlg.classList.add("dialogo-ev");
  m.dlg.setAttribute("aria-labelledby", "ev-t"); $(".ev-titulo", m.dlg).id = "ev-t";
  const x = document.createElement("button");
  x.type = "button"; x.className = "ev-cerrar"; x.setAttribute("aria-label", "Cerrar y ver en la tabla"); x.textContent = "✕";
  x.onclick = m.cerrar; m.dlg.prepend(x);
  $("[data-ver]", m.dlg).onclick = m.cerrar;
  $$("[data-cap]", m.dlg).forEach((b) => b.onclick = () => { escalarCon = b.dataset.cap; m.cerrar(); });
  const bhz = $("[data-hz]", m.dlg); if (bhz) bhz.onclick = () => { hzCon = true; m.cerrar(); };
  // Apagar / Prender por item, con confirmación de doble toque (el primero pregunta, el segundo hace)
  m.dlg.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-estado]"); if (!b || b.disabled) return;
    const li = b.closest("li[data-i]"), it = ev.items[+li.dataset.i]; if (!it) return;
    const est = b.dataset.estado, verbo = est === "PAUSED" ? "Apagar" : "Prender";
    const volver = () => { b.disabled = false; b.classList.remove("confirmar"); b.textContent = verbo; };
    if (!b.classList.contains("confirmar")) {
      b.classList.add("confirmar"); b.textContent = `¿${verbo} en Meta? Tocá de nuevo`;
      clearTimeout(b._t); b._t = setTimeout(() => { if (b.isConnected && !b.disabled) volver(); }, 4000);
      return;
    }
    clearTimeout(b._t); b.disabled = true; b.innerHTML = `<span class="gira">↻</span> ${est === "PAUSED" ? "Apagando" : "Prendiendo"}…`;
    try {
      const r = await api("estado", { body: { estado: est, items: [{ id: it.id, act: it.a, nivel: it.n, nombre: it.nom || it.id }] }, escritura: true });
      const res = (r.resultados || [])[0] || {};
      if (!res.ok) throw new Error(res.error || "Meta no confirmó el cambio");
      if (r.dry || res.simulado) { toast(`<b>Modo prueba${DEMO ? " (demo)" : ""}:</b> Meta no se tocó. Se habría ${est === "PAUSED" ? "apagado" : "prendido"} ${esc(it.nom || it.id)}.`, "ok", 7000); volver(); return; }
      it.estado = est; actualizarEstadoLocal(it.id, est);
      marcarUltimo({ id: it.id, nivel: it.n, nombre: it.nom || it.id, camp: it.camp }, { tipo: "run_status", que: "estado", despues: est === "ACTIVE" ? "Prendido" : "Apagado" }); refrescarUltimosLuego(); pintarTabla();
      $("[data-acc]", li).innerHTML = botonEstadoHTML(it);
      toast(`✓ ${esc(it.nom || it.id)}: ${est === "PAUSED" ? "apagado" : "prendido"} en Meta${DEMO ? " (demo)" : ""}.`);
    } catch (err) {
      if (err.code === 401) { ls.del("dash_clave"); m.cerrar(); return login("Clave incorrecta"); }
      toast(`No se pudo ${verbo.toLowerCase()}: ${esc(err.message)}`, "error", 8000); volver();
    }
  });
  if (pedir) api("metricas", { body: { items: pedibles.map(([it]) => ({ n: it.n, id: it.id, a: it.a })) } }).then((r) => {
    const by = new Map((r?.items || []).map((x) => [x.n + ":" + x.id, x]));
    const conv = (d) => d ? { gasto: d.gasto, ventas: d.ventas, roas: d.roas, cpa: d.cpa, ic: d.ic } : null;
    for (const [it, i] of pedibles) {
      const li = $(`li[data-i="${i}"]`, m.dlg); if (!li) continue;
      const x = by.get(it.n + ":" + it.id), caja = $("[data-met]", li);
      if (!x) { if (caja && !it.h && !it.y) caja.innerHTML = `<div class="mut">Sin datos de hoy ni de ayer.</div>`; continue; }
      if (caja) caja.innerHTML = tablaMetHTML(conv(x.hoy), conv(x.ayer), false);
      if (x.estado && !$("[data-estado].confirmar, [data-estado]:disabled", li)) { it.estado = x.estado; $("[data-acc]", li).innerHTML = botonEstadoHTML(it); }
    }
  }).catch((err) => {
    for (const [it, i] of pedibles) { const caja = $(`li[data-i="${i}"] [data-met]`, m.dlg); if (caja && !it.h && !it.y) caja.innerHTML = `<div class="mut">No pude traer hoy y ayer: ${esc(err.message)}</div>`; }
  });
}
// (11/10) Desde un aviso de winner: selecciona esos anuncios y abre el mismo quiz de CostCap / BidCap / Aislada de la barra.
function escalarDesdeAviso(tipo, ads) {
  if (!ads.length || !irAlDash()) return;
  S.sel.clear();
  for (const a of ads) S.sel.set("anuncio:" + a.id, { id: a.id, act: a.a, nivel: "anuncio", nombre: a.nom || a.id, estado: a.estado || (a.e === "P" ? "PAUSED" : "ACTIVE") });
  quizCap(tipo);
}
// (11/10) Aviso de un pedido de TESTEO del Cazador (app-movil le pone ev.sec = "cazador"): abre su paso a paso en el Cazador.
function mostrarEventoTesteo(ev, ico, color, rotulo) {
  const ped = ev.pedido != null && ev.pedido !== "" ? String(ev.pedido) : null;
  const lista = ev.t === "fabrica_lista";
  const html = `<div class="ev ev-${color} ev-${esc(ev.t)}">
      ${lista ? fiestaHTML() : ""}
      <div class="ev-ico boceto">${icoEvento(ico)}</div>
      <div class="ev-rotulo">Cazador${ped ? ` · testeo #${esc(ped)}` : ""}</div>
      <h3 class="ev-titulo">${esc(lista ? "¡Testeo armado! Espera tu dale" : tituloEvento(ev))}</h3>
      <svg class="ev-garabato" viewBox="0 0 160 12" aria-hidden="true"><path d="M2 8 C 30 3, 52 11, 80 6 S 130 3, 158 7" pathLength="1"/></svg>
      ${ev.r ? `<div class="ev-por"><span class="ev-por-lbl">${lista ? "qué hay" : "en qué va"}</span><p>${esc(ev.r)}</p></div>` : ""}
      ${lista ? `<p class="ev-sig">Revisá la landing, los anuncios y la campaña. Está todo EN PAUSA hasta que des el dale.</p>` : ""}
    </div>
    <div class="botones"><button type="button" class="btn pri" data-ver data-foco>${ped ? "Ver el paso a paso" : "Listo"}</button></div>`;
  eventoAbierto = true;
  const m = abrirModal(html, { alCerrar: () => { eventoAbierto = false; irASeccion("cazador", { pedido: ped }); } });
  m.dlg.classList.add("dialogo-ev");
  m.dlg.setAttribute("aria-labelledby", "ev-t"); $(".ev-titulo", m.dlg).id = "ev-t";
  const x = document.createElement("button");
  x.type = "button"; x.className = "ev-cerrar"; x.setAttribute("aria-label", "Cerrar y ver el testeo"); x.textContent = "✕";
  x.onclick = m.cerrar; m.dlg.prepend(x);
  $("[data-ver]", m.dlg).onclick = m.cerrar;
}
function mostrarEventoFabrica(ev, ico, color, rotulo) {
  if (ev.sec === "cazador") return mostrarEventoTesteo(ev, ico, color, rotulo);
  const ped = ev.pedido != null && ev.pedido !== "" ? String(ev.pedido) : null;
  const lista = ev.t === "fabrica_lista", lanzada = ev.t === "fabrica_lanzada";
  let despues = null;
  const html = `<div class="ev ev-${color} ev-${esc(ev.t)}">
      ${lista ? fiestaHTML() : ""}
      <div class="ev-ico boceto">${icoEvento(ico)}</div>
      <div class="ev-rotulo">${esc(rotulo)}${ped ? ` · pedido #${esc(ped)}` : ""}</div>
      <h3 class="ev-titulo">${esc(tituloEvento(ev))}</h3>
      <svg class="ev-garabato" viewBox="0 0 160 12" aria-hidden="true"><path d="M2 8 C 30 3, 52 11, 80 6 S 130 3, 158 7" pathLength="1"/></svg>
      ${ev.r ? `<div class="ev-por"><span class="ev-por-lbl">${lista ? "qué hay" : lanzada ? "qué pasó" : "en qué va"}</span><p>${esc(ev.r)}</p></div>` : ""}
      ${lista ? `<p class="ev-sig">Mirá los videos y, si están bien, tocá <b>Publicar</b>: se suben a Meta y a los 10 minutos se chequea solo.</p>` : ""}
    </div>
    <div class="botones">${lista
      ? `<a class="btn" data-drive target="_blank" rel="noopener" ${ev.drive_url ? `href="${esc(ev.drive_url)}"` : `aria-disabled="true"`}>Revisar videos ↗</a><button type="button" class="btn pri" data-publicar data-foco>Publicar</button>`
      : `<button type="button" class="btn pri" data-ver data-foco>${lanzada ? "Ir al dashboard" : ped ? "Ver el pedido" : "Listo"}</button>`}</div>`;
  eventoAbierto = true;
  const m = abrirModal(html, { alCerrar: () => {
    eventoAbierto = false;
    if (lanzada) { irAlDash(); return; }
    if (!irASeccion("ranking", { pedido: ped })) return;
    if (despues === "publicar" && ped) confirmarPublicar(ped);
  } });
  m.dlg.classList.add("dialogo-ev");
  m.dlg.setAttribute("aria-labelledby", "ev-t"); $(".ev-titulo", m.dlg).id = "ev-t";
  const x = document.createElement("button");
  x.type = "button"; x.className = "ev-cerrar"; x.setAttribute("aria-label", lanzada ? "Cerrar" : "Cerrar y ver el pedido"); x.textContent = "✕";
  x.onclick = m.cerrar; m.dlg.prepend(x);
  const v = $("[data-ver]", m.dlg); if (v) v.onclick = m.cerrar;
  const pu = $("[data-publicar]", m.dlg); if (pu) pu.onclick = () => { despues = "publicar"; m.cerrar(); };
  const dr = $("[data-drive]", m.dlg);
  if (dr) {
    dr.addEventListener("click", (e) => { if (!dr.getAttribute("href")) { e.preventDefault(); toast("Todavía no tengo el link de Drive de este pedido.", "error"); } });
    if (!ev.drive_url && ped) cargarFabrica().then(() => {
      const p = pedidoPorId(ped);
      if (p?.drive_url && dr.isConnected) { dr.href = p.drive_url; dr.removeAttribute("aria-disabled"); }
      else if (dr.isConnected) dr.textContent = "Sin link de Drive todavía";
    });
  }
}
function reglasSucias() { return S.vista === "reglas" && (RG.datos?.reglas || []).some(esSucia); }
function irAlDash() {
  if (S.vista === "dash" && $("#carr")) return true;
  if (reglasSucias()) { toast("Tenés cambios sin guardar en Reglas: guardalos o descartalos y después mirá la tabla.", "error", 8000); return false; }
  RG.draft.clear(); RG.campoMal.clear();
  try { history.replaceState(null, "", location.pathname + location.search); } catch {}
  montar(); window.scrollTo(0, 0);
  return true;
}
// (01/11) «Lo que viene mal» en cascada (Lorenzo): campañas prendidas con ROAS < 1,3 → sus conjuntos < 1,3 → sus anuncios < 1,3 con ≥ US$ 10.
// Tilda conjuntos y anuncios (no campañas: así «Apagar» no mata la campaña entera). Lo que va bien no se toca. Se abre también con ?malos=1.
const MALOS = { roas: 1.3, gastoMin: 10, periodo: "3d" };
const esMalo = (x) => prendido(x.estado) && (x.gasto || 0) >= MALOS.gastoMin && (x.roas ?? 0) < MALOS.roas;
async function seleccionarMalos() {
  if (!irAlDash()) return;
  if (S.periodo !== MALOS.periodo) { S.periodo = MALOS.periodo; pintarTodo(); }
  if (!S.datos[MALOS.periodo]) await cargar();
  const d = S.datos[MALOS.periodo];
  if (!d) return toast("No pude traer los datos de los últimos 3 días.", "error");
  const cs = (d.campanas || []).filter(esMalo);
  if (!cs.length) return toast("Ninguna campaña prendida viene con ROAS < 1,3 en los últimos 3 días.", "ok", 5000);
  toast(`Revisando ${cs.length} campaña${cs.length === 1 ? "" : "s"} con ROAS < 1,3…`, "ok", 3000);
  S.ofSel = null; S.grupoClave = "todas"; ajustarIdx();
  for (const c of cs) S.open.add("c:" + c.id);
  pintarTodo();
  await Promise.all(cs.map(esperarDetalle));
  S.sel.clear();
  let nS = 0, nA = 0;
  for (const c of cs) for (const s of detDe(c)) {
    if (!esMalo(s)) continue;
    const ks = ["conjunto:" + s.id, ...(s.anuncios || []).filter(esMalo).map((a) => "anuncio:" + a.id)];
    S.open.add("s:" + s.id);
    for (const k of ks) { const it = buscarItem(k); if (it) { S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj }); it.nivel === "conjunto" ? nS++ : nA++; } }
  }
  S.soloSel = S.sel.size > 0;
  pintarSoloSel(); pintarTodo();
  toast(S.sel.size ? `Tildé ${nS} conjunto${nS === 1 ? "" : "s"} y ${nA} anuncio${nA === 1 ? "" : "s"} de ${cs.length} campaña${cs.length === 1 ? "" : "s"} que vienen mal. Revisalos y apagá con la barra de abajo; «solo seleccionadas» los muestra juntos.` : "Las campañas malas no tienen conjuntos prendidos con ROAS < 1,3.", "ok", 9000);
}
// (04/11, Lorenzo) «Comparar días»: cada campaña día por día con los MISMOS números del Dashboard (ROAS real con postventa,
// ganancia de Codicia). Cada día es el «dash» de ese día (hoy / ayer / r:d:d); el Total suma los días elegidos.
const CMP_METS = [["gasto", "Gasto"], ["ventas", "Ventas"], ["roas", "ROAS"], ["ganancia", "Ganancia"], ["cpm", "CPM"]];
const CMP_DSEM = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const CMP = { archivadas: false, crit: ls.get("cmp_crit", "") === "real" ? "real" : "dash", met: "roas", dias: null, soloMalas: true, grupo: "todas", cuenta: "", abierta: null, sel: new Set(), conf: null, enviando: false, gastoMin: 15, st: "", umbral: (() => { const n = parseFloat(ls.get("cmp_umbral", "")); return n > 0 ? n : 1.3; })() };
const isoMenos = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") - n * 86400e3).toISOString().slice(0, 10);
const cmpPer = (iso) => { const h = isoAR(new Date()); return iso === h ? "hoy" : iso === isoMenos(h, 1) ? "ayer" : `r:${iso}:${iso}`; };
const cmpDiaTx = (iso) => `${CMP_DSEM[new Date(iso + "T12:00:00Z").getUTCDay()]} ${dm(iso)}`;
function cmpSumar(xs) {
  const t = { gasto: 0, ventas: 0, facturacion: 0, ganancia: 0, impresiones: 0 };
  for (const x of xs) for (const k in t) t[k] += +x[k] || 0;
  t.roas = t.gasto ? t.facturacion / t.gasto : null;
  t.cpm = t.impresiones ? (t.gasto / t.impresiones) * 1000 : null;
  return t;
}
// «Solo registradas»: solo lo que Impultienda le atribuye a la campaña (sin el pixel). La ganancia mantiene el margen neto del grupo.
function cmpReal(c) {
  const fr = +c.facturacion_real || 0, f = +c.facturacion || 0, g = +c.gasto || 0;
  const ratio = f ? ((+c.ganancia || 0) + g) / f : 0.9;
  return { ...c, ventas: +c.ventas_real || 0, facturacion: fr, roas: g ? fr / g : null, ganancia: fr * ratio - g };
}
function cmpArchivada(f) {
  const c = campanaPorId(f.id), est = c?.estado ?? f.estado;
  if (!prendido(est)) return true;
  const d = UB.data; if (!d) return false;
  if ((d.rechazadas || []).some((r) => r.act === f.act)) return true;          // pago rechazado (frenada o en gracia)
  const al_dia = new Set((d.cuentas || []).map((x) => String(x.act).replace(/^act_/, "")));
  // inhabilitada u otro estado que no es «activa»; solo si la lista de cuentas al día corresponde a estas campañas (si no, no se adivina)
  const cruza = (S.datos[S.periodo]?.campanas || []).some((c) => al_dia.has(String(c.act).replace(/^act_/, "")));
  return cruza && !al_dia.has(String(f.act).replace(/^act_/, ""));
}
function cmpFilas() {
  const por = new Map();
  for (const iso of CMP.dias) for (const c of S.datos[cmpPer(iso)]?.campanas || []) {
    const f = por.get(c.id) || { id: c.id, d: {} };
    Object.assign(f, { act: c.act, nombre: c.nombre, cuenta: c.cuenta, grupo: c.grupo, estado: c.estado }); // el último día manda
    f.d[iso] = CMP.crit === "real" ? cmpReal(c) : c; por.set(c.id, f);
  }
  const malo = (x) => x && (x.gasto || 0) >= CMP.gastoMin && (x.roas ?? 0) < CMP.umbral;
  const out = [];
  for (const f of por.values()) {
    f.tot = cmpSumar(Object.values(f.d));
    if (!f.tot.gasto) continue;
    f.malos = CMP.dias.filter((iso) => malo(f.d[iso]));
    f.mala = f.malos.length > 0 || malo(f.tot);
    out.push(f);
  }
  return out.sort((a, b) => b.tot.gasto - a.tot.gasto);
}
function cmpCelda(x, m) {
  if (!x || !(x.gasto > 0)) return `<td class="cmp-vacia">—</td>`;
  const poco = x.gasto < CMP.gastoMin ? " cmp-poco" : "";
  const roas = x.roas ?? (x.gasto ? (x.facturacion || 0) / x.gasto : null);
  // (05/11) ROAS 0 = gastó y no vendió nada (ni el pixel ni Impultienda): se dice así en vez de «0,00».
  const sinV = !(+x.ventas > 0) && !(+x.facturacion > 0);
  if (m === "roas" && sinV) return `<td class="num${poco}" title="Gastó US$ ${NF2.format(+x.gasto || 0)} y no tuvo ninguna venta ese día (ni en el pixel de Meta ni en Impultienda)"><span class="roas rojo num cmp-sinv">0 · sin ventas</span></td>`;
  const gan = +x.ganancia || 0, ganTx = `${gan < 0 ? "−" : "+"}$${NF0.format(Math.abs(Math.round(gan)))}`;
  const v = m === "roas" ? `<span class="roas ${roas < CMP.umbral ? "rojo" : colorRoas(roas)} num cmp-rg" title="ROAS ${roasTx(roas)} · ganancia US$ ${NF2.format(gan)}">${roasTx(roas)}<i>·</i>${ganTx}</span>`
    : m === "ganancia" ? `<span class="${signo(x.ganancia)}">${usdG(x.ganancia)}</span>`
    : m === "ventas" ? entN(x.ventas)
    : m === "cpm" ? usdG(x.cpm ?? (x.impresiones ? (x.gasto / x.impresiones) * 1000 : null))
    : usdG(x.gasto);
  return `<td class="num${poco}"${poco ? ` title="Gastó menos de US$ ${CMP.gastoMin}: número poco confiable"` : ""}>${v}</td>`;
}
async function compararDias() {
  const h = isoAR(new Date());
  if (!CMP.dias) CMP.dias = [isoMenos(h, 2), isoMenos(h, 1), h];
  CMP.grupo = S.grupoClave || "todas"; CMP.cuenta = S.cuenta || ""; CMP.abierta = null; CMP.sel = new Set(); CMP.conf = null;
  // (08/11, Lorenzo) con campañas tildadas en el tablero → solo esas (y todas, no solo las malas); sin nada → lo filtrado
  const tild = new Set([...S.sel.values()].map((v) => v.nivel === "campana" ? v.id : v.camp).filter(Boolean));
  CMP.soloIds = tild.size ? tild : null; CMP.buscar = tild.size ? "" : (S.buscar || "").trim();
  if (CMP.soloIds) { CMP.soloMalas = false; CMP.grupo = "todas"; CMP.cuenta = ""; }
  CMP.pres = {};
  abrirModal(`<div class="cmp" id="cmp"></div>`, { ancho: true, bloqueado: () => CMP.enviando });
  modalActual.dlg.classList.add("cmp-dlg");
  pintarCmp(); cargarCmp();
  if (!UB.data && !DEMO) apiUmb("ver").then((d) => { UB.data = d; UB.whop = d.whop; UB.ultVer = Date.now(); pintarCmp(); }).catch(() => {});
  else if (DEMO && !UB.data) { UB.data = DEMO_UMB(); pintarCmp(); }
}
async function cargarCmp(forzar = false) {
  const falta = CMP.dias.map(cmpPer).filter((p) => forzar || !S.datos[p]);
  if (!falta.length) return pintarCmp();
  let n = 0; CMP.st = `Cargando ${falta.length} día${falta.length === 1 ? "" : "s"}…`; pintarCmp();
  await Promise.all(falta.map(async (p) => {
    try { S.datos[p] = await api("dash", { q: `&periodo=${p}${forzar ? "&forzar=1" : ""}` }); }
    catch (e) { if (e.code === 401) { ls.del("dash_clave"); cerrarModal(); return login("Clave incorrecta"); } toast(esc(e.message), "error"); }
    n++; CMP.st = n < falta.length ? `Cargando… ${n} de ${falta.length} días` : ""; pintarCmp();
  }));
  CMP.st = ""; pintarCmp();
}
function pintarCmp() {
  const raiz = $("#cmp"); if (!raiz) return;
  const h = isoAR(new Date()), ult7 = [6, 5, 4, 3, 2, 1, 0].map((n) => isoMenos(h, n));
  const todas = cmpFilas();
  const gruposM = new Map();
  for (const iso of CMP.dias) for (const g of S.datos[cmpPer(iso)]?.grupos || []) if (g.clave !== "todas") gruposM.set(g.clave, g.etiqueta);
  const cuentasM = new Map(todas.map((f) => [f.act, f.cuenta || f.act]));
  let fs = todas.filter((f) => (CMP.grupo === "todas" || f.grupo === CMP.grupo) && (!CMP.cuenta || f.act === CMP.cuenta)
    && (!CMP.soloIds || CMP.soloIds.has(f.id)) && (!CMP.buscar || normTx(f.nombre).includes(normTx(CMP.buscar))));
  const nArch = fs.filter(cmpArchivada).length, nPrend = fs.length - nArch;
  fs = fs.filter((f) => cmpArchivada(f) === CMP.archivadas);
  const nMalas = fs.filter((f) => f.mala).length;
  if (CMP.soloMalas) fs = fs.filter((f) => f.mala);
  const cols = [...CMP.dias, "tot"];
  const th = cols.map((k) => `<th scope="col">${k === "tot" ? "Total" : esc(cmpDiaTx(k)) + (k === h ? "<span class='cmp-hoy' title='Día en curso'>*</span>" : "")}</th>`).join("");
  // (08/11, Lorenzo) el detalle va en filas de la MISMA tabla: cada métrica queda alineada bajo su día, con el mismo ancho
  const presFila = (f) => { const pr = CMP.pres?.[f.id]; return `<tr class="cmp-det cmp-det-m"><th scope="row" class="cmp-nom cmp-det-n">Presupuesto</th>${cols.map((k) => k === "tot" ? `<td class="num mut">—</td>` : `<td class="num">${pr === undefined ? '<span class="mut">…</span>' : pr?.[k] != null ? usdG(pr[k]) : '<span class="mut">—</span>'}</td>`).join("")}</tr>`; };
  const det = (f) => presFila(f) + CMP_METS.map(([m, t]) => `<tr class="cmp-det cmp-det-m"><th scope="row" class="cmp-nom cmp-det-n">${t}</th>${cols.map((k) => cmpCelda(k === "tot" ? f.tot : f.d[k], m)).join("")}</tr>`).join("")
    + `<tr class="cmp-det cmp-det-pie-f"><td colspan="${cols.length + 1}"><div class="cmp-det-pie"><span class="mut">${esc(f.cuenta || "")}${prendido(f.estado) ? "" : " · apagada"}</span><button type="button" class="btn chico" data-cmp-ver="${esc(f.id)}">Ver en el Dashboard</button></div></td></tr>`;
  // (05/11, Lorenzo) flechita a la izquierda = abrir el detalle; tocar la fila = seleccionar (para apagar/prender desde acá).
  for (const id of [...CMP.sel]) if (!todas.some((f) => f.id === id)) CMP.sel.delete(id);
  const filas = fs.map((f) => { const ab = CMP.abierta === f.id, se = CMP.sel.has(f.id); return `<tr class="cmp-fila${f.mala ? " mala" : ""}${ab ? " abierta" : ""}${se ? " sel" : ""}" data-cmp-id="${esc(f.id)}" tabindex="0" aria-selected="${se}">
      <th scope="row" class="cmp-nom"><div class="cmp-nom-in">
        <button type="button" class="cmp-tg" data-cmp-tg="${esc(f.id)}" aria-expanded="${ab}" aria-label="${ab ? "Cerrar" : "Ver"} el detalle de ${esc(f.nombre)}"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <span class="cmp-chk" aria-hidden="true"></span>
        <span class="cmp-txt"><span class="cmp-n">${dotEstado(f.estado)} ${esc(f.nombre)}</span><span class="cmp-c">${esc(f.cuenta || "")}${prendido(f.estado) ? "" : " · apagada"}</span></span>
      </div></th>
      ${cols.map((k) => cmpCelda(k === "tot" ? f.tot : f.d[k], CMP.met)).join("")}</tr>${ab ? det(f) : ""}`; }).join("");
  const cargando = CMP.dias.some((iso) => !S.datos[cmpPer(iso)]);
  const caja0 = $(".cmp-tabla-caja", raiz), scr = caja0 ? [caja0.scrollTop, caja0.scrollLeft] : null;
  const selF = todas.filter((f) => CMP.sel.has(f.id));
  const nOn = selF.filter((f) => prendido(f.estado)).length;
  const barraSel = !selF.length ? "" : `<div class="cmp-barra" role="region" aria-label="Campañas seleccionadas">
      ${CMP.conf ? `<span class="cmp-b-tx"><b>¿${CMP.conf === "PAUSED" ? "Apagar" : "Prender"} ${plural(selF.length, "campana")} en Meta?</b>${dryOn() || DEMO ? " <small>(modo prueba: Meta no se toca)</small>" : ""}</span>
        <span class="sp"></span><button type="button" class="btn chico" id="cmp-b-no"${CMP.enviando ? " disabled" : ""}>Cancelar</button>
        <button type="button" class="btn chico ${CMP.conf === "PAUSED" ? "peligro" : "pri"}${CMP.enviando ? " cargando" : ""}" id="cmp-b-si" data-foco${CMP.enviando ? " disabled" : ""}>${CMP.enviando ? `<span class="gira">↻</span> ${CMP.conf === "PAUSED" ? "Apagando" : "Prendiendo"}…` : CMP.conf === "PAUSED" ? "Sí, apagar" : "Sí, prender"}</button>`
      : `<span class="cmp-b-tx"><b>${selF.length} seleccionada${selF.length === 1 ? "" : "s"}</b><small>${nOn} prendida${nOn === 1 ? "" : "s"} · ${selF.length - nOn} apagada${selF.length - nOn === 1 ? "" : "s"}</small></span>
        <button type="button" class="btn chico" id="cmp-b-limpiar">limpiar</button>
        <button type="button" class="btn chico" id="cmp-b-todas" title="Seleccionar todas las que se ven">todas (${fs.length})</button>
        <span class="sp"></span>
        <button type="button" class="btn chico" id="cmp-b-tablero" title="Cerrar y verlas tildadas en el Dashboard (presupuesto, escala, etc.)">Ver en el tablero</button>
        ${nOn < selF.length ? `<button type="button" class="btn chico" id="cmp-b-on">Prender</button>` : ""}
        ${nOn ? `<button type="button" class="btn chico peligro" id="cmp-b-off">Apagar${nOn < selF.length ? ` (${nOn})` : ""}</button>` : ""}`}
    </div>`;
  raiz.innerHTML = `
    <div class="cmp-cab"><h2>Comparar días</h2><button type="button" class="btn chico" id="cmp-x" aria-label="Cerrar">✕</button></div>
    <div class="cmp-dias" role="group" aria-label="Días">${ult7.map((iso) => `<button type="button" class="btn chico" data-cmp-dia="${iso}" aria-pressed="${CMP.dias.includes(iso)}">${esc(cmpDiaTx(iso))}${iso === h ? "*" : ""}</button>`).join("")}</div>
    <div class="cmp-ctrl">
      <div class="periodos cmp-mets" role="group" aria-label="Métrica">${CMP_METS.map(([m, t]) => `<button type="button" class="btn chico" data-cmp-met="${m}" aria-pressed="${CMP.met === m}">${t}</button>`).join("")}</div>
      <select class="campo" id="cmp-grupo" aria-label="Oferta"><option value="todas">Todas las ofertas</option>${[...gruposM].map(([k, t]) => `<option value="${esc(k)}"${k === CMP.grupo ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
      <select class="campo" id="cmp-cuenta" aria-label="Cuenta"><option value="">Todas las cuentas</option>${[...cuentasM].sort((a, b) => a[1].localeCompare(b[1])).map(([k, t]) => `<option value="${esc(k)}"${k === CMP.cuenta ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>
      <div class="periodos cmp-arch" role="group" aria-label="Qué campañas">${[[false, `Prendidas (${nPrend})`], [true, `Archivadas (${nArch})`]].map(([k, t]) => `<button type="button" class="btn chico" data-cmp-arch="${k}" aria-pressed="${CMP.archivadas === k}" title="${k ? "Apagadas y las de cuentas con pago rechazado o inhabilitadas" : "Solo las prendidas en cuentas al día"}">${t}</button>`).join("")}</div>
      <button type="button" class="toggle-chico" role="switch" id="cmp-malas" aria-checked="${CMP.soloMalas}"><span class="mini" aria-hidden="true"></span>solo las malas (${nMalas})</button>
      <div class="periodos cmp-crit" role="group" aria-label="Ventas">${[["dash", "Como el Dashboard"], ["real", "Solo registradas"]].map(([k, t]) => `<button type="button" class="btn chico" data-cmp-crit="${k}" aria-pressed="${CMP.crit === k}" title="${k === "dash" ? "Por anuncio, el mayor entre lo que marca Meta y lo que registró Impultienda (igual que el Dashboard)" : "Solo las ventas que registró Impultienda para la campaña, sin el pixel de Meta"}">${t}</button>`).join("")}</div>
      <label class="cmp-umb">ROAS malo &lt; <input type="number" class="campo" id="cmp-umb" step="0.05" min="0.5" max="5" value="${CMP.umbral}"></label>
      <button type="button" class="btn chico" id="cmp-act" title="Volver a traer los días elegidos">↻</button>
    </div>
    ${CMP.st ? `<div class="bh-cargando"><span class="cargador"></span>${esc(CMP.st)}</div>` : ""}
    ${cargando && !fs.length ? "" : fs.length ? `<div class="cmp-tabla-caja"><table class="cmp-tabla num"><thead><tr><th scope="col" class="cmp-nom">Campaña <small>(${fs.length})</small></th>${th}</tr></thead><tbody>${filas}</tbody></table></div>`
      : `<p class="mut cmp-nada">${CMP.soloMalas ? `Ninguna campaña con ROAS menor a ${roasTx(CMP.umbral)} en estos días.` : "No hay campañas con gasto en estos días."}</p>`}
    <p class="mut cmp-nota">${CMP.crit === "real" ? "Solo las ventas que registró Impultienda (con bumps y post-venta), sin el pixel de Meta." : "Mismos números que el Dashboard (ventas reales con bumps y post-venta)."} Mala = ROAS menor a ${roasTx(CMP.umbral)} un día con US$ ${CMP.gastoMin} o más de gasto, o en el total. Las celdas claritas gastaron menos de US$ ${CMP.gastoMin}.${CMP.dias.includes(h) ? " * Hoy todavía está en curso." : ""} «0 · sin ventas» = gastó y no tuvo ninguna venta ese día. La flechita abre el detalle; tocá la fila para seleccionarla.</p>
    ${barraSel}`;
  if (scr) { const c = $(".cmp-tabla-caja", raiz); if (c) { c.scrollTop = scr[0]; c.scrollLeft = scr[1]; } }
  $("#cmp-x", raiz).onclick = () => modalActual?.cerrar();
  // --- selección y apagar/prender desde el modal ---
  const itemsSel = (soloEst) => selF.filter((f) => soloEst === "PAUSED" ? !["PAUSED", "ARCHIVED", "DELETED"].includes(f.estado) : soloEst === "ACTIVE" ? !prendido(f.estado) : true)
    .map((f) => ({ id: f.id, act: f.act, nivel: "campana", nombre: f.nombre, estado: f.estado }));
  const bq = (id) => $(id, raiz);
  if (bq("#cmp-b-limpiar")) bq("#cmp-b-limpiar").onclick = () => { CMP.sel.clear(); pintarCmp(); };
  if (bq("#cmp-b-todas")) bq("#cmp-b-todas").onclick = () => { fs.forEach((f) => CMP.sel.add(f.id)); pintarCmp(); };
  if (bq("#cmp-b-off")) bq("#cmp-b-off").onclick = () => { CMP.conf = "PAUSED"; pintarCmp(); bq("#cmp-b-si")?.focus(); };
  if (bq("#cmp-b-on")) bq("#cmp-b-on").onclick = () => { CMP.conf = "ACTIVE"; pintarCmp(); bq("#cmp-b-si")?.focus(); };
  if (bq("#cmp-b-no")) bq("#cmp-b-no").onclick = () => { CMP.conf = null; pintarCmp(); };
  if (bq("#cmp-b-si")) bq("#cmp-b-si").onclick = async () => {
    if (CMP.enviando) return;
    const est = CMP.conf, its = itemsSel(est); if (!its.length) { CMP.conf = null; return pintarCmp(); }
    CMP.enviando = true; pintarCmp();
    const previa = new Map(S.sel); // aplicarEstado limpia la selección del tablero: se la devuelvo
    try { await aplicarEstado(est, its); }
    finally {
      for (const [k, v] of previa) if (!S.sel.has(k)) S.sel.set(k, v);
      pintarBarra();
      CMP.enviando = false; CMP.conf = null;
      for (const it of its) { const e = S.datos[cmpPer(CMP.dias[CMP.dias.length - 1])]?.campanas?.find((c) => c.id === it.id)?.estado; if (e === est) CMP.sel.delete(it.id); }
      pintarCmp();
    }
  };
  if (bq("#cmp-b-tablero")) bq("#cmp-b-tablero").onclick = () => {
    const its = selF.slice(); modalActual?.cerrar();
    if (!irAlDash()) return;
    S.ofSel = null; S.grupoClave = "todas"; ajustarIdx(); S.cuenta = ""; ls.set("dash_cuenta", ""); S.buscar = ""; const i = $("#f-buscar"); if (i) i.value = "";
    S.sel.clear();
    for (const f of its) { const c = campanaPorId(f.id) || f; S.sel.set("campana:" + f.id, { id: f.id, act: c.act || f.act, nivel: "campana", nombre: c.nombre || f.nombre, estado: c.estado || f.estado, camp: undefined, cj: undefined }); }
    S.soloSel = true;
    pintarTodo(); pintarSoloSel(); pintarBarra();
    const fuera = its.filter((f) => !campanaPorId(f.id)).length;
    toast(`${its.length} campaña${its.length === 1 ? "" : "s"} tildada${its.length === 1 ? "" : "s"} en el tablero.${fuera ? ` ${fuera} no gastó en el período que estás mirando: cambiá el período para verla.` : ""} Usá la barra de abajo.`, "ok", 6000);
  };
  $$("[data-cmp-dia]", raiz).forEach((b) => b.onclick = () => {
    const iso = b.dataset.cmpDia, s = new Set(CMP.dias);
    if (s.has(iso)) { if (s.size === 1) return; s.delete(iso); } else s.add(iso);
    CMP.pres = {}; // (08/11) cambian los días: el presupuesto se vuelve a pedir al abrir
    CMP.dias = [...s].sort(); cargarCmp();
  });
  $$("[data-cmp-crit]", raiz).forEach((b) => b.onclick = () => { CMP.crit = b.dataset.cmpCrit; ls.set("cmp_crit", CMP.crit); pintarCmp(); });
  $$("[data-cmp-met]", raiz).forEach((b) => b.onclick = () => { CMP.met = b.dataset.cmpMet; pintarCmp(); });
  $("#cmp-grupo", raiz).onchange = (e) => { CMP.grupo = e.target.value; pintarCmp(); };
  $("#cmp-cuenta", raiz).onchange = (e) => { CMP.cuenta = e.target.value; pintarCmp(); };
  $("#cmp-malas", raiz).onclick = () => { CMP.soloMalas = !CMP.soloMalas; pintarCmp(); };
  $$("[data-cmp-arch]", raiz).forEach((b) => b.onclick = () => { CMP.archivadas = b.dataset.cmpArch === "true"; pintarCmp(); });
  $("#cmp-umb", raiz).onchange = (e) => { const n = parseFloat(e.target.value); if (n > 0) { CMP.umbral = n; ls.set("cmp_umbral", String(n)); } pintarCmp(); };
  $("#cmp-act", raiz).onclick = () => cargarCmp(true);
  const abrir = (id) => { CMP.abierta = CMP.abierta === id ? null : id; pintarCmp(); $(`[data-cmp-tg="${CSS.escape(id)}"]`, raiz)?.focus({ preventScroll: true });
    // (08/11) presupuesto de cada día de esa campaña (una sola vez por campaña y días)
    if (CMP.abierta && !(CMP.pres ||= {})[id] && !DEMO) {
      api("pres_dias", { q: `&ids=${encodeURIComponent(id)}&dias=${CMP.dias.join(",")}` }).then((r) => { CMP.pres[id] = r.pres?.[id] ?? null; pintarCmp(); }).catch(() => { CMP.pres[id] = null; pintarCmp(); });
    } else if (CMP.abierta && DEMO && !CMP.pres[id]) { CMP.pres[id] = Object.fromEntries(CMP.dias.map((d, i) => [d, 80 + i * 24])); pintarCmp(); }
  };
  const tildar = (id) => { if (CMP.enviando) return; CMP.sel.has(id) ? CMP.sel.delete(id) : CMP.sel.add(id); CMP.conf = null; pintarCmp(); $(`[data-cmp-id="${CSS.escape(id)}"]`, raiz)?.focus({ preventScroll: true }); };
  $$("[data-cmp-tg]", raiz).forEach((b) => b.onclick = (e) => { e.stopPropagation(); abrir(b.dataset.cmpTg); });
  $$("[data-cmp-id]", raiz).forEach((tr) => {
    tr.onclick = (e) => { if (e.target.closest("button, a")) return; if (String(window.getSelection?.() || "").length > 2) return; tildar(tr.dataset.cmpId); };
    tr.onkeydown = (e) => {
      if (e.target !== tr) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tildar(tr.dataset.cmpId); }
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const ab = CMP.abierta === tr.dataset.cmpId; if (ab !== (e.key === "ArrowRight")) { e.preventDefault(); abrir(tr.dataset.cmpId); $(`[data-cmp-id="${CSS.escape(tr.dataset.cmpId)}"]`, raiz)?.focus({ preventScroll: true }); } }
    };
  });
  $$("[data-cmp-ver]", raiz).forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const f = todas.find((x) => x.id === b.dataset.cmpVer); if (!f) return;
    modalActual?.cerrar();
    if (!irAlDash()) return;
    S.ofSel = null; S.grupoClave = "todas"; ajustarIdx(); S.cuenta = f.act; ls.set("dash_cuenta", f.act);
    S.buscar = f.nombre; const i = $("#f-buscar"); if (i) i.value = f.nombre;
    pintarTodo();
  });
}
async function esperarDetalle(c) {
  cargarDetalle(c);
  const k = `${S.periodo}|${c.id}`;
  for (let i = 0; i < 200 && S.det.get(k)?.st === "cargando"; i++) await new Promise((ok) => setTimeout(ok, 120));
  return S.det.get(k);
}
async function prepararEvento(ev, its) {
  if (!irAlDash()) return { fallo: true };
  if (S.periodo !== "hoy") { S.periodo = "hoy"; S.sel.clear(); ajustarIdx(); pintarTodo(); }
  await cargar();   // siempre fresco: el aviso es más nuevo que lo que hubiera en pantalla
  if (!S.datos.hoy) return { fallo: true, msg: "No pude traer los datos de hoy." };
  // campañas
  const cid = (i) => i.n === "campana" ? i.id : i.c;
  const camps = new Map();
  for (const i of its) { const c = cid(i) && campanaPorId(cid(i)); if (c) camps.set(c.id, c); }
  // el grupo que las contiene (si son de grupos distintos, «Todas»)
  const gs = new Set([...camps.values()].map((c) => c.grupo));
  S.ofSel = null; S.grupoClave = gs.size === 1 ? [...gs][0] : "todas";
  ajustarIdx();
  if ([...camps.values()].some((c) => !prendido(c.estado)) && !S.verApagadas) {
    S.verApagadas = true;
    const t = $("#t-apagadas"); if (t) t.setAttribute("aria-checked", "true");
  }
  for (const c of camps.values()) { S.open.add("c:" + c.id); S.det.delete(`hoy|${c.id}`); }
  pintarTodo();
  await Promise.all([...camps.values()].map(esperarDetalle));
  // conjuntos y anuncios
  S.sel.clear();
  const faltan = [], claves = [];
  for (const i of its) {
    const c = camps.get(cid(i));
    if (!c) { faltan.push(i); continue; }
    if (i.n === "campana") { claves.push("campana:" + c.id); continue; }
    const cjs = S.det.get(`hoy|${c.id}`)?.data?.conjuntos || [];
    let sid = i.n === "conjunto" ? i.id : i.s;
    if (i.n === "anuncio" && !cjs.some((s) => s.id === sid)) sid = (cjs.find((s) => (s.anuncios || []).some((a) => a.id === i.id)) || {}).id;
    if (!sid || !cjs.some((s) => s.id === sid)) { faltan.push(i); continue; }
    S.open.add("s:" + sid);
    claves.push(i.n === "conjunto" ? "conjunto:" + sid : "anuncio:" + i.id);
  }
  for (const k of claves) { const it = buscarItem(k); if (it) S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj }); else faltan.push({ nom: k }); }
  if (!eventoAbierto) pintarTodo(); else { pintarCarrusel(); pintarTabla(); }
  return { claves: claves.filter((k) => S.sel.has(k)), faltan };
}
// (03/11, Lorenzo) «Ver todas juntas» de Jarvis: un pop-up con el último cambio de cada campaña seleccionada (antes vs
// después del surfeo) y, debajo, la barra con Presupuesto para cambiarlas todas de una. Tocar una abre su relojito completo.
async function abrirVariosReloj(ids) {
  const t0 = Date.now();
  while (document.querySelector(".av-pop-fondo, .ev-fondo") && Date.now() - t0 < 120000) await new Promise((r) => setTimeout(r, 600));
  const cs = ids.map(campanaPorId).filter(Boolean); if (!cs.length) return;
  cerrarHoras(); cerrarHist();
  const m = document.createElement("div"); m.id = "pop-hist"; m.className = "pop-hist-fondo";
  m.innerHTML = `<div class="pop-hist boceto" role="dialog" aria-modal="true" aria-label="Antes y después"><button type="button" class="ph-x" aria-label="Cerrar">✕</button><div class="ph-cuerpo"><div class="bh-cargando"><span class="cargador"></span>Cargando ${cs.length} campañas…</div></div></div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".ph-x")) cerrarHist(); });
  document.addEventListener("keydown", escHist);
  const datos = await Promise.all(cs.map(async (c) => {
    let d = CACHE_HIST.get(c.id);
    if (!d || Date.now() - d.t > 2 * 60e3) { try { const rr = await fetch(`https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/reportes?accion=surfeos_campana&id=${encodeURIComponent(c.id)}`, { headers: { "x-app-clave": clave() }, cache: "no-store" }); if (!rr.ok) throw 0; d = { t: Date.now(), r: await rr.json() }; CACHE_HIST.set(c.id, d); } catch { d = null; } }
    return { c, r: d?.r };
  }));
  if (!document.body.contains(m)) return;
  const roas = (x) => x && x.ventas ? NF2.format(x.roas) : "—";
  const tarjetas = datos.map(({ c, r }) => {
    const s = r ? listaSurfeos(c, r)[0] : null;
    if (!s) return `<button type="button" class="ph-varias" data-c="${esc(c.id)}"><b>${esc(c.nombre)}</b><span class="mut">${esc(c.cuenta || "")} · sin cambios recientes · hoy ROAS ${c.ventas ? NF2.format(c.roas) : "—"}</span></button>`;
    const A = metH((s.dias || [])[0]), N = metH(s.post), sube = s.a > s.de;
    const cls = s.tend === "mejoro" ? "mejoro" : s.tend === "empeoro" ? "empeoro" : "igual";
    return `<button type="button" class="ph-varias v-${cls}" data-c="${esc(c.id)}"><b>${esc(c.nombre)}</b><span class="mut">${esc(c.cuenta || "")} · ${sube ? "↑" : "↓"} ${NF2.format(s.de)} → ${NF2.format(s.a)} · ${haceTx(s.t)}</span>
      <span class="ph-ad">Antes ROAS <b>${roas(A)}</b> → después <b>${roas(N)}</b>${N ? ` · ${N.ventas} venta${N.ventas === 1 ? "" : "s"}` : ""} · <b>${TEND_TX[s.tend] ?? TEND_TX.pronto}</b></span></button>`;
  }).join("");
  $(".ph-cuerpo", m).innerHTML = `<div class="ph-tit">${cs.length} campañas seleccionadas</div><div class="mut" style="margin-bottom:10px">Antes y después del último cambio de cada una. Tocá una para ver su detalle. Cerrá este cartel y usá <b>Presupuesto</b> abajo para cambiarlas todas juntas.</div><div class="ph-varias-lista">${tarjetas}</div>`;
  $$("[data-c]", m).forEach((b) => b.onclick = () => { const c = campanaPorId(b.dataset.c); if (c) verHistorial(c, null); });
}
// (03/11, Lorenzo) Jarvis (Telegram) manda «Ver campaña»: #ev={"sec":"camp","id":"<campaña>"} → la campaña marcada en la
// tabla de hoy y el relojito abierto, para ver el antes y el después del surfeo sin buscarla.
async function abrirCampanaReloj(id) {
  const it = { n: "campana", id };
  await mostrarEnTabla(prepararEvento({ t: "surf", items: [it] }, [it]));
  const c = campanaPorId(id); if (!c) return;
  // si hay avisos del Workspace en pantalla (.av-pop-fondo), espera a que se cierren (hasta 2 min) y recién abre el relojito
  const t0 = Date.now();
  const abrir = () => { if (document.querySelector(".av-pop-fondo, .ev-fondo") && Date.now() - t0 < 120000) return setTimeout(abrir, 600); if (!$("#pop-hist")) verHistorial(c, null); };
  setTimeout(abrir, 500);
}
async function mostrarEnTabla(prep) {
  const r = await prep;
  if (!r || r.fallo) { if (r?.msg) toast(r.msg, "error"); return; }
  if (S.vista !== "dash") return;
  pintarTodo();
  if (r.faltan.length) {
    const ns = r.faltan.map((i) => `<b>${esc(i.nom || i.id)}</b>`).join(", ");
    toast(`No encontré ${ns} en la tabla de hoy. Puede ser de otra cuenta, estar borrado o no tener datos hoy.`, "error", 9000);
  }
  const trs = r.claves.map((k) => $(`tr.fila[data-k="${CSS.escape(k)}"]`)).filter(Boolean);
  if (!trs.length) return;
  trs[0].scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "center", inline: "nearest" });
  const sc = $("#tabla-scroll"); if (sc) sc.scrollLeft = 0;
  trs.forEach((tr) => { tr.classList.remove("destello"); void tr.offsetWidth; tr.classList.add("destello"); });
  setTimeout(() => trs.forEach((tr) => tr.classList.remove("destello")), 2600);
  trs[0].focus({ preventScroll: true });
}
// #ev=<json> en la dirección (lo arma el service worker al tocar el aviso)
function leerHashEv() {
  const h = location.hash || "";
  if (!h.startsWith("#ev=")) return null;
  try { history.replaceState(null, "", location.pathname + location.search); } catch {}
  const crudo = decodeURIComponent(h.slice(4));
  if (DEMO && /^demo:/.test(crudo)) return { demo: crudo.slice(5) };
  try { return JSON.parse(crudo); } catch { toast("El aviso llegó roto: no lo pude leer.", "error"); return null; }
}
async function recibirEvento(ev) {
  if (!ev) return;
  // (12/10) respuesta de Claude en Correcciones: abre la carpeta y el chat
  if (ev.sec === "creativos" && ev.cr) { if (!DEMO && !clave()) { ls.set("dash_ev_pend", JSON.stringify(ev)); return; } irASeccion("creativos", { ruta: { g: ev.cr.g, f: ev.cr.f, chat: ev.cr.chat } }); return; }
  if (ev.sec === "jarvis") return; // (07/11) sin Jarvis: el push solo abre el Dashboard // (06/11, Lorenzo) tocar el push abre el Dashboard, no el chat de Jarvis (el anillo queda rojo) // (03/11) push de Jarvis → su chat
  if (ev.sec === "pagos") { mostrarEventoPagos(ev); return; } // (30/10) el link a Facturación no necesita sesión
  if (ev.sec === "camps" && Array.isArray(ev.ids) && ev.ids.length) { if (!DEMO && !clave()) { ls.set("dash_ev_pend", JSON.stringify(ev)); return; } const its = ev.ids.map((id) => ({ n: "campana", id: String(id) })); mostrarEnTabla(prepararEvento({ t: "surf", items: its }, its)).then(() => abrirVariosReloj(ev.ids.map(String))); return; } // (03/11) Jarvis: «seleccioná todas juntas» → quedan marcadas para Modificar presupuesto + pop-up con el antes/después de cada una
  if (ev.sec === "camp" && ev.id) { if (!DEMO && !clave()) { ls.set("dash_ev_pend", JSON.stringify(ev)); return; } abrirCampanaReloj(String(ev.id)); return; } // (03/11) link «Ver campaña» de Jarvis
  if (ev.demo) { await cargarDemo(); ev = window.DemoAPI.ejemplo(ev.demo); }
  if (!DEMO && !clave()) { ls.set("dash_ev_pend", JSON.stringify(ev)); return; }
  mostrarEvento(ev);
}
function eventoPendiente() {
  const p = ls.get("dash_ev_pend"); if (!p) return;
  ls.del("dash_ev_pend");
  try { mostrarEvento(JSON.parse(p)); } catch {}
}

// ---------- secciones: slider (11/10) ----------
// PARA AGREGAR UNA SECCIÓN: sumá un objeto a esta lista y listo, el slider se arma solo.
//   id      → va en la dirección (#id) y en S.vista
//   nombre  → texto del botón
//   icono   → path de un SVG 24×24 (trazo a mano, sin relleno)
//   raiz    → selector que existe solo cuando la sección está montada (para no remontarla)
//   montar  → función que pinta la sección en #main (tiene que poner S.vista = id y llamar a pintarNav())
//   ya      → (opcional) qué hacer si se toca la sección estando adentro; si no está, sube arriba de todo
const SECCIONES = [
  { id: "dash", nombre: "Dashboard", raiz: "#carr", icono: "M4 20 C 9 19.6, 15 20.2, 20.5 19.8 M6.5 17 V11.5 M11.5 17 V6.5 M16.5 17 V9.5",
    montar: () => { try { history.replaceState(null, "", location.pathname + location.search); } catch {} montar(); window.scrollTo(0, 0); } },
  { id: "lanzamientos", nombre: "Lanzamientos", raiz: "#lz", icono: "M12 20.5 V14.5 M12 14.5 C 9.6 12.4, 9.2 8.6, 12 3.6 C 14.8 8.6, 14.4 12.4, 12 14.5 Z M9.6 12.6 L6.6 15.6 L9.4 16 M14.4 12.6 L17.4 15.6 L14.6 16 M11.9 8.6 L12.1 9.4",
    montar: () => montarLanzamientos(), ya: () => window.Lanzamientos?.refrescar() }, // (12/11, Lorenzo) solo lo que salió un día (testeos, aperturas, renos) y cómo viene
  { id: "gastos", nombre: "Gastos", raiz: "#gst", icono: "M12 3.2 V20.8 M16.4 6.6 C 15.2 5.4, 13.7 5, 12 5 C 9.6 5, 7.7 6.3, 7.7 8.4 C 7.7 13, 16.6 10.8, 16.6 15.6 C 16.6 17.8, 14.6 19, 12 19 C 10 19, 8.4 18.4, 7.2 17.2",
    montar: () => montarGastos() }, // (11/11, Lorenzo) gastos de la empresa por día: RunPod, APIMart, ElevenLabs, Gemini, AWS y suscripciones
  // (06/11, Lorenzo) Reportes ya no es una sección: lo muestra Jarvis cuando se le pide «resumen» (montarReportes queda por si vuelve)
  { id: "umbrales", nombre: "Umbrales", raiz: "#sec-umb", icono: "M4.5 15.5 C 4.6 10.8, 8 7.2, 12 7.1 C 16.1 7, 19.5 10.6, 19.5 15.4 M12 15.2 L15.4 10.6 M3.8 18.6 H20.2",
    montar: () => montarUmbrales() }, // (02/11) saldo de Whop, pagos rechazados y umbrales de cada cuenta (antes, al final del Dashboard)
  { id: "ranking", nombre: "Ranking", raiz: "#rk", icono: "M4.5 6 C 6 5.8, 7.4 5.9, 8.6 6 M4.5 12 C 6.5 11.8, 9 11.9, 11.6 12 M4.5 18 C 7.5 17.8, 11 17.9, 14.6 18 M15.5 8.5 L18.5 5.2 L21 8.4",
    montar: (o) => montarRanking(o), ya: (o) => { if (o.pedido != null) abrirPedido(o.pedido); } },
  { id: "cazador", nombre: "Cazador", raiz: "#caz", icono: "M12 4.2 C 16.5 4, 19.9 7.4, 19.8 12 C 19.7 16.6, 16.4 19.9, 12 19.8 C 7.5 19.7, 4.2 16.5, 4.2 12 C 4.3 7.6, 7.4 4.3, 12.6 4.3 M12 1.8 V7 M12 17 V22.2 M1.8 12 H7 M17 12 H22.2 M11.9 11.6 L12.1 12.4",
    montar: (o) => montarCazador(o), ya: (o) => { if (o.pedido != null) window.Cazador?.abrirPedido(o.pedido); } },
  // (03/11, Lorenzo) Workspace fuera del menú: «no lo usamos nunca». montarTaller sigue en el código por si vuelve.
  { id: "creativos", nombre: "Creativos", raiz: "#cr", icono: "M3.6 7 C 3.5 6, 4.1 5.3, 5 5.3 L9.3 5.2 L11.1 7.2 L19 7.1 C 20 7.1, 20.6 7.7, 20.5 8.6 L20.3 17.9 C 20.2 18.8, 19.6 19.3, 18.8 19.3 L5.1 19.1 C 4.2 19.1, 3.7 18.5, 3.7 17.7 Z M10.2 10.8 L14.6 13.2 L10.3 15.6 Z",
    montar: (o) => montarCreativos(o), ya: (o) => window.Creativos?.abrir(o.ruta || {}) }, // tocarla estando adentro = volver a todas las carpetas
  { id: "atc", nombre: "ATC", raiz: "#atc", icono: "M4.5 5.2 C 9.5 5, 14.5 5.1, 19.6 5 C 20.3 5, 20.6 5.4, 20.6 6 L20.5 14.2 C 20.5 14.9, 20.1 15.3, 19.4 15.3 L11 15.4 L6.6 19 L6.8 15.4 L4.6 15.4 C 3.9 15.4, 3.5 15, 3.5 14.3 L3.6 6.1 C 3.6 5.5, 3.9 5.2, 4.5 5.2 Z M7.8 9.4 H16.2 M7.8 12 H13",
    montar: () => montarAtc() }, // (27/10) atención al cliente: comentarios, privados, mails y reclamos

];
const seccionDe = (id) => SECCIONES.find((x) => x.id === (id === "taller" ? "workspace" : id)) || null; // #taller = nombre viejo

function armarSlider() {
  const n = $("#secciones"); if (!n || n.dataset.armado) return;
  n.dataset.armado = "1";
  n.innerHTML = `<button type="button" class="sec-flecha izq" data-mover="-1" aria-label="Ver secciones anteriores" tabindex="-1">${svgFlecha(18)}</button>
    <div class="sec-pista" id="sec-pista">${SECCIONES.map((s) => `<button type="button" class="seccion" data-sec="${esc(s.id)}" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${s.icono}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>${esc(s.nombre)}</button>`).join("")}</div>
    <button type="button" class="sec-flecha der" data-mover="1" aria-label="Ver más secciones" tabindex="-1">${svgFlecha(18)}</button>`;
  const p = $("#sec-pista", n);
  const bordes = () => {
    const max = p.scrollWidth - p.clientWidth;
    n.classList.toggle("hay-izq", p.scrollLeft > 4);
    n.classList.toggle("hay-der", p.scrollLeft < max - 4);
  };
  p.addEventListener("scroll", bordes, { passive: true });
  addEventListener("resize", bordes);
  $$("[data-mover]", n).forEach((b) => b.onclick = (e) => { e.stopPropagation(); p.scrollBy({ left: Number(b.dataset.mover) * p.clientWidth * 0.7, behavior: reducido() ? "auto" : "smooth" }); });
  requestAnimationFrame(bordes);
}
function pintarNav() {
  const n = $("#secciones"); if (!n) return;
  armarSlider();
  n.hidden = false;
  const sec = seccionDe(S.vista) ? S.vista : "dash";
  $$("[data-sec]", n).forEach((b) => b.setAttribute("aria-pressed", b.dataset.sec === sec));
  pintarTitulo(sec); pintarHola();
  const act = $(`[data-sec="${sec}"]`, n), p = $("#sec-pista", n);
  if (act && p) {
    const izq = act.offsetLeft - p.offsetLeft, der = izq + act.offsetWidth;
    if (izq < p.scrollLeft || der > p.scrollLeft + p.clientWidth) p.scrollTo({ left: Math.max(0, izq - 24), behavior: reducido() ? "auto" : "smooth" });
  }
}
function abrirInicial() {
  pintarHola(); // (07/11, Lorenzo) Jarvis se sacó: «no lo veo práctico». iniciarJarvis queda en el código sin llamarse.
  const h = location.hash.slice(1).split("/")[0]; // (12/10) #creativos/<oferta>/<fecha>
  const guardada = ls.get("dash_seccion");
  const s = seccionDe(h) || seccionDe(guardada) || SECCIONES[0];
  s.montar({}); pintarTitulo(s.id);
  if (URLP.get("malos") === "1") { try { history.replaceState(null, "", location.pathname); } catch {} setTimeout(seleccionarMalos, 300); }
}
function irASeccion(sec, opts = {}) {
  cerrarMenu();
  const s = seccionDe(sec) || SECCIONES[0];
  if (s.id === "dash" && S.vista === "reglas") { volverDeReglas(); return true; }
  if (reglasSucias()) { toast("Tenés cambios sin guardar en Reglas: guardalos o descartalos antes de cambiar de sección.", "error", 8000); return false; }
  RG.draft.clear(); RG.campoMal.clear();
  if (S.vista === s.id && $(s.raiz)) {
    if (s.ya) s.ya(opts); else window.scrollTo({ top: 0, behavior: reducido() ? "auto" : "smooth" });
    return true;
  }
  s.montar(opts); pintarTitulo(s.id);
  return true;
}

// ---------- Cazador (antes «Buscador de ofertas», 11/10): buscador.js se carga la primera vez ----------
let cazCarga = null;
function cargarCazador() {
  if (window.Cazador) return Promise.resolve();
  if (cazCarga) return cazCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="buscador.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "buscador.css?v=6";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "buscador.js?v=10";
    sc.onload = () => window.Cazador ? ok() : mal(new Error("El Cazador no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar el Cazador. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  cazCarga = Promise.all([css, js]).catch((e) => { cazCarga = null; throw e; });
  return cazCarga;
}
// (11/10) o.pedido: abre el paso a paso de ese pedido de testeo (desde el pop-up de un aviso de la fábrica)
async function montarCazador(o = {}) {
  cerrarMenu(); pararRanking();
  S.vista = "cazador"; ls.set("dash_seccion", "cazador");
  try { history.replaceState(null, "", location.pathname + location.search + "#cazador"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="caz" id="caz" aria-labelledby="caz-t"><h2 class="sr" id="caz-t">Cazador de ofertas</h2><p class="vacio"><span class="cargador"></span>Abriendo el Cazador…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarCazador(); }
  catch (e) {
    if (S.vista !== "cazador" || !$("#caz")) return;
    $("#caz").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir el Cazador.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="caz-reintentar">Reintentar</button></div></div>`;
    $("#caz-reintentar").onclick = () => montarCazador(o);
    return;
  }
  if (S.vista !== "cazador" || !$("#caz")) return;
  window.Cazador.montar($("#caz"), { login: (msg) => login(msg), pedido: o?.pedido ?? null });
}

// ---------- ATC (27/10): atc.js se carga la primera vez. Backend: Edge Function «atc» ----------
let atcCarga = null;
function cargarAtc() {
  if (window.Atc) return Promise.resolve();
  if (atcCarga) return atcCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="atc.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "atc.css?v=10";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "atc.js?v=9";
    sc.onload = () => window.Atc ? ok() : mal(new Error("Atención al cliente no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Atención al cliente. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  atcCarga = Promise.all([css, js]).catch((e) => { atcCarga = null; throw e; });
  return atcCarga;
}
async function montarAtc() {
  cerrarMenu(); pararRanking();
  S.vista = "atc"; ls.set("dash_seccion", "atc");
  try { history.replaceState(null, "", location.pathname + location.search + "#atc"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="atc-sec" id="atc" aria-labelledby="atc-t"><h2 class="sr" id="atc-t">Atención al cliente</h2><p class="vacio"><span class="cargador"></span>Abriendo Atención al cliente…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarAtc(); }
  catch (e) {
    if (S.vista !== "atc" || !$("#atc")) return;
    $("#atc").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir Atención al cliente.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="atc-reintentar">Reintentar</button></div></div>`;
    $("#atc-reintentar").onclick = () => montarAtc();
    return;
  }
  if (S.vista !== "atc" || !$("#atc")) return;
  window.Atc.montar($("#atc"), { login: (msg) => login(msg), toast });
}

// ---------- Gastos (11/11, Lorenzo): gastos de la empresa por día; gastos.js se carga la primera vez ----------
let gstCarga = null;
function cargarGastos() {
  if (window.Gastos) return Promise.resolve();
  if (gstCarga) return gstCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="gastos.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "gastos.css?v=6";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "gastos.js?v=6";
    sc.onload = () => window.Gastos ? ok() : mal(new Error("Gastos no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Gastos. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  gstCarga = Promise.all([css, js]).catch((e) => { gstCarga = null; throw e; });
  return gstCarga;
}
async function montarGastos() {
  cerrarMenu(); pararRanking();
  S.vista = "gastos"; ls.set("dash_seccion", "gastos");
  try { history.replaceState(null, "", location.pathname + location.search + "#gastos"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="gst-sec" id="gst" aria-label="Gastos de la empresa"><p class="vacio"><span class="cargador"></span>Abriendo Gastos…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarGastos(); }
  catch (e) {
    if (S.vista !== "gastos" || !$("#gst")) return;
    $("#gst").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir Gastos.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="gst-reintentar">Reintentar</button></div></div>`;
    $("#gst-reintentar").onclick = () => montarGastos();
    return;
  }
  if (S.vista !== "gastos" || !$("#gst")) return;
  window.Gastos.montar($("#gst"), { login: (msg) => login(msg), toast });
}

// ---------- Lanzamientos (12/11, Lorenzo): lo que salió un día y cómo viene; lanzamientos.js se carga la primera vez ----------
let lzCarga = null;
function cargarLanzamientos() {
  if (window.Lanzamientos) return Promise.resolve();
  if (lzCarga) return lzCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="lanzamientos.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "lanzamientos.css?v=7";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "lanzamientos.js?v=5";
    sc.onload = () => window.Lanzamientos ? ok() : mal(new Error("Lanzamientos no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Lanzamientos. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  lzCarga = Promise.all([css, js]).catch((e) => { lzCarga = null; throw e; });
  return lzCarga;
}
async function montarLanzamientos() {
  cerrarMenu(); pararRanking();
  S.vista = "lanzamientos"; ls.set("dash_seccion", "lanzamientos");
  try { history.replaceState(null, "", location.pathname + location.search + "#lanzamientos"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="lz-sec" id="lz" aria-label="Lanzamientos"><p class="vacio"><span class="cargador"></span>Abriendo Lanzamientos…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarLanzamientos(); }
  catch (e) {
    if (S.vista !== "lanzamientos" || !$("#lz")) return;
    $("#lz").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir Lanzamientos.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="lz-reintentar">Reintentar</button></div></div>`;
    $("#lz-reintentar").onclick = () => montarLanzamientos();
    return;
  }
  if (S.vista !== "lanzamientos" || !$("#lz")) return;
  window.Lanzamientos.montar($("#lz"), { login: (msg) => login(msg) });
}

// ---------- Umbrales (02/11, Lorenzo): sección propia con el saldo de Whop grande, pagos rechazados y la barra de cada cuenta ----------
function montarUmbrales() {
  cerrarMenu(); pararRanking();
  S.vista = "umbrales"; ls.set("dash_seccion", "umbrales");
  try { history.replaceState(null, "", location.pathname + location.search + "#umbrales"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<div class="umb-pagina"><div class="whop-barra" id="whop-barra" role="status" aria-live="polite"></div><section class="seccion-umb umb-full" id="sec-umb" aria-labelledby="t-umb"></section></div>`;
  pintarBarra(); window.scrollTo(0, 0);
  pintarUmbrales(); pintarWhop(); cargarUmbrales();
}

// ---------- Jarvis (03/11, Lorenzo): botón + chat. jarvis.js se carga al entrar. Backend: «asistente» (avisos) y «asistente-wa» (chat) ----------
let jvCarga = null;
function cargarJarvis() {
  if (window.Jarvis) return Promise.resolve();
  if (jvCarga) return jvCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="jarvis.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "jarvis.css?v=15";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "jarvis.js?v=19";
    sc.onload = () => window.Jarvis ? ok() : mal(new Error("Jarvis no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Jarvis. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  jvCarga = Promise.all([css, js]).catch((e) => { jvCarga = null; throw e; });
  return jvCarga;
}
// Los números de hoy y ayer salen del mismo «dash» que la tabla (y quedan guardados para cuando abras el Dashboard)
async function dashPara(per) {
  const d = S.datos[per];
  if (d && Date.now() - new Date(d.generado || 0) < 5 * 60000) return d;
  const n = await api("dash", { q: `&periodo=${per}` }); S.datos[per] = n; return n;
}
// Campaña de hoy por id (para que Jarvis sepa cuenta y presupuesto actual antes de cambiarlo)
async function campanaJarvis(id) {
  const d = await dashPara("hoy");
  return (d?.campanas || []).find((c) => String(c.id) === String(id)) || null;
}
// (03/11, Lorenzo) «Ver campaña» desde Jarvis: al Dashboard, la campaña seleccionada y resaltada, sin pop-up. Si Meta todavía
// devuelve el presupuesto viejo (cupo / caché), queda el que Jarvis acaba de poner.
async function seleccionarCampanaJarvis(id, pres) {
  const it = { n: "campana", id: String(id) };
  await mostrarEnTabla(prepararEvento({ t: "surf", items: [it] }, [it]).then((r) => {
    const c = pres != null ? campanaPorId(String(id)) : null;
    if (c && c.tipo_presupuesto !== "ABO" && Math.abs((c.presupuesto || 0) - pres) > 0.5) c.presupuesto = pres;
    return r;
  }));
}
// (04/11, Lorenzo) Jarvis «seleccioname las que vienen mal…»: va al tablero y tilda UNA POR UNA, deslizando hasta cada fila.
// p = { nivel: campana|conjunto|anuncio, periodo, ids?, roas_max?, roas_min?, gasto_min?, texto?, cascada? }. Usa el mismo criterio
// que «Lo que viene mal» (ROAS < 1,3 con gasto ≥ US$ 10) si no le dicen otro. No cambia nada en Meta: solo marca filas.
async function seleccionarJarvis(p = {}) {
  if (!irAlDash()) return { error: "no pude abrir el tablero" };
  const per = periodoValido(p.periodo) ? p.periodo : S.periodo;
  if (S.periodo !== per) { S.periodo = per; pintarTodo(); }
  if (!S.datos[per]) await cargar();
  const d = S.datos[per]; if (!d) return { error: "no pude traer los datos" };
  if (S.buscar || S.cuenta) quitarFiltros();
  const nivel = ["campana", "conjunto", "anuncio"].includes(p.nivel) ? p.nivel : "campana";
  const ids = (p.ids || []).map(String);
  const roasMax = p.roas_max ?? (ids.length || p.roas_min != null ? null : MALOS.roas);
  const gMin = p.gasto_min ?? MALOS.gastoMin, txt = String(p.texto || "").toLowerCase();
  const cumple = (x) => prendido(x.estado) && (x.gasto || 0) >= gMin && (roasMax == null || (x.roas ?? 0) < roasMax) && (p.roas_min == null || (x.roas ?? 0) >= p.roas_min);
  const conTexto = (c) => !txt || String(c.nombre).toLowerCase().includes(txt);
  const cascada = p.cascada !== false;
  let cs = (d.campanas || []).filter((c) => (ids.length ? ids.includes(String(c.id)) : conTexto(c) && (nivel === "campana" || cascada ? cumple(c) : prendido(c.estado))));
  S.ofSel = null; S.grupoClave = "todas"; ajustarIdx(); S.sel.clear(); S.soloSel = false; pintarSoloSel();
  let claves = [];
  if (nivel === "campana") claves = cs.map((c) => "campana:" + c.id);
  else {
    for (const c of cs) S.open.add("c:" + c.id);
    pintarTodo();
    await Promise.all(cs.map(esperarDetalle));
    for (const c of cs) for (const s of detDe(c)) {
      if (cascada || nivel === "conjunto" ? !cumple(s) : !prendido(s.estado)) continue;
      if (nivel === "conjunto") claves.push("conjunto:" + s.id);
      else { const as = (s.anuncios || []).filter(cumple); if (as.length) { S.open.add("s:" + s.id); claves.push(...as.map((a) => "anuncio:" + a.id)); } }
    }
  }
  pintarTodo(); pintarBarra();
  if (!claves.length) { toast(`No encontré ${nivel === "campana" ? "campañas" : nivel === "conjunto" ? "conjuntos" : "anuncios"} que cumplan eso.`, "ok", 5000); return { n: 0 }; }
  // una por una: desliza hasta la fila, la tilda y la hace brillar (rápido si son muchas)
  const espera = Math.max(70, Math.min(320, 3600 / claves.length));
  for (const k of claves) {
    const it = buscarItem(k); if (!it) continue;
    S.sel.set(k, { id: it.id, act: it.act, nivel: it.nivel, nombre: it.nombre, estado: it.estado, camp: it.camp, cj: it.cj });
    const tr = $(`tr.fila[data-k="${CSS.escape(k)}"]`);
    if (tr) {
      tr.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "center", inline: "nearest" });
      tr.classList.add("sel"); tr.setAttribute("aria-selected", "true");
      tr.classList.remove("destello"); void tr.offsetWidth; tr.classList.add("destello");
    }
    pintarSoloSel(); pintarBarra();
    await new Promise((ok) => setTimeout(ok, espera));
  }
  const n = S.sel.size, nom = nivel === "campana" ? "campaña" : nivel === "conjunto" ? "conjunto" : "anuncio";
  toast(`Jarvis marcó ${n} ${nom}${n === 1 ? "" : nom === "campaña" ? "s" : "s"}. «solo seleccionadas» los muestra juntos.`, "ok", 6000);
  return { n };
}
// (03/11, Lorenzo) Jarvis ya no es una sección: es el botón redondo de abajo a la derecha con el chat. Arranca al entrar.
async function iniciarJarvis() {
  if (window.Jarvis?.__listo) return;
  try { await cargarJarvis(); } catch { return; }
  if (window.Jarvis.__listo) return; window.Jarvis.__listo = true;
  window.Jarvis.iniciar({
    toast, demo: DEMO, clave,
    usuario: () => usuarioActual()?.id || "", nombre: () => usuarioActual()?.nombre || "",
    campana: campanaJarvis,
    presupuesto: presupuestoReportes,
    verCampana: (id) => abrirCampanaReloj(String(id)),
    verCampanas: (ids) => { const its = ids.map((id) => ({ n: "campana", id: String(id) })); mostrarEnTabla(prepararEvento({ t: "surf", items: its }, its)).then(() => abrirVariosReloj(ids.map(String))); },
    seccion: (sec) => irASeccion(sec),
    seleccionar: seleccionarCampanaJarvis, seleccionarVarias: seleccionarJarvis,
    // (06/11) para el reporte dentro del chat (antes sección Reportes)
    abrirModal,
    estado: async (items, estado) => { const r = await api("estado", { body: { estado, items }, escritura: true }); return r.resultados || []; },
    configReporte: async () => { try { await cargarReportes(); window.Reportes.config(ctxReportes()); } catch (e) { toast(esc(e.message), "error"); } },
  });
}

// ---------- Reportes (02/11, Lorenzo): reportes.js se carga la primera vez. Backend: Edge Function «reportes» ----------
// Las acciones que tocan Meta (presupuesto, apagar, sacar mínimo) pasan por app-movil, como el resto del Dashboard, siempre con confirmación.
let rpCarga = null;
function cargarReportes() {
  if (window.Reportes) return Promise.resolve();
  if (rpCarga) return rpCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="reportes.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "reportes.css?v=10";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "reportes.js?v=11";
    sc.onload = () => window.Reportes ? ok() : mal(new Error("Reportes no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Reportes. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  rpCarga = Promise.all([css, js]).catch((e) => { rpCarga = null; throw e; });
  return rpCarga;
}
// Cambia el presupuesto de UNA campaña y devuelve si Meta lo aplicó (Reportes lo usa para marcar el techo solo si salió bien).
async function presupuestoReportes(it) {
  const r = await api("presupuesto", { body: { items: [{ id: it.id, act: it.act, nivel: "campana", nombre: it.nombre, monto: it.monto }] }, escritura: true });
  const x = (r.resultados || [])[0] || {}, simulado = !!(r.dry || (x.cambios || []).some((c) => c.simulado));
  if (x.ok && !simulado) { actualizarPresLocal(x); marcarUltimo({ id: it.id, nivel: "campana", nombre: it.nombre }, { tipo: "budget", que: "presupuesto", antes: x.antes, despues: x.despues }); refrescarUltimosLuego(); }
  return { ok: !!x.ok, simulado, error: x.ok ? null : errorClaro(x.error), antes: x.antes, despues: x.despues };
}
async function montarReportes() {
  cerrarMenu(); pararRanking();
  S.vista = "reportes"; ls.set("dash_seccion", "reportes");
  try { history.replaceState(null, "", location.pathname + location.search + "#reportes"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="rp-sec" id="rp" aria-labelledby="rp-t"><h2 class="sr" id="rp-t">Reportes</h2><p class="vacio"><span class="cargador"></span>Abriendo Reportes…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarReportes(); }
  catch (e) {
    if (S.vista !== "reportes" || !$("#rp")) return;
    $("#rp").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir Reportes.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="rp-reintentar">Reintentar</button></div></div>`;
    $("#rp-reintentar").onclick = () => montarReportes();
    return;
  }
  if (S.vista !== "reportes" || !$("#rp")) return;
  window.Reportes.montar($("#rp"), ctxReportes());
}
function ctxReportes() {
  return {
    login: (msg) => login(msg), toast, abrirModal, demo: DEMO, prueba: dryOn(),
    usuario: () => usuarioActual()?.id || "",
    presupuesto: presupuestoReportes,
    estado: async (items, estado) => { const r = await api("estado", { body: { estado, items }, escritura: true }); return r.resultados || []; },
    quitarMinimo: async (items) => { const r = await api("quitar_minimo", { body: { items }, escritura: true }); return r.resultados || r; },
    recargarTechos: () => cargarTechos(true),
  };
}

const TECHOS = new Map(); let techosT = 0;
const DI = { pres: {}, ok: false, cfg: { b_tendencia: 0.25, b_roas_ok: 2, gasto_min: 40 } }; // (02/11) último cambio de presupuesto de cada campaña y si el ROAS mejoró/empeoró desde ahí
async function cargarTechos(forzar = false) {
  if (DEMO || !clave() || (!forzar && Date.now() - techosT < 3 * 60e3)) return;
  techosT = Date.now();
  try {
    const r = await fetch("https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/reportes?accion=dash_info", { headers: { "x-app-clave": clave() }, cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json(); TECHOS.clear(); for (const t of j.techos || []) TECHOS.set(String(t.campana_id), t);
    DI.pres = j.pres || {}; DI.cfg = j.cfg || DI.cfg; DI.ok = true;
    if (S.vista === "dash" && $("#carr")) pintarTabla();
  } catch { /* sin estos datos no se frena nada */ }
}
// flechita al lado del ROAS: ↑ verde si mejoró desde el último cambio de presupuesto, ↓ roja si empeoró
function flechaRoas(x) {
  const p = DI.pres?.[String(x.id)]; if (!p) return "";
  const t = `${p.a > p.de ? "Surfeo" : "Tirón de oreja"} ${haceTx(p.t)} (${montoTx(p.de)} → ${montoTx(p.a)}): ROAS ${p.base != null ? NF2.format(p.base) : "—"} al cambiar → ${p.despues != null ? NF2.format(p.despues) : "—"} desde el cambio`;
  const F = { mejoro: ["sube", "↑", "Mejoró"], empeoro: ["baja", "↓", "Empeoró"], estable: ["parejo", "=", "Parejo"], pronto: ["pronto", "·", "Todavía es pronto"] }[p.tend] ?? ["pronto", "·", "Todavía es pronto"];
  return `<span class="flecha-roas ${F[0]}" title="${esc(F[2] + " · " + t)}">${F[1]}</span>`;
}
const tagTecho = (x) => { const t = TECHOS.get(String(x.id)); return t ? `<span class="techo-tag" title="Techo marcado${t.quien ? " por " + esc(t.quien) : ""}: no subir arriba de ${esc(montoTx(Number(t.monto)))}${t.motivo ? " · " + esc(t.motivo) : ""}">Techo ${esc(montoTx(Number(t.monto)))}</span>` : ""; };
function avisoTecho(its, modo) {
  if (modo === "bajar") return "";
  const xs = its.filter((i) => i.nivel === "campana" && TECHOS.has(String(i.id)));
  if (!xs.length) return "";
  return `<p class="techo-aviso" role="alert">${xs.map((i) => `<b>${esc(i.nombre)}</b> tiene techo en ${esc(montoTx(Number(TECHOS.get(String(i.id)).monto)))}`).join(" · ")}. Ya se probó subirla y no rindió: ¿seguro?</p>`;
}
const casillaTecho = (id) => `<label class="techo-casilla"><input type="checkbox" id="${id}"> <span>Marcar <b>techo</b> en el monto nuevo <small class="mut">(no se propone subirla por 7 días)</small></span></label>`;
async function marcarTechos(oks) { // oks: resultados de app-movil «presupuesto» que salieron bien
  for (const x of oks) { if (x.nivel && x.nivel !== "campana") continue;
    try { await fetch("https://tppcpnfzcxxusdhrlmdx.supabase.co/functions/v1/reportes?accion=techo", { method: "POST", headers: { "x-app-clave": clave(), "content-type": "application/json" }, body: JSON.stringify({ id: x.id, nombre: x.nombre, monto: x.despues, motivo: `bajado ${montoTx(x.antes)} → ${montoTx(x.despues)}` }) }); } catch { /* sigue */ } }
  cargarTechos(true);
}

// ---------- Creativos (12/10): creativos.js se carga la primera vez. Backend: app-movil/creativos.ts ----------
let crCarga = null;
function cargarCreativos() {
  if (window.Creativos) return Promise.resolve();
  if (crCarga) return crCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="creativos.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "creativos.css?v=9";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "creativos.js?v=9";
    sc.onload = () => window.Creativos ? ok() : mal(new Error("Creativos no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar Creativos. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  crCarga = Promise.all([css, js]).catch((e) => { crCarga = null; throw e; });
  return crCarga;
}
async function montarCreativos(o = {}) {
  cerrarMenu(); pararRanking();
  S.vista = "creativos"; ls.set("dash_seccion", "creativos");
  if (!location.hash.startsWith("#creativos")) { try { history.replaceState(null, "", location.pathname + location.search + "#creativos"); } catch {} }
  pintarNav();
  $("#main").innerHTML = `<section class="cr" id="cr" aria-labelledby="cr-t"><h2 class="sr" id="cr-t">Creativos</h2><p class="vacio"><span class="cargador"></span>Abriendo Creativos…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarCreativos(); }
  catch (e) {
    if (S.vista !== "creativos" || !$("#cr")) return;
    $("#cr").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir Creativos.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="cr-reintentar">Reintentar</button></div></div>`;
    $("#cr-reintentar").onclick = () => montarCreativos(o);
    return;
  }
  if (S.vista !== "creativos" || !$("#cr")) return;
  window.Creativos.montar($("#cr"), { login: (msg) => login(msg), toast, abrirModal, ruta: o?.ruta ?? null });
}

// ---------- Taller (22/10): taller.js se carga la primera vez. Lo alimenta Segundo-cerebro-business/scripts/taller.py ----------
let tlCarga = null;
function cargarTaller() {
  if (window.Taller) return Promise.resolve();
  if (tlCarga) return tlCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="taller.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "taller.css?v=6";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "taller.js?v=7";
    sc.onload = () => window.Taller ? ok() : mal(new Error("El Taller no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar el Taller. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  tlCarga = Promise.all([css, js]).catch((e) => { tlCarga = null; throw e; });
  return tlCarga;
}
async function montarTaller() {
  cerrarMenu(); pararRanking();
  S.vista = "workspace"; ls.set("dash_seccion", "workspace");
  if (!/^#(workspace|taller)\//.test(location.hash)) { try { history.replaceState(null, "", location.pathname + location.search + "#workspace"); } catch {} } // #workspace/<id> abre ese creativo
  pintarNav();
  $("#main").innerHTML = `<section class="tl-sec" id="tl" aria-labelledby="tl-t"><h2 class="sr" id="tl-t">Workspace</h2><p class="vacio"><span class="cargador"></span>Abriendo el Workspace…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarTaller(); }
  catch (e) {
    if (S.vista !== "workspace" || !$("#tl")) return;
    $("#tl").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir el Workspace.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="tl-reintentar">Reintentar</button></div></div>`;
    $("#tl-reintentar").onclick = () => montarTaller();
    return;
  }
  if (S.vista !== "workspace" || !$("#tl")) return;
  window.Taller.montar($("#tl"), { login: (msg) => login(msg), toast, yo: usuarioActual()?.id || "lorenzo", appApi: (accion, o) => api(accion, o) });
}

// ---------- Workspace (12/10): workspace.js se carga la primera vez. Spec: Segundo-cerebro-business/OUTPUTS/2026-10-12-workspace-spec.md ----------
let wsCarga = null;
function cargarWorkspace() {
  if (window.Workspace) return Promise.resolve();
  if (wsCarga) return wsCarga;
  const css = new Promise((ok) => {
    if ($('link[href^="workspace.css"]')) return ok();
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "workspace.css?v=2";
    l.onload = l.onerror = () => ok(); document.head.appendChild(l);
  });
  const js = new Promise((ok, mal) => {
    const sc = document.createElement("script"); sc.src = "workspace.js?v=2";
    sc.onload = () => window.Workspace ? ok() : mal(new Error("El Workspace no arrancó"));
    sc.onerror = () => { sc.remove(); mal(new Error("No se pudo bajar el Workspace. ¿Hay conexión?")); };
    document.head.appendChild(sc);
  });
  wsCarga = Promise.all([css, js]).catch((e) => { wsCarga = null; throw e; });
  return wsCarga;
}
async function montarWorkspace() {
  cerrarMenu(); pararRanking();
  S.vista = "workspace"; ls.set("dash_seccion", "workspace");
  try { history.replaceState(null, "", location.pathname + location.search + "#workspace"); } catch {}
  pintarNav();
  $("#main").innerHTML = `<section class="ws" id="ws" aria-labelledby="ws-t"><h2 class="sr" id="ws-t">Workspace</h2><p class="vacio"><span class="cargador"></span>Abriendo el Workspace…</p></section>`;
  pintarBarra();
  window.scrollTo(0, 0);
  try { await cargarWorkspace(); }
  catch (e) {
    if (S.vista !== "workspace" || !$("#ws")) return;
    $("#ws").innerHTML = `<div class="err-box" role="alert"><b>No se pudo abrir el Workspace.</b> ${esc(e.message)}<div><button type="button" class="btn chico" id="ws-reintentar">Reintentar</button></div></div>`;
    $("#ws-reintentar").onclick = () => montarWorkspace();
    return;
  }
  if (S.vista !== "workspace" || !$("#ws")) return;
  window.Workspace.montar($("#ws"), { login: (msg) => login(msg) });
}

// ---------- Ranking ----------
const RK = {
  periodo: periodoValido(ls.get("rk_periodo")) ? ls.get("rk_periodo") : "3d",
  datos: {}, cargando: false, error: null,
  sel: new Map(),              // `${grupo}|${post}` -> { g: {clave, etiqueta, bandera}, a }
  fab: null, fabErr: null, fabCargando: false, timer: null,
  panel: ls.get("rk_panel", "0") === "1", abiertos: new Set(), foco: null,
};
const ETAPAS_FAB = [["winners", "Winners"], ["guiones", "Guiones"], ["iteraciones", "Iteraciones"], ["renovaciones", "Renovaciones"], ["drive", "Drive"], ["lista", "Lista"], ["lanzada", "En Meta"]];
const ETAPA_TX = { inicio: "Arrancó", winners: "Winners", guiones: "Guiones", iteraciones: "Iteraciones", renovaciones: "Renovaciones", drive: "Drive", lista: "Lista para revisar", lanzando: "Lanzando", lanzada: "Lanzada", chequeo_10min: "Chequeo de los 10 min", error: "Error" };
const ESTADO_FAB = { pendiente: ["en cola", "gris"], trabajando: ["trabajando", "amarillo"], listo_revisar: ["listo para revisar", "verde-fuerte"], lanzar: ["lanzando", "acento"], lanzando: ["lanzando", "acento"], lanzado: ["lanzado", "verde"], error: ["error", "rojo"], cancelado: ["cancelado", "gris"] };
const MEZCLAS = [["70/30", "70/30 · lo de siempre", "70 % pegado a lo que ya funciona (mismo formato, hook parecido) y 30 % de prueba con hooks y ángulos nuevos."],
  ["90/10", "90/10 · conservador", "Casi todo pegado al winner. Menos riesgo, pero menos chance de encontrar algo nuevo."],
  ["50/50", "50/50 · arriesgado", "Mitad pegado al winner, mitad prueba. Más chance de otro winner, más gasto en lo que no anda."]];
const DESTINOS = [["original", "En la CBO madre del winner", "Conjunto nuevo «fecha Iteraciones y Renos» dentro de la CBO madre de donde salió el winner. Aunque lo elijas de una CostCap, BidCap o aislada, sale en la madre de donde se escaló, nunca adentro de la CostCap. Lo de siempre."],
  ["cbo_propia", "En una CBO propia", "Una campaña CBO nueva solo para esta tanda, separada de la original."]];
const destinoTx = (d) => d === "cbo_propia" ? "en una CBO propia" : "en la CBO madre del winner (conjunto nuevo)";
const PATH_FLECHA = "M9.5 5.5 C 12 8, 14 10.5, 15.5 12.2 C 13.6 14, 11.6 16.4, 9.2 18.6";
const svgFlecha = (s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true"><path d="${PATH_FLECHA}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SVG_PLAY = `<svg viewBox="0 0 48 48" aria-hidden="true"><path class="pl-c" d="M24 4 C 36 4, 44 12, 44 24 C 44 36, 36 44, 24 44 C 12 44, 4 36, 4 24 C 4 13, 12 4, 26 5"/><path class="pl-t" d="M19 15 C 19 21, 19 27, 19.5 33 C 25 30, 30 27, 34 24 C 29 21, 24 18, 19 15 Z"/></svg>`;
const SVG_TILDE_C = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 17 C 10 19, 12 21, 14 23.5 C 17 18, 21 13, 25 9"/></svg>`;
const SVG_CHISPA = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M11 3 C 11.6 8, 13 9.6, 18.5 10.5 C 13 11.4, 11.6 13, 11 19 C 10.4 13, 9 11.4, 3.5 10.5 C 9 9.6, 10.4 8, 11 3 Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M19 3 V7 M17 5 H21 M19.5 16.5 V20.5 M17.5 18.5 H21.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const SVG_COMPU_ON = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 C 24 3, 29 9, 29 16 C 29 24, 23 29, 16 29 C 8 29, 3 23, 3 16 C 3 9, 9 3, 17 3.5"/><path d="M9.5 16.5 C 11.5 18.5, 13 20, 14.5 22 C 17.5 17, 20 13.5, 23 10"/></svg>`;
const SVG_COMPU_OFF = `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 8 C 13 7.6, 19 7.7, 26 8 C 26.3 13, 26.2 17, 26 21 C 19 21.3, 13 21.2, 6 21 C 5.8 16, 5.8 12, 6 8 Z"/><path d="M3 25 C 12 24.5, 20 24.5, 29 25"/><path d="M12.5 11.5 H17 L12.5 17 H17.5"/></svg>`;
function svgTend(t) {
  if (!t) return "";
  const d = t === "sube" ? "M3 13 L12.5 3.5 M6 3.4 C 8.5 3.4, 10.5 3.3, 12.6 3.3 C 12.7 5.5, 12.7 7.6, 12.6 10" : t === "baja" ? "M3 3 L12.5 12.5 M6 12.6 C 8.5 12.6, 10.5 12.7, 12.6 12.7 C 12.7 10.5, 12.7 8.4, 12.6 6" : "M2 8 C 6 7.8, 9 7.9, 13 8 M9.5 4.5 L13 8 L9.5 11.5";
  const tx = t === "sube" ? "subiendo" : t === "baja" ? "bajando" : "parejo";
  return `<span class="tend tend-${esc(t)}" role="img" aria-label="ROAS de los últimos 3 días: ${tx}" title="ROAS de los últimos 3 días: ${tx}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg></span>`;
}
function hace(iso) {
  const t = new Date(iso).getTime(); if (!isFinite(t)) return "—";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "recién";
  const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24); return `hace ${d} día${d === 1 ? "" : "s"}`;
}
const pl = (n, s, p) => `${n} ${n === 1 ? s : (p || s + "s")}`;
const claveAd = (g, a) => `${g.clave}|${a.post || a.ad_id}`;
const gruposRk = () => (RK.datos[RK.periodo]?.grupos || []).filter((g) => g.clave !== "todas");
const compuOn = () => !!RK.fab?.compu?.prendida;
function buscarRk(k) {
  for (const g of gruposRk()) for (const a of g.anuncios || []) if (claveAd(g, a) === k) return { g: { clave: g.clave, etiqueta: g.etiqueta || g.oferta || g.clave, bandera: g.bandera || "" }, a };
  return RK.sel.get(k) || null;
}
// (11/10) también desmonta el Cazador: todo cambio de sección pasa por acá.
function pararRanking() { const pf = $("#pie-flotante"); if (pf) pf.hidden = true; clearInterval(RK.timer); RK.timer = null; window.Cazador?.desmontar(); window.Workspace?.desmontar(); window.Creativos?.desmontar(); window.Taller?.desmontar(); }

function montarRanking({ pedido = null } = {}) {
  cerrarMenu(); pararRanking();
  S.vista = "ranking"; ls.set("dash_seccion", "ranking");
  try { history.replaceState(null, "", location.pathname + location.search + "#ranking"); } catch {}
  if (pedido != null) { RK.panel = true; RK.abiertos.add(String(pedido)); RK.foco = String(pedido); }
  $("#main").innerHTML = `
    <section class="rk" id="rk" aria-labelledby="rk-t">
      <h2 class="sr" id="rk-t">Ranking de creativos</h2>
      <div class="rk-estado">
        <div id="rk-compu" class="compu" role="status"></div>
        <div class="hora" id="rk-hora"></div>
      </div>
      <div class="controles rk-controles">
        <div class="periodos rk-per" role="group" aria-label="Período">${botonesPer("data-rkper", RK.periodo)}</div>
        <div class="sel-grupo-caja boceto rk-salto"><label class="sr" for="rk-salto">Ir a una oferta</label><select id="rk-salto" class="sel-grupo"></select><span class="sel-flecha" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M5.5 9.5 C 8 12, 10.5 14, 12.2 15.5 C 14 13.6, 16.4 11.6, 18.6 9.2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
      </div>
      <div id="rk-pedidos"></div>
      <div id="rk-ofertas"></div>
    </section>`;
  $$("[data-rkper]").forEach((b) => b.onclick = () => cambiarPeriodoRk(b.dataset.rkper));
  $("#rk-salto").onchange = (e) => { const s = $(`#rk-g-${e.target.value}`); if (s) { s.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "start" }); const h = $("h3", s); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } } };
  const of = $("#rk-ofertas");
  of.addEventListener("click", clickOfertas);
  of.addEventListener("scroll", (e) => { if (e.target.classList?.contains("rk-slider")) flechasSlider(e.target); }, true);
  $("#rk-pedidos").addEventListener("click", clickPedidos);
  pintarNav(); pintarRanking(); pintarCompu(); pintarPedidos(); pintarBarra();
  window.scrollTo(0, 0);
  if (!RK.datos[RK.periodo]) cargarRanking();
  cargarFabrica();
  RK.timer = setInterval(() => { if (!document.hidden && S.vista === "ranking") cargarFabrica(); }, 60000);
  // (10/10) mientras algo se está publicando: cada 15 s y un reloj que corre cada segundo
  clearInterval(RK.timerSub); RK.timerSub = setInterval(() => {
    if (document.hidden || S.vista !== "ranking") return;
    const enMeta = (RK.fab?.pedidos || []).some((p) => ["lanzar", "lanzando"].includes(p.estado) || (p.estado === "lanzado" && !chequeoDe(p)));
    if (enMeta && Date.now() - (RK.subT || 0) > 15000) { RK.subT = Date.now(); cargarFabrica(); }
    $$("[data-reloj]").forEach((el) => { el.textContent = relojTx(+el.dataset.reloj); });
  }, 1000);
}
async function cambiarPeriodoRk(p) {
  if (p === "rango") { const r = await elegirRango(RK.periodo); if (!r) return; p = r; }
  if (p === RK.periodo) return;
  RK.periodo = p; ls.set("rk_periodo", p);
  pintarRanking();
  if (!RK.datos[p]) cargarRanking();
}
async function cargarRanking(forzar = false) {
  const per = RK.periodo;
  RK.cargando = true; RK.error = null; pintarRkHora();
  if (!RK.datos[per]) pintarOfertas();
  try { RK.datos[per] = await api("ranking", { q: `&periodo=${per}${forzar ? "&forzar=1" : ""}` }); }
  catch (e) {
    if (e.code === 401) { ls.del("dash_clave"); return login("Clave incorrecta"); }
    RK.error = e.message;
    if (S.vista === "ranking") toast(`No se pudo traer el ranking: ${esc(e.message)}`, "error");
  }
  RK.cargando = false;
  if (per !== RK.periodo || S.vista !== "ranking") return;
  pintarRanking();
}
async function cargarFabrica() {
  if (RK.fabCargando) return RK.fab;
  RK.fabCargando = true;
  try { RK.fab = await api("fabrica_estado"); RK.fabErr = null; }
  catch (e) {
    if (e.code === 401) { RK.fabCargando = false; ls.del("dash_clave"); login("Clave incorrecta"); return null; }
    RK.fabErr = e.message;
  }
  RK.fabCargando = false;
  if (S.vista === "ranking") { pintarCompu(); pintarPedidos(); pintarBarra(); }
  avisarChequeos();
  return RK.fab;
}
function pintarRanking() {
  const rp = $(".rk-per"); if (rp) { rp.innerHTML = botonesPer("data-rkper", RK.periodo); $$("[data-rkper]", rp).forEach((b) => b.onclick = () => cambiarPeriodoRk(b.dataset.rkper)); }
  pintarRkHora();
  const sg = $("#rk-salto");
  if (sg) {
    const gs = gruposRk();
    sg.innerHTML = `<option value="" disabled selected>${gs.length ? "Ir a una oferta…" : "Ofertas"}</option>` + gs.map((g, i) => `<option value="${i}">${esc((g.bandera ? g.bandera + " " : "") + (g.etiqueta || g.oferta || g.clave))}</option>`).join("");
  }
  pintarOfertas();
}
function pintarRkHora() {
  const h = $("#rk-hora"); if (!h) return;
  const d = RK.datos[RK.periodo];
  h.innerHTML = d?.__offline ? `<span class="aviso">Sin conexión: datos guardados</span>`
    : d ? `<span>Ranking de las <b class="num">${hhmm(d.generado)}</b></span>` : `<span>${RK.cargando ? "Cargando…" : ""}</span>`;
  const br = $("#b-ref"); if (br) br.classList.toggle("cargando", !!RK.cargando);
}
function pintarCompu() {
  const el = $("#rk-compu"); if (!el) return;
  if (!RK.fab) {
    el.className = "compu " + (RK.fabErr ? "off" : "");
    el.innerHTML = RK.fabErr ? `<span class="compu-ico">${SVG_COMPU_OFF}</span><span class="compu-tx"><b>No sé si la compu está prendida</b><small>${esc(RK.fabErr)}</small></span>`
      : `<span class="cargador"></span><span class="compu-tx"><b>Mirando la compu…</b></span>`;
    return;
  }
  const c = RK.fab.compu || {};
  const on = !!c.prendida;
  const trab = c.info?.trabajando;
  el.className = "compu " + (on ? "on" : "off");
  el.innerHTML = `<span class="compu-ico">${on ? SVG_COMPU_ON : SVG_COMPU_OFF}</span>
    <span class="compu-tx"><b>${on ? "Compu prendida" : "Compu apagada"}</b><small>${c.visto ? `visto ${hace(c.visto)}` : "todavía no dio señales"}${on && trab ? ` · trabajando en el pedido #${esc(trab)}` : ""}${!on ? " · sin compu no se pueden empezar renovaciones" : ""}</small></span>`;
}

function pintarOfertas() {
  const cont = $("#rk-ofertas"); if (!cont) return;
  const d = RK.datos[RK.periodo];
  if (!d) {
    cont.innerHTML = RK.error ? `<div class="hint error boceto">No se pudo traer el ranking: ${esc(RK.error)} <button type="button" class="link" data-rk-reint>Reintentar</button></div>`
      : [0, 1].map(() => `<section class="rk-oferta" aria-hidden="true"><div class="rk-cab"><div class="esqueleto rk-esq-t"></div></div><div class="rk-slider">${[0, 1, 2, 3, 4].map(() => `<div class="rk-card esq"><div class="esqueleto rk-esq-th"></div><div class="esqueleto rk-esq-tx"></div></div>`).join("")}</div></section>`).join("");
    return;
  }
  const gs = gruposRk();
  if (!gs.some((g) => (g.anuncios || []).length)) { cont.innerHTML = `<div class="vacio">Ningún video llegó a ${d.min_ventas || 5} ventas en este período. Probá con 7 o 30 días.</div>`; return; }
  cont.innerHTML = `<p class="rk-criterio">Solo videos con <b>${d.min_ventas || 5}+ ventas</b>, ordenados por la <b>ganancia</b> que dejaron (facturación menos comisiones aprox. y gasto): mucho volumen con ROAS sano va antes que pocas ventas con ROAS alto.</p>` + gs.map((g, gi) => ofertaHTML({ ...g, min_ventas: d.min_ventas }, gi)).join("");
  $$(".rk-slider", cont).forEach(flechasSlider);
}
function subOferta(g) {
  const xs = g.anuncios || [];
  const rec = xs.filter((a) => a.recomendado).length;
  const n = xs.filter((a) => RK.sel.has(claveAd(g, a))).length;
  const oc = g.ocultos ? ` · <span title="Con 1 a 4 ventas no hay patrón todavía: no se muestran">${g.ocultos} con menos de ${g.min_ventas || 5} ventas, ocultos</span>` : "";
  return `${pl(xs.length, "video")} con ${g.min_ventas || 5}+ ventas${rec ? ` · ${pl(rec, "recomendado")}` : ""}${n ? ` · <b>${pl(n, "elegido")}</b>` : ""}${oc}`;
}
function ofertaHTML(g, gi) {
  const xs = g.anuncios || [];
  const et = g.etiqueta || g.oferta || g.clave;
  return `<section class="rk-oferta" id="rk-g-${gi}" data-g="${esc(g.clave)}" aria-labelledby="rk-h-${gi}">
    <div class="rk-cab">
      <div class="rk-tit">${g.bandera ? `<span class="ban" aria-hidden="true">${esc(g.bandera)}</span>` : ""}<h3 id="rk-h-${gi}">${esc(et)}</h3></div>
      <small class="rk-sub" data-sub="${esc(g.clave)}">${subOferta(g)}</small>
      <span class="rk-flechas"><button type="button" class="btn chico flecha-rk izq" data-desl="-1" aria-label="Videos anteriores de ${esc(et)}">${svgFlecha(18)}</button><button type="button" class="btn chico flecha-rk" data-desl="1" aria-label="Más videos de ${esc(et)}">${svgFlecha(18)}</button></span>
    </div>
    <svg class="rk-garabato" viewBox="0 0 160 12" aria-hidden="true"><path d="M2 8 C 30 3, 52 11, 80 6 S 130 3, 158 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
    ${g.sugerencia ? `<div class="rk-sug">✦ <b>Más renovaciones que iteraciones</b> — ${esc(g.sugerencia.motivo)}</div>` : ""}
    ${g.no_renovar ? `<div class="rk-norenovar"><span class="rk-nr-ico ev-ico-chico peligro">${icoEvento("x")}</span><div><b>NO RENOVARÍA</b><span>${esc(g.no_renovar)}</span></div></div>` : ""}
    ${xs.length ? `<div class="rk-slider" role="list" aria-label="Videos de ${esc(et)}, de más ganancia a menos">${xs.map((a, i) => tarjetaRk(g, a, i)).join("")}</div>` : `<div class="vacio chico">Ningún video llegó a ${g.min_ventas || 5} ventas en este período. Probá con 7 o 30 días.</div>`}
  </section>`;
}
function tarjetaRk(g, a, i) {
  const k = claveAd(g, a);
  const sel = RK.sel.has(k);
  const camps = a.campanas || [];
  const campTx = camps.length > 1
    ? `<details class="rk-camps"><summary>en ${camps.length} campañas</summary><ul>${camps.map((c) => `<li>${esc(c.nombre || c.id)}</li>`).join("")}</ul></details>`
    : camps.length ? `<div class="rk-camp" title="${esc(camps[0].nombre || camps[0].id)}">en ${esc(camps[0].nombre || camps[0].id)}</div>` : "";
  const cpa = a.cpa !== undefined ? a.cpa : (a.ventas ? a.gasto / a.ventas : null);
  return `<article class="rk-card${sel ? " sel" : ""}${i < 3 ? " top" + (i + 1) : ""}" role="listitem" data-k="${esc(k)}">
    <button type="button" class="rk-selbtn" data-selk="${esc(k)}" aria-pressed="${sel}" aria-label="Elegir para renovar: puesto ${i + 1}, ${esc(a.nombre)}"></button>
    <div class="rk-thumb">
      ${a.thumb ? `<img src="${esc(a.thumb)}" alt="" loading="lazy" decoding="async">` : `<div class="rk-sinthumb">sin miniatura</div>`}
      <span class="rk-pos num">#${i + 1}</span>
      <span class="rk-sellos">${a.winner ? `<span class="sello winner">WINNER</span>` : ""}${a.recomendado ? `<span class="sello rec">RECOMENDADO</span>` : ""}</span>
      <button type="button" class="rk-play" data-play="${esc(k)}" aria-label="Ver el video ${esc(a.nombre)}">${SVG_PLAY}</button>
      <span class="rk-tilde" aria-hidden="true">${SVG_TILDE_C}</span>
    </div>
    <div class="rk-info">
      <div class="rk-nom" title="${esc(a.nombre)}">${esc(a.nombre)}</div>
      ${campTx}
      ${a.cuenta ? `<div class="rk-cuenta">${esc(a.cuenta)}</div>` : ""}
      <dl class="rk-mets">
        <div><dt>Ventas</dt><dd class="num">${entN(a.ventas)}</dd></div>
        <div><dt>Gasto</dt><dd class="num">${usdG(a.gasto)}</dd></div>
        <div><dt>ROAS</dt><dd class="rk-roas">${chipRoas(a.roas)}${svgTend(a.tendencia)}</dd></div>
        <div><dt>CPA</dt><dd class="num">${usdG(cpa)}</dd></div>
        ${a.ganancia != null ? `<div class="rk-gan${a.ganancia < 0 ? " neg" : ""}"><dt>Ganancia aprox.</dt><dd class="num">${usdG(a.ganancia)}</dd></div>` : ""}
      </dl>
      ${a.motivo ? `<p class="rk-motivo">${esc(a.motivo)}</p>` : ""}
    </div>
  </article>`;
}
function flechasSlider(sl) {
  const sec = sl.closest(".rk-oferta"); if (!sec) return;
  const [p, n] = $$("[data-desl]", sec);
  if (!p) return;
  const max = sl.scrollWidth - sl.clientWidth;
  p.disabled = sl.scrollLeft <= 4;
  n.disabled = sl.scrollLeft >= max - 4;
  $(".rk-flechas", sec).classList.toggle("nada", max <= 4);
}
function sincronizarSel() {
  $$(".rk-card[data-k]").forEach((c) => {
    const s = RK.sel.has(c.dataset.k);
    c.classList.toggle("sel", s);
    const b = $(".rk-selbtn", c); if (b) b.setAttribute("aria-pressed", s);
  });
  for (const g of gruposRk()) { const e = $(`[data-sub="${CSS.escape(g.clave)}"]`); if (e) e.innerHTML = subOferta(g); }
  pintarBarra();
}
function clickOfertas(e) {
  const t = e.target;
  if (t.closest("[data-rk-reint]")) return cargarRanking(true);
  const pl_ = t.closest("[data-play]"); if (pl_) return verVideo(pl_.dataset.play);
  const ds = t.closest("[data-desl]");
  if (ds) { const sl = $(".rk-slider", ds.closest(".rk-oferta")); if (sl) sl.scrollBy({ left: +ds.dataset.desl * Math.max(180, sl.clientWidth * 0.85), behavior: reducido() ? "auto" : "smooth" }); return; }
  const sb = t.closest("[data-selk]");
  if (sb) {
    const k = sb.dataset.selk;
    if (RK.sel.has(k)) RK.sel.delete(k); else { const it = buscarRk(k); if (it) RK.sel.set(k, it); }
    sincronizarSel();
  }
}
function recomendar() {
  if (!RK.datos[RK.periodo]) return toast("Esperá que cargue el ranking.", "error");
  let n = 0; const ofs = new Set();
  for (const g of gruposRk()) for (const a of g.anuncios || []) {
    if (!a.recomendado) continue;
    const k = claveAd(g, a); n++; ofs.add(g.clave);
    if (!RK.sel.has(k)) RK.sel.set(k, buscarRk(k));
  }
  sincronizarSel();
  // (10/10) las ofertas que no renovaría, con el porqué, en un pop-up
  const no = gruposRk().filter((g) => g.no_renovar);
  if (!no.length) { if (!n) return toast("No hay nada para recomendar en los últimos 3 días.", "error", 7000); return toast(`Te marqué ${pl(n, "creativo")} de ${pl(ofs.size, "oferta")}. Tocá un video para sacarlo o sumar otro.`); }
  const m = abrirModal(`<div class="ev-cab"><span class="ev-ico ${n ? "ok" : "peligro"}">${icoEvento(n ? "tilde" : "x")}</span></div>
    <h3>${n ? `Te marqué ${pl(n, "creativo")} de ${pl(ofs.size, "oferta")}` : "No marqué nada"}</h3>
    <p class="mut">Winners de los últimos 3 días (los más masivos, hasta 3 por oferta) o, si no hay, los mejores de los conjuntos que dejan ganancia.</p>
    <ul class="rk-nr-lista">${no.map((g) => `<li><span class="rk-nr-ico ev-ico-chico peligro">${icoEvento("x")}</span><div><b>NO RENOVARÍA ${esc((g.bandera ? g.bandera + " " : "") + (g.etiqueta || g.oferta))}</b><span>${esc(g.no_renovar)}</span></div></li>`).join("")}</ul>
    <div class="botones"><button type="button" class="btn pri" data-ok>Entendido</button></div>`, { ancho: true });
  $("[data-ok]", m.dlg).onclick = m.cerrar;
}
function pintarBarraRanking() {
  const b = $("#barra");
  const its = [...RK.sel.values()];
  const n = its.length;
  const ofs = new Set(its.map((x) => x.g.clave)).size;
  const on = compuOn();
  const motivo = !n ? "Elegí al menos un video" : !RK.fab ? (RK.fabErr ? "No sé si la compu está prendida" : "Mirando si la compu está prendida…") : !on ? "La compu está apagada" : `${pl(n, "video")} de ${pl(ofs, "oferta")}`;
  const ok = n && on;
  const yaVisible = !b.hidden && b.classList.contains("rk-barra");
  b.hidden = false;
  b.className = "barra boceto rk-barra" + (n ? "" : " vacia"); // (11/11) vacía = en el celular queda una fila finita
  if (yaVisible) b.style.animation = "none"; else b.style.animation = "";
  b.innerHTML = `
    <button type="button" class="btn chico rk-rec" id="rk-recomendar">${SVG_CHISPA}Recomendar</button>
    <div class="cuenta"><span class="num">${n}</span> seleccionado${n === 1 ? "" : "s"}<small>${n ? `de ${pl(ofs, "oferta")}` : "tocá un video para elegirlo"}</small></div>
    ${n ? `<button type="button" class="btn chico rk-limpiar" id="rk-limpiar" aria-label="Limpiar la selección">✕ limpiar</button>` : ""}
    <span class="sp"></span>
    <div class="rk-go"><button type="button" class="btn pri" id="rk-empezar" ${ok ? "" : "disabled"} aria-describedby="rk-motivo">Empezar renovaciones</button><small id="rk-motivo" class="${n && !on && RK.fab ? "mal" : ""}">${esc(motivo)}</small></div>`;
  $("#rk-recomendar").onclick = recomendar;
  const l = $("#rk-limpiar"); if (l) l.onclick = () => { RK.sel.clear(); sincronizarSel(); $("#rk-recomendar").focus(); };
  $("#rk-empezar").onclick = quizRenos;
}

// --- video ---
async function verVideo(k) {
  const it = buscarRk(k); if (!it) return;
  const a = it.a;
  const m = abrirModal(`<h3 class="rk-v-tit">${esc(a.nombre)}</h3>
    <p class="mut">${it.g.bandera ? esc(it.g.bandera) + " " : ""}${esc(it.g.etiqueta)} · ${entN(a.ventas)} ventas · ROAS ${roasTx(a.roas)} · gasto ${usd(a.gasto)}</p>
    <div class="rk-video" id="rk-video">${a.thumb ? `<img src="${esc(a.thumb)}" alt="">` : ""}<div class="rk-v-msg"><span class="cargador"></span>Buscando el video en Meta…</div></div>
    ${a.motivo ? `<p class="rk-v-motivo">${esc(a.motivo)}</p>` : ""}
    <div class="botones"><button type="button" class="btn" data-elegir>${RK.sel.has(k) ? "Sacar de la selección" : "Elegir para renovar"}</button><button type="button" class="btn pri" data-x data-foco>Cerrar</button></div>`);
  m.dlg.classList.add("dialogo-video");
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-elegir]", m.dlg).onclick = () => { if (RK.sel.has(k)) RK.sel.delete(k); else RK.sel.set(k, it); sincronizarSel(); m.cerrar(); };
  const box = $("#rk-video", m.dlg);
  const fallo = (msg) => { if (modalActual !== m) return; box.innerHTML = `${a.thumb ? `<img src="${esc(a.thumb)}" alt="Miniatura de ${esc(a.nombre)}">` : ""}<div class="rk-v-msg mal">No se pudo cargar el video: ${esc(msg)}</div>`; };
  try {
    const r = await api("video", { q: `&ad=${encodeURIComponent(a.ad_id || "")}&act=${encodeURIComponent(a.act || "")}` });
    if (modalActual !== m) return;
    if (!r?.src) return fallo(r?.error || "Meta no devolvió el video");
    box.innerHTML = `<video controls playsinline autoplay preload="metadata" ${r.poster || a.thumb ? `poster="${esc(r.poster || a.thumb)}"` : ""} src="${esc(r.src)}"></video>`;
    const v = $("video", box);
    v.addEventListener("error", () => fallo("el navegador no lo pudo reproducir"));
    try { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); } catch {}
  } catch (e) {
    if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
    fallo(e.message);
  }
}

// --- quiz «Empezar renovaciones» ---
function ofertasSeleccionadas() {
  const map = new Map();
  for (const [k, it] of RK.sel) {
    const fresco = buscarRk(k) || it;
    if (!map.has(fresco.g.clave)) map.set(fresco.g.clave, { ...fresco.g, items: [] });
    map.get(fresco.g.clave).items.push(fresco.a);
  }
  // mismo orden que en pantalla
  const orden = gruposRk().map((g) => g.clave);
  return [...map.values()].sort((x, y) => (orden.indexOf(x.clave) + 1 || 999) - (orden.indexOf(y.clave) + 1 || 999));
}
function armarParams(P, ofertas) {
  return { iteraciones: P.iteraciones, renovaciones: P.renovaciones, mezcla: P.mezcla, destino: P.destino,
    ofertas: ofertas.map((o) => ({ grupo: o.clave, etiqueta: o.etiqueta, bandera: o.bandera || "", ...(o.sugerencia ? { sugerencia: o.sugerencia } : {}),
      posts: o.items.map((a) => ({ post: a.post || null, ad_id: a.ad_id || null, act: a.act || null, campaign_id: (a.campanas || [])[0]?.id || null, nombre: a.nombre, ventas: a.ventas ?? 0, roas: a.roas ?? null, gasto: a.gasto ?? 0 })) })) };
}
function quizRenos() {
  if (!RK.sel.size) return;
  if (!compuOn()) return toast("La compu está apagada: prendela (o abrí la fábrica) y volvé a tocar.", "error", 7000);
  const ofertas = ofertasSeleccionadas();
  const P = { iteraciones: 5, renovaciones: 5, mezcla: "70/30", destino: "original", cant: "5-5" };
  let enviando = false;
  const m = abrirModal("", { ancho: true, bloqueado: () => enviando });
  const PASOS = ["Cuántos", "Mezcla", "Dónde", "Resumen"];
  const cab = (n, t) => `<h3>${t}</h3><ol class="pasos-w" aria-label="Pasos">${PASOS.map((x, i) => `<li ${i + 1 === n ? 'aria-current="step"' : ""} class="${i + 1 < n ? "hecho" : ""}">${i + 1}. ${x}</li>`).join("")}</ol>`;
  const op = (attr, val, actual, titulo, tx, tag = "") => `<button type="button" class="opcion" ${attr}="${esc(val)}" aria-pressed="${val === actual}"${val === actual ? " data-foco" : ""}><b>${titulo}${tag ? ` <span class="op-tag">${tag}</span>` : ""}</b><span>${tx}</span></button>`;
  const p1 = () => {
    m.set(`${cab(1, "¿Cuántos videos por oferta?")}
      <p class="mut">Vale para cada una de las ${pl(ofertas.length, "oferta")} que elegiste.</p>
      <div class="opciones">
        ${op("data-cant", "5-5", P.cant, "5 iteraciones + 5 renovaciones", "Iteraciones: el mismo video del winner con otro hook o arranque. Renovaciones: videos nuevos con el ángulo que funciona.", "lo de siempre")}
        ${op("data-cant", "10-0", P.cant, "10 iteraciones", "Solo variaciones de los videos elegidos.")}
        ${op("data-cant", "0-10", P.cant, "10 renovaciones", "Solo videos nuevos sobre los ángulos que venden.")}
        ${op("data-cant", "mano", P.cant, "A mano", "Elegís cuántas iteraciones y cuántas renovaciones.")}
      </div>
      <div class="rk-mano" ${P.cant === "mano" ? "" : "hidden"}>
        <label>Iteraciones<input class="campo num" id="q-it" inputmode="numeric" value="${P.iteraciones}"></label>
        <label>Renovaciones<input class="campo num" id="q-ren" inputmode="numeric" value="${P.renovaciones}"></label>
        <button type="button" class="btn pri" data-mano-ok>Seguir</button>
        <div class="mut rk-mano-err" role="alert"></div>
      </div>
      <div class="botones"><button type="button" class="btn" data-x>Cancelar</button></div>`);
    $("[data-x]", m.dlg).onclick = m.cerrar;
    $$("[data-cant]", m.dlg).forEach((b) => b.onclick = () => {
      const v = b.dataset.cant; P.cant = v;
      if (v === "mano") { $$("[data-cant]", m.dlg).forEach((x) => x.setAttribute("aria-pressed", x === b)); const mn = $(".rk-mano", m.dlg); mn.hidden = false; mn.scrollIntoView({ block: "nearest", behavior: reducido() ? "auto" : "smooth" }); $("#q-it", m.dlg).focus({ preventScroll: true }); return; }
      const [i, r] = v.split("-").map(Number); P.iteraciones = i; P.renovaciones = r; p2();
    });
    $("[data-mano-ok]", m.dlg).onclick = () => {
      const i = Number($("#q-it", m.dlg).value.trim()), r = Number($("#q-ren", m.dlg).value.trim());
      const err = $(".rk-mano-err", m.dlg);
      if (![i, r].every((x) => Number.isInteger(x) && x >= 0 && x <= 30)) { err.textContent = "Poné números enteros entre 0 y 30."; return; }
      if (i + r < 1) { err.textContent = "Tiene que haber al menos un video."; return; }
      P.iteraciones = i; P.renovaciones = r; p2();
    };
  };
  const p2 = () => {
    m.set(`${cab(2, "¿Qué mezcla?")}
      <p class="mut">Cuánto se pega a lo que ya funciona y cuánto se arriesga.</p>
      <div class="opciones">${MEZCLAS.map(([k, t, tx]) => op("data-mez", k, P.mezcla, t, tx)).join("")}</div>
      <div class="botones"><button type="button" class="btn" data-v>Volver</button></div>`);
    $("[data-v]", m.dlg).onclick = p1;
    $$("[data-mez]", m.dlg).forEach((b) => b.onclick = () => { P.mezcla = b.dataset.mez; p3(); });
  };
  const p3 = () => {
    m.set(`${cab(3, "¿Dónde salen?")}
      <div class="opciones">${DESTINOS.map(([k, t, tx]) => op("data-dest", k, P.destino, t, tx, k === "original" ? "lo de siempre" : "")).join("")}</div>
      <div class="botones"><button type="button" class="btn" data-v>Volver</button></div>`);
    $("[data-v]", m.dlg).onclick = p2;
    $$("[data-dest]", m.dlg).forEach((b) => b.onclick = () => { P.destino = b.dataset.dest; p4(); });
  };
  const p4 = () => {
    const porOf = P.iteraciones + P.renovaciones;
    const total = porOf * ofertas.length;
    const cant = [P.iteraciones ? pl(P.iteraciones, "iteración", "iteraciones") : "", P.renovaciones ? pl(P.renovaciones, "renovación", "renovaciones") : ""].filter(Boolean).join(" + ");
    m.set(`${cab(4, "Resumen")}
      <div class="rk-res-params"><span class="chip">${esc(cant)} por oferta</span><span class="chip">mezcla ${esc(P.mezcla)}</span><span class="chip">${esc(destinoTx(P.destino))}</span></div>
      <ul class="rk-res">${ofertas.map((o) => `<li>
        <div class="rk-res-cab">${o.bandera ? `<span class="ban" aria-hidden="true">${esc(o.bandera)}</span>` : ""}<b>${esc(o.etiqueta)}</b><small class="num">${pl(o.items.length, "creativo")} → ${o.sugerencia ? `${o.sugerencia.iteraciones} IT + ${o.sugerencia.renovaciones} RE` : pl(porOf, "video")}</small></div>
        ${o.sugerencia ? `<div class="rk-sug">✦ ${esc(o.sugerencia.motivo)}</div>` : ""}
        <div class="rk-minis">${o.items.map((a) => `<span class="rk-mini" title="${esc(a.nombre)}">${a.thumb ? `<img src="${esc(a.thumb)}" alt="">` : ""}<span class="sr">${esc(a.nombre)}</span></span>`).join("")}</div>
      </li>`).join("")}</ul>
      <p class="rk-res-total"><b class="num">${pl(total, "video nuevo", "videos nuevos")}</b> en total. La compu arma guiones, iteraciones y renovaciones, los sube a Drive y te manda un aviso por cada etapa. <b>Nada se publica en Meta</b> hasta que revises y toques «Publicar».</p>
      ${DEMO ? `<p class="mut">Demo: el pedido se simula, no va a ninguna compu.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> no se manda nada; te muestro lo que se mandaría.</p>` : ""}
      <div class="err-box" id="q-err" role="alert" hidden></div>
      <div class="botones"><button type="button" class="btn" data-v>Volver</button><button type="button" class="btn pri" data-ok data-foco>Empezar</button></div>`);
    $("[data-v]", m.dlg).onclick = p3;
    $("[data-ok]", m.dlg).onclick = (ev) => enviar(ev.currentTarget);
  };
  const enviar = async (b) => {
    const params = armarParams(P, ofertas);
    if (dryOn() && !DEMO) {
      m.set(`<h3>Modo prueba: no se mandó nada</h3><p class="mut">Esto es lo que recibiría la compu (fabrica_pedido):</p><pre class="rk-pre">${esc(JSON.stringify(params, null, 2))}</pre><div class="botones"><button type="button" class="btn pri" data-x data-foco>Listo</button></div>`);
      $("[data-x]", m.dlg).onclick = m.cerrar;
      return;
    }
    enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Mandando…`;
    $("[data-v]", m.dlg).disabled = true;
    let r;
    try { r = await api("fabrica_pedido", { body: params }); }
    catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      b.classList.remove("cargando"); b.textContent = "Reintentar"; $("[data-v]", m.dlg).disabled = false;
      const box = $("#q-err", m.dlg); box.hidden = false;
      box.textContent = e.code === 409 ? "La compu está apagada: el pedido no se mandó. Prendela y volvé a tocar." : `No se mandó: ${e.message}`;
      if (e.code === 409) { b.disabled = true; cargarFabrica(); }
      return;
    }
    enviando = false;
    const id = r?.id != null ? String(r.id) : null;
    RK.sel.clear(); sincronizarSel();
    if (id) { RK.panel = true; ls.set("rk_panel", "1"); RK.abiertos.add(id); RK.foco = id; }
    // (10/10, Lorenzo) antes de arrancar, la compu estima los créditos con lo que costaron las últimas tandas.
    // Si alcanzan, arranca sin decir nada; si no, cartel «Te faltan créditos» y no arranca.
    if (id) {
      m.set(`<div class="rk-ok">${icoEvento("cola")}<h3>Revisando los créditos…</h3><p class="mut">La compu calcula cuánto va a gastar esta tanda (con lo que costaron las anteriores) y mira el saldo de cada app. Tarda hasta un minuto.</p></div>`);
      m.dlg.classList.add("dialogo-ev");
      let ped = null;
      for (let i = 0; i < 30; i++) {
        await new Promise((ok) => setTimeout(ok, 5000));
        if (!modalActual || modalActual.dlg !== m.dlg) break;
        try { const f = await api("fabrica_estado"); RK.fab = f; ped = (f.pedidos || []).find((x) => String(x.id) === id); } catch { /* reintenta */ }
        if (ped && ped.estado !== "pendiente") break;
      }
      if (ped && ped.estado === "error") {
        const ult = (ped.progreso || []).slice(-1)[0];
        const det = String(ult?.texto || ped.error || "").replace(/^No arranqué: te faltan créditos para hacer todas las renovaciones\.\s*/, "").replace(/^Pedido rechazado por la compu:\s*/, "Motivo: ");
        const falta = (ped.error || "") === "falta saldo"; // solo el chequeo de créditos usa este código; lo demás muestra su motivo real
        m.set(`<div class="rk-ok">${icoEvento("x")}<h3>${falta ? "Te faltan créditos para hacer todas las renovaciones" : "La compu no pudo arrancar"}</h3>
          <ul class="rk-nr-lista">${det.split(/;\s*/).filter(Boolean).map((t) => `<li><span class="rk-nr-ico ev-ico-chico peligro">${icoEvento("x")}</span><div><span>${esc(t)}</span></div></li>`).join("")}</ul>
          <p class="mut">${falta ? "No arranqué nada. Cargá crédito y volvé a tocar «Empezar renovaciones»." : "No arranqué nada. No es un problema de créditos: corregí eso y volvé a tocar «Empezar renovaciones»."}</p></div>
          <div class="botones"><button type="button" class="btn pri" data-x data-foco>Entendido</button></div>`);
        $("[data-x]", m.dlg).onclick = m.cerrar; cargarFabrica(); return;
      }
    }
    m.set(`<div class="rk-ok">${icoEvento("tilde")}<h3>${id ? `Pedido #${esc(id)} en camino` : "Pedido mandado"}</h3>
      <p>La compu ya lo tiene. Te va a llegar <b>un aviso al celular por cada etapa</b> (guiones, iteraciones y renovaciones de cada oferta) y uno al final cuando esté todo para revisar.</p></div>
      <div class="botones"><button type="button" class="btn pri" data-x data-foco>Ver el pedido</button></div>`);
    m.dlg.classList.add("dialogo-ev");
    $("[data-x]", m.dlg).onclick = () => { m.cerrar(); if (id) abrirPedido(id); };
    toast(`${id ? `Pedido #${esc(id)}` : "Pedido"} mandado a la compu. Te aviso por cada etapa.`);
    cargarFabrica();
  };
  p1();
}

// --- pedidos ---
const pedidoPorId = (id) => (RK.fab?.pedidos || []).find((p) => String(p.id) === String(id));
function etapasHechas(p) {
  const hechas = new Set((p.progreso || []).map((x) => x.etapa));
  const orden = ETAPAS_FAB.map(([k]) => k);
  const hasta = (k) => orden.slice(0, orden.indexOf(k) + 1).forEach((x) => hechas.add(x));
  if (p.estado === "listo_revisar" || p.estado === "lanzar" || p.estado === "lanzando") hasta("lista");
  if (p.estado === "lanzado") hasta("lanzada");
  if (hechas.has("lanzando") || hechas.has("chequeo_10min")) hasta(hechas.has("chequeo_10min") ? "lanzada" : "lista");
  return hechas;
}
function pintarPedidos() {
  const el = $("#rk-pedidos"); if (!el) return;
  const ps = RK.fab?.pedidos || [];
  if (!ps.length) { el.innerHTML = ""; return; }
  const activos = ps.filter((p) => ["pendiente", "trabajando", "lanzar", "lanzando"].includes(p.estado)).length;
  const listos = ps.filter((p) => p.estado === "listo_revisar").length;
  const ult = ps[0];
  const res = [activos ? `${activos} en marcha` : "", RK.panel || !ult ? pl(ps.length, "pedido") : `último #${ult.id}: ${(ESTADO_FAB[ult.estado] || [ult.estado])[0]}`].filter(Boolean).join(" · ");
  el.innerHTML = `<div class="rk-ped boceto">
    <button type="button" class="rk-ped-tg" id="rk-ped-tg" aria-expanded="${RK.panel}" aria-controls="rk-ped-lista">
      <span class="rk-ped-t">Pedidos</span><span class="rk-ped-res">${res}</span>${listos ? `<span class="fchip verde-fuerte">${listos} para revisar</span>` : ""}
      <span class="rk-ped-fl" aria-hidden="true">${svgFlecha(18)}</span>
    </button>
    <div class="rk-ped-lista" id="rk-ped-lista" ${RK.panel ? "" : "hidden"}>${ps.map(pedidoHTML).join("")}</div>
  </div>`;
  if (RK.foco && RK.panel) {
    const f = RK.foco; RK.foco = null;
    const c = $(`#ped-${CSS.escape(f)}`);
    if (c) { requestAnimationFrame(() => { c.scrollIntoView({ behavior: reducido() ? "auto" : "smooth", block: "start" }); c.classList.add("destello"); setTimeout(() => c.classList.remove("destello"), 2400); }); }
  }
}
// (10/10, Lorenzo) Subida a Meta: una barra por oferta, ✓ y ↗ a Ads Manager al terminar, reloj de 10 min y cartel final.
const amLink = (act, ids) => `https://adsmanager.facebook.com/adsmanager/manage/adsets?act=${encodeURIComponent(act)}&filter_set=${encodeURIComponent("SEARCH_BY_CAMPAIGN_IDS-STRING_SET\u001eANY\u001e" + JSON.stringify(ids))}`;
const chequeoDe = (p) => (p.progreso || []).filter((x) => x.etapa === "chequeo_10min").slice(-1)[0] || null;
const lanzadaDe = (p) => (p.progreso || []).filter((x) => x.etapa === "lanzada").slice(-1)[0] || null;
const relojTx = (hasta) => { const ms = hasta - Date.now(); if (ms <= 0) return "revisando…"; const m = Math.floor(ms / 60000), s2 = Math.floor(ms / 1000) % 60; return `${m}:${String(s2).padStart(2, "0")}`; };
const FLECHA_AM = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 17 C 10 14, 13 11, 16.5 7.5 M9 7.2 C 11.5 7, 14 7, 16.8 7.2 C 17 10, 17 12.5, 16.8 15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function subidaHTML(p) {
  const sb = p.subida; const pr = p.params || {};
  const ofs = pr.ofertas || [];
  const filas = ofs.map((o) => { const x = sb?.ofertas?.[o.etiqueta] || {}; const sg = o.sugerencia || {};
    const total = x.total || (+(sg.iteraciones ?? pr.iteraciones ?? 5) + +(sg.renovaciones ?? pr.renovaciones ?? 5)); return { o, x, total, n: Math.min(x.subidos || 0, total) }; });
  const T = filas.reduce((a, f) => a + f.total, 0), N = filas.reduce((a, f) => a + f.n, 0);
  const ids = sb?.adsets || [], act = sb?.act || "1950162628858779";
  const lz = lanzadaDe(p), ch = chequeoDe(p);
  const reloj = lz && !ch ? `<div class="sub-reloj">⏱ Chequeo de los 10 minutos en <b class="num" data-reloj="${Date.parse(lz.t) + 600000}">${relojTx(Date.parse(lz.t) + 600000)}</b></div>`
    : ch ? `<div class="sub-reloj ${/problem|error|rechaz|issue|mal/i.test(ch.texto || "") ? "mal" : "ok"}">${/problem|error|rechaz|issue|mal/i.test(ch.texto || "") ? "⚠" : "✅"} ${esc(ch.texto || "Chequeo de los 10 minutos hecho")}</div>` : "";
  return `<div class="sub">
    <div class="pack-bar"><div class="pack-fill azul" style="width:${T ? Math.round(100 * N / T) : 0}%"></div></div>
    <div class="pack-num"><b class="num">${N} / ${T}</b> anuncios en Meta · ${filas.filter((f) => f.n >= f.total).length} de ${filas.length} ofertas subidas</div>
    ${reloj}
    <ul class="pack-ofs sub-ofs">${filas.map((f) => { const ok = f.n >= f.total && f.total;
      return `<li class="${ok ? "lista" : ""}"><span class="pk-of">${f.o.bandera ? esc(f.o.bandera) + " " : ""}${esc(f.o.etiqueta)}${f.x.campana ? `<small class="mut"> · ${esc(f.x.campana)}</small>` : ""}</span>
        <span class="sub-der"><span class="sub-bar"><span style="width:${f.total ? Math.round(100 * f.n / f.total) : 0}%"></span></span><span class="num sub-n">${f.n}/${f.total}</span>
        ${ok && f.x.adset_id ? `<a class="sub-ir" href="${esc(amLink(f.x.act || act, [f.x.adset_id]))}" target="_blank" rel="noopener" aria-label="Ver ${esc(f.o.etiqueta)} en el Administrador de anuncios">✓ ${FLECHA_AM}</a>` : ok ? `<span class="sub-ir">✓</span>` : ""}</span></li>`; }).join("")}</ul>
    ${ids.length ? `<a class="btn chico pri sub-todos" href="${esc(amLink(act, ids))}" target="_blank" rel="noopener">Ver los ${ids.length} conjuntos nuevos en Ads Manager ${FLECHA_AM}</a>` : ""}
  </div>`;
}
function avisarChequeos() {
  let vistos = []; try { vistos = JSON.parse(ls.get("chequeos_vistos", "[]")) || []; } catch {}
  for (const p of RK.fab?.pedidos || []) {
    const ch = chequeoDe(p); if (!ch) continue;
    const k = `${p.id}|${ch.t}`; if (vistos.includes(k)) continue;
    vistos.push(k); ls.set("chequeos_vistos", JSON.stringify(vistos.slice(-30)));
    if (Date.now() - Date.parse(ch.t) > 6 * 3600e3 || modalActual) continue;
    const mal = /problem|error|rechaz|issue|mal/i.test(ch.texto || "");
    const ids = p.subida?.adsets || [], act = p.subida?.act || "1950162628858779";
    const m = abrirModal(`<div class="rk-ok">${icoEvento(mal ? "triangulo" : "fiesta")}<h3>${mal ? "Hay algo para revisar en Meta" : "¡Salió todo bien! Está todo en orden"}</h3>
      <p>${esc(ch.texto || "")}</p></div>
      <div class="botones">${ids.length ? `<a class="btn pri" href="${esc(amLink(act, ids))}" target="_blank" rel="noopener">Ver en Ads Manager ↗</a>` : ""}<button type="button" class="btn" data-x data-foco>Listo</button></div>`);
    m.dlg.classList.add("dialogo-ev"); $("[data-x]", m.dlg).onclick = m.cerrar;
    break;
  }
}
// (10/10, Lorenzo) El pedido es UN pack: barra con el total de creativos hechos y una fila por oferta.
const HECHO_RE = /empez|arranc|planead|render de|leyendo|diseñando|armando/i;
function packDe(p) {
  const pr = p.params || {}, ofs = pr.ofertas || [], prog = p.progreso || [];
  const fin = ["listo_revisar", "lanzar", "lanzando", "lanzado"].includes(p.estado);
  let total = 0, hechos = 0, listas = 0;
  const filas = ofs.map((o) => {
    const sg = o.sugerencia || {}; const nIT = +(sg.iteraciones ?? pr.iteraciones ?? 5), nRE = +(sg.renovaciones ?? pr.renovaciones ?? 5);
    const de = prog.filter((x) => x.oferta === o.etiqueta);
    const ok = (et) => fin || de.some((x) => x.etapa === et && !HECHO_RE.test(x.texto || ""));
    const drive = ok("drive"), err = !drive && de.some((x) => x.etapa === "error") && !de.some((x) => x.etapa !== "error" && Date.parse(x.t) > Date.parse(de.filter((y) => y.etapa === "error").slice(-1)[0].t));
    const it = drive || ok("iteraciones"), re = drive || ok("renovaciones"), gu = it || re || ok("guiones");
    total += nIT + nRE; hechos += (it ? nIT : 0) + (re ? nRE : 0); if (drive) listas++;
    return { o, nIT, nRE, gu, it, re, drive, err };
  });
  return { filas, total, hechos: fin ? total : hechos, listas: fin ? ofs.length : listas, fin };
}
function pedidoHTML(p) {
  const id = String(p.id);
  const ab = RK.abiertos.has(id);
  const [tx, col] = ESTADO_FAB[p.estado] || [p.estado, "gris"];
  const ofs = p.params?.ofertas || [];
  const nVid = ((+p.params?.iteraciones || 0) + (+p.params?.renovaciones || 0)) * ofs.length;
  const prog = p.progreso || [];
  const ult = prog[prog.length - 1];
  const hechas = etapasHechas(p);
  return `<article class="ped ped-${esc(p.estado)}${ab ? " abierto" : ""}" id="ped-${esc(id)}">
    <button type="button" class="ped-cab" data-pedtg="${esc(id)}" aria-expanded="${ab}">
      <span class="ped-id num">#${esc(id)}</span>
      <span class="ped-txt"><b>${ofs.map((o) => `${o.bandera ? esc(o.bandera) + " " : ""}${esc(o.etiqueta || o.grupo)}`).join(" · ") || "—"}</b>
        <small>${nVid ? pl(nVid, "video") + " · " : ""}${hace(p.creado)}${ult?.texto ? ` · ${esc(ult.texto)}` : ""}</small></span>
      <span class="fchip ${col}">${p.estado === "trabajando" || p.estado === "lanzando" ? `<span class="cargador mini" aria-hidden="true"></span>` : ""}${esc(tx)}</span>
    </button>
    ${p.estado !== "cancelado" && p.estado !== "error" ? (() => { const k = packDe(p); const pct = k.total ? Math.round(100 * k.hechos / k.total) : 0;
      return `<div class="pack-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${k.total}" aria-valuenow="${k.hechos}" aria-label="Creativos hechos">
        <div class="pack-fill" style="width:${pct}%"></div></div>
        <div class="pack-num"><b class="num">${k.hechos} / ${k.total}</b> creativos · ${k.listas} de ${k.filas.length} ofertas listas${["lanzando", "lanzado"].includes(p.estado) ? "" : k.fin ? " · <b>¡Todo listo para revisar!</b>" : ""}</div>`; })() : ""}
    ${ab ? detallePedido(p) : ""}
  </article>`;
}
function detallePedido(p) {
  const id = String(p.id);
  const pr = p.params || {};
  const prog = p.progreso || [];
  const cancelable = ["pendiente", "trabajando", "listo_revisar", "lanzar"].includes(p.estado);
  const eliminable = p.estado !== "lanzando";
  return `<div class="ped-det">
    ${p.error ? `<div class="err-box">${esc(p.error)}</div>` : ""}
    <div class="ped-params">${pl(+pr.iteraciones || 0, "iteración", "iteraciones")} + ${pl(+pr.renovaciones || 0, "renovación", "renovaciones")} por oferta · mezcla ${esc(pr.mezcla || "70/30")} · ${esc(destinoTx(pr.destino))}${p.quien ? ` · pidió ${esc(p.quien)}` : ""}</div>
    ${["lanzar", "lanzando", "lanzado"].includes(p.estado) ? subidaHTML(p) : ""}
    ${["lanzar", "lanzando", "lanzado"].includes(p.estado) ? "" : (() => { const k = packDe(p); if (!k.filas.length) return "";
      const chip = (ok, t) => `<span class="pk ${ok ? "ok" : ""}">${ok ? "✓" : "·"} ${t}</span>`;
      return `<ul class="pack-ofs">${k.filas.map((f) => `<li class="${f.drive ? "lista" : f.err ? "mal" : ""}"><span class="pk-of">${f.o.bandera ? esc(f.o.bandera) + " " : ""}${esc(f.o.etiqueta || f.o.grupo)}</span>
        <span class="pk-chips">${f.err ? `<span class="pk mal">✕ con error</span>` : chip(f.gu, "Guiones") + chip(f.it, `${f.nIT} IT`) + chip(f.re, `${f.nRE} RE`) + chip(f.drive, "Drive")}</span></li>`).join("")}</ul>`; })()}
    ${prog.length ? `<details class="ped-detalle"><summary>Ver el paso a paso</summary><ol class="ped-tl">${prog.map((x) => `<li class="tl-${esc(x.etapa)}"><span class="ped-h num">${esc(hhmm(x.t))}</span><div><b>${esc(ETAPA_TX[x.etapa] || x.etapa)}</b>${x.oferta ? ` <span class="mut">· ${esc(x.oferta)}</span>` : ""}${x.texto ? `<div class="tl-tx">${esc(x.texto)}</div>` : ""}</div></li>`).join("")}</ol></details>` : `<p class="mut">Todavía sin novedades: la compu lo agarra en el próximo latido (menos de 1 min).</p>`}
    ${p.resultado ? `<details class="log"><summary>Resultado</summary><pre>${esc(typeof p.resultado === "string" ? p.resultado : JSON.stringify(p.resultado, null, 2))}</pre></details>` : ""}
    <div class="ped-acc">
      ${p.drive_url && ["listo_revisar", "lanzar", "lanzando", "lanzado"].includes(p.estado) ? `<a class="btn chico" href="${esc(p.drive_url)}" target="_blank" rel="noopener">Revisar todos los videos ↗</a>` : ""}
      ${p.estado === "listo_revisar" ? `<button type="button" class="btn chico pri" data-publicar="${esc(id)}">Publicar en Meta</button>` : ""}
      ${cancelable ? `<button type="button" class="btn chico" data-cancelar="${esc(id)}">Cancelar</button>` : ""}
      ${eliminable ? `<button type="button" class="btn chico peligro" data-eliminar="${esc(id)}">${cancelable ? "Cancelar y eliminar" : "Eliminar"}</button>` : ""}
    </div>
  </div>`;
}
function abrirPedido(id) {
  id = String(id);
  RK.panel = true; ls.set("rk_panel", "1"); RK.abiertos.add(id); RK.foco = id;
  pintarPedidos();
  if (!pedidoPorId(id)) cargarFabrica();
}
function clickPedidos(e) {
  const t = e.target;
  if (t.closest("#rk-ped-tg")) { RK.panel = !RK.panel; ls.set("rk_panel", RK.panel ? "1" : "0"); pintarPedidos(); $("#rk-ped-tg").focus(); return; }
  const tg = t.closest("[data-pedtg]");
  if (tg) { const id = tg.dataset.pedtg; RK.abiertos.has(id) ? RK.abiertos.delete(id) : RK.abiertos.add(id); pintarPedidos(); const n = $(`[data-pedtg="${CSS.escape(id)}"]`); if (n) n.focus({ preventScroll: true }); return; }
  const pu = t.closest("[data-publicar]"); if (pu) return confirmarPublicar(pu.dataset.publicar);
  const ca = t.closest("[data-cancelar]"); if (ca) return confirmarCancelar(ca.dataset.cancelar);
  const el = t.closest("[data-eliminar]"); if (el) return confirmarEliminar(el.dataset.eliminar);
}
async function confirmarPublicar(id) {
  if (!pedidoPorId(id)) await cargarFabrica();
  const p = pedidoPorId(id);
  if (!p) return toast(`No encontré el pedido #${esc(id)}.`, "error");
  if (p.estado !== "listo_revisar") return toast(`El pedido #${esc(id)} está «${esc((ESTADO_FAB[p.estado] || [p.estado])[0])}»: solo se publica cuando está listo para revisar.`, "error", 7000);
  const ofs = p.params?.ofertas || [];
  let enviando = false;
  const m = abrirModal(`<h3>¿Publicar el pedido #${esc(id)} en Meta?</h3>
    <p>Se suben los videos ${esc(destinoTx(p.params?.destino))}, como siempre, y <b>a los 10 minutos se chequea solo</b> que hayan salido bien.</p>
    ${p.drive_url ? `<p><a class="link" href="${esc(p.drive_url)}" target="_blank" rel="noopener">Mirar los videos antes ↗</a></p>` : ""}
    <ul class="lista-nombres">${ofs.map((o) => `<li><span class="niv">${esc(o.bandera || "")}</span><span>${esc(o.etiqueta || o.grupo)} · ${pl((o.posts || []).length, "creativo")}</span></li>`).join("")}</ul>
    ${DEMO ? `<p class="mut">Demo: se simula, no toca Meta.</p>` : dryOn() ? `<p class="mut"><b>Modo prueba:</b> no se manda nada.</p>` : ""}
    <div class="err-box" id="pub-err" role="alert" hidden></div>
    <div class="botones"><button type="button" class="btn" data-x>Todavía no</button><button type="button" class="btn pri" data-ok data-foco>Sí, publicar</button></div>`, { bloqueado: () => enviando });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (ev) => {
    if (dryOn() && !DEMO) { m.cerrar(); return toast(`<b>Modo prueba:</b> el pedido #${esc(id)} no se publicó.`); }
    const b = ev.currentTarget;
    enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Mandando…`;
    try { await api("fabrica_lanzar", { body: { id: p.id } }); }
    catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      b.classList.remove("cargando"); b.textContent = "Reintentar";
      const box = $("#pub-err", m.dlg); box.hidden = false; box.textContent = `No se pudo: ${e.message}`;
      return;
    }
    enviando = false; m.cerrar();
    toast(`Listo: la compu publica el pedido #${esc(id)} en su próximo latido (menos de 1 min). Te aviso cuando esté en Meta.`, "ok", 8000);
    abrirPedido(id); cargarFabrica();
  };
}
function confirmarCancelar(id) {
  const p = pedidoPorId(id); if (!p) return;
  let enviando = false;
  const m = abrirModal(`<h3>¿Cancelar el pedido #${esc(id)}?</h3>
    <p class="mut">${p.estado === "trabajando" ? "La compu deja de trabajar en él; lo que ya hizo queda en Drive." : p.estado === "listo_revisar" ? "Los videos quedan en Drive, pero no se publican." : "No se va a hacer."}</p>
    <div class="err-box" id="can-err" role="alert" hidden></div>
    <div class="botones"><button type="button" class="btn" data-x data-foco>No, dejarlo</button><button type="button" class="btn peligro" data-ok>Sí, cancelar</button></div>`, { bloqueado: () => enviando });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (ev) => {
    const b = ev.currentTarget;
    enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Cancelando…`;
    try { await api("fabrica_cancelar", { body: { id: p.id } }); }
    catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      b.classList.remove("cargando"); b.textContent = "Reintentar";
      const box = $("#can-err", m.dlg); box.hidden = false; box.textContent = `No se pudo: ${e.message}`;
      return;
    }
    enviando = false; m.cerrar();
    toast(`Pedido #${esc(id)} cancelado.`);
    cargarFabrica();
  };
}
// (10/10, Lorenzo) «Eliminar» / «Cancelar y eliminar»: lo saca de la pantalla (y si estaba en marcha, lo cancela)
function confirmarEliminar(id) {
  const p = pedidoPorId(id); if (!p) return;
  const activo = ["pendiente", "trabajando", "listo_revisar", "lanzar"].includes(p.estado);
  let enviando = false;
  const m = abrirModal(`<h3>¿${activo ? "Cancelar y eliminar" : "Eliminar"} el pedido #${esc(id)}?</h3>
    <p class="mut">${activo ? "Se cancela (la compu deja de trabajar en él) y desaparece de la lista. Lo que ya esté en Drive queda ahí." : "Desaparece de la lista de pedidos."}</p>
    <div class="err-box" id="el-err" role="alert" hidden></div>
    <div class="botones"><button type="button" class="btn" data-x data-foco>No</button><button type="button" class="btn peligro" data-ok>Sí, ${activo ? "cancelar y eliminar" : "eliminar"}</button></div>`, { bloqueado: () => enviando });
  $("[data-x]", m.dlg).onclick = m.cerrar;
  $("[data-ok]", m.dlg).onclick = async (ev) => {
    const b = ev.currentTarget;
    enviando = true; b.classList.add("cargando"); b.innerHTML = `<span class="gira">↻</span> Eliminando…`;
    try { await api("fabrica_eliminar", { body: { id: p.id } }); }
    catch (e) {
      enviando = false;
      if (e.code === 401) { m.cerrar(); ls.del("dash_clave"); return login("Clave incorrecta"); }
      b.classList.remove("cargando"); b.textContent = "Reintentar";
      const box = $("#el-err", m.dlg); box.hidden = false; box.textContent = `No se pudo: ${e.message}`;
      return;
    }
    enviando = false; m.cerrar();
    if (RK.fab?.pedidos) RK.fab.pedidos = RK.fab.pedidos.filter((x) => String(x.id) !== String(id));
    RK.abiertos.delete(String(id)); pintarPedidos();
    toast(`Pedido #${esc(id)} eliminado.`);
    cargarFabrica();
  };
}
document.addEventListener("keydown", (e) => {
  if (S.vista !== "ranking" || modalActual || e.key !== "Escape") return;
  if (!$("#menu").hidden) { cerrarMenu(); $("#b-menu").focus(); }
});

// --- fiesta del pop-up «¡Se terminó todo!» ---
function fiestaHTML() {
  const cols = ["var(--acento)", "var(--marca-borde)", "var(--peligro)", "var(--ok)", "var(--r-nar-tx)", "var(--c-ad, #c27a1a)"];
  const R = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  const piezas = Array.from({ length: 30 }, (_, i) => {
    const forma = i % 3;
    const st = `--x:${(R(i, 1) * 96 + 2).toFixed(1)}%;--d:${(R(i, 2) * 1.6).toFixed(2)}s;--t:${(2.4 + R(i, 3) * 1.8).toFixed(2)}s;--r:${Math.round(R(i, 4) * 720 - 360)}deg;--c:${cols[i % cols.length]};--y0:${(R(i, 5) * 40).toFixed(0)}%`;
    if (forma === 0) return `<i class="cf cf-r" style="${st}"></i>`;
    if (forma === 1) return `<i class="cf cf-c" style="${st}"></i>`;
    return `<svg class="cf cf-s" style="${st}" viewBox="0 0 12 20"><path d="M6 1 C 1 5, 11 8, 6 11 C 1 14, 11 16, 6 19"/></svg>`;
  }).join("");
  const fuego = (cl, c) => `<svg class="fw ${cl}" style="--c:${c}" viewBox="0 0 80 80">${Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, x1 = 40 + Math.cos(a) * 12, y1 = 40 + Math.sin(a) * 12, x2 = 40 + Math.cos(a) * 34, y2 = 40 + Math.sin(a) * 34; return `<path pathLength="1" d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`; }).join("")}</svg>`;
  return `<div class="ev-fiesta" aria-hidden="true">${fuego("fw1", "var(--r-nar-tx)")}${fuego("fw2", "var(--acento)")}${fuego("fw3", "var(--peligro)")}${piezas}</div>`;
}

// ---------- arranque ----------
function iniciar() {
  pintarTema();
  pintarBadges();
  $("#b-ref").onclick = () => { if (S.vista === "ranking" && $("#rk")) { cargarRanking(true); cargarFabrica(); } else if (S.vista === "cazador") window.Cazador?.refrescar(); else if (S.vista === "creativos") window.Creativos?.refrescar(); else if (S.vista === "lanzamientos") window.Lanzamientos?.refrescar(); else if ($("#carr")) cargar(true); };
  $("#secciones").addEventListener("click", (e) => { const b = e.target.closest("[data-sec]"); if (b) irASeccion(b.dataset.sec); });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", pintarTema);
  $("#b-menu").onclick = (e) => { e.stopPropagation(); $("#menu").hidden ? abrirMenu() : cerrarMenu(); };
  document.addEventListener("click", (e) => { if (!$("#menu").hidden && !e.target.closest(".menu-wrap")) cerrarMenu(); });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    // (15/10) Actualización sola, sin reinstalar: busca versión nueva al volver a la app y cada 15 min;
    // cuando el service worker nuevo toma el control, recarga una vez (solo si ya había uno, no en la primera instalación).
    const habiaControl = !!navigator.serviceWorker.controller;
    let recargando = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!habiaControl || recargando) return;
      recargando = true; location.reload();
    });
    navigator.serviceWorker.register("sw.js").then((reg) => {
      const buscar = () => reg.update().catch(() => {});
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") buscar(); });
      setInterval(buscar, 15 * 60 * 1000);
    }).catch(() => {});
    // aviso tocado con la app ya abierta: el service worker manda el evento acá
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.tipo !== "ev") return;
      try { e.ports?.[0]?.postMessage("ok"); } catch {}
      recibirEvento(e.data.ev);
    });
    try { navigator.serviceWorker.startMessages(); } catch {}
  }
  window.addEventListener("hashchange", () => {
    const sec = seccionDe(location.hash.slice(1).split("/")[0]);
    if (sec) { if (S.vista !== sec.id && (DEMO || clave())) irASeccion(sec.id); return; }
    const ev = leerHashEv(); if (ev) recibirEvento(ev);
  });
  document.addEventListener("visibilitychange", () => {
    const d = S.datos[S.periodo];
    if (!document.hidden && d && $("#carr") && Date.now() - new Date(d.generado || 0) > 5 * 60000) cargar();
    if (!document.hidden && S.vista === "ranking" && $("#rk")) {
      cargarFabrica();
      const r = RK.datos[RK.periodo];
      if (r && Date.now() - new Date(r.generado || 0) > 15 * 60000) cargarRanking();
    }
  });
  const ev = leerHashEv();
  if (ev && !DEMO && !clave()) ls.set("dash_ev_pend", JSON.stringify(ev));
  if (DEMO || clave()) {
    if (location.hash === "#reglas") verReglas(); else abrirInicial();
    if (ev) recibirEvento(ev); else eventoPendiente();
  } else login();
}
iniciar();
