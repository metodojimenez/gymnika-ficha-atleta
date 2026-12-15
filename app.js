/* ====================== CONFIG ====================== */
const SUPABASE_URL = "https://ucsogyvrplsonqpmufty.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjc29neXZycGxzb25xcG11ZnR5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5ODA0NDUsImV4cCI6MjEwNzU1NjQ0NX0.XZ_enfBu30iFH9nUiKnpB4LDJDHvQIvbu2WSIAFV_tc";
let sb = null; // se crea al cargar la página (los scripts externos usan defer)
/* El logo incrustado del archivo recibido estaba dañado; se usa el de gymnika.pe. Si no carga, se oculta y queda el texto. */
const LOGO_URL = "/logo-g.png"; // símbolo G del logo de Gymnika
const LOGO_HTML = `<img class="logo-img" src="${LOGO_URL}" alt="" width="44" height="30" decoding="async" onerror="this.remove()">`;
const BRAND_HTML = `<div class="brand">${LOGO_HTML}<span class="mark">GYMNIKA</span></div>`;

const MEDIDA_FIELDS = [
  ["peso","Peso (kg)"],["grasa_pct","% Grasa"],["cintura","Cintura (cm)"],["cadera","Cadera (cm)"],
  ["pecho","Pecho (cm)"],["brazo_relajado","Brazo relajado (cm)"],["brazo_contraido","Brazo contraído (cm)"],
  ["muslo","Muslo (cm)"],["pantorrilla","Pantorrilla (cm)"]
];
let state = { session: null, profile: null, viewingAthleteId: null, athleteList: [], search: "", renderToken: 0, detail: null };

/* ====================== EQUIPO: ROLES ======================
   coach = master coach (administra todo: pagos, ajustes, equipo); coach_general (Lead coach) ve terapia y fortalecimiento sin nada de administración;
   coach_terapia y coach_fortalecimiento solo ven a los alumnos de su área.
   La base de datos aplica estas mismas reglas; aquí solo se ocultan las partes que cada uno no usa. */
const ROLES_EQUIPO = { coach: "Master coach", coach_general: "Lead coach", coach_terapia: "Coach de ejercicios correctivos", coach_fortalecimiento: "Coach de performance" };
function esEquipo(p = state.profile){ return !!p && Object.prototype.hasOwnProperty.call(ROLES_EQUIPO, p.role); }
function esMaster(p = state.profile){ return !!p && p.role === "coach"; }
function areaCoach(p = state.profile){
  return !p ? null : p.role === "coach_terapia" ? "terapia" : p.role === "coach_fortalecimiento" ? "fortalecimiento" : null;
}
/* Secciones del panel según el rol, en el orden del menú */
const SECCIONES_COACH = {
  hoy:         { t: "Hoy",      ico: "◉" },
  alertas:     { t: "Alertas",  ico: "!" },
  bitacora:    { t: "Bitácora", ico: "✎" },
  agenda:      { t: "Horario",  ico: "◷" },
  rutinas:     { t: "Rutinas",  ico: "R" },
  pagos:       { t: "Pagos",    ico: "S/", master: true },
  resumen:     { t: "Resumen",  ico: "▤", master: true },
  equipo:      { t: "Equipo",   ico: "☰", master: true },
  comunicados: { t: "Avisos",   ico: "✉" },
  chat:        { t: "MarianI.A.", ico: "❝", master: true },
  ajustes:     { t: "Ajustes",  ico: "⚙", master: true }
};
function seccionesPermitidas(p = state.profile){
  return Object.keys(SECCIONES_COACH).filter(k => {
    if(SECCIONES_COACH[k].master && !esMaster(p)) return false;
    if(k === "rutinas" && areaCoach(p) === "terapia") return false;
    return true;
  });
}
/* Nombre de quien hizo un cambio (equipo o el propio alumno) */
function nombreAutor(id, alumnoId){
  if(!id) return "";
  if(id === alumnoId) return "el alumno";
  if(state.profile && id === state.profile.id) return "ti";
  const m = (state.equipo || []).find(x => x.id === id);
  return m ? (m.nombre || "un coach") : "un coach";
}
function autoriaHTML(id, fecha, alumnoId){
  if(!id) return "";
  const d = fecha ? new Date(fecha) : null;
  return `<span class="autoria">Por ${esc(nombreAutor(id, alumnoId))}${d && !isNaN(d) ? " · " + esc(d.toLocaleDateString("es-PE", { day: "numeric", month: "short" })) : ""}</span>`;
}
/* Enlace del correo "olvidé mi contraseña": se detecta antes de que Supabase limpie la URL */
let recoveryMode = /(^|[#&?])type=recovery(&|$)/.test(location.hash + "&" + location.search);
let recoveryError = /error_code=|error_description=/.test(location.hash) && !recoveryMode;
if(recoveryError) history.replaceState(null, "", location.pathname + location.search);
const app = document.getElementById("app");

/* ====================== UTILIDADES ====================== */
function esc(s){
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function initials(name){
  if(!name) return "?";
  return name.trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join("");
}
function fmt(n){ return (n===null||n===undefined||n==="") ? "—" : esc(n); }
/* Fecha local (Lima), no UTC: evita que después de las 7 p. m. se proponga la fecha de mañana */
function todayStr(){
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function parseFecha(str){
  if(!str) return null;
  const [y,m,d] = String(str).slice(0,10).split("-").map(Number);
  if(!y || !m || !d) return null;
  return new Date(y, m-1, d);
}
const MESES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
function fmtFecha(str, conAnio = "auto"){
  const d = parseFecha(str);
  if(!d) return esc(str || "—");
  if(conAnio === "auto") conAnio = d.getFullYear() !== new Date().getFullYear();
  return `${d.getDate()} ${MESES[d.getMonth()]}${conAnio ? " " + d.getFullYear() : ""}`;
}
function fmtNum(n, dec = 1){
  const x = Number(n);
  if(!isFinite(x)) return "—";
  const f = 10 ** dec;
  return String(Math.round(x * f) / f);
}
function fmtDelta(x, unidad){
  const v = Math.round(Number(x) * 10) / 10;
  if(!isFinite(v) || v === 0) return "Sin cambio";
  return `${v > 0 ? "+" : "−"}${Math.abs(v)} ${unidad}`;
}
function calcEdad(fnac){
  const d = parseFecha(fnac); if(!d) return null;
  const hoy = new Date();
  let e = hoy.getFullYear() - d.getFullYear();
  if(hoy.getMonth() < d.getMonth() || (hoy.getMonth() === d.getMonth() && hoy.getDate() < d.getDate())) e--;
  return e >= 0 && e < 120 ? e : null;
}
function tieneLesion(txt){
  const v = String(txt || "").trim().toLowerCase();
  return !!v && !["ninguna","ninguno","no","n/a","na","-","—","nada"].includes(v);
}

/* Errores de Supabase en español */
const ERROR_ES = [
  [/invalid login credentials/i, "Email o contraseña incorrectos."],
  [/email not confirmed/i, "Todavía no confirmas tu email. Revisa tu bandeja de entrada (y la carpeta de spam)."],
  [/already registered|already been registered|already exists/i, "Ya existe una cuenta con ese email. Inicia sesión."],
  [/password should be at least/i, "La contraseña debe tener al menos 6 caracteres."],
  [/invalid email|email address .* is invalid|unable to validate email/i, "Revisa el formato del email."],
  [/for security purposes|rate limit|too many requests/i, "Demasiados intentos seguidos. Espera un minuto e inténtalo de nuevo."],
  [/failed to fetch|networkerror|network request failed|load failed/i, "Sin conexión. Revisa tu internet e inténtalo de nuevo."],
  [/row-level security|permission denied|not authorized/i, "No tienes permiso para hacer este cambio."],
  [/jwt expired|invalid jwt|refresh token/i, "Tu sesión expiró. Vuelve a iniciar sesión."],
  [/should be different from the old password/i, "La nueva contraseña debe ser distinta de la anterior."],
  [/email address not authorized|error sending recovery email|error sending .*email/i, "No pudimos enviar el correo. Inténtalo más tarde o avisa a tu coach."],
  [/no tienes permiso para cambiar el rol/i, "No tienes permiso para cambiar el rol."]
];
function errorES(error){
  const m = (error && (error.message || String(error))) || "";
  const hit = ERROR_ES.find(([re]) => re.test(m));
  if(hit) return hit[1];
  /* Mensajes propios de la base de datos (reservas, pagos, check-in): ya vienen en español */
  if(error && (error.code === "P0001" || error.code === "42501") && /[áéíóúñ¿]|^(No |Ese |Ya |Solo |La |El |Este |Esta |Tu |Su |Primero|Inicia|Las |Escribe|Elige|Llegaste|Una |Se puede|Uno )/.test(m)) return m;
  return "No se pudo completar la acción. Inténtalo de nuevo.";
}
function showMsg(el, type, text){
  if(!el) return;
  el.innerHTML = type === "ok"
    ? `<div class="success" role="status">${esc(text)}</div>`
    : `<div class="error" role="alert">${esc(text)}</div>`;
}
function showError(el, error){
  if(error) console.error(error);
  showMsg(el, "error", errorES(error));
}
/* Desactiva el botón mientras se guarda: evita registros duplicados por doble toque */
async function withBusy(btn, label, fn){
  if(!btn || btn.disabled) return;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  btn.textContent = label;
  try { return await fn(); }
  finally {
    if(btn.isConnected){ btn.disabled = false; btn.removeAttribute("aria-busy"); btn.innerHTML = original; }
  }
}
function emptyHTML(text){ return `<div class="empty">${esc(text)}</div>`; }

/* Diálogo accesible: Escape, clic fuera, foco atrapado y devuelto */
function openDialog(title, bodyHTML){
  const prevFocus = document.activeElement;
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
      <div class="sheet-head">
        <h2 class="sheet-title" id="dlgTitle">${esc(title)}</h2>
        <button type="button" class="icon-btn" data-close aria-label="Cerrar">✕</button>
      </div>
      <div class="sheet-body">${bodyHTML}</div>
    </div>`;
  function close(){
    overlay.remove();
    document.removeEventListener("keydown", onKey);
    document.body.classList.remove("no-scroll");
    if(prevFocus && prevFocus.focus) prevFocus.focus();
  }
  function onKey(e){
    if(e.key === "Escape"){ e.preventDefault(); close(); return; }
    if(e.key === "Tab"){
      const f = [...overlay.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')];
      if(!f.length) return;
      const first = f[0], last = f[f.length-1];
      if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
  }
  overlay.addEventListener("click", (e)=>{ if(e.target === overlay) close(); });
  overlay.querySelector("[data-close]").onclick = close;
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  document.body.classList.add("no-scroll");
  overlay.querySelector("[data-close]").focus();
  return { el: overlay, close };
}

/* ====================== ACCESO ====================== */
function authShell(innerHTML){
  document.body.className = "";
  app.innerHTML = `
    <div class="auth">
      <section class="auth-brand" aria-label="Gymnika">
        ${BRAND_HTML}
        <div class="auth-hero">
          <p class="eyebrow">Gymnika Wellness Center</p>
          <p class="auth-display">Wellness.<br>Recovery.<br><em>Performance.</em></p>
          <p class="auth-lede">Tu espacio para gestionar tu evolución. Reserva tus sesiones, registra tu llegada, revisa tus rutinas de ejercicios y sigue tu evolución con tu coach.</p>
        </div>
        <ul class="auth-facts">
          <li><strong>Asesoría</strong><span>y reinserción deportiva</span></li>
          <li><strong>Entrenamiento</strong><span>dirigido y planificado</span></li>
        </ul>
      </section>
      <main class="auth-form">
        <div class="auth-form-inner">${innerHTML}</div>
      </main>
    </div>`;
}

function renderAuth(notice){
  authShell(`
    <h1>Bienvenido a Gymnika</h1>
    <p class="lede" style="margin-top:10px">Ingresa con tu correo o crea tu cuenta para reservar tus sesiones.</p>
    <div class="tabs" role="tablist" aria-label="Acceso">
      <button type="button" class="tab" role="tab" id="tabLogin" aria-controls="authCard">Iniciar sesión</button>
      <button type="button" class="tab" role="tab" id="tabSignup" aria-controls="authCard">Registrarme</button>
    </div>
    <div class="card" id="authCard" role="tabpanel"></div>
  `);
  document.getElementById("tabLogin").onclick = ()=>{ setAuthTab(true); };
  document.getElementById("tabSignup").onclick = ()=>{ setAuthTab(false); };
  document.querySelector('[role="tablist"]').addEventListener("keydown", (e)=>{
    if(e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const toLogin = document.getElementById("tabLogin").getAttribute("aria-selected") !== "true";
    setAuthTab(toLogin);
    document.getElementById(toLogin ? "tabLogin" : "tabSignup").focus();
  });
  setAuthTab(true);
  if(notice) showMsg(document.getElementById("authMsg"), "error", notice);
}

function setAuthTab(isLogin){
  const tl = document.getElementById("tabLogin"), ts = document.getElementById("tabSignup");
  tl.setAttribute("aria-selected", String(isLogin));
  ts.setAttribute("aria-selected", String(!isLogin));
  tl.tabIndex = isLogin ? 0 : -1;
  ts.tabIndex = isLogin ? -1 : 0;
  const card = document.getElementById("authCard");
  card.setAttribute("aria-labelledby", isLogin ? "tabLogin" : "tabSignup");
  if(isLogin){
    card.innerHTML = `
      <form id="loginForm" novalidate>
        <label for="loginEmail" style="margin-top:0">Email</label>
        <input type="email" id="loginEmail" autocomplete="email" inputmode="email" placeholder="nombre@correo.com">
        <label for="loginPass">Contraseña</label>
        <input type="password" id="loginPass" autocomplete="current-password" placeholder="••••••••">
        <div class="forgot-row"><button type="button" class="btn-link" id="btnForgot">¿Olvidaste tu contraseña?</button></div>
        <button type="submit" class="btn-primary" id="btnLogin" style="margin-top:10px">Entrar</button>
        <div id="authMsg" aria-live="polite"></div>
      </form>
    `;
    document.getElementById("loginForm").onsubmit = (e)=>{ e.preventDefault(); doLogin(); };
    document.getElementById("btnForgot").onclick = ()=> renderForgot(document.getElementById("loginEmail").value.trim());
  } else {
    card.innerHTML = `
      <form id="signupForm" novalidate>
        <div class="form-grid">
          <p class="eyebrow form-section">Tu cuenta</p>
          <div class="full"><label for="suNombre">Nombre completo<span class="req" aria-hidden="true">*</span></label><input type="text" id="suNombre" autocomplete="name" placeholder="Tu nombre" required></div>
          <div class="full"><label for="suEmail">Email<span class="req" aria-hidden="true">*</span></label><input type="email" id="suEmail" autocomplete="email" inputmode="email" placeholder="nombre@correo.com" required></div>
          <div><label for="suPass">Contraseña<span class="req" aria-hidden="true">*</span></label><input type="password" id="suPass" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required></div>
          <div><label for="suPass2">Confirmar contraseña<span class="req" aria-hidden="true">*</span></label><input type="password" id="suPass2" autocomplete="new-password" placeholder="Repite la contraseña" required></div>
          <p class="eyebrow form-section">Tus datos</p>
          ${registroCamposHTML({}, "su_")}
          ${terminosCheckHTML("su_")}
        </div>
        <button type="submit" class="btn-primary" id="btnSignup">Crear cuenta</button>
        <div id="authMsg" aria-live="polite"></div>
      </form>
    `;
    activarLinksTerminos(card);
    document.getElementById("signupForm").onsubmit = (e)=>{ e.preventDefault(); doSignup(); };
  }
  ojosContrasena(card);
}

/* Ojo para ver lo que se escribe en la contraseña y poder corregirlo */
const OJO_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
const OJO_TACHADO_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.5M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>`;
function ojosContrasena(root){
  (root || document).querySelectorAll('input[type="password"]:not([data-ojo])').forEach(inp => {
    inp.dataset.ojo = "1";
    const caja = document.createElement("div");
    caja.className = "pass-wrap";
    inp.parentNode.insertBefore(caja, inp);
    caja.appendChild(inp);
    const b = document.createElement("button");
    b.type = "button"; b.className = "pass-ojo";
    b.setAttribute("aria-label", "Mostrar contraseña"); b.setAttribute("aria-pressed", "false");
    b.innerHTML = OJO_SVG;
    b.onclick = ()=>{
      const ver = inp.type === "password";
      inp.type = ver ? "text" : "password";
      b.setAttribute("aria-pressed", String(ver));
      b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Mostrar contraseña");
      b.innerHTML = ver ? OJO_TACHADO_SVG : OJO_SVG;
      inp.focus();
    };
    caja.appendChild(b);
  });
}

/* ---- Olvidé mi contraseña: Supabase envía un enlace para crear una nueva ---- */
function renderForgot(emailPrevio){
  const card = document.getElementById("authCard");
  if(!card) return;
  card.innerHTML = `
    <form id="forgotForm" novalidate>
      <h2 style="margin-bottom:6px">Recupera tu acceso</h2>
      <p class="muted" style="margin-bottom:4px">Escribe tu email y te enviaremos un enlace para crear una contraseña nueva.</p>
      <label for="forgotEmail">Email</label>
      <input type="email" id="forgotEmail" autocomplete="email" inputmode="email" placeholder="nombre@correo.com" value="${esc(emailPrevio || "")}">
      <button type="submit" class="btn-primary" id="btnForgotSend">Enviar enlace</button>
      <button type="button" class="btn-link" id="btnBackLogin" style="margin-top:8px;padding-left:0">← Volver a iniciar sesión</button>
      <div id="forgotMsg" aria-live="polite"></div>
    </form>
  `;
  document.getElementById("forgotEmail").focus();
  document.getElementById("btnBackLogin").onclick = ()=> setAuthTab(true);
  document.getElementById("forgotForm").onsubmit = (e)=>{ e.preventDefault(); doForgot(); };
}
async function doForgot(){
  const btn = document.getElementById("btnForgotSend");
  await withBusy(btn, "Enviando…", async ()=>{
    const email = document.getElementById("forgotEmail").value.trim();
    const msg = document.getElementById("forgotMsg");
    if(!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){ showMsg(msg, "error", "Escribe un email válido."); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if(error){ showError(msg, error); return; }
    showMsg(msg, "ok", "Si ese email tiene una cuenta, te llegará un correo con un enlace para crear tu nueva contraseña. Revisa también la carpeta de spam.");
  });
}
function renderNewPassword(){
  if(document.getElementById("newPassForm")) return;
  authShell(`
    <p class="eyebrow">Recuperar acceso</p>
    <h1>Crea tu nueva contraseña</h1>
    <p class="lede" style="margin:10px 0 20px">Elige una contraseña de al menos 6 caracteres. Después entrarás directo a tu ficha.</p>
    <div class="card">
      <form id="newPassForm" novalidate>
        <label for="newPass" style="margin-top:0">Nueva contraseña</label>
        <input type="password" id="newPass" autocomplete="new-password" placeholder="Mínimo 6 caracteres">
        <label for="newPass2">Repite la contraseña</label>
        <input type="password" id="newPass2" autocomplete="new-password" placeholder="Repite la contraseña">
        <button type="submit" class="btn-primary" id="btnNewPass">Guardar contraseña</button>
        <div id="newPassMsg" aria-live="polite"></div>
      </form>
    </div>
  `);
  ojosContrasena(document.getElementById("newPassForm"));
  document.getElementById("newPass").focus();
  document.getElementById("newPassForm").onsubmit = (e)=>{
    e.preventDefault();
    const btn = document.getElementById("btnNewPass");
    withBusy(btn, "Guardando…", async ()=>{
      const p1 = document.getElementById("newPass").value;
      const p2 = document.getElementById("newPass2").value;
      const msg = document.getElementById("newPassMsg");
      if(p1.length < 6){ showMsg(msg, "error", "La contraseña debe tener al menos 6 caracteres."); return; }
      if(p1 !== p2){ showMsg(msg, "error", "Las contraseñas no coinciden."); return; }
      const { error } = await sb.auth.updateUser({ password: p1 });
      if(error){ showError(msg, error); return; }
      recoveryMode = false;
      showMsg(msg, "ok", "Contraseña actualizada. Entrando a tu ficha…");
      setTimeout(()=>{ bootAfterAuth(); }, 1200);
    });
  };
}

async function doLogin(){
  const btn = document.getElementById("btnLogin");
  await withBusy(btn, "Entrando…", async ()=>{
    const email = document.getElementById("loginEmail").value.trim();
    const pass = document.getElementById("loginPass").value;
    const msg = document.getElementById("authMsg");
    if(!email || !pass){ showMsg(msg, "error", "Completa email y contraseña."); return; }
    const { error } = await sb.auth.signInWithPassword({ email, password: pass });
    if(error){ showError(msg, error); return; }
    prepararTraspasoIOS(email, pass);
    await bootAfterAuth();
  });
}

async function doSignup(){
  const btn = document.getElementById("btnSignup");
  await withBusy(btn, "Creando cuenta…", async ()=>{
    const nombre = document.getElementById("suNombre").value.trim();
    const email = document.getElementById("suEmail").value.trim();
    const pass = document.getElementById("suPass").value;
    const pass2 = document.getElementById("suPass2").value;
    const msg = document.getElementById("authMsg");
    if(!nombre || !email || !pass || !pass2){ showMsg(msg, "error", "Completa tu nombre, email y contraseña."); return; }
    if(pass.length < 6){ showMsg(msg, "error", "La contraseña debe tener al menos 6 caracteres."); return; }
    if(pass !== pass2){ showMsg(msg, "error", "Las contraseñas no coinciden."); return; }
    /* El programa (ejercicios correctivos, performance o transición) ya no se elige al registrarse: lo asigna un master coach */
    const { payload: fichaPayload, falta } = registroDatos("su_", null);
    if(falta){ showMsg(msg, "error", falta); return; }
    if(!document.getElementById("su_terminos").checked){ showMsg(msg, "error", "Para crear tu cuenta debes aceptar los términos y condiciones."); return; }
    fichaPayload.nombre = nombre;
    fichaPayload.acepto_terminos_at = new Date().toISOString();
    /* La cuenta se crea ya confirmada (sin correo de confirmación) y la app entra sola */
    /* Respaldo: si el servidor todavía exige el programa, se le pide aquí mismo y la cuenta se crea igual */
    const progResp = document.querySelector('input[name="su_prog_resp"]:checked');
    const { error: regErr } = await sb.functions.invoke("registro", { body: {
      email, password: pass, nombre, acepto_terminos: true,
      telefono: fichaPayload.telefono, fecha_nacimiento: fichaPayload.fecha_nacimiento, lesiones: fichaPayload.lesiones,
      ...(progResp ? { categoria: progResp.value } : {})
    } });
    if(regErr){
      let texto = "No pudimos crear tu cuenta. Revisa tu internet e inténtalo de nuevo.", detalle = false;
      try { const det = regErr.context && await regErr.context.json(); if(det && det.error){ texto = det.error; detalle = true; } } catch { /* sin detalle */ }
      if(detalle && !progResp && !/ya existe/i.test(texto) && !document.getElementById("suProgResp")){
        msg.insertAdjacentHTML("beforebegin", `<fieldset id="suProgResp" class="su-prog-resp"><legend>¿A qué vienes a Gymnika?</legend>
          ${["terapia", "fortalecimiento", "transicion"].map(c => `<label><input type="radio" name="su_prog_resp" value="${c}"> ${esc(CATEGORIAS[c].nombre)}</label>`).join("")}</fieldset>`);
        texto = "Elige tu programa y vuelve a tocar «Crear cuenta».";
      }
      showMsg(msg, "error", texto);
      return;
    }
    const { error } = await sb.auth.signInWithPassword({ email, password: pass });
    if(error){ showError(msg, error); return; }
    prepararTraspasoIOS(email, pass);
    await bootAfterAuth();
    /* Recién registrado en el teléfono: los pasos para dejar Gymnika en su pantalla de inicio */
    if(esTelefono() && !appInstalada()) setTimeout(abrirGuiaInstalar, 700);
  });
}

/* ====================== SESIÓN EN LA APP INSTALADA (IPHONE) ======================
   En iPhone la app instalada en la pantalla de inicio no comparte la sesión con Safari: pedía la contraseña otra vez.
   Al entrar o registrarse en Safari se abre una segunda sesión aparte y se deja en la caché del sitio (CacheStorage,
   que sí comparten Safari y la app instalada). La app instalada la toma la primera vez que se abre y la borra.
   En Android la app instalada ya comparte la sesión con Chrome. */
const TRASPASO = { cache: "gymnika-traspaso", url: "/__traspaso-sesion" };
async function prepararTraspasoIOS(email, password){
  if(!esIOS() || appInstalada() || !("caches" in window)) return;
  try{
    const aparte = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "gymnika-traspaso" } });
    const { data, error } = await aparte.auth.signInWithPassword({ email, password });
    if(error || !data || !data.session) return;
    const cache = await caches.open(TRASPASO.cache);
    await cache.put(TRASPASO.url, new Response(JSON.stringify({ rt: data.session.refresh_token, t: Date.now() }), { headers: { "Content-Type": "application/json" } }));
  } catch { /* sin caché: tendrá que entrar una vez en la app instalada */ }
}
async function tomarTraspasoIOS(){
  if(!appInstalada() || !("caches" in window)) return false;
  try{
    const cache = await caches.open(TRASPASO.cache);
    const r = await cache.match(TRASPASO.url);
    if(!r) return false;
    await caches.delete(TRASPASO.cache);
    const d = await r.json();
    if(!d || !d.rt || Date.now() - Number(d.t || 0) > 60 * 86400000) return false;
    const { data, error } = await sb.auth.refreshSession({ refresh_token: d.rt });
    return !error && !!(data && data.session);
  } catch { return false; }
}
function borrarTraspaso(){ try{ if("caches" in window) caches.delete(TRASPASO.cache); } catch { /* sin caché */ } }

async function doLogout(){
  stopInbox();
  quitarSuscripcionTareas();
  quitarBitacoraEnVivo();
  quitarChat();
  await quitarPushDispositivo();
  avisoPagos.vistos = null; avisoPagos.forzar = true;
  borrarTraspaso();
  document.getElementById("modalPago")?.remove();
  miradorUI.turno = null; miradorUI.pend = []; miradorUI.vistos = new Set(); miradorUI.borradores = {};
  document.getElementById("modalMirador")?.remove(); document.getElementById("miradorFab")?.remove();
  /* Solo cierra la sesión de este dispositivo: las demás (teléfono, tablet de recepción) siguen abiertas */
  await sb.auth.signOut({ scope: "local" });
  state = { session: null, profile: null, viewingAthleteId: null, athleteList: [], search: "", renderToken: state.renderToken + 1, detail: null };
  if(location.hash) history.replaceState(null, "", location.pathname + location.search);
  renderAuth();
}

/* ====================== MACROCICLO ====================== */
const MACRO_START = new Date("2026-09-07T00:00:00");
/* Fuente: Macrociclo Gymnika · Documento Master 2026-2027.
   El primer ciclo dura 20 semanas; desde el segundo (25 ene 2027) duran 21, porque la Fase 2 suma una semana.
   "hasta" de MACRO_PHASES es el del primer ciclo; fasesDeCiclo() da el de cada ciclo. */
const MACRO_CICLOS = [
  { semanas: 20, hasta: [6, 8, 13, 16, 18, 20] },
  { semanas: 21, hasta: [6, 9, 14, 17, 19, 21] }
];
function macroCiclo(n){ return MACRO_CICLOS[Math.min(Math.max(n, 1), MACRO_CICLOS.length) - 1]; }
/* Semana absoluta (0 = primera semana del primer ciclo) -> ciclo, semana dentro del ciclo, total y semana absoluta en que empieza */
function macroPos(abs){
  let ciclo = 1, inicioAbs = 0;
  while(abs >= inicioAbs + macroCiclo(ciclo).semanas){ inicioAbs += macroCiclo(ciclo).semanas; ciclo++; }
  return { ciclo, semana: abs - inicioAbs + 1, total: macroCiclo(ciclo).semanas, inicioAbs };
}
function fasesDeCiclo(ciclo){
  const hasta = macroCiclo(ciclo).hasta;
  return MACRO_PHASES.map((p, i) => ({ ...p, hasta: hasta[i] }));
}
const MACRO_PHASES = [
  { hasta: 6, nombre: "Miofibrilar", num: "1" },
  { hasta: 8, nombre: "Sarcoplasmático", num: "2" },
  { hasta: 13, nombre: "Fuerza Explosiva", num: "3" },
  { hasta: 16, nombre: "Pliometría extensiva", num: "4a" },
  { hasta: 18, nombre: "Pliometría intensiva", num: "4b" },
  { hasta: 20, nombre: "Cierre", num: "" }
];
const MACRO_PHASE_INFO = {
  "Miofibrilar": {
    objetivo: "Fuerza máxima, base del ciclo.",
    que_es: "Fuerza máxima en los cuatro patrones, con cargas que suben de un punto conservador a un pico en la semana 5 y descarga en la semana 6.",
    para_que: "La fuerza es la base de la potencia y la reactividad de las fases siguientes.",
    caracteristicas: [
      "3-5 series × 3-6 repeticiones en los ejercicios principales.",
      "Intensidad de RPE 7 a 9, con el pico en la semana 5.",
      "Descansos de 2 a 3 minutos.",
      "Nadie trabaja al fallo en esta fase.",
      "Semana 5: prueba de fuerza. Semana 6: descarga con volumen reducido."
    ]
  },
  "Sarcoplasmático": {
    objetivo: "Capacidad de trabajo y densidad.",
    que_es: "Capacidad de trabajo y tolerancia al volumen: más repeticiones con cerca del 70 % de tu máximo en cada ejercicio y descansos cortos.",
    para_que: "Preparar al grupo para sostener trabajo denso antes de la fase de potencia.",
    caracteristicas: [
      "3-4 series × 10-12 repeticiones con cerca del 70 % del máximo.",
      "Descansos de 60-90 segundos.",
      "El peso se mantiene; cada semana suben las series o las repeticiones.",
      "Se entrena por volumen y densidad."
    ]
  },
  "Fuerza Explosiva": {
    objetivo: "Convertir fuerza en velocidad.",
    que_es: "Convertir la fuerza de la Fase 1 en velocidad con contraste francés: en cada patrón, un ejercicio pesado, uno isométrico, uno explosivo y uno asistido, uno tras otro.",
    para_que: "Combinar el trabajo pesado y el explosivo mejora la potencia más que cualquiera de los dos por separado.",
    caracteristicas: [
      "Contraste de 4 partes por patrón: pesado (3 repeticiones) → isométrico (10 segundos) → explosivo (3) → asistido con banda (3).",
      "3 a 4 rondas, con 2'30-3' de descanso entre rondas.",
      "Máximo 25 saltos por sesión.",
      "La serie se corta si la velocidad cae a simple vista."
    ]
  },
  "Pliometría extensiva": {
    objetivo: "Tolerancia del tejido al impacto.",
    que_es: "Muchos contactos con el suelo de baja intensidad: rebotes, cambios de dirección y agilidad.",
    para_que: "Preparar el tejido para el impacto antes de la pliometría intensiva.",
    caracteristicas: [
      "60-100 contactos de baja intensidad por sesión, subiendo semana a semana.",
      "La fuerza se mantiene con 2 series × 3 a cerca del 80 % del máximo.",
      "La pliometría va al inicio de la sesión, con el cuerpo fresco.",
      "Al final de la fase el coach evalúa los criterios de ingreso a la intensiva."
    ]
  },
  "Pliometría intensiva": {
    objetivo: "Reactividad máxima.",
    que_es: "Pocos contactos de máxima intensidad, solo para quien cumple los criterios de ingreso.",
    para_que: "Desarrollar la reactividad máxima.",
    caracteristicas: [
      "30-50 contactos de alta intensidad por sesión.",
      "Solo en R1 y R3, con al menos 48 h entre ellas.",
      "Criterios de ingreso: aterrizaje estable, dolor ≤2/10, base de fuerza y asistencia mínima a la extensiva.",
      "Quien no los cumple sigue en extensiva con progresión de complejidad."
    ]
  },
  "Cierre": {
    objetivo: "Preparación para reiniciar.",
    que_es: "Las dos últimas semanas del ciclo: pruebas, reclasificación y transición al próximo ciclo.",
    para_que: "Medir lo ganado, reclasificar aptos y no aptos por patrón y llegar recuperados a la semana 1 del próximo ciclo.",
    caracteristicas: [
      "Penúltima semana: pruebas (saltos primero, fuerza después) y el resto de la sesión a RPE 6.",
      "Última semana: transición con rutinas de descarga y técnica de los principales de la Fase 1 a RPE 5-6.",
      "Se fijan las cargas de referencia para la semana 1 del próximo ciclo."
    ]
  }
};
const PHASE_SHORT = {
  "Miofibrilar": "Miofib.",
  "Sarcoplasmático": "Sarcop.",
  "Fuerza Explosiva": "Explosiva",
  "Pliometría extensiva": "Plio. ext.",
  "Pliometría intensiva": "Plio. int.",
  "Cierre": "Cierre"
};
function sumarDias(fecha, dias){
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}
function fmtDia(d, conAnio = true){
  return `${d.getDate()} ${MESES[d.getMonth()]}${conAnio ? " " + d.getFullYear() : ""}`;
}
/* Fechas de una fase dentro del ciclo actual */
function rangoFase(nombre){
  const est = macrocicloEstado();
  const fases = fasesDeCiclo(est.ciclo);
  const i = fases.findIndex(p => p.nombre === nombre);
  if(i < 0) return null;
  const desde = i === 0 ? 1 : fases[i-1].hasta + 1;
  const hasta = fases[i].hasta;
  const base = est.inicioAbs * 7;
  return {
    desde, hasta,
    inicio: sumarDias(MACRO_START, base + (desde - 1) * 7),
    fin: sumarDias(MACRO_START, base + hasta * 7 - 1)
  };
}
function openPhaseInfo(faseName){
  const info = MACRO_PHASE_INFO[faseName];
  if(!info) return;
  const fase = MACRO_PHASES.find(p => p.nombre === faseName);
  const r = rangoFase(faseName);
  const titulo = (fase && fase.num ? `Fase ${fase.num} · ` : "") + faseName;
  openDialog(titulo, `
    ${r ? `<p class="muted">Semanas ${r.desde}-${r.hasta} · ${fmtDia(r.inicio, r.inicio.getFullYear() !== r.fin.getFullYear())} al ${fmtDia(r.fin)}</p>` : ""}
    <h3>Objetivo</h3>
    <p>${esc(info.objetivo)}</p>
    <h3>¿Qué es?</h3>
    <p>${esc(info.que_es)}</p>
    <h3>¿Para qué sirve?</h3>
    <p>${esc(info.para_que)}</p>
    <h3>Características</h3>
    <ul>${info.caracteristicas.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>
  `);
}
function macrocicloEstado(){
  const now = new Date();
  const diffDias = Math.floor((now - MACRO_START) / 86400000);
  if(diffDias < 0) return { antes: true, semana: 0, ciclo: 1, fase: null, total: macroCiclo(1).semanas, inicioAbs: 0 };
  const pos = macroPos(Math.floor(diffDias / 7));
  return {
    antes: false,
    semana: pos.semana,
    ciclo: pos.ciclo,
    total: pos.total,
    inicioAbs: pos.inicioAbs,
    fase: fasesDeCiclo(pos.ciclo).find(p => pos.semana <= p.hasta)?.nombre || null
  };
}
/* "Macrociclo 2026-2027": años del ciclo en curso */
function etiquetaCiclo(est){
  const ini = sumarDias(MACRO_START, est.inicioAbs * 7);
  const fin = sumarDias(ini, est.total * 7 - 1);
  return "Macrociclo " + ini.getFullYear() + (fin.getFullYear() !== ini.getFullYear() ? "-" + fin.getFullYear() : "");
}
function semanaDeFecha(fechaStr){
  const d = parseFecha(fechaStr); if(!d) return null;
  const diff = Math.floor((d - MACRO_START) / 86400000);
  if(diff < 0) return null;
  const pos = macroPos(Math.floor(diff / 7));
  return { semana: pos.semana, ciclo: pos.ciclo };
}
function renderMacro(eventos, animate){
  const box = document.getElementById("macroCard");
  if(!box) return;
  const est = macrocicloEstado();
  const comps = {};
  (eventos || []).filter(e => e.tipo === "competencia").forEach(e=>{
    const s = semanaDeFecha(e.fecha);
    if(s && s.ciclo === est.ciclo) (comps[s.semana] = comps[s.semana] || []).push(e);
  });
  let desde = 1;
  const grupos = fasesDeCiclo(est.ciclo).map(p=>{
    const semanas = [];
    for(let w = desde; w <= p.hasta; w++) semanas.push(w);
    const rango = desde === p.hasta ? `${desde}` : `${desde}–${p.hasta}`;
    const rangoHTML = desde === p.hasta ? `${desde}` : `${desde}<span class="hasta">–${p.hasta}</span>`;
    desde = p.hasta + 1;
    const actual = !est.antes && p.nombre === est.fase;
    const celdas = semanas.map(w=>{
      const cls = ["macro-cell"];
      if(!est.antes && w < est.semana) cls.push("done");
      if(!est.antes && w === est.semana) cls.push("current");
      if(comps[w]) cls.push("has-comp");
      const t = `Semana ${w}` + (comps[w] ? " · Competencia: " + comps[w].map(c=>c.titulo).join(", ") : "");
      return `<span class="${cls.join(" ")}" style="--i:${w}" title="${esc(t)}"></span>`;
    }).join("");
    return `
      <div class="macro-group${actual ? " is-current" : ""}" style="flex:${semanas.length} 1 0">
        <div class="macro-cells" aria-hidden="true">${celdas}</div>
        <button type="button" class="macro-label" data-fase="${esc(p.nombre)}" aria-label="${esc(p.nombre)}, semanas ${rango}${actual ? ", fase actual" : ""}. Ver en qué consiste">
          <span class="macro-name"><span class="full">${esc(p.nombre)}</span><span class="short">${esc(PHASE_SHORT[p.nombre] || p.nombre)}</span></span>
          <span class="macro-range"><span class="pre">Sem. </span>${rangoHTML}</span>
        </button>
      </div>`;
  }).join("");
  const inicio = `${MACRO_START.getDate()} ${MESES[MACRO_START.getMonth()]}`;
  box.classList.toggle("animate", !!animate);
  box.classList.remove("is-in");
  box.innerHTML = `
    <div class="macro-head">
      <div>
        <p class="eyebrow">${esc(etiquetaCiclo(est))}</p>
        <h2 class="macro-title">${est.antes
          ? `Empieza el ${inicio}`
          : `Semana <span class="num">${est.semana}</span><span class="of"> de ${est.total}</span>`}</h2>
      </div>
      ${est.fase ? `<button type="button" class="phase-chip" data-fase="${esc(est.fase)}">Fase actual: <strong>${esc(est.fase)}</strong><span aria-hidden="true">→</span></button>` : ""}
    </div>
    <div class="macro-track">${grupos}</div>
    <div class="macro-foot muted">
      <span><i class="key key-done"></i>Completadas</span>
      <span><i class="key key-now"></i>Semana actual</span>
      <span><i class="key key-next"></i>Por venir</span>
      ${Object.keys(comps).length ? `<span><i class="key key-comp"></i>Competencia</span>` : ""}
      <span>Toca una fase para ver en qué consiste.</span>
    </div>
  `;
  box.querySelectorAll("[data-fase]").forEach(b=>{ b.onclick = ()=> openPhaseInfo(b.dataset.fase); });
  if(animate){
    requestAnimationFrame(()=> requestAnimationFrame(()=> box.classList.add("is-in")));
  }
}

/* ====================== ARRANQUE ====================== */
/* Registro simple: solo nombre, fecha de nacimiento (edad), teléfono y, si viene a terapia, su lesión. Lo demás se completa después en "Mi ficha". */
const FICHA_REQUIRED = ["nombre","fecha_nacimiento","telefono"];
const pideLesion = (cat)=> cat === "terapia" || cat === "transicion";
const vacio = (x)=> x === null || x === undefined || String(x).trim() === "";
function isProfileComplete(p){
  return FICHA_REQUIRED.every(k => !vacio(p[k]))
    && !!p.acepto_terminos_at
    && (!pideLesion(p.categoria) || !vacio(p.lesiones));
}
/* Si la ficha quedó incompleta pero la cuenta trae los datos del registro (confirmó el correo después), se copian solos */
async function completarDesdeRegistro(profile, user){
  const m = (user && user.user_metadata) || {};
  const parche = {};
  if(vacio(profile.nombre) && !vacio(m.nombre)) parche.nombre = String(m.nombre).trim();
  if(vacio(profile.telefono) && !vacio(m.telefono)) parche.telefono = String(m.telefono).trim();
  if(vacio(profile.fecha_nacimiento) && /^\d{4}-\d{2}-\d{2}$/.test(m.fecha_nacimiento || "")) parche.fecha_nacimiento = m.fecha_nacimiento;
  if(vacio(profile.lesiones) && !vacio(m.lesiones)) parche.lesiones = String(m.lesiones).trim();
  if(!profile.acepto_terminos_at && m.acepto_terminos === "true") parche.acepto_terminos_at = new Date().toISOString();
  if(!Object.keys(parche).length) return profile;
  const { error } = await sb.from("profiles").update(parche).eq("id", profile.id);
  if(error){ console.error(error); return profile; }
  return { ...profile, ...parche };
}

async function bootAfterAuth(){
  let { data: { session } } = await sb.auth.getSession();
  /* App recién instalada en iPhone: toma la sesión que dejó Safari */
  if(!session && !recoveryMode && await tomarTraspasoIOS()) ({ data: { session } } = await sb.auth.getSession());
  if(recoveryMode){
    if(session){ renderNewPassword(); return; }
    recoveryMode = false;
    renderAuth("El enlace para cambiar tu contraseña expiró o ya se usó. Pide uno nuevo con «¿Olvidaste tu contraseña?».");
    return;
  }
  if(recoveryError){
    recoveryError = false;
    renderAuth("El enlace para cambiar tu contraseña expiró o ya se usó. Pide uno nuevo con «¿Olvidaste tu contraseña?».");
    return;
  }
  if(!session){ renderAuth(planes.checkinPendiente ? "Inicia sesión para registrar tu asistencia." : undefined); return; }
  state.session = session;
  const { data: profile, error } = await sb.from("profiles").select("*").eq("id", session.user.id).single();
  if(error || !profile){
    const sinFila = error && (error.code === "PGRST116" || /0 rows|no rows/i.test((error.message || "") + " " + (error.details || "")));
    /* Sin internet o servidor lento: la sesión sigue guardada; se ofrece reintentar en vez de pedir la contraseña */
    if(error && !sinFila && !/jwt|refresh token|401|403/i.test((error.message || "") + " " + (error.code || ""))){ renderSinConexion(); return; }
    renderAuth(error && !sinFila ? errorES(error) : null);
    return;
  }
  state.profile = profile;
  if(esEquipo(profile)){
    /* El coach escanea el QR de recepción para iniciar su turno */
    const codigoTurno = tomarCheckinPendiente();
    await renderCoachHome();
    if(codigoTurno) iniciarTurnoConQR(codigoTurno);
    return;
  }
  if(!isProfileComplete(profile)) state.profile = await completarDesdeRegistro(profile, session.user);
  if(!isProfileComplete(state.profile)){ renderCompleteProfileGate(state.profile); return; }
  await renderAthleteHome();
  const codigo = tomarCheckinPendiente();
  if(codigo) procesarCheckin(codigo);
}

function renderSinConexion(){
  document.body.className = "";
  app.innerHTML = `<div class="boot" role="alert"><span class="boot-mark">GYMNIKA</span>
    <span class="muted">No pudimos conectar. Tu sesión sigue abierta.</span>
    <button type="button" class="btn-primary" id="btnReintentar" style="width:auto;margin-top:14px">Reintentar</button></div>`;
  document.getElementById("btnReintentar").onclick = ()=> bootAfterAuth();
  window.addEventListener("online", ()=>{ if(document.getElementById("btnReintentar")) bootAfterAuth(); }, { once: true });
}

function renderCompleteProfileGate(profile){
  authShell(`
    <p class="eyebrow">Un último paso</p>
    <h1>Completa tus datos</h1>
    <p class="lede" style="margin:10px 0 20px">Solo lo básico para activar tu cuenta. El resto lo puedes completar cuando quieras en «Mi ficha».</p>
    <div class="card" id="gateCard"></div>
    <button type="button" class="btn-link" id="btnLogoutGate" style="margin-top:10px">Salir</button>
  `);
  document.getElementById("btnLogoutGate").onclick = doLogout;
  document.getElementById("gateCard").innerHTML = `<div class="form-grid">
      <div class="full"><label for="g_nombre">Nombre completo<span class="req" aria-hidden="true">*</span></label><input id="g_nombre" autocomplete="name" value="${esc(profile.nombre || "")}" required></div>
      ${registroCamposHTML(profile, "g_")}
      ${profile.acepto_terminos_at ? "" : terminosCheckHTML("g_")}
    </div>
    <button type="button" class="btn-primary" id="btnSaveFichaGate">Guardar y continuar</button>
    <div id="gateMsg" aria-live="polite"></div>`;
  activarLinksTerminos(document.getElementById("gateCard"));
  const btn = document.getElementById("btnSaveFichaGate");
  btn.onclick = ()=> withBusy(btn, "Guardando…", async ()=>{
    const msg = document.getElementById("gateMsg");
    const { payload, falta } = registroDatos("g_", profile.categoria);
    payload.nombre = document.getElementById("g_nombre").value.trim();
    if(!payload.nombre){ showMsg(msg, "error", "Escribe tu nombre completo."); return; }
    if(falta){ showMsg(msg, "error", falta); return; }
    if(!profile.acepto_terminos_at){
      if(!document.getElementById("g_terminos").checked){ showMsg(msg, "error", "Debes aceptar los términos y condiciones para continuar."); return; }
      payload.acepto_terminos_at = new Date().toISOString();
    }
    const { error } = await sb.from("profiles").update(payload).eq("id", profile.id);
    if(error){ showError(msg, error); return; }
    state.profile = { ...profile, ...payload };
    await renderAthleteHome();
    const codigo = tomarCheckinPendiente();
    if(codigo) procesarCheckin(codigo);
  });
}

/* Botón «Atrás» de la barra superior: vuelve un paso (a la pantalla anterior). No sale en la pantalla de inicio. */
function pintarAtras(){
  const b = document.getElementById("btnAtras");
  if(b) b.hidden = ["", "#", "#/", "#/inicio"].includes(location.hash);
}
window.addEventListener("hashchange", pintarAtras);
document.addEventListener("click", (e)=>{
  if(!e.target.closest || !e.target.closest("#btnAtras")) return;
  const abierta = [...document.querySelectorAll(".overlay")].pop();
  if(abierta){ const x = abierta.querySelector("[data-close]"); if(x){ x.click(); return; } }
  if(history.length > 1) history.back(); else location.hash = esEquipo() ? "#/hoy" : "#/inicio";
});
function appbarHTML(tag){
  setTimeout(pintarAtras, 0);
  return `
    <header class="appbar">
      <div class="appbar-inner">
        <button type="button" class="icon-btn btn-atras" id="btnAtras" aria-label="Volver un paso atrás" title="Atrás" hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>Atrás</span></button>
        <a class="brand brand-link" href="${esEquipo() ? "#/hoy" : "#/inicio"}" data-recargar aria-label="Gymnika · actualizar la página">${LOGO_HTML}<span class="mark">GYMNIKA</span><span class="tag">${esc(tag)}</span></a>
        <div class="appbar-user">
          <div class="inbox-wrap">
            <button type="button" class="icon-btn inbox-btn" id="btnInbox" aria-haspopup="dialog" aria-expanded="false" aria-controls="inboxPanel" aria-label="Notificaciones" hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 13.5 5.6 5.4A2 2 0 0 1 7.5 4h9a2 2 0 0 1 1.9 1.4L21 13.5V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4.5Z"/>
                <path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5"/>
              </svg>
              <span class="inbox-badge" id="inboxBadge" hidden></span>
            </button>
            <div class="inbox-panel" id="inboxPanel" role="dialog" aria-label="Notificaciones" hidden></div>
          </div>
          ${esMaster() ? `<a class="top-chat" id="topChat" href="#/chat" aria-label="Chat de MarianI.A. con los atletas" title="Chat de MarianI.A.">${avatarMarianIA("feliz")}<span class="chat-badge" id="topChatBadge" hidden></span></a>` : ""}
          <span class="user-name">${esc(state.profile?.nombre || "")}</span>
          <button type="button" class="btn-link" id="btnLogout">Salir</button>
        </div>
      </div>
    </header>`;
}

/* Cuenta nueva sin programa: lo asigna un master coach (ya no se elige al registrarse) */
function renderSinPrograma(){
  document.body.className = "";
  app.innerHTML = `${appbarHTML("mi ficha")}<main class="athlete-main" id="athleteMain" tabindex="-1">
    <div class="empty sin-programa"><p class="eyebrow">Tu cuenta está lista</p>
      <h1>Falta que tu coach te asigne tu programa</h1>
      <p>Un master coach de Gymnika te ubicará en <strong>Ejercicios correctivos</strong>, <strong>Performance</strong> o <strong>Transición</strong>. Apenas lo haga podrás reservar tus horarios desde aquí.</p>
      <button type="button" class="btn-primary" id="btnVerPrograma" style="width:auto">Ya me lo asignaron · actualizar</button></div></main>`;
  document.getElementById("btnLogout").onclick = doLogout;
  document.getElementById("btnVerPrograma").onclick = ()=> bootAfterAuth();
  initInbox();
}
async function renderAthleteHome(){
  if(!state.profile.categoria && !state.profile.tutor_id){ renderSinPrograma(); return; }
  document.body.className = "";
  app.innerHTML = `${appbarHTML((CATEGORIAS[state.profile.categoria] || {}).nombre || "mi ficha")}<main class="athlete-main" id="athleteMain" tabindex="-1"></main>`;
  document.getElementById("btnLogout").onclick = doLogout;
  initInbox();
  state.viewingAthleteId = state.profile.id;
  await renderAthleteDetail(state.profile, false, document.getElementById("athleteMain"));
  iniciarChatAtleta();
}

/* 60 consejos [título, texto] de Gymnika (6 nov 2026). La misma lista y orden está en private.enviar_consejo_del_dia(),
   que manda el consejo como notificación a las 7:00: si cambia una, cambiar la otra */
const TIPS = [
  ["Respeta tu cansancio", "Si amaneces pesado o arrastras varias noches cortas, baja un cambio: movilidad y respiración en vez de la sesión fuerte. Prueba simple: si a los 10 minutos de calentar el cuerpo no despierta, hoy toca suave. El cansancio es información, no flojera."],
  ["Dormir también es parte del tratamiento", "Lo que trabajamos en sesión se repara mientras duermes. Ponle hora fija a tu cama igual que a tu terapia: acuéstate y levántate a la misma hora, apuntando a 7 horas o más."],
  ["De costado: almohada entre las rodillas", "Si duermes de lado y amaneces con la zona lumbar cargada, pon una almohada entre las rodillas. Así la pierna de arriba no cae ni deja la pelvis girada toda la noche. Boca arriba, la almohada va debajo de las rodillas."],
  ["Revisa la altura de tu almohada", "De costado, la almohada debe llenar el espacio entre el hombro y la oreja, con la nariz alineada con el esternón. Si amaneces con el cuello duro, revisa esa altura antes de culpar al colchón."],
  ["Colchón: ni tabla ni hamaca", "Si tu colchón se hunde donde va la cadera, la columna pasa la noche en curva. Y «mientras más duro, mejor» es un mito: uno de firmeza media suele ir mejor para la espalda."],
  ["El último scroll, sentado y no echado", "Echado con dos almohadas y el mentón al pecho, tu cuello pasa media hora doblado justo antes de ocho horas quieto. Si vas a ver el celular de noche, hazlo sentado y déjalo fuera de la cama."],
  ["Café y pre-entreno: ponles hora de corte", "Si entrenas de noche y a las 12 sigues con los ojos abiertos, revisa el café o el pre-entreno de la tarde. Prueba dos semanas sin cafeína después de las 2 p. m. y compara cómo duermes."],
  ["Lávate los dientes sin colgarte del lavatorio", "Son dos minutos inclinado justo cuando la espalda amanece más rígida. Apoya una mano en el lavatorio y suelta las rodillas, o inclínate desde la cadera con la espalda larga."],
  ["Las medias: trae el pie hacia ti", "Para ponerte medias y zapatillas, siéntate y cruza el tobillo sobre la otra rodilla en vez de doblarte hasta el piso. Si no llegas a esa posición, tu cadera te está diciendo algo: cuéntanoslo en tu próxima sesión."],
  ["La mejor postura es la siguiente", "Ninguna postura aguanta ocho horas, ni la «correcta». Cada 30 o 40 minutos sentado, párate y haz 5 extensiones suaves hacia atrás con las manos en la cintura. Si la extensión duele o te manda dolor a la pierna, no la fuerces y avísanos."],
  ["En cada luz roja, nuca al apoyacabezas", "En el tráfico, la cabeza se va hacia adelante sin que te des cuenta. En cada luz roja lleva el mentón atrás y empuja suave la nuca contra el apoyacabezas: 5 segundos, 3 veces. Debes sentir que el cuello se alarga, no que se aprieta."],
  ["Acomoda el asiento antes de arrancar", "Cadera al fondo del asiento y respaldo apenas inclinado hacia atrás. Si manejas más de 40 minutos, pon una toalla enrollada en la zona lumbar: con ese apoyo la espalda no se hunde y los discos cargan menos."],
  ["Bolsas del mercado: repartidas y pegadas a ti", "Todo el peso en un lado obliga a la columna a inclinarse; lejos del cuerpo, hace palanca. Repártelo en las dos manos, llévalo cerca y camina erguido. Acabas de convertir el mercado en un ejercicio de core."],
  ["Los tragos también cuentan como carga", "Con alcohol el sueño es más ligero y la recuperación del día siguiente se nota. Si mañana tienes sesión fuerte o surf temprano, que hoy sea una noche tranquila."],
  ["Si viene un estornudo, no te dobles", "Con la espalda sensible, toser o estornudar doblado puede doler bastante. Apoya una mano en la mesa o en el muslo y mantén el tronco erguido. Si cada tos te manda dolor a la pierna, corresponde una evaluación en persona."],
  ["Camina soltando los brazos", "En tu caminata de hoy, saca las manos de los bolsillos y guarda el celular. El braceo hace rotar suave la columna en cada paso: es su movilidad más natural. Diez minutos después del almuerzo bastan para empezar."],
  ["Baja al piso una vez al día", "Juega con tus hijos o tu perro, o mira diez minutos de tele desde el suelo. Sentarte y levantarte del piso les pide a caderas, rodillas y columna rangos que la silla nunca usa. Es un movimiento básico que no conviene perder."],
  ["Proteína en las tres comidas", "Músculos y tendones se reconstruyen con lo que comes, no solo con lo que entrenas. Revisa tu plato de hoy: que desayuno, almuerzo y cena tengan una porción de proteína del tamaño de tu palma (huevo, pescado, pollo, menestras)."],
  ["No llegues a entrenar con el tanque vacío", "Si entrenas a las 7 p. m. y tu último bocado fue el almuerzo, llegas sin combustible y la técnica lo paga. Come algo ligero una hora o una hora y media antes: un plátano, un pan con palta o un yogurt."],
  ["El día de descanso también se come bien", "El día que no entrenas es cuando tu cuerpo repara. No es día para saltarte comidas ni para «compensar»: mantén tu proteína y tus verduras igual que un día de sesión."],
  ["Tu cuerpo se adapta y crece en el descanso", "El entrenamiento es el estímulo; la adaptación llega después, cuando descansas, comes y duermes. Por eso tu semana tiene días suaves: no son días perdidos, son los días en que el cuerpo construye lo que le pediste. Ubica hoy cuál es el tuyo."],
  ["Base, Resiliencia, Rendimiento: en ese orden", "Primero recuperas control y movimiento sin dolor. Después haces que el cuerpo tolere carga. Recién entonces buscas rendir. Si hoy quieres saltar a la fase tres, pregúntate si la uno ya está firme."],
  ["Antes de la sesión, respira hacia las costillas", "Echado boca arriba, manos en las costillas bajas: 5 respiraciones lentas, sintiendo que se abren hacia los lados al inhalar y bajan al exhalar. Por ahí empieza la fase Base, porque el diafragma también trabaja para tu tronco."],
  ["Si llegas tarde, recorta el final", "El calentamiento es el ensayo de lo que viene: 5 a 8 minutos moviendo caderas, columna dorsal y hombros, y la primera serie con la mitad del peso. Si el tiempo no alcanza, quita un ejercicio del final, nunca el inicio."],
  ["Sube una sola variable por semana", "O más peso, o más repeticiones, o más días. Nunca las tres a la vez. Así, si aparece una molestia, sabes exactamente qué cambio la provocó y cuánto retroceder."],
  ["Para antes de que cambie la forma", "Si en las últimas repeticiones la espalda se redondea o la rodilla se mete, ya no entrenas el ejercicio: entrenas la compensación. Deja una o dos repeticiones guardadas en cada serie."],
  ["La regla de las 24 horas", "Si después de entrenar una molestia vuelve a su nivel de siempre en menos de un día, la carga estuvo bien. Si mañana sigue más alta, en la próxima sesión baja un escalón."],
  ["Molestia: sigue, ajusta o para", "Sigue si es leve y no cambia tu movimiento. Ajusta, con menos carga o menos rango, si empiezas a compensar. Para y evalúate en persona si es punzante, baja por la pierna, adormece o te quita fuerza."],
  ["Aprende a leer tu dolor", "Muscular: difuso, como cansado, y mejora al moverte. Articular: puntual, aparece en un ángulo o posición específica. Nervioso: quema, corre, hormiguea o adormece. Este último no se entrena encima: se evalúa."],
  ["Tu color de hoy decide tu versión", "Si hoy llegas en naranja o amarillo, te toca una versión más simple del ejercicio. No es retroceder: es entrenar el mismo patrón con la carga que tu espalda tolera hoy, para acercarte al verde."],
  ["Fuerza dos veces por semana, como mínimo", "Caminar, correr o surfear no reemplazan la fuerza. Dos sesiones semanales de cuerpo completo son el piso para un adulto, y le dan a tu columna músculo que la sostenga."],
  ["Cada tejido tiene su reloj", "El músculo responde en semanas; tendones, ligamentos y cartílago necesitan meses. Por eso tu plan sube más lento de lo que tu entusiasmo quisiera. Hoy cumple la carga que te toca, no la que se te antoja."],
  ["Después de una pausa, vuelve a la mitad", "Tras dos semanas o más sin entrenar (viaje, gripe, trabajo), la primera semana va con la mitad del peso o del volumen. El aire y el músculo vuelven antes que tendones y articulaciones, y estos no avisan a tiempo."],
  ["El surf no entrena todo", "En el agua pasas gran parte del tiempo remando: mucho hombro y espalda alta, poca fuerza de piernas y glúteos. Complementarlo con trabajo de cuerpo completo puede ayudar a que tu parada en la tabla siga siendo rápida, sobre todo pasados los 40."],
  ["Del carro al mar, con escala", "Si manejaste 45 minutos hasta la playa, llegas con cadera y espalda dobladas. Antes de ponerte el wetsuit: camina dos o tres minutos, haz 5 extensiones de pie y 10 rotaciones de tronco. Entras al agua con el cuerpo despierto."],
  ["Remaste arqueado: lleva la espalda al otro lado", "Una hora remando es una hora con la zona lumbar en extensión. Al salir, échate boca arriba y lleva las rodillas al pecho durante 5 respiraciones lentas. Debe sentirse como alivio, nunca como dolor que corre a la pierna."],
  ["Centro de gravedad bajo: practica la cuclilla", "Quédate en cuclillas 30 segundos, 3 veces al día, agarrado del marco de una puerta si hace falta y sin dolor de rodilla. Caderas y tobillos que se doblan bien te dejan ir bajo en la tabla, en la cancha o al recoger algo del piso."],
  ["Empieza por tu lado menos hábil", "Pádel, tenis, golf o surf siempre con la misma postura cargan un solo lado. En el gimnasio arranca cada ejercicio por el lado débil y deja que ese lado marque las repeticiones del otro."],
  ["Cucaracheos y pivoteos no son relleno", "Cucaracheos, pivoteos de cadera, gatos: no son el trámite antes de «lo de verdad». Son el trabajo de control que hace posible todo lo demás. Hazlos lentos y con la misma atención que la serie pesada."],
  ["Graba una repetición por semana", "Filma de costado tu sentadilla o tu peso muerto y compárala con la del mes pasado. Lo que sientes y lo que haces no siempre coinciden. Si te deja dudas, trae el video a tu sesión."],
  ["Tu columna no es frágil", "Está hecha para moverse y cargar, y se adapta a lo que le pides con progresión. Cuidarla no es dejar de usarla: es usarla un poco más cada semana."],
  ["Una resonancia no es un destino", "Muchas hernias de disco pueden reducirse con el tiempo y manejo conservador; lo hemos visto en resonancias de control. La imagen importa menos que cómo te mueves hoy y cómo vas progresando."],
  ["El miedo a moverte también se rehabilita", "Después de un episodio de dolor es normal cuidarte de más, y proteger de más también rigidiza. Elige hoy un movimiento que vienes evitando (agacharte, girar) y hazlo lento, en rango cómodo, 5 veces. Si el dolor es fuerte o corre a la pierna, para y avísanos."],
  ["Semana pesada, espalda más sensible", "Si tu espalda se queja más cuando duermes poco y andas estresado, no siempre es que «algo se movió»: un sistema nervioso cansado le sube el volumen al dolor. Esa semana prioriza dormir y moverte suave."],
  ["El cambio se mide en meses", "Tres sesiones medianas por semana durante tres meses cambian más que dos semanas heroicas. Tu proceso es de 3 a 12 meses, no de días. Hoy solo te toca cumplir la de hoy."],
  ["Compárate con tu evaluación inicial", "Tu punto de comparación no es el de al lado ni tú hace diez años: es el día que te evaluamos. ¿Qué haces hoy que ese día no podías? Dilo en voz alta."],
  ["Una semana mala no borra lo avanzado", "La rehabilitación sube en zigzag. Lo que importa es que cada bajón sea más corto y menos intenso que el anterior. Si no es así, avísanos y ajustamos el plan."],
  ["Comprométete solo con los primeros 5 minutos", "Si hoy no hay ganas, haz solo la respiración y el primer ejercicio de tu rutina. Casi siempre el cuerpo pide seguir. Y si no, igual cumpliste lo más importante: no cortar la cadena."],
  ["Una buena sesión es la que puedes repetir", "No midas el entrenamiento por el sudor ni por lo molido que quedaste. La sesión que sirve es la que te deja volver pasado mañana un poco mejor."],
  ["Control de situación: primero suelta el aire", "En el susto (una ola que te revuelca, un tirón en la espalda), lo primero no es reaccionar: exhala largo y ubícate. ¿Qué pasó? ¿Qué puedo hacer ahora? Se practica en frío para que salga en caliente."],
  ["Mañana y noche: 8 repeticiones", "Tu secuencia de movilización funciona por repetición, no por intensidad. Ocho al despertar y ocho antes de dormir valen más que cuarenta el domingo. Pégalas a algo fijo: apagar la alarma y lavarte los dientes de noche."],
  ["Dinos cómo llegas y cómo te vas", "Al empezar y al terminar la sesión, dinos qué sientes y en qué zona, aunque sea poco. Comparar cómo llegas con cómo te vas nos dice si la carga de hoy fue la correcta."],
  ["Párate de la silla sin usar las manos", "Pies debajo de las rodillas, pecho adelante y empuja el piso, sin impulso. Si lo haces cada vez que te levantas, son decenas de sentadillas al día sin ir al gimnasio. Si la rodilla duele, ayúdate con las manos y cuéntanos."],
  ["Vaso chico en el escritorio", "En vez de la botella de un litro, usa un vaso. Cada vez que se acaba, te paras a llenarlo: te hidratas y cortas el tiempo sentado sin poner ninguna alarma."],
  ["Si te suenas el cuello a cada rato", "No suele ser grave, pero si el alivio dura minutos y lo repites cada hora, ese crujido no está resolviendo nada. Esa rigidez pide movimiento o fuerza: cámbialo por 5 retracciones lentas, mentón atrás, como haciendo papada."],
  ["No sueltes la rutina cuando deje de doler", "El dolor suele irse antes de que el tejido esté listo. Dejar los ejercicios apenas te sientes bien es la receta para volver al mismo punto. Completa la fase aunque ya no duela."],
  ["El fin de semana no compensa la semana", "Cinco días de silla y el sábado pichanga, pádel y surf: ese salto de cero a cien es el que el cuerpo resiente. Quince minutos de movimiento tres días de la semana te preparan para el fin de semana."],
  ["La pastilla para entrenar es una señal", "Tomar un antiinflamatorio para aguantar la sesión apaga la alarma, no el problema, y sin alarma es fácil pasarte de carga. Si la necesitas para entrenar, ese día baja la carga y cuéntanoslo."],
  ["Saca la billetera del bolsillo de atrás", "Sentarte sobre ella inclina la pelvis y deja un lado de la zona lumbar torcido todo el trayecto. Antes de manejar o de sentarte a trabajar, pásala al bolsillo de adelante."],
  ["Avisa la molestia en la primera semana", "Una molestia que nos cuentas a tiempo suele resolverse con un ajuste de carga o de posición. La que aguantas callado dos meses ya es otra conversación. Escríbenos o dilo al empezar tu sesión."]
];
/* Consejo del día: cambia una vez al día (antes era una ventana emergente en cada entrada) */
function tipDelDia(){
  const d = new Date();
  const dia = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  const [titulo, texto] = TIPS[dia % TIPS.length];
  return { titulo, texto };
}

/* ====================== INBOX DE NOTIFICACIONES ====================== */
/* Las notificaciones las crea la base de datos (triggers). La app solo las lee y las marca como leídas. */
const inbox = { items: [], enabled: true, timer: null, open: false, cargando: false, vistos: null };
const INBOX_SECCION = {
  consejos: "notasCard", consejo: "tipCard", plan: "nutricionCard", compensacion: "estiramientosCard", ficha: "fichaCard",
  medidas: "medidasCard", fuerza: "fuerzaCard", tiempos: "tiemposCard", eventos: "agendaCard",
  pago: "planCard", reserva: "misReservasCard", sesiones: "planCard", acceso: "planCard", checkin_error: "misReservasCard", recordatorio: "misReservasCard"
};
function tiempoRelativo(iso){
  const d = new Date(iso); if(isNaN(d)) return "";
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if(min < 1) return "Hace un momento";
  if(min < 60) return `Hace ${min} min`;
  const h = Math.round(min / 60);
  if(h < 24) return `Hace ${h} h`;
  const dias = Math.round(h / 24);
  if(dias === 1) return "Ayer";
  if(dias < 7) return `Hace ${dias} días`;
  return fmtDia(d, d.getFullYear() !== new Date().getFullYear());
}
function initInbox(){
  const btn = document.getElementById("btnInbox");
  if(!btn || !inbox.enabled) return;
  btn.hidden = false;
  btn.onclick = (e)=>{ e.stopPropagation(); inbox.open ? closeInbox(true) : openInbox(); };
  stopInbox();
  inbox.timer = setInterval(loadInbox, esEquipo() ? 20000 : 60000);
  loadInbox();
  iniciarPush();
}
function stopInbox(){
  if(inbox.timer){ clearInterval(inbox.timer); inbox.timer = null; }
  inbox.items = []; inbox.open = false; inbox.vistos = null;
}
async function loadInbox(){
  if(!state.profile || !inbox.enabled || inbox.cargando) return;
  inbox.cargando = true;
  try{
    const { data, error } = await sb.from("notificaciones").select("*")
      .eq("user_id", state.profile.id).order("created_at", { ascending: false }).limit(30);
    if(error){
      /* Si la tabla aún no existe en Supabase, el inbox se oculta sin molestar */
      if(/42P01|PGRST205|notificaciones|does not exist|schema cache/i.test((error.code || "") + " " + (error.message || ""))){
        inbox.enabled = false; stopInbox();
        const b = document.getElementById("btnInbox"); if(b) b.hidden = true;
      } else console.error(error);
      return;
    }
    inbox.items = data || [];
    avisarNuevas(inbox.items);
    renderInboxBadge();
    if(inbox.open) renderInboxPanel();
    if(esMaster()) await revisarAvisoPagos();
    if(miradorUI.turno) actualizarMirador();
  } finally { inbox.cargando = false; }
}
/* ====================== VENTANAS EMERGENTES (MASTER) ======================
   Cuando un alumno reserva un horario, el master ve una ventana emergente en la app y, si dio permiso,
   una notificación del sistema en este dispositivo. Funciona mientras la app esté abierta (aunque esté en otra pestaña). */
const TIPOS_EMERGENTES = ["reserva_nueva", "checkin_error", "solicitud_terapia"];
/* Un aviso cuenta como nuevo por id y hora: si la base lo actualiza (mismo alumno en pocos minutos) también se avisa */
const claveAviso = (n)=> n.id + "|" + n.created_at;
function avisarNuevas(items){
  const primeraVez = !inbox.vistos;
  inbox.vistos = inbox.vistos || new Set();
  const nuevas = items.filter(n => !inbox.vistos.has(claveAviso(n)));
  nuevas.forEach(n => inbox.vistos.add(claveAviso(n)));
  /* Alumno: se abrió un cupo en un horario donde está en lista de espera */
  if(!primeraVez && !esEquipo() && nuevas.some(n => n.tipo === "espera_oferta" && !n.leida)) revisarOfertasEspera(state.profile);
  if(primeraVez || !esEquipo()) return;
  const sinLeer = nuevas.filter(n => !n.leida).reverse();
  /* Llegadas con QR: ventana con los que asistieron y un mensaje del coach para cada uno (todo el equipo del área) */
  /* En turno, el Mirador reemplaza esta ventana */
  if(!miradorUI.turno) sinLeer.filter(n => n.tipo === "checkin").forEach(n => mostrarLlegadas(n));
  /* Tareas asignadas: aviso para cualquier coach del equipo */
  sinLeer.filter(n => n.tipo === "tarea").forEach(n => mostrarEmergente(n));
  /* Alguien de fortalecimiento pide entrar sin reserva: ventana para aceptarlo o no */
  if(sinLeer.some(n => n.tipo === "ingreso")) revisarIngresos(true);
  if(!esMaster()) return;
  sinLeer.forEach(n => {
    if(n.tipo === "pago" || n.tipo === "pago_aprobado") notificarSistema(n, "#/pagos");
    else if(TIPOS_EMERGENTES.includes(n.tipo)) mostrarEmergente(n);
  });
}
function notificarSistema(n, destino){
  if(pushUI.activo) return; // con push activo, el aviso del sistema ya llega por el service worker
  try{
    if("Notification" in window && Notification.permission === "granted"){
      const sis = new Notification(n.titulo, { body: n.mensaje || "", tag: n.id, icon: "/icono-192.png", requireInteraction: destino === "#/pagos" });
      sis.onclick = ()=>{ window.focus(); location.hash = destino; sis.close(); };
    }
  } catch { /* algunos navegadores no permiten notificaciones aquí */ }
}

/* ====================== AVISO DE PAGOS (MASTER, PRIORIDAD) ======================
   Se arma con los pagos que siguen pendientes en la base, no con la campanita, así sale siempre:
   al abrir la app o iniciar sesión, al volver a la app después de un rato, y cada vez que entra un pago nuevo.
   También avisa cuando otro master aprobó pagos (aviso 'pago_aprobado').
   Usa <dialog> nativo: queda por encima de todo y no lo frenan los bloqueadores de ventanas emergentes (no abre ventanas nuevas). */
const avisoPagos = { vistos: null, forzar: true, ocultoDesde: 0 };
async function revisarAvisoPagos(){
  if(!esMaster()) return;
  const { data, error } = await sb.from("compras").select("id,user_id,paquete_nombre,monto,moneda,metodo,created_at")
    .eq("estado", "pendiente").order("created_at", { ascending: false });
  if(error){ console.error(error); return; }
  const pend = data || [];
  const aprob = inbox.items.filter(n => n.tipo === "pago_aprobado" && !n.leida);
  const claves = [...pend.map(c => "c" + c.id), ...aprob.map(n => "n" + claveAviso(n))];
  const hayNuevos = !avisoPagos.vistos || claves.some(k => !avisoPagos.vistos.has(k));
  avisoPagos.vistos = new Set(claves);
  const badge = document.getElementById("navPagosBadge");
  if(badge){ badge.hidden = !pend.length; badge.textContent = String(pend.length); }
  const abierto = document.getElementById("modalPago");
  const forzar = avisoPagos.forzar; avisoPagos.forzar = false;
  if(!pend.length && !aprob.length){ if(abierto) cerrarAvisoPagos(abierto); return; }
  if(abierto || forzar || hayNuevos) pintarAvisoPagos(pend, aprob);
}
function nombreAlumno(id){ return (state.athleteList.find(a => a.id === id) || {}).nombre || "Alumno"; }
function listaNombres(nombres){ return nombres.length > 1 ? nombres.slice(0, -1).join(", ") + " y " + nombres[nombres.length - 1] : (nombres[0] || ""); }
/* Se cierra quitándolo del todo en el mismo momento (sin esperar el evento "close"), para que un aviso nuevo nunca se mezcle con el que se cierra */
function cerrarAvisoPagos(dlg){
  const ids = (dlg.dataset.aprob || "").split(",").filter(Boolean);
  if(dlg.open) dlg.close();
  dlg.remove();
  if(ids.length) marcarLeida(ids);
}
function pintarAvisoPagos(pend, aprob){
  let dlg = document.getElementById("modalPago");
  const nuevo = !dlg;
  if(nuevo){
    dlg = document.createElement("dialog");
    dlg.id = "modalPago"; dlg.className = "modal-pago";
    dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-labelledby", "mpTitulo");
    document.body.appendChild(dlg);
    dlg.addEventListener("cancel", (e)=>{ e.preventDefault(); cerrarAvisoPagos(dlg); });
    dlg.addEventListener("click", (e)=>{
      if(e.target.closest("[data-mp-cerrar]")) cerrarAvisoPagos(dlg);
      else if(e.target.closest("[data-mp-revisar]")){
        cerrarAvisoPagos(dlg);
        if(location.hash === "#/pagos") showCoachRoute(); else location.hash = "#/pagos";
      }
    });
  }
  const n = pend.length;
  const personas = [...new Set(aprob.map(x => x.atleta_id))];
  dlg.dataset.aprob = aprob.map(x => x.id).join(",");
  dlg.innerHTML = `
    <span class="mp-ico" aria-hidden="true">S/</span>
    <p class="eyebrow">${n ? "Pagos por revisar" : "Pagos revisados"}</p>
    <h2 id="mpTitulo">${n ? (n === 1 ? "Hay un pago por revisar" : `Hay ${n} pagos por revisar`) : (aprob.length === 1 ? "Se aprobó un pago" : `Se aprobaron ${aprob.length} pagos`)}</h2>
    ${n ? `<ul class="mp-lista">${pend.map(c => `
      <li><strong>${esc(nombreAlumno(c.user_id))}</strong>
        <span>${esc(c.paquete_nombre)} · <strong class="num">${dinero(c.monto, c.moneda)}</strong></span>
        <span class="muted">${esc(METODOS_PAGO[c.metodo] || c.metodo)} · ${esc(tiempoRelativo(c.created_at))}</span></li>`).join("")}</ul>
      <p class="muted">Revisa el comprobante y apruébalo para activar las sesiones o el acceso.</p>` : ""}
    ${aprob.length ? `<div class="mp-aprob">
      <p class="mp-aprob-tit">Se aprobaron los pagos de ${plural(personas.length, "persona", "personas")}: ${esc(listaNombres(personas.map(nombreAlumno)))}.</p>
      <ul class="mp-lista">${aprob.map(x => `<li><span>${esc(x.mensaje || x.titulo)}</span><span class="muted">${esc(tiempoRelativo(x.created_at))}</span></li>`).join("")}</ul>
    </div>` : ""}
    <div class="mp-acc">
      <button type="button" class="btn-primary" data-mp-revisar>${n ? (n === 1 ? "Revisar pago" : "Revisar pagos") : "Ver pagos"}</button>
      <button type="button" class="btn-outline" data-mp-cerrar>${n ? "Después" : "Entendido"}</button>
    </div>`;
  if(!dlg.open){
    try{ dlg.showModal(); } catch { dlg.setAttribute("open", ""); }
  }
  if(nuevo) dlg.querySelector("[data-mp-revisar]").focus();
}
/* Volver a la app después de 1 minuto o más cuenta como abrirla: el aviso de pagos pendientes vuelve a salir */
document.addEventListener("visibilitychange", ()=>{
  if(document.hidden){ avisoPagos.ocultoDesde = Date.now(); return; }
  if(avisoPagos.ocultoDesde && Date.now() - avisoPagos.ocultoDesde >= 60000) avisoPagos.forzar = true;
  avisoPagos.ocultoDesde = 0;
  if(inbox.timer) loadInbox();
});
function mostrarEmergente(n){
  let pila = document.getElementById("emergentes");
  if(!pila){
    pila = document.createElement("div");
    pila.id = "emergentes"; pila.className = "emergentes"; pila.setAttribute("aria-live", "polite");
    document.body.appendChild(pila);
  }
  const el = document.createElement("div");
  el.className = "emergente" + (n.tipo === "checkin_error" ? " alerta" : ""); el.setAttribute("role", "status");
  const ver = n.tipo === "tarea" ? ["✓", "Ver tareas", "#/hoy"] : n.tipo === "solicitud_terapia" ? ["✚", "Ver ficha", "#/atleta/" + encodeURIComponent(n.atleta_id || "")] : [n.tipo === "checkin_error" ? "!" : "◷", "Ver horario", "#/agenda"];
  el.innerHTML = `<span class="em-ico" aria-hidden="true">${ver[0]}</span>
    <div class="em-txt"><strong>${esc(n.titulo)}</strong>${n.mensaje ? `<span>${esc(n.mensaje)}</span>` : ""}</div>
    <div class="em-acc"><button type="button" class="btn-link" data-ver>${ver[1]}</button><button type="button" class="icon-btn" data-cerrar aria-label="Cerrar aviso">✕</button></div>`;
  const cerrar = ()=>{ el.classList.add("sale"); setTimeout(()=> el.remove(), 220); };
  el.querySelector("[data-cerrar]").onclick = cerrar;
  el.querySelector("[data-ver]").onclick = ()=>{ cerrar(); abrirNotificacion(n.id); };
  pila.prepend(el);
  while(pila.children.length > 4) pila.lastElementChild.remove();
  setTimeout(cerrar, n.tipo === "solicitud_terapia" ? 30000 : 12000);
  notificarSistema(n, ver[2]);
}
function renderInboxBadge(){
  const btn = document.getElementById("btnInbox"), badge = document.getElementById("inboxBadge");
  if(!btn || !badge) return;
  const n = inbox.items.filter(x => !x.leida).length;
  badge.hidden = n === 0;
  badge.textContent = n > 9 ? "9+" : String(n);
  btn.setAttribute("aria-label", n ? `Notificaciones: ${n} sin leer` : "Notificaciones");
}
function renderInboxPanel(){
  const panel = document.getElementById("inboxPanel");
  if(!panel) return;
  const esCoach = esEquipo();
  const sinLeer = inbox.items.some(x => !x.leida);
  /* Al repintar con el panel abierto, el foco vuelve al mismo elemento (o al primero) */
  const act = panel.contains(document.activeElement) ? document.activeElement : null;
  const focoId = act ? (act.dataset.notif || act.id || "primero") : "";
  panel.innerHTML = `
    <div class="inbox-head">
      <h2>Notificaciones</h2>
      ${sinLeer ? `<button type="button" class="btn-link" id="btnInboxAll">Marcar todo como leído</button>` : ""}
    </div>
    ${inbox.items.length ? `<ul class="inbox-list">${inbox.items.map(n => `
      <li><button type="button" class="inbox-item${n.leida ? "" : " unread"}" data-notif="${esc(n.id)}">
        <span class="inbox-dot" aria-hidden="true"></span>
        <span class="inbox-text">
          <span class="inbox-title">${n.leida ? "" : '<span class="sr-only">Sin leer: </span>'}${esc(n.titulo)}</span>
          ${n.mensaje ? `<span class="inbox-msg">${esc(n.mensaje)}</span>` : ""}
          <span class="inbox-time">${esc(tiempoRelativo(n.created_at))}</span>
        </span>
      </button></li>`).join("")}</ul>`
    : `<div class="inbox-empty"><strong>Todo al día</strong>${esCoach
        ? (esMaster() ? "Aquí te avisaremos cuando un alumno reserve, llegue, cree su cuenta, registre un pago o se quede con pocas sesiones."
                      : areaCoach() ? "Aquí te avisaremos cuando un alumno de tu área llegue o cree su cuenta."
                      : "Aquí te avisaremos cuando un alumno llegue o cree su cuenta.")
        : "Aquí verás los avisos del centro, tus pagos, tus reservas y los cambios de tu coach."}</div>`}
  `;
  const all = document.getElementById("btnInboxAll");
  if(all) all.onclick = (e)=>{ e.stopPropagation(); marcarTodasLeidas(); };
  panel.querySelectorAll("[data-notif]").forEach(b => { b.onclick = (e)=>{ e.stopPropagation(); abrirNotificacion(b.dataset.notif); }; });
  if(focoId){
    const dest = (focoId !== "primero" && (panel.querySelector(`[data-notif="${CSS.escape(focoId)}"]`) || panel.querySelector("#" + CSS.escape(focoId)))) || panel.querySelector("button");
    if(dest) dest.focus();
  }
}
function onInboxKey(e){ if(e.key === "Escape"){ e.preventDefault(); closeInbox(true); } }
function onInboxOutside(e){
  const panel = document.getElementById("inboxPanel"), btn = document.getElementById("btnInbox");
  if(panel && !panel.contains(e.target) && btn && !btn.contains(e.target)) closeInbox(false);
}
function openInbox(){
  const panel = document.getElementById("inboxPanel"), btn = document.getElementById("btnInbox");
  if(!panel || !btn) return;
  inbox.open = true;
  renderInboxPanel();
  panel.hidden = false;
  btn.setAttribute("aria-expanded", "true");
  document.addEventListener("keydown", onInboxKey);
  document.addEventListener("click", onInboxOutside);
  const primero = panel.querySelector("button");
  if(primero) primero.focus();
  loadInbox();
  /* Al segundo de abrir, todo lo que se ve queda como leído */
  clearTimeout(inbox.leerTimer);
  inbox.leerTimer = setTimeout(()=>{ if(inbox.open) marcarTodasLeidas(); }, 1000);
}
function closeInbox(devolverFoco){
  const panel = document.getElementById("inboxPanel"), btn = document.getElementById("btnInbox");
  inbox.open = false;
  clearTimeout(inbox.leerTimer);
  if(panel) panel.hidden = true;
  if(btn){ btn.setAttribute("aria-expanded", "false"); if(devolverFoco) btn.focus(); }
  document.removeEventListener("keydown", onInboxKey);
  document.removeEventListener("click", onInboxOutside);
}
async function marcarLeida(ids){
  if(!ids.length) return;
  inbox.items.forEach(x => { if(ids.includes(x.id)) x.leida = true; });
  renderInboxBadge();
  /* Con el panel abierto se actualiza sin repintar, para no mover el foco */
  const panel = inbox.open && document.getElementById("inboxPanel");
  if(panel){
    ids.forEach(id => { const b = panel.querySelector(`[data-notif="${CSS.escape(id)}"]`); if(b){ b.classList.remove("unread"); b.querySelector(".inbox-title .sr-only")?.remove(); } });
    const todo = panel.querySelector("#btnInboxAll");
    if(todo && !inbox.items.some(x => !x.leida)){
      const tenia = document.activeElement === todo;
      todo.remove();
      if(tenia){ const sig = panel.querySelector("[data-notif]"); if(sig) sig.focus(); }
    }
  }
  const { error } = await sb.from("notificaciones").update({ leida: true }).in("id", ids);
  if(error) console.error(error);
}
function marcarTodasLeidas(){
  return marcarLeida(inbox.items.filter(x => !x.leida).map(x => x.id));
}
async function abrirNotificacion(id){
  const n = inbox.items.find(x => x.id === id);
  if(!n) return;
  closeInbox(false);
  if(!n.leida) marcarLeida([n.id]);
  if(n.tipo === "comunicado"){
    openDialog(n.titulo, `<p class="muted">${esc(tiempoRelativo(n.created_at))}</p><div class="prose" style="margin-top:8px">${esc(n.mensaje || "")}</div>`);
    return;
  }
  if(n.tipo === "chat"){
    if(!esEquipo()){ abrirChatAtleta(); return; }
    if(esMaster() && n.atleta_id){ const destino = "#/chat/" + encodeURIComponent(n.atleta_id); if(location.hash === destino) showCoachRoute(); else location.hash = destino; return; }
  }
  if(esEquipo()){
    if((n.tipo === "pago" || n.tipo === "pago_aprobado") && esMaster()){ if(location.hash === "#/pagos") showCoachRoute(); else location.hash = "#/pagos"; return; }
    if(n.tipo === "checkin" || n.tipo === "reserva_nueva" || n.tipo === "checkin_error"){ if(location.hash === "#/agenda") showCoachRoute(); else location.hash = "#/agenda"; return; }
    if(n.tipo === "tarea"){ hoyUI.irATareas = true; if(location.hash === "#/hoy") showCoachRoute(); else location.hash = "#/hoy"; return; }
    if(!n.atleta_id) return;
    if(!state.athleteList.some(a => a.id === n.atleta_id)) await refreshCoachAside();
    const destino = "#/atleta/" + encodeURIComponent(n.atleta_id);
    if(location.hash === destino) showCoachRoute(); else location.hash = destino;
    return;
  }
  /* Alumno: recarga su ficha con lo último que cargó el coach y lo lleva a esa sección */
  const { data: fresco } = await sb.from("profiles").select("*").eq("id", state.profile.id).single();
  if(fresco) state.profile = fresco;
  await renderAthleteDetail(state.profile, false, document.getElementById("athleteMain"));
  const sec = document.getElementById(INBOX_SECCION[n.tipo] || "");
  if(sec){
    mostrarSeccionDe(sec);
    const det = sec.closest("details");
    if(det) det.open = true;
    sec.closest("section").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
window.addEventListener("focus", ()=>{ if(inbox.timer) loadInbox(); });
/* Tocar el logo GYMNIKA recarga la app (vuelve a Hoy o a Inicio con todo actualizado) */
document.addEventListener("click", (e)=>{
  const a = e.target.closest && e.target.closest("[data-recargar]");
  if(!a) return;
  e.preventDefault();
  history.replaceState(null, "", location.pathname + location.search + a.getAttribute("href"));
  location.reload();
});

/* ====================== PANEL DEL COACH ====================== */
function routeAthleteId(){
  const m = location.hash.match(/^#\/atleta\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}
function routeCoachSeccion(){
  const m = location.hash.match(/^#\/(hoy|alertas|bitacora|agenda|rutinas|pagos|resumen|equipo|comunicados|ajustes|chat)\b/);
  return m ? m[1] : null;
}
/* Alertas del equipo (última semana de acceso en fortalecimiento, 2 o menos sesiones en terapia) */
async function cargarAlertas(){
  const { data, error } = await sb.rpc("alertas_equipo");
  state.alertas = error ? [] : (data || []);
  return state.alertas;
}
/* Días que le quedan al acceso de bienvenida («vence hoy» / «3 días») */
function diasBienvenidaTexto(fin){
  const d = diasEntre(todayStr(), fin) + 1;
  return d <= 1 ? "vence hoy" : `${d} días`;
}
/* Acceso vigente sin alerta: «Acceso noviembre» (mes en que termina; con año si no es este año) */
function accesoOkTexto(uid){
  const est = (state.accesos || {})[uid];
  if(!est || !est.vigente || !est.finTotal) return "";
  const f = parseFecha(est.finTotal);
  return `Acceso ${MESES_LARGOS[f.getMonth()]}${f.getFullYear() !== parseFecha(todayStr()).getFullYear() ? " " + f.getFullYear() : ""}`;
}
function alertaTexto(a){
  /* Ejercicios correctivos: ya no tiene sesiones por agendar; valor = sesiones agendadas que le quedan por hacer */
  if(a.tipo === "deuda") return `−${a.valor} a crédito`;
  if(a.tipo === "sesiones") return a.valor <= 0 ? "Sin sesiones" : a.valor === 1 ? "Le queda 1 agendada" : `Le quedan ${a.valor} agendadas`;
  return a.valor <= 1 ? "Su acceso vence hoy" : `Última semana · vence en ${a.valor} días`;
}

async function renderCoachHome(){
  document.body.className = "";
  app.innerHTML = `
    ${appbarHTML((ROLES_EQUIPO[state.profile.role] || "panel del coach").toLowerCase())}
    <div class="coach-layout" id="coachLayout">
      <aside class="coach-aside" id="coachAside" aria-label="Atletas">
        <div class="skel skel-line" style="width:60%"></div>
        <div class="skel skel-block" style="margin-top:16px"></div>
      </aside>
      <main class="coach-main" id="coachMain" tabindex="-1"></main>
    </div>
  `;
  document.getElementById("btnLogout").onclick = doLogout;
  initInbox();
  suscribirBitacoraEnVivo();
  iniciarChatEquipo();
  if(routeAthleteId() || routeCoachSeccion()) document.getElementById("coachLayout").classList.add("has-selection");
  await refreshCoachAside();
  showCoachRoute();
  cargarTurno();
  if(esMaster()){ actualizarBadgePagos(); revisarRenovaciones(); }
}

async function refreshCoachAside(){
  const aside = document.getElementById("coachAside");
  if(!aside) return;
  const [{ data: athletes, error }, { data: solicitudesPend }, { data: equipo }, { data: interna }, , { data: mems }, { data: congs }] = await Promise.all([
    sb.from("profiles").select("*").eq("role","atleta").order("nombre"),
    sb.from("solicitudes_nutricion").select("*").eq("atendida", false).order("fecha"),
    sb.from("profiles").select("id,nombre,role").neq("role", "atleta"),
    sb.from("ficha_interna").select("user_id,color_riesgo,zona_maldita"),
    cargarAlertas(),
    sb.from("membresias").select("user_id, inicio, fin, provisional").gte("fin", todayStr()),
    sb.from("congelamientos").select("user_id, desde, hasta").gte("hasta", todayStr())
  ]);
  /* Acceso de fortalecimiento por alumno, para el aviso verde «Acceso <mes>» de la lista */
  state.accesos = {};
  /* Acceso de bienvenida (7 días al registrarse en fortalecimiento) que un master aún no regulariza */
  state.porRegularizar = {};
  (mems || []).filter(m => m.provisional).forEach(m => { state.porRegularizar[m.user_id] = m.fin; });
  (athletes || []).filter(a => ["fortalecimiento", "transicion"].includes(a.categoria)).forEach(a => {
    const membresias = (mems || []).filter(m => m.user_id === a.id).sort((x, y) => y.fin.localeCompare(x.fin));
    if(membresias.length) state.accesos[a.id] = estadoMembresia({ membresias, congelamientos: (congs || []).filter(c => c.user_id === a.id) });
  });
  state.athleteList = athletes || [];
  state.equipo = equipo || [];
  state.riesgo = {};
  state.maldita = {};
  (interna || []).forEach(x => { state.riesgo[x.user_id] = x.color_riesgo; if(x.zona_maldita) state.maldita[x.user_id] = x.zona_maldita; });
  const area = areaCoach();
  if(area) state.catFiltro = "";
  const est = macrocicloEstado();
  const secciones = seccionesPermitidas();
  aside.innerHTML = `
    ${area === "terapia" ? `<div class="aside-week"><span class="week-num num" aria-hidden="true">T</span><div><div style="font-weight:700">Coach de ejercicios correctivos</div><div class="muted">Ves a los pacientes de ejercicios correctivos</div></div></div>` : `
    <div class="aside-week">
      <span class="week-num num">${est.antes ? "—" : est.semana}</span>
      <div>
        <div style="font-weight:700">${est.antes ? "El macrociclo aún no comienza" : "Semana " + est.semana + " de " + est.total + " del macrociclo"}</div>
        <div class="muted">${est.fase ? "Fase: " + esc(est.fase) : ""}${est.ciclo > 1 ? " · Ciclo " + est.ciclo : ""}</div>
      </div>
    </div>`}
    <nav class="coach-nav n-${secciones.length}" aria-label="Secciones del coach">
      ${secciones.map(k => `<a href="#/${k}" data-nav="${k}"><span class="cn-ico" aria-hidden="true">${SECCIONES_COACH[k].ico}</span>${SECCIONES_COACH[k].t}${k === "pagos" ? `<span class="cn-badge" id="navPagosBadge" hidden></span>` : k === "chat" ? `<span class="cn-badge" id="navChatBadge" hidden></span>` : k === "alertas" && state.alertas.length ? `<span class="cn-badge alerta" aria-label="${plural(state.alertas.length, "alerta", "alertas")}">${state.alertas.length}</span>` : ""}</a>`).join("")}
    </nav>
    ${error ? `<div class="error" role="alert">${esc(errorES(error))}</div>` : ""}
    ${(solicitudesPend && solicitudesPend.length) ? `
      <section class="card solicitudes" aria-labelledby="solTitle">
        <h2 id="solTitle">Solicitudes de plan nutricional (${solicitudesPend.length})</h2>
        ${solicitudesPend.map(s=>{
          const at = state.athleteList.find(a=>a.id===s.user_id);
          return `
          <div class="sol-row">
            <div class="sol-info">
              <div style="font-weight:700">${esc(at ? at.nombre : "(atleta)")}</div>
              <div class="muted">${esc(new Date(s.fecha).toLocaleDateString("es-PE"))}</div>
            </div>
            <a class="btn-outline" href="#/atleta/${encodeURIComponent(s.user_id)}">Ver ficha</a>
            <button type="button" class="btn-danger" data-atendida="${esc(s.id)}">Atendida</button>
          </div>`;
        }).join("")}
        <div id="solMsg"></div>
      </section>` : ""}
    <div class="aside-head">
      <h1>${area === "terapia" ? "Pacientes" : "Atletas"}</h1>
      <span class="count">${state.athleteList.length} ${area ? "de " + CATEGORIAS[area].nombre.toLowerCase() : "registrados"}</span>
    </div>
    ${area ? "" : `<div class="seg cat-filter" role="group" aria-label="Filtrar por programa">
      ${[["", "Todos"], ["terapia", "Ejercicios correctivos"], ["fortalecimiento", "Performance"]].map(([k, t]) => `<button type="button" aria-pressed="${(state.catFiltro || "") === k}" data-filtro="${k}">${t}<span class="num">${k ? state.athleteList.filter(a => catsDe(a.categoria).includes(k)).length : state.athleteList.length}</span></button>`).join("")}
    </div>`}
    <label class="sr-only" for="searchAthlete">Buscar atleta</label>
    <input type="search" id="searchAthlete" placeholder="Buscar por nombre o deporte" value="${esc(state.search)}" autocomplete="off">
    <div class="athlete-list" id="athleteListCard"></div>
  `;
  document.getElementById("searchAthlete").oninput = (e)=>{
    state.search = e.target.value;
    renderAthleteListInto(filterAthletes(state.search));
  };
  aside.querySelectorAll("[data-filtro]").forEach(b => {
    b.onclick = ()=>{
      state.catFiltro = b.dataset.filtro;
      aside.querySelectorAll("[data-filtro]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      renderAthleteListInto(filterAthletes(state.search));
    };
  });
  marcarNavCoach();
  renderAthleteListInto(filterAthletes(state.search));
  aside.querySelectorAll("[data-atendida]").forEach(btn=>{
    btn.onclick = ()=> withBusy(btn, "…", async ()=>{
      const { error: e2 } = await sb.from("solicitudes_nutricion").update({ atendida: true }).eq("id", btn.dataset.atendida);
      if(e2){ showError(document.getElementById("solMsg"), e2); return; }
      await refreshCoachAside();
    });
  });
}

function filterAthletes(q){
  q = normalizar(q);
  const base = state.catFiltro ? state.athleteList.filter(a => catsDe(a.categoria).includes(state.catFiltro)) : state.athleteList;
  if(!q) return base;
  return base.filter(a => normalizar(a.nombre).includes(q) || normalizar(a.deporte).includes(q));
}
function marcarNavCoach(){
  const sec = routeCoachSeccion();
  document.querySelectorAll("[data-nav]").forEach(a => {
    if(a.dataset.nav === sec) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}

function renderAthleteListInto(list){
  const box = document.getElementById("athleteListCard");
  if(!box) return;
  if(list.length === 0){
    box.innerHTML = `<div style="padding:14px">${emptyHTML(state.athleteList.length ? "Ningún atleta coincide con el filtro o la búsqueda." : "Todavía no hay atletas registrados.")}</div>`;
    return;
  }
  box.innerHTML = list.map(a => {
    const flags = [];
    const alerta = (state.alertas || []).find(x => x.user_id === a.id);
    const bienvenida = (state.porRegularizar || {})[a.id];
    if(bienvenida && esMaster()) flags.push(`<span class="flag alerta">Por regularizar · ${esc(diasBienvenidaTexto(bienvenida))}</span>`);
    else if(alerta) flags.push(`<span class="flag alerta">${esc(alertaTexto(alerta))}</span>`);
    else if(accesoOkTexto(a.id)) flags.push(`<span class="flag ok">${esc(accesoOkTexto(a.id))}</span>`);
    if(a.categoria && (!areaCoach() || a.categoria === "transicion")) flags.push(`<span class="flag cat-${a.categoria}">${CATEGORIAS[a.categoria].nombre}</span>`);
    if(a.horario_especial) flags.push(`<span class="flag especial">Horario especial</span>`);
    if(tieneLesion(a.lesiones)) flags.push(`<span class="flag warn">Lesión</span>`);
    if(a.autorizacion_medica === false) flags.push(`<span class="flag warn">Sin autorización médica</span>`);
    if(a.tutor_id) flags.push(`<span class="flag info">Menor</span>`);
    if(!isProfileComplete(a)) flags.push(`<span class="flag info">Ficha incompleta</span>`);
    const sub = [a.deporte, a.nivel_experiencia].filter(Boolean).join(" · ") || a.objetivo || "Sin deporte registrado";
    const active = a.id === state.viewingAthleteId;
    return `
    <div class="athlete-row${active ? " is-active" : ""}" data-id="${esc(a.id)}">
      <a class="athlete-link" href="#/atleta/${encodeURIComponent(a.id)}"${active ? ' aria-current="page"' : ""}>
        <span class="avatar" aria-hidden="true">${esc(initials(a.nombre))}</span>
        <span class="athlete-info">
          <span class="athlete-name">${esc(a.nombre || "(sin nombre)")}</span>
          <span class="muted">${esc(sub)}</span>
          ${flags.length ? `<span class="flags">${flags.join("")}</span>` : ""}
        </span>
      </a>
    </div>`;
  }).join("");
}

async function showCoachRoute(){
  const layout = document.getElementById("coachLayout");
  const main = document.getElementById("coachMain");
  if(!layout || !main) return;
  const id = routeAthleteId();
  const seccion = routeCoachSeccion();
  const athlete = id ? state.athleteList.find(a=>a.id===id) : null;
  state.viewingAthleteId = athlete ? athlete.id : null;
  layout.classList.toggle("has-selection", !!id || !!seccion);
  marcarNavCoach();
  if(seccion){
    state.renderToken++;
    document.querySelectorAll(".athlete-row").forEach(r=>{ r.classList.remove("is-active"); r.querySelector(".athlete-link").removeAttribute("aria-current"); });
    if(window.matchMedia("(max-width: 1023px)").matches) window.scrollTo(0, 0);
    if(!seccionesPermitidas().includes(seccion)){
      main.innerHTML = `<a class="back" href="#/">← Atletas</a>
        <div class="empty" style="padding:48px 20px;margin-top:8px"><p class="empty-title">Esta sección no está en tu panel</p>
        <p>${SECCIONES_COACH[seccion].master ? "Solo los master coach pueden verla." : "No corresponde a tu área."}</p></div>`;
      return;
    }
    main.innerHTML = `<div class="skel skel-line" style="width:120px"></div><div class="skel skel-block" style="margin-top:16px"></div>`;
    if(seccion === "pagos") await renderCoachPagos(main);
    else if(seccion === "hoy") await renderCoachHoy(main);
    else if(seccion === "alertas") await renderCoachAlertas(main);
    else if(seccion === "bitacora") await renderCoachBitacora(main);
    else if(seccion === "agenda"){ agendaUI.semana = null; await renderCoachAgenda(main); }
    else if(seccion === "rutinas") renderCoachRutinas(main);
    else if(seccion === "resumen") await renderCoachResumen(main);
    else if(seccion === "equipo") await renderCoachEquipo(main);
    else if(seccion === "comunicados") await renderCoachComunicados(main);
    else if(seccion === "chat") await renderCoachChat(main);
    else await renderCoachAjustes(main);
    return;
  }
  document.querySelectorAll(".athlete-row").forEach(r=>{
    const on = r.dataset.id === state.viewingAthleteId;
    r.classList.toggle("is-active", on);
    const link = r.querySelector(".athlete-link");
    if(on) link.setAttribute("aria-current","page"); else link.removeAttribute("aria-current");
  });
  if(!athlete){
    state.renderToken++;
    if(!id){ await renderCoachHoy(main); return; } // sin selección: en computadora se muestra "Hoy"
    main.innerHTML = `
      <a class="back" href="#/">← Atletas</a>
      <div class="empty" style="padding:48px 20px;margin-top:8px">
        <p class="empty-title">No encontramos este atleta</p>
        <p>${areaCoach() ? "Puede que se haya borrado o que no sea de tu área." : "Puede que se haya borrado. Vuelve a la lista."}</p>
      </div>`;
    return;
  }
  if(window.matchMedia("(max-width: 1023px)").matches) window.scrollTo(0, 0);
  await openAthleteAsCoach(athlete);
}

async function openAthleteAsCoach(athleteProfile){
  state.viewingAthleteId = athleteProfile.id;
  await renderAthleteDetail(athleteProfile, true, document.getElementById("coachMain"));
}

window.addEventListener("hashchange", ()=>{
  const codigo = codigoCheckinDeURL();
  if(codigo){
    history.replaceState(null, "", location.pathname + location.search);
    if(state.profile && !esEquipo() && document.getElementById("athleteMain")) procesarCheckin(codigo);
    else if(esEquipo() && document.getElementById("coachLayout")) iniciarTurnoConQR(codigo);
    else guardarCheckinPendiente(codigo);
    return;
  }
  if(esEquipo() && document.getElementById("coachLayout")) showCoachRoute();
  else if(state.profile && !esEquipo() && document.getElementById("athleteMain")){
    const k = seccionAlumnoDeURL();
    activarSeccionAlumno(k);
    /* Al entrar a Reservar, el calendario muestra hoy */
    if(k === "reservar" && reservaUI.perfil && reservaUI.dia !== todayStr()){ reservaUI.mes = null; reservaUI.dia = null; reservaUI.hoy = null; renderReservasAlumno(reservaUI.perfil); }
  }
});

/* Si cambia el día con la app abierta (o al volver a ella al día siguiente), se recarga para que
   calendarios, «hoy» y accesos muestren la fecha real. No interrumpe si hay algo abierto o se está escribiendo. */
const diaApp = { dia: todayStr() };
function revisarCambioDeDia(){
  if(document.visibilityState !== "visible" || todayStr() === diaApp.dia) return;
  const ocupado = document.querySelector(".overlay, dialog[open]") || (document.activeElement && document.activeElement.matches("input, textarea, select"));
  if(ocupado) return;
  diaApp.dia = todayStr();
  location.reload();
}
document.addEventListener("visibilitychange", revisarCambioDeDia);
setInterval(revisarCambioDeDia, 60000);


/* ====================== INSTALAR LA APP EN EL TELÉFONO ======================
   Android (Chrome): botón "Instalar" que abre el aviso de instalación del navegador.
   iPhone: Apple no permite instalar desde la página, así que se muestran los pasos (Compartir → Agregar a pantalla de inicio).
   No sale si la app ya está instalada (abierta desde el ícono) ni durante 3 días después de tocar "Ahora no". */
const instalar = { evento: null, el: null };
const CLAVE_INSTALAR = "gymnika_instalar_cerrado";
function appInstalada(){
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}
function esIOS(){
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function instalarPospuesto(){
  try{ return Date.now() - Number(localStorage.getItem(CLAVE_INSTALAR) || 0) < 3 * 86400000; } catch { return false; }
}
function ocultarInstalar(posponer){
  if(posponer){ try{ localStorage.setItem(CLAVE_INSTALAR, String(Date.now())); } catch { /* sin almacenamiento */ } }
  instalar.el?.remove(); instalar.el = null;
  if(pushUI.pendiente) mostrarActivarPush();
}
function esTelefono(){ return esIOS() || /Android/i.test(navigator.userAgent); }
function mostrarInstalar(modo){
  if(instalar.el || appInstalada() || instalarPospuesto()) return;
  const el = document.createElement("aside");
  el.className = "instalar"; el.setAttribute("aria-label", "Instalar Gymnika");
  el.innerHTML = `
    <img class="instalar-icono" src="/icono-192.png" alt="" width="56" height="56">
    <div class="instalar-txt">
      <strong>Ten Gymnika en tu pantalla de inicio</strong>
      <span>Ábrela con un toque, como cualquier app, y recibe tus avisos.</span>
    </div>
    <div class="instalar-acc">
      <button type="button" class="btn-link" data-instalar-cerrar>Ahora no</button>
      ${modo === "ios" ? `<button type="button" class="btn-primary" data-instalar-guia>Ver cómo</button>` : `<button type="button" class="btn-outline" data-instalar-guia>Ver cómo</button><button type="button" class="btn-primary" data-instalar>Instalar</button>`}
    </div>`;
  el.querySelector("[data-instalar-cerrar]").onclick = ()=> ocultarInstalar(true);
  el.querySelector("[data-instalar-guia]").onclick = ()=> abrirGuiaInstalar();
  const btn = el.querySelector("[data-instalar]");
  if(btn) btn.onclick = instalarAhora;
  document.body.appendChild(el);
  instalar.el = el;
}
async function instalarAhora(){
  const ev = instalar.evento;
  if(!ev){ abrirGuiaInstalar(); return; }
  instalar.evento = null;
  ev.prompt();
  const { outcome } = await ev.userChoice;
  ocultarInstalar(outcome !== "accepted");
}
/* Guía grande con los pasos para iPhone y Android */
function abrirGuiaInstalar(){
  const ICO = {
    compartir: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    agregar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>`,
    telefono: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/></svg>`
  };
  const paso = (n, ico, txt)=> `<li><span class="gi-num" aria-hidden="true">${n}</span><span class="gi-ico gi-${ico}">${ICO[ico]}</span><span class="gi-txt">${txt}</span></li>`;
  const ios = `
    <ol class="gi-pasos">
      ${paso(1, "compartir", "Abre <b>app.gymnika.pe</b> en <b>Safari</b> y toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba).")}
      ${paso(2, "agregar", "Baja en el menú y toca <b>Agregar a pantalla de inicio</b>.")}
      ${paso(3, "telefono", "Toca <b>Agregar</b> arriba a la derecha. Listo: el ícono de Gymnika queda en tu pantalla.")}
    </ol>
    <p class="gi-nota">Si no ves la opción, revisa que estés en Safari y no dentro de WhatsApp o Instagram.</p>`;
  const android = `
    ${instalar.evento ? `<button type="button" class="btn-primary gi-instalar" data-gi-instalar>Instalar ahora</button><p class="gi-o">o hazlo a mano:</p>` : ""}
    <ol class="gi-pasos">
      ${paso(1, "menu", "Abre <b>app.gymnika.pe</b> en <b>Chrome</b> y toca el menú <b>⋮</b> arriba a la derecha.")}
      ${paso(2, "agregar", "Toca <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.")}
      ${paso(3, "telefono", "Confirma con <b>Instalar</b>. El ícono de Gymnika aparece en tu pantalla de inicio.")}
    </ol>
    <p class="gi-nota">Si la abriste desde WhatsApp, toca ⋮ y elige <b>Abrir en Chrome</b> primero.</p>`;
  const d = openDialog("Agrega Gymnika a tu pantalla de inicio", `
    <div class="guia-instalar">
      <div class="gi-hero"><img src="/icono-192.png" alt="" width="64" height="64"><p>Así entras a Gymnika con un toque, como cualquier app, y te llegan los avisos de tus reservas.</p></div>
      <div class="seg gi-tabs" role="group" aria-label="Tu teléfono">
        <button type="button" data-gi="ios" aria-pressed="${esIOS()}">iPhone</button>
        <button type="button" data-gi="android" aria-pressed="${!esIOS()}">Android</button>
      </div>
      <div class="gi-cuerpo"></div>
      <button type="button" class="btn-outline gi-listo" data-gi-listo>Listo</button>
    </div>`);
  const cuerpo = d.el.querySelector(".gi-cuerpo");
  const ver = (k)=>{
    cuerpo.innerHTML = k === "ios" ? ios : android;
    d.el.querySelectorAll("[data-gi]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.gi === k)));
    const bi = cuerpo.querySelector("[data-gi-instalar]");
    if(bi) bi.onclick = ()=>{ d.close(); instalarAhora(); };
  };
  ver(esIOS() ? "ios" : "android");
  d.el.querySelectorAll("[data-gi]").forEach(b => { b.onclick = ()=> ver(b.dataset.gi); });
  d.el.querySelector("[data-gi-listo]").onclick = ()=> d.close();
}
window.addEventListener("beforeinstallprompt", (e)=>{
  e.preventDefault();
  instalar.evento = e;
  mostrarInstalar("android");
});
window.addEventListener("appinstalled", ()=>{ instalar.evento = null; ocultarInstalar(false); });
if("serviceWorker" in navigator && location.protocol === "https:"){
  window.addEventListener("load", ()=>{ navigator.serviceWorker.register("/sw.js").catch(e => console.warn("No se pudo activar la instalación:", e)); });
}
if(esIOS()) setTimeout(()=> mostrarInstalar("ios"), 1500);

/* ====================== VERSIÓN NUEVA Y DATOS AL DÍA ======================
   En el teléfono la app puede quedar abierta días sin recargarse. Al volver a ella revisa si se publicó
   una versión nueva (cambia el ?v= de los archivos) y se actualiza sola; si la persona está escribiendo,
   muestra un aviso con el botón "Actualizar". También renueva la lista de atletas del equipo. */
const firmaVersion = (html)=> (String(html).match(/\b(?:app|ficha|planes|rutinas|coach|bitacora|entrenos|silueta|chat|marianIA|estilos|calendario)\.(?:js|css)\?v=\d+/g) || []).sort().join("|");
const VERSION_CARGADA = firmaVersion(document.head ? document.head.innerHTML : "");
const versionUI = { revisada: 0, aside: Date.now() };
function appOcupada(){
  const a = document.activeElement;
  return !!document.querySelector(".overlay, dialog[open]") || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value);
}
function mostrarAvisoVersion(){
  if(document.getElementById("avisoVersion")) return;
  const el = document.createElement("div");
  el.id = "avisoVersion"; el.className = "instalar aviso-version"; el.setAttribute("role", "status");
  el.innerHTML = `<div class="instalar-txt"><strong>Hay una versión nueva de la app</strong><span>Actualiza para ver los últimos cambios.</span></div>
    <div class="instalar-acc"><button type="button" class="btn-primary" data-actualizar>Actualizar</button></div>`;
  el.querySelector("[data-actualizar]").onclick = ()=> location.reload();
  document.body.appendChild(el);
}
async function revisarVersionNueva(alVolver){
  if(!VERSION_CARGADA || Date.now() - versionUI.revisada < 45000) return;
  versionUI.revisada = Date.now();
  try{
    const r = await fetch("/?version=" + Date.now(), { cache: "no-store" });
    if(!r.ok) return;
    const nueva = firmaVersion(await r.text());
    if(!nueva || nueva === VERSION_CARGADA) return;
    if(alVolver && !appOcupada()){ location.reload(); return; }
    mostrarAvisoVersion();
  } catch { /* sin internet: se revisa la próxima vez */ }
}
document.addEventListener("visibilitychange", ()=>{
  if(document.visibilityState !== "visible") return;
  revisarVersionNueva(true);
  if(esEquipo() && document.getElementById("coachAside") && Date.now() - versionUI.aside > 60000){
    versionUI.aside = Date.now();
    refreshCoachAside();
  }
});
window.addEventListener("load", ()=>{ setTimeout(()=> revisarVersionNueva(false), 4000); });
setInterval(()=> revisarVersionNueva(false), 5 * 60000);

/* ====================== NOTIFICACIONES PUSH ======================
   Llegan aunque la app esté cerrada. Cada notificación de la campanita se envía también como push
   (función enviar-push en Supabase) a los dispositivos donde la persona las activó.
   En iPhone solo funcionan con la app instalada en la pantalla de inicio (iOS 16.4 o más). */
const pushUI = { activo: false, pendiente: false, el: null };
const CLAVE_PUSH = "gymnika_push_cerrado";
function pushSoportado(){
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && location.protocol === "https:";
}
function base64UrlABytes(b64){
  const s = atob((b64 + "===".slice((b64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
async function suscribirPush(){
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if(!sub){
    const res = await fetch(`${SUPABASE_URL}/functions/v1/enviar-push`);
    const { publicKey } = await res.json();
    if(!publicKey) throw new Error("Sin clave pública");
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlABytes(publicKey) });
  }
  const j = sub.toJSON();
  const { error } = await sb.rpc("guardar_push", { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_dispositivo: navigator.userAgent });
  if(error) throw error;
  pushUI.activo = true;
}
async function quitarPushDispositivo(){
  pushUI.activo = false; pushUI.pendiente = false;
  pushUI.el?.remove(); pushUI.el = null;
  if(!pushSoportado()) return;
  try{
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = reg && await reg.pushManager.getSubscription();
    if(sub) await sb.rpc("quitar_push", { p_endpoint: sub.endpoint });
  } catch { /* sin conexión: el dispositivo se reasigna al próximo que inicie sesión */ }
}
async function iniciarPush(){
  if(!pushSoportado() || !state.profile) return;
  if(Notification.permission === "granted"){
    try{ await suscribirPush(); } catch(e){ console.warn("No se pudo activar el push:", e); }
    return;
  }
  if(Notification.permission === "default") mostrarActivarPush();
}
function mostrarActivarPush(){
  pushUI.pendiente = true;
  if(pushUI.el || instalar.el || !state.profile || Notification.permission !== "default") return;
  try{ if(Date.now() - Number(localStorage.getItem(CLAVE_PUSH) || 0) < 3 * 86400000) return; } catch { /* sin almacenamiento */ }
  const el = document.createElement("aside");
  el.className = "instalar"; el.setAttribute("aria-label", "Activar notificaciones");
  el.innerHTML = `
    <img class="instalar-icono" src="/icono-192.png" alt="" width="44" height="44">
    <div class="instalar-txt">
      <strong>Activa las notificaciones</strong>
      <span>${esEquipo() ? "Te avisamos de reservas, pagos y llegadas aunque tengas la app cerrada."
        : "Te avisamos de tus reservas, tus pagos y lo que te deje tu coach, aunque tengas la app cerrada."}</span>
    </div>
    <div class="instalar-acc">
      <button type="button" class="btn-primary" data-push-activar>Activar</button>
      <button type="button" class="btn-link" data-push-cerrar>Ahora no</button>
    </div>
    <p class="instalar-msg" role="status" hidden></p>`;
  const cerrar = (posponer)=>{
    if(posponer){ try{ localStorage.setItem(CLAVE_PUSH, String(Date.now())); } catch { /* sin almacenamiento */ } }
    pushUI.pendiente = false; el.remove(); pushUI.el = null;
  };
  el.querySelector("[data-push-cerrar]").onclick = ()=> cerrar(true);
  el.querySelector("[data-push-activar]").onclick = async (ev)=>{
    const btn = ev.currentTarget; btn.disabled = true;
    const msg = el.querySelector(".instalar-msg");
    let permiso = "default";
    try{ permiso = await Notification.requestPermission(); } catch { /* sin soporte */ }
    if(permiso !== "granted"){
      msg.hidden = false;
      msg.textContent = "Las notificaciones quedaron bloqueadas. Puedes activarlas en los ajustes del navegador o del teléfono.";
      btn.hidden = true; return;
    }
    try{ await suscribirPush(); cerrar(false); }
    catch(e){
      console.warn(e); btn.disabled = false;
      msg.hidden = false; msg.textContent = "No se pudieron activar. Revisa tu conexión e inténtalo de nuevo.";
    }
  };
  document.body.appendChild(el);
  pushUI.el = el;
}

/* ====================== LLEGADAS CON QR (EQUIPO) ======================
   Cuando alguien registra su llegada, al equipo de esa área le sale una ventana con todos los que ya llegaron
   a esa clase y un cuadro para dejarle un mensaje a cada uno. El mensaje es el consejo del coach que el alumno
   ve en su ficha (se muestra solo el último; el historial completo está en Ajustes). */
const llegadasUI = { clases: {}, borradores: {} };
async function mostrarLlegadas(n){
  if(!n.atleta_id) return;
  const hoy = todayStr();
  const { data: mia } = await sb.from("reservas").select("horario_id, fecha, inicio").eq("user_id", n.atleta_id).eq("fecha", hoy)
    .eq("estado", "asistio").order("checkin_at", { ascending: false }).limit(1);
  const r = (mia || [])[0];
  if(!r) return;
  const clave = r.horario_id + "|" + r.fecha;
  llegadasUI.clases[clave] = { horario_id: r.horario_id, fecha: r.fecha, inicio: r.inicio };
  await pintarLlegadas();
}
async function pintarLlegadas(){
  const claves = Object.keys(llegadasUI.clases);
  if(!claves.length) return;
  const horarios = await cargarHorarios();
  const grupos = await Promise.all(claves.map(async k => {
    const c = llegadasUI.clases[k];
    const { data } = await sb.from("reservas").select("user_id, checkin_at").eq("horario_id", c.horario_id).eq("fecha", c.fecha)
      .eq("estado", "asistio").order("checkin_at");
    return { ...c, clave: k, h: horarios.find(h => h.id === c.horario_id) || {}, asistentes: data || [] };
  }));
  const ids = [...new Set(grupos.flatMap(g => g.asistentes.map(a => a.user_id)))];
  const { data: perfiles } = ids.length ? await sb.from("profiles").select("id, nombre, consejos_coach, consejos_at").in("id", ids) : { data: [] };
  const perfil = (id)=> (perfiles || []).find(p => p.id === id) || {};

  let dlg = document.getElementById("modalLlegadas");
  if(dlg) dlg.querySelectorAll("textarea[data-msg-para]").forEach(t => { llegadasUI.borradores[t.dataset.msgPara] = t.value; });
  const nuevo = !dlg;
  if(nuevo){
    dlg = document.createElement("dialog");
    dlg.id = "modalLlegadas"; dlg.className = "modal-pago modal-llegadas";
    dlg.setAttribute("aria-labelledby", "llTitulo");
    document.body.appendChild(dlg);
    const cerrar = ()=>{ if(dlg.open) dlg.close(); dlg.remove(); llegadasUI.clases = {}; llegadasUI.borradores = {}; };
    dlg.addEventListener("cancel", (e)=>{ e.preventDefault(); cerrar(); });
    dlg.addEventListener("click", async (e)=>{
      if(e.target.closest("[data-ll-cerrar]")){ cerrar(); return; }
      const b = e.target.closest("[data-guardar-msg]");
      if(!b) return;
      const uid = b.dataset.guardarMsg;
      const t = dlg.querySelector(`textarea[data-msg-para="${CSS.escape(uid)}"]`);
      const texto = (t.value || "").trim();
      const est = dlg.querySelector(`[data-msg-estado="${CSS.escape(uid)}"]`);
      if(!texto){ est.textContent = "Escribe el mensaje antes de guardar."; return; }
      b.disabled = true; est.textContent = "Guardando…";
      const { error } = await sb.from("profiles").update({ consejos_coach: texto }).eq("id", uid);
      b.disabled = false;
      if(error){ est.textContent = errorES(error); return; }
      delete llegadasUI.borradores[uid];
      t.value = ""; est.innerHTML = "<strong>Guardado.</strong> Ya lo ve en su ficha.";
      const ult = dlg.querySelector(`[data-ultimo="${CSS.escape(uid)}"]`);
      if(ult) ult.textContent = "Último mensaje: " + texto;
    });
  }
  const totalPersonas = grupos.reduce((s, g) => s + g.asistentes.length, 0);
  dlg.innerHTML = `
    <p class="eyebrow">Llegadas con QR</p>
    <h2 id="llTitulo">${totalPersonas === 1 ? "Llegó 1 persona" : `Llegaron ${totalPersonas} personas`}</h2>
    <p class="muted ll-ayuda">Deja un mensaje a cada uno. Lo verá en su ficha como el consejo de su coach.</p>
    ${grupos.map(g => `
      <section class="ll-clase">
        <h3>${esc((CATEGORIAS[g.h.categoria] || {}).nombre || "Clase")} · ${esc(horaCorta(g.h.hora || ""))}</h3>
        <ul class="ll-lista">${g.asistentes.map(a => {
          const p = perfil(a.user_id);
          return `<li>
            <div class="ll-top"><span class="avatar sm" aria-hidden="true">${esc(initials(p.nombre || ""))}</span>
              <strong>${esc(p.nombre || "Alumno")}</strong><span class="muted num">${a.checkin_at ? "llegó " + esc(horaDe(a.checkin_at)) : ""}</span></div>
            <p class="muted ll-ultimo" data-ultimo="${esc(a.user_id)}">${p.consejos_coach ? "Último mensaje: " + esc(p.consejos_coach) : "Todavía no tiene mensajes del coach."}</p>
            <label class="sr-only" for="ll_${esc(a.user_id)}">Mensaje para ${esc(p.nombre || "el alumno")}</label>
            <textarea id="ll_${esc(a.user_id)}" rows="2" data-msg-para="${esc(a.user_id)}" placeholder="Mensaje del coach para ${esc((p.nombre || "el alumno").split(" ")[0])}…">${esc(llegadasUI.borradores[a.user_id] || "")}</textarea>
            <div class="ll-acc"><button type="button" class="btn-outline sm" data-guardar-msg="${esc(a.user_id)}">Guardar mensaje</button><span class="muted" data-msg-estado="${esc(a.user_id)}" aria-live="polite"></span></div>
          </li>`;
        }).join("")}</ul>
      </section>`).join("")}
    <div class="mp-acc"><button type="button" class="btn-primary" data-ll-cerrar>Listo</button></div>`;
  if(!dlg.open){ try{ dlg.showModal(); } catch { dlg.setAttribute("open", ""); } }
  if(nuevo){ const t = dlg.querySelector("textarea"); if(t) t.focus(); }
}
function horaDe(iso){
  return new Intl.DateTimeFormat("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Lima" }).format(new Date(iso));
}
