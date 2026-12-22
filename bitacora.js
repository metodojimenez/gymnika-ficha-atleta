/* ====================== BITÁCORA, TURNOS Y MIRADOR (EQUIPO) ======================
   Bitácora: historial de trabajo de cada persona, escrito por los coaches (los alumnos no la ven).
   Turno: el coach escanea el QR de recepción para empezar; «Fin de turno» lo cierra (y la base cierra sola los de días anteriores).
   Mirador: mientras el turno está abierto, cada persona que registra su llegada aparece en una tarjeta deslizable
   para llenar su bitácora del día. Al guardar, la tarjeta se cierra para todo el equipo. */

/* Preguntas de la bitácora (dic 2026): hallazgos clave, cómo llegó y pendientes.
   «Hallazgos clave» se guarda en la columna que_ocurrio; las entradas anteriores a HALLAZGOS_DESDE la muestran como «¿Qué ocurrió?».
   La segunda pregunta es «¿Qué hizo? (resumen)» (columna que_hizo) desde el 22 dic 2026; antes era «¿Cómo llegó?» (como_llego), que se sigue viendo en las entradas que la tienen.
   «¿Hizo sus estiramientos?» ya no se pregunta, pero se sigue viendo en las entradas antiguas. */
const BIT_CAMPOS = [
  ["que_ocurrio", "Hallazgos clave"],
  ["que_hizo", "¿Qué hizo? (resumen)"],
  ["pendiente", "Pendientes"]
];
const HALLAZGOS_DESDE = "2026-12-03";
const esHallazgo = (b)=> !!b && !!b.que_ocurrio && String(b.created_at || b.fecha || "") >= HALLAZGOS_DESDE;
/* Campos de una entrada para el historial, con el nombre que tenían cuando se escribió */
function camposEntrada(b){
  const f = [];
  if(b.que_ocurrio) f.push([esHallazgo(b) ? "Hallazgos clave" : "¿Qué ocurrió?", b.que_ocurrio]);
  if(b.como_llego) f.push(["¿Cómo llegó?", b.como_llego]);
  if(b.que_hizo) f.push(["¿Qué hizo? (resumen)", b.que_hizo]);
  if(b.estiramientos === true || b.estiramientos === false) f.push(["¿Hizo sus estiramientos?", b.estiramientos ? "Sí" : "No"]);
  if(b.pendiente) f.push(["Pendientes", b.pendiente]);
  return f;
}
const miradorUI = { turno: null, pend: [], vistos: new Set(), cargando: false, borradores: {}, hist: {}, manuales: [], timers: {}, enviado: {}, guardados: new Set() };
const bitUI = { filtro: "", q: "" };

function routeBitacoraId(){
  const m = location.hash.match(/^#\/bitacora\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}
const mayuscula = (t)=> String(t || "").charAt(0).toUpperCase() + String(t || "").slice(1);
const hayValor = (v)=> v !== null && v !== undefined && v !== "";
/* Color del dolor: 0 verde; desde 1 amarillo y sube por ámbar y naranja hasta rojo (10 rojo oscuro) */
const nivelDolor = (n)=>{ n = Number(n); return n >= 10 ? "d5" : n >= 7 ? "d4" : n >= 5 ? "d3" : n >= 3 ? "d2" : n >= 1 ? "d1" : "d0"; };
/* Zonas malditas de un atleta: puede tener varias (ficha_interna.zona_maldita las guarda separadas por « | ») */
const malditasDe = (atleta)=> String((state.maldita || {})[atleta] || "").split("|").map(x => x.trim()).filter(Boolean);
const mismaZona = (a, b)=> !!a && !!b && (a === b || (silIdDeNombre(a) && silIdDeNombre(a) === silIdDeNombre(b)));
/* Las zonas malditas siempre salen sugeridas en «Dolor al llegar»: hay que reportarlas aunque sea con 0 */
function zonasConMalditas(zonas, malditas){
  const base = (zonas || []).filter(z => z && (z.zona || hayValor(z.inicio) || hayValor(z.salida) || z.nota || z.nota_salida || Object.keys(picosLimpios(z.picos)).length));
  const faltan = (malditas || []).filter(m => !base.some(z => mismaZona(z.zona, m))).map(m => ({ zona: m }));
  const orden = [...base.filter(z => (malditas || []).some(m => mismaZona(z.zona, m))), ...faltan, ...base.filter(z => !(malditas || []).some(m => mismaZona(z.zona, m)))];
  return orden.length ? orden : [{}];
}
/* Rangos de la escala de dolor */
const RANGOS_DOLOR = [[0, 0, "Sin dolor"], [1, 2, "Sombra"], [3, 4, "Molestia"], [5, 6, "Dolor moderado"], [7, 9, "Dolor fuerte"], [10, 10, "No puedo mover"]];
const rangoDolor = (n)=> hayValor(n) ? (RANGOS_DOLOR.find(r => Number(n) >= r[0] && Number(n) <= r[1]) || [])[2] || "" : "";
const rangosLeyendaHTML = ()=> `<p class="rangos-dolor">${RANGOS_DOLOR.map(r => `<span><b class="num">${r[0] === r[1] ? r[0] : r[0] + "–" + r[1]}</b> ${r[2]}</span>`).join("")}</p>`;

/* ---------- Campos (los mismos en el Mirador y en «Nueva entrada») ---------- */
/* Las mismas zonas de la silueta 3D (silueta.js), de la cabeza a los pies */
const ZONAS_DOLOR = SIL_ZONAS_LISTA;
/* Zonas de una entrada; las entradas de antes (sin zonas) se leen como una zona general */
function zonasDe(d){
  if(d && Array.isArray(d.zonas) && d.zonas.length) return d.zonas;
  if(d && (hayValor(d.dolor_inicio) || hayValor(d.dolor_salida))) return [{ zona: null, inicio: hayValor(d.dolor_inicio) ? d.dolor_inicio : null, salida: hayValor(d.dolor_salida) ? d.dolor_salida : null }];
  return [];
}
const nombreZona = (z)=> (z && z.zona) || "Zona general";
function burbujasFila(name, valor, etiqueta){
  return `<div class="burbujas" role="radiogroup" aria-label="${esc(etiqueta)}">${[0,1,2,3,4,5,6,7,8,9,10].map(n => `
    <label class="burbuja b-${nivelDolor(n)}" title="${rangoDolor(n)}"><input type="radio" name="${name}" value="${n}"${hayValor(valor) && Number(valor) === n ? " checked" : ""}><span>${n}</span></label>`).join("")}</div>
    <p class="rango-elegido" data-rango-de="${name}" aria-live="polite">${hayValor(valor) ? `<strong class="num">${Number(valor)}</strong> · ${rangoDolor(valor)}` : ""}</p>`;
}
/* Pico del dolor: el dolor más alto de cada uno de los 7 días anteriores a la sesión.
   Se guarda en zonas[].picos como { "días antes de la sesión": número }, p. ej. { "1": 6, "3": 4 } */
const picosLimpios = (p)=>{
  const o = {};
  if(p && typeof p === "object") for(let d = 1; d <= 7; d++){ const v = p[d]; if(hayValor(v) && Number(v) >= 0 && Number(v) <= 10) o[d] = Number(v); }
  return o;
};
const picoEtiqueta = (p)=>{ const n = Object.keys(picosLimpios(p)).length; return n ? `Pico del dolor · ${n === 1 ? "1 día" : n + " días"}` : "Pico del dolor"; };
const picosDeFila = (row)=>{ try { return picosLimpios(JSON.parse(row.dataset.picos || "{}")); } catch { return {}; } };
/* Día de la sesión que se está llenando (hoy, salvo que se suba una sesión de otro día) */
function diaDeCampos(campos){
  const card = campos.closest(".mir-card");
  if(card){ const p = miradorUI.pend.find(x => x.reserva_id === card.dataset.reserva); return (p && p.diaSesion) || todayStr(); }
  const dlg = campos.closest("dialog");
  const inp = dlg && dlg.querySelector("#nbDia");
  return (inp && inp.value) || (dlg && dlg.dataset.dia) || todayStr();
}
function pintarPico(row){
  const panel = row.querySelector("[data-pico-panel]"), btn = row.querySelector("[data-pico]");
  if(!panel || !btn) return;
  const picos = picosDeFila(row);
  btn.textContent = picoEtiqueta(picos);
  btn.classList.toggle("con-datos", Object.keys(picos).length > 0);
  if(panel.hidden) return;
  const campos = row.closest(".bit-campos"), dia = diaDeCampos(campos);
  const llego = campos.querySelector(`input[name="${campos.dataset.pre}zi${row.dataset.z}"]:checked`);
  const corto = (off)=> parseFecha(fechaISO(sumarDias(parseFecha(dia), -off))).toLocaleDateString("es-PE", { weekday: "short", day: "numeric" }).replace(".", "");
  panel.innerHTML = `<p class="pico-ayuda">El dolor más alto de cada día antes de esta sesión. Deja en «–» los días que no recuerde.</p>
    <div class="pico-dias">${[7, 6, 5, 4, 3, 2, 1].map(off => `<label class="pico-dia"><span>${esc(corto(off))}</span>
      <select data-pico-dia="${off}" class="${hayValor(picos[off]) ? "b-" + nivelDolor(picos[off]) : ""}" aria-label="Pico del dolor el ${esc(corto(off))}"><option value="">–</option>${[0,1,2,3,4,5,6,7,8,9,10].map(n => `<option${picos[off] === n ? " selected" : ""}>${n}</option>`).join("")}</select></label>`).join("")}
      <div class="pico-dia hoy"><span>${dia === todayStr() ? "Hoy" : esc(corto(0))} · llegó</span><strong class="num${llego ? " b-" + nivelDolor(llego.value) : ""}">${llego ? llego.value : "–"}</strong></div></div>`;
}
function zonaLlegadaHTML(pre, k, z = {}, maldita = false){
  const otra = z.zona && !ZONAS_DOLOR.includes(z.zona);
  const picos = picosLimpios(z.picos);
  return `<div class="zona-row${maldita ? " es-maldita" : ""}" data-z="${k}"${maldita ? " data-maldita" : ""}${Object.keys(picos).length ? ` data-picos="${esc(JSON.stringify(picos))}"` : ""}>
    ${maldita ? `<p class="zona-maldita-tag">Zona maldita · si no marcas nada se guarda como 0</p>` : ""}
    <div class="zona-top">
      <label class="sr-only" for="${pre}zsel${k}">Zona de dolor</label>
      <select id="${pre}zsel${k}" data-zona-sel>
        <option value="">Zona general</option>
        ${ZONAS_DOLOR.map(n => `<option${z.zona === n ? " selected" : ""}>${esc(n)}</option>`).join("")}
        <option value="__otra"${otra ? " selected" : ""}>Otra zona…</option>
      </select>
      ${maldita ? "" : `<button type="button" class="icon-btn zona-quitar" data-zona-quitar aria-label="Quitar esta zona">✕</button>`}
    </div>
    <input type="text" class="zona-otra" data-zona-otra maxlength="60" placeholder="Escribe la zona" aria-label="Otra zona" value="${otra ? esc(z.zona) : ""}"${otra ? "" : " hidden"}>
    ${burbujasFila(`${pre}zi${k}`, z.inicio, "Dolor al llegar")}
    <label class="sr-only" for="${pre}znota${k}">Comentario del dolor</label>
    <textarea class="zona-nota" id="${pre}znota${k}" data-zona-nota rows="1" maxlength="300" placeholder="Comentario del dolor (opcional)">${esc(z.nota || "")}</textarea>
    <button type="button" class="btn-pico" data-pico aria-expanded="false">${picoEtiqueta(z.picos)}</button>
    <div class="pico-panel" data-pico-panel hidden></div>
  </div>`;
}
function zonaSalidaHTML(pre, k, z = {}){
  return `<div class="zona-row" data-z="${k}"><p class="zona-nombre">${esc(nombreZona(z))}</p>${burbujasFila(`${pre}zs${k}`, z.salida, "Dolor al irse")}
    <label class="sr-only" for="${pre}zsnota${k}">Comentario de cómo se va</label>
    <textarea class="zona-nota" id="${pre}zsnota${k}" data-zona-nota-salida rows="1" maxlength="300" placeholder="Comentario de cómo se va (opcional)">${esc(z.nota_salida || "")}</textarea></div>`;
}
function camposBitacoraHTML(pre, d = {}, atletaId = null){
  const t = (campo, titulo, ayuda)=> `<div class="bit-campo"><label for="${pre}${campo}">${esc(titulo)}</label>
    <textarea id="${pre}${campo}" data-campo="${campo}" rows="2"${ayuda ? ` placeholder="${esc(ayuda)}"` : ""}>${esc(d[campo] || "")}</textarea></div>`;
  const malditas = atletaId ? malditasDe(atletaId) : [];
  const zonas = zonasConMalditas(zonasDe(d), malditas);
  const esM = (z)=> malditas.some(m => mismaZona(z.zona, m));
  return `<div class="bit-campos" data-pre="${pre}" data-zn="${zonas.length}">
    <fieldset class="bit-zonas" data-lista="llegada"><legend>Dolor al llegar</legend>
      ${rangosLeyendaHTML()}
      <div class="zonas-lista">${zonas.map((z, k) => zonaLlegadaHTML(pre, k, z, esM(z))).join("")}</div>
      <div class="zona-botones"><button type="button" class="btn-outline sm" data-zona-cuerpo>Marcar en el cuerpo</button>
      <button type="button" class="btn-outline sm zona-add" data-zona-add>+ Agregar zona</button></div></fieldset>
    ${t("que_ocurrio", "Hallazgos clave", "Lo importante que descubriste hoy. Queda en sus descubrimientos clave.")}
    ${t("que_hizo", "¿Qué hizo? (resumen)")}
    ${t("pendiente", "Pendientes", "Qué queda para la próxima sesión.")}
    <fieldset class="bit-zonas" data-lista="salida"><legend>¿Con cuánto dolor se va?</legend>
      <div class="zonas-lista">${zonas.map((z, k) => zonaSalidaHTML(pre, k, z)).join("")}</div></fieldset>
    <div class="bit-fotos-campo"><p class="bit-fotos-tit">Fotos</p>
      <div class="fotos-previa">${(d._fotos || []).map(f => `<div class="foto-mini" data-foto-id="${esc(f.id)}">
        <img src="${esc(f.url || "")}" alt="Foto guardada"><button type="button" class="foto-quitar" data-foto-quitar aria-label="Quitar foto">✕</button></div>`).join("")}</div>
      <div class="foto-botones">
        <label class="btn-outline sm foto-add"><span aria-hidden="true">📷</span> Tomar foto<input type="file" accept="image/*" capture="environment" data-fotos class="sr-only"></label>
        <label class="btn-outline sm foto-add"><span aria-hidden="true">🖼️</span> Elegir de la galería<input type="file" accept="image/*" multiple data-fotos class="sr-only"></label>
      </div>
    </div>
  </div>`;
}
/* Tocar la burbuja o la opción marcada la desmarca (ningún campo es obligatorio) + agregar, quitar y nombrar zonas */
/* Debajo de cada fila de burbujas: el número elegido y su rango («4 · Molestia») */
function refrescarRangos(box){
  box.querySelectorAll("[data-rango-de]").forEach(p => {
    const inp = box.querySelector(`input[name="${p.dataset.rangoDe}"]:checked`);
    p.innerHTML = inp ? `<strong class="num">${Number(inp.value)}</strong> · ${rangoDolor(inp.value)}` : "";
  });
}
function enlazarCampos(box){
  box.addEventListener("change", (e)=>{ if(e.target.closest && e.target.closest(".burbujas")) refrescarRangos(box); });
  box.addEventListener("pointerdown", (e)=>{
    const inp = e.target.closest("label")?.querySelector("input[type=radio]");
    if(inp) inp.dataset.estaba = inp.checked ? "1" : "";
  });
  const filas = (campos, k)=> campos.querySelectorAll(`.zona-row[data-z="${k}"]`);
  const renombrar = (row)=>{
    const campos = row.closest(".bit-campos");
    const sel = row.querySelector("[data-zona-sel]"), otra = row.querySelector("[data-zona-otra]");
    const nombre = sel.value === "__otra" ? (otra.value.trim() || "Otra zona") : (sel.value || "Zona general");
    const sal = campos.querySelector(`[data-lista="salida"] .zona-row[data-z="${row.dataset.z}"] .zona-nombre`);
    if(sal) sal.textContent = nombre;
  };
  box.addEventListener("click", (e)=>{
    const inp = e.target.closest("input[type=radio]");
    if(inp && inp.dataset.estaba === "1"){ inp.checked = false; inp.dataset.estaba = ""; inp.dispatchEvent(new Event("change", { bubbles: true })); return; }
    const add = e.target.closest("[data-zona-add]");
    if(add){
      const campos = add.closest(".bit-campos"), pre = campos.dataset.pre, k = Number(campos.dataset.zn || 0);
      campos.dataset.zn = k + 1;
      campos.querySelector('[data-lista="llegada"] .zonas-lista').insertAdjacentHTML("beforeend", zonaLlegadaHTML(pre, k));
      campos.querySelector('[data-lista="salida"] .zonas-lista').insertAdjacentHTML("beforeend", zonaSalidaHTML(pre, k));
      campos.querySelector(`[data-lista="llegada"] .zona-row[data-z="${k}"] select`).focus();
      return;
    }
    const pico = e.target.closest("[data-pico]");
    if(pico){
      const row = pico.closest(".zona-row"), panel = row.querySelector("[data-pico-panel]");
      panel.hidden = !panel.hidden; pico.setAttribute("aria-expanded", String(!panel.hidden));
      pintarPico(row); return;
    }
    const cuerpoBtn = e.target.closest("[data-zona-cuerpo]");
    if(cuerpoBtn){ abrirSiluetaCampos(cuerpoBtn.closest(".bit-campos")); return; }
    const quitar = e.target.closest("[data-zona-quitar]");
    if(quitar){
      const row = quitar.closest(".zona-row"), campos = row.closest(".bit-campos");
      filas(campos, row.dataset.z).forEach(f => f.remove());
    }
  });
  box.addEventListener("change", (e)=>{
    const dia = e.target.closest("[data-pico-dia]");
    if(dia){
      const row = dia.closest(".zona-row"), picos = picosDeFila(row);
      if(dia.value === "") delete picos[dia.dataset.picoDia]; else picos[dia.dataset.picoDia] = Number(dia.value);
      if(Object.keys(picos).length) row.dataset.picos = JSON.stringify(picos); else delete row.dataset.picos;
      dia.className = dia.value === "" ? "" : "b-" + nivelDolor(dia.value);
      const btn = row.querySelector("[data-pico]"); btn.textContent = picoEtiqueta(picos); btn.classList.toggle("con-datos", Object.keys(picos).length > 0);
      return;
    }
    if(e.target.closest(".burbujas") || e.target.id === "nbDia") box.querySelectorAll(".zona-row [data-pico-panel]:not([hidden])").forEach(p => pintarPico(p.closest(".zona-row")));
    const sel = e.target.closest("[data-zona-sel]");
    if(!sel) return;
    const row = sel.closest(".zona-row"), otra = row.querySelector("[data-zona-otra]");
    otra.hidden = sel.value !== "__otra";
    if(!otra.hidden) otra.focus();
    renombrar(row);
  });
  box.addEventListener("input", (e)=>{ if(e.target.closest("[data-zona-otra]")) renombrar(e.target.closest(".zona-row")); });
  /* Fotos: se eligen (cámara o galería), se ven en miniatura y se suben al guardar */
  box.addEventListener("change", (e)=>{
    const inp = e.target.closest("[data-fotos]");
    if(!inp) return;
    const campos = inp.closest(".bit-campos"), previa = campos.querySelector(".fotos-previa");
    const lista = fotosUI.nuevas.get(campos) || [];
    [...inp.files].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)).forEach(f => {
      lista.push(f);
      previa.insertAdjacentHTML("beforeend", `<div class="foto-mini nueva" data-nueva="${lista.length - 1}">
        <img src="${URL.createObjectURL(f)}" alt="Foto nueva"><button type="button" class="foto-quitar" data-foto-quitar aria-label="Quitar foto">✕</button></div>`);
    });
    fotosUI.nuevas.set(campos, lista);
    inp.value = "";
  });
  box.addEventListener("click", (e)=>{
    const q = e.target.closest("[data-foto-quitar]");
    if(!q) return;
    const mini = q.closest(".foto-mini"), campos = mini.closest(".bit-campos");
    if(mini.dataset.fotoId){ const b = fotosUI.borrar.get(campos) || []; b.push(mini.dataset.fotoId); fotosUI.borrar.set(campos, b); }
    else { const l = fotosUI.nuevas.get(campos) || []; l[Number(mini.dataset.nueva)] = null; }
    mini.remove();
  });
}
/* ---------- Silueta: marcar el dolor de llegada tocando el cuerpo ---------- */
const nombreFila = (row)=>{
  const sel = row.querySelector("[data-zona-sel]").value;
  return sel === "__otra" ? (row.querySelector("[data-zona-otra]").value.trim() || null) : (sel || null);
};
function abrirSiluetaCampos(campos){
  if(!campos) return;
  const atleta = campos.closest("[data-atleta]")?.dataset.atleta || null;
  const a = (state.athleteList || []).find(x => x.id === atleta);
  const zonas = (leerCampos(campos, campos.dataset.pre).zonas || []).filter(z => z.zona && hayValor(z.inicio));
  abrirSilueta({
    titulo: a ? primerNombre(a.nombre) + " · ¿dónde le duele?" : "¿Dónde le duele?",
    zonas, malditas: atleta ? malditasDe(atleta) : [],
    onMaldita: atleta ? async (nombres)=>{ const err = await guardarZonaMaldita(atleta, nombres); if(!err && campos.isConnected) sugerirMalditas(campos, atleta); return err; } : null,
    onListo: (zs)=> aplicarZonasSilueta(campos, zs),
    alCambiar: campos.closest(".mir-card") ? (zs)=>{ if(campos.isConnected) aplicarZonasSilueta(campos, zs); } : null,
    compartir: campos.closest(".mir-card") && atleta ? { clave: campos.closest(".mir-card").dataset.reserva, atleta } : null
  });
}
async function guardarZonaMaldita(atleta, nombres){
  const lista = (Array.isArray(nombres) ? nombres : [nombres]).map(x => String(x || "").trim()).filter(Boolean);
  const nombre = lista.length ? lista.join(" | ") : null;
  const { error } = await sb.from("ficha_interna").upsert({ user_id: atleta, zona_maldita: nombre, zona_maldita_por: state.profile.id, zona_maldita_at: new Date().toISOString() });
  if(error) return errorES(error);
  state.maldita = state.maldita || {};
  if(nombre) state.maldita[atleta] = nombre; else delete state.maldita[atleta];
  document.querySelectorAll(`[data-maldita-de="${atleta}"]`).forEach(el => { el.outerHTML = malditaChipHTML(atleta); });
  return null;
}
/* Desde la ficha del atleta: agregar o cambiar sus zonas malditas (pueden ser varias) */
document.addEventListener("click", (e)=>{
  const b = e.target.closest && e.target.closest("[data-ficha-maldita]");
  if(!b || !esEquipo()) return;
  const id = b.dataset.fichaMaldita, a = (state.athleteList || []).find(x => x.id === id) || {};
  abrirSilueta({ eyebrow: "Ficha · zona maldita", titulo: "Zona maldita de " + (primerNombre(a.nombre) || "este atleta"),
    malditas: malditasDe(id), onMaldita: async (nombres)=>{
      const err = await guardarZonaMaldita(id, nombres);
      if(!err) document.querySelectorAll(`[data-ficha-maldita="${CSS.escape(id)}"]`).forEach(x => { x.textContent = nombres.length ? "Cambiar zonas malditas" : "+ Agregar zona maldita"; });
      return err;
    } });
});
function malditaChipHTML(atleta){
  const zs = malditasDe(atleta);
  return `<span data-maldita-de="${esc(atleta)}">${zs.map(z => `<span class="maldita-chip" title="Zona principal de dolor">Zona maldita: ${esc(z)}</span>`).join(" ")}</span>`;
}
/* Si se marca una zona maldita nueva mientras se llena la bitácora, aparece sugerida en «Dolor al llegar» */
function sugerirMalditas(campos, atleta){
  const pre = campos.dataset.pre, malditas = malditasDe(atleta);
  const lleg = campos.querySelector('[data-lista="llegada"] .zonas-lista'), sal = campos.querySelector('[data-lista="salida"] .zonas-lista');
  const d = leerCampos(campos, pre);
  const zs = zonasConMalditas(d.zonas || [], malditas);
  lleg.innerHTML = zs.map((z, k) => zonaLlegadaHTML(pre, k, z, malditas.some(m => mismaZona(z.zona, m)))).join("");
  sal.innerHTML = zs.map((z, k) => zonaSalidaHTML(pre, k, z)).join("");
  campos.dataset.zn = zs.length;
  refrescarRangos(campos);
}
/* Pasa lo marcado en la silueta a las filas de «Dolor al llegar» (y su par en «¿Con cuánto dolor se va?») */
function aplicarZonasSilueta(campos, zs){
  const pre = campos.dataset.pre;
  const lleg = campos.querySelector('[data-lista="llegada"] .zonas-lista'), sal = campos.querySelector('[data-lista="salida"] .zonas-lista');
  const filas = ()=> [...lleg.querySelectorAll(".zona-row")];
  const marcar = (row, n)=>{
    row.querySelectorAll(`input[name="${pre}zi${row.dataset.z}"]`).forEach(i => { i.checked = Number(i.value) === n; });
  };
  const porId = new Map(filas().map(r => [silIdDeNombre(nombreFila(r)) || nombreFila(r), r]));
  /* Las de la silueta que ya no están marcadas: se quitan (si no tienen dolor de salida) */
  const nuevos = new Set(zs.map(z => silIdDeNombre(z.zona)));
  filas().forEach(r => {
    const nom = nombreFila(r);
    if(!nom || !silIdDeNombre(nom) || nuevos.has(silIdDeNombre(nom)) || r.hasAttribute("data-maldita")) return;
    const k = r.dataset.z, tieneSalida = campos.querySelector(`input[name="${pre}zs${k}"]:checked`);
    if(tieneSalida) marcar(r, -1);
    else campos.querySelectorAll(`.zona-row[data-z="${k}"]`).forEach(f => f.remove());
  });
  zs.forEach(z => {
    let row = porId.get(silIdDeNombre(z.zona));
    if(row && row.isConnected && nombreFila(row) !== z.zona){
      /* Nombre de antes (p. ej. «Zona lumbar»): pasa al de la silueta */
      const sel = row.querySelector("[data-zona-sel]"), otra = row.querySelector("[data-zona-otra]");
      sel.value = z.zona; otra.value = ""; otra.hidden = true;
      const n = sal.querySelector(`.zona-row[data-z="${row.dataset.z}"] .zona-nombre`); if(n) n.textContent = z.zona;
    }
    if(!row || !row.isConnected){
      /* Reusar la fila vacía del inicio si no tiene nada */
      const vacia = filas().find(r => !nombreFila(r) && !r.querySelector(`input[name="${pre}zi${r.dataset.z}"]:checked`) && !campos.querySelector(`input[name="${pre}zs${r.dataset.z}"]:checked`));
      if(vacia){ vacia.querySelector("[data-zona-sel]").value = z.zona; row = vacia; }
      else {
        const k = Number(campos.dataset.zn || 0);
        campos.dataset.zn = k + 1;
        lleg.insertAdjacentHTML("beforeend", zonaLlegadaHTML(pre, k, { zona: z.zona }));
        sal.insertAdjacentHTML("beforeend", zonaSalidaHTML(pre, k, { zona: z.zona }));
        row = lleg.querySelector(`.zona-row[data-z="${k}"]`);
      }
      const n = sal.querySelector(`.zona-row[data-z="${row.dataset.z}"] .zona-nombre`); if(n) n.textContent = z.zona;
    }
    marcar(row, z.inicio);
    const nt = row.querySelector("[data-zona-nota]"); if(nt) nt.value = z.nota || "";
  });
  if(!filas().length){
    const k = Number(campos.dataset.zn || 0); campos.dataset.zn = k + 1;
    lleg.insertAdjacentHTML("beforeend", zonaLlegadaHTML(pre, k)); sal.insertAdjacentHTML("beforeend", zonaSalidaHTML(pre, k));
  }
  campos.dispatchEvent(new Event("input", { bubbles: true }));
  refrescarRangos(campos);
}
const fotosUI = { nuevas: new WeakMap(), borrar: new WeakMap() };
function fotosDe(box){
  const campos = box.matches(".bit-campos") ? box : box.querySelector(".bit-campos");
  return { nuevas: (fotosUI.nuevas.get(campos) || []).filter(Boolean), borrar: fotosUI.borrar.get(campos) || [] };
}
/* Achica la foto (máx. 1600 px, JPEG) para que suba rápido desde el celular */
async function prepararFoto(file){
  try{
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.82));
    if(blob) return blob;
  } catch { /* el navegador no la pudo leer: se sube tal cual */ }
  return file;
}
async function subirFotos(atletaId, entradaId, files){
  let fallas = 0;
  for(let i = 0; i < files.length; i++){
    const listo = await prepararFoto(files[i]);
    const ext = listo.type === "image/jpeg" ? "jpg" : ((files[i].name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg");
    const path = `${atletaId}/${entradaId}/${Date.now()}-${i}.${ext}`;
    const { error: e1 } = await sb.storage.from("bitacora").upload(path, listo, { contentType: listo.type || "image/jpeg", upsert: false });
    if(e1){ console.error(e1); fallas++; continue; }
    const { error: e2 } = await sb.from("bitacora_fotos").insert({ bitacora_id: entradaId, atleta_id: atletaId, path, autor_id: state.profile.id });
    if(e2){ console.error(e2); fallas++; sb.storage.from("bitacora").remove([path]); }
  }
  return fallas;
}
async function borrarFotos(fotos){
  if(!fotos.length) return;
  await sb.storage.from("bitacora").remove(fotos.map(f => f.path));
  await sb.from("bitacora_fotos").delete().in("id", fotos.map(f => f.id));
}
/* Fotos de un alumno con su enlace temporal (1 h) */
async function cargarFotos(atletaId){
  const { data, error } = await sb.from("bitacora_fotos").select("id, bitacora_id, path, created_at").eq("atleta_id", atletaId).order("created_at");
  if(error || !data || !data.length) return [];
  const { data: urls } = await sb.storage.from("bitacora").createSignedUrls(data.map(f => f.path), 3600);
  const url = {}; (urls || []).forEach(u => { if(u && u.signedUrl) url[u.path] = u.signedUrl; });
  return data.map(f => ({ ...f, url: url[f.path] || null }));
}
function verFoto(url){
  openDialog("Foto de la bitácora", `<img class="foto-grande" src="${esc(url)}" alt="Foto de la bitácora">`).el.classList.add("foto-dialog");
}
function leerCampos(box, pre){
  const radio = (nombre)=> box.querySelector(`input[name="${pre}${nombre}"]:checked`);
  const d = {};
  BIT_CAMPOS.forEach(([c]) => { const v = (box.querySelector(`[data-campo="${c}"]`)?.value || "").trim(); d[c] = v || null; });
  const zonas = [];
  box.querySelectorAll('[data-lista="llegada"] .zona-row').forEach(row => {
    const k = row.dataset.z, sel = row.querySelector("[data-zona-sel]").value;
    const zona = sel === "__otra" ? (row.querySelector("[data-zona-otra]").value.trim() || null) : (sel || null);
    const i = radio("zi" + k), s = radio("zs" + k);
    const z = { zona, inicio: i ? Number(i.value) : null, salida: s ? Number(s.value) : null };
    const nota = (row.querySelector("[data-zona-nota]")?.value || "").trim();
    if(nota) z.nota = nota;
    const notaSal = (box.querySelector(`[data-lista="salida"] .zona-row[data-z="${k}"] [data-zona-nota-salida]`)?.value || "").trim();
    if(notaSal) z.nota_salida = notaSal;
    const picos = picosDeFila(row), hayPicos = Object.keys(picos).length > 0;
    if(hayPicos) z.picos = picos;
    if(z.zona || hayValor(z.inicio) || hayValor(z.salida) || nota || notaSal || hayPicos) zonas.push(z);
  });
  d.zonas = zonas.length ? zonas : null;
  const max = (c)=> zonas.reduce((m, z) => hayValor(z[c]) && (m === null || z[c] > m) ? z[c] : m, null);
  d.dolor_inicio = max("inicio"); d.dolor_salida = max("salida");
  /* «¿Hizo sus estiramientos?» ya no se pregunta: solo se toca si el formulario lo trae */
  if(box.querySelector(`input[name="${pre}estiramientos"]`)){ const e = radio("estiramientos"); d.estiramientos = e ? e.value === "si" : null; }
  return d;
}
/* Zonas malditas que quedaron sin marcar el dolor de llegada (deben reportarse aunque sea 0) */
function malditasSinMarcar(box, pre){
  return [...box.querySelectorAll('[data-lista="llegada"] .zona-row[data-maldita]')]
    .filter(row => !box.querySelector(`input[name="${pre}zi${row.dataset.z}"]:checked`)).map(row => nombreFila(row) || "zona maldita");
}
/* Si no se especifica el dolor de llegada de una zona maldita, se guarda como 0: así su gráfica siempre tiene valor */
function malditasEnCero(box, pre){
  box.querySelectorAll('[data-lista="llegada"] .zona-row[data-maldita]').forEach(row => {
    if(box.querySelector(`input[name="${pre}zi${row.dataset.z}"]:checked`)) return;
    const cero = box.querySelector(`input[name="${pre}zi${row.dataset.z}"][value="0"]`);
    if(cero) cero.checked = true;
  });
}
const avisoMalditas = (faltan)=> `Falta el dolor de llegada de ${faltan.length === 1 ? "la zona maldita" : "las zonas malditas"}: ${faltan.join(", ")}. Si llegó sin dolor, marca 0.`;
/* Dolor por zona para el historial: «Rodilla derecha 7 → 3» */
function dolorZonasHTML(b){
  const zonas = zonasDe(b).filter(z => hayValor(z.inicio) || hayValor(z.salida) || z.nota || z.nota_salida);
  if(!zonas.length) return "";
  return `<div class="bit-dolores">${zonas.map(z => `<div class="dolor-zona"><span class="dz-nombre">${esc(nombreZona(z))}</span>
    ${hayValor(z.inicio) ? `<span class="dolor-pill b-${nivelDolor(z.inicio)}" title="${rangoDolor(z.inicio)}">Llegó <strong>${z.inicio}</strong> · ${rangoDolor(z.inicio).toLowerCase()}</span>` : ""}
    ${hayValor(z.inicio) && hayValor(z.salida) ? `<span aria-hidden="true">→</span>` : ""}
    ${hayValor(z.salida) ? `<span class="dolor-pill b-${nivelDolor(z.salida)}" title="${rangoDolor(z.salida)}">Se fue <strong>${z.salida}</strong> · ${rangoDolor(z.salida).toLowerCase()}</span>` : ""}
    ${z.nota ? `<span class="dz-nota">Al llegar: «${esc(z.nota)}»</span>` : ""}${z.nota_salida ? `<span class="dz-nota">Al irse: «${esc(z.nota_salida)}»</span>` : ""}</div>`).join("")}</div>`;
}

/* ---------- Gráfica del dolor ----------
   Una curva por zona (las zonas malditas siempre están), en orden cronológico.
   Cada punto es el dolor con el que LLEGÓ a una sesión (punto oscuro) o el pico de un día sin sesión (punto claro). */
const COLORES_DOLOR = ["#0E7C86", "#D9482B", "#7B4FD6", "#C98A00", "#2E7D4F", "#C2377E", "#3F6FD8", "#8A5A2B"];
const claveZona = (n)=> n ? (silIdDeNombre(n) || "o:" + normalizar(n)) : "general";
function seriesDolor(entradas, malditas){
  const mapa = new Map();
  const serie = (nombre, maldita)=>{
    const k = claveZona(nombre);
    if(!mapa.has(k)) mapa.set(k, { nombre: nombre || "Zona general", maldita: false, pts: new Map() });
    if(maldita) mapa.get(k).maldita = true;
    return mapa.get(k);
  };
  (malditas || []).forEach(m => serie(m, true));
  (entradas || []).forEach(b => {
    if(!b || !b.fecha) return;
    zonasDe(b).forEach(z => {
      const picos = picosLimpios(z.picos);
      if(!hayValor(z.inicio) && !Object.keys(picos).length) return;
      const s = serie(z.zona, false);
      if(hayValor(z.inicio)) s.pts.set(b.fecha, { v: Number(z.inicio), sesion: true, salida: hayValor(z.salida) ? Number(z.salida) : null, nota: z.nota || "", notaSalida: z.nota_salida || "",
        autor: b.autor_nombre || "", comoLlego: b.como_llego || "", queHizo: b.que_hizo || "", hallazgo: b.que_ocurrio || "", pendiente: b.pendiente || "", enCurso: !!b._enCurso });
      Object.entries(picos).forEach(([off, v]) => {
        const dia = fechaISO(sumarDias(parseFecha(b.fecha), -Number(off)));
        if(!(s.pts.get(dia) || {}).sesion) s.pts.set(dia, { v, sesion: false, anotado: b.fecha });
      });
    });
  });
  /* Zona maldita sin dato en un día de sesión: se toma como 0, para que su curva tenga valor todos los días de sesión */
  const sesiones = [...new Set((entradas || []).filter(b => b && b.fecha).map(b => b.fecha))];
  mapa.forEach(s => { if(s.maldita) sesiones.forEach(f => { if(!(s.pts.get(f) || {}).sesion) s.pts.set(f, { v: 0, sesion: true, implicito: true, salida: null, nota: "", notaSalida: "", autor: "", comoLlego: "", hallazgo: "", pendiente: "" }); }); });
  return [...mapa.values()].map((s, i) => ({ nombre: s.nombre, maldita: s.maldita, color: COLORES_DOLOR[i % COLORES_DOLOR.length],
    pts: [...s.pts].map(([dia, p]) => ({ dia, ...p })).sort((a, b) => a.dia.localeCompare(b.dia)) }));
}
/* Curva suave que pasa por todos los puntos sin pasarse de 0 ni de 10 (interpolación monótona) */
function curvaSuave(p){
  const n = p.length;
  if(n < 2) return "";
  const dx = [], m = [], t = [];
  for(let i = 0; i < n - 1; i++){ dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for(let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  const f = (x)=> Math.round(x * 10) / 10;
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  for(let i = 0; i < n - 1; i++) d += `C${f(p[i][0] + dx[i] / 3)},${f(p[i][1] + t[i] * dx[i] / 3)} ${f(p[i + 1][0] - dx[i] / 3)},${f(p[i + 1][1] - t[i + 1] * dx[i] / 3)} ${f(p[i + 1][0])},${f(p[i + 1][1])}`;
  return d;
}
const diasGD = (a, b)=> Math.round((parseFecha(b) - parseFecha(a)) / 86400000);
function graficaDolorHTML(series, desde, hasta, opt = {}){
  const dias = Math.max(1, diasGD(desde, hasta));
  const L = 26, R = 14, T = 10;
  const W = Math.round(Math.max(340, Math.min(dias * 22, 2600)));
  /* Se rotulan todos los días: en la semana con su nombre («vie 27»); en el historial con el número del día y el mes debajo.
     Solo si el historial es tan largo que no caben, se rotula cada cierto número de días. */
  const pxDia = (W - L - R) / dias, todos = dias <= 8 || pxDia >= 18;
  const B = dias > 8 && todos ? 38 : 24, H = (opt.alto || 200) + (B - 24);
  const x = (dia)=> L + (W - L - R) * diasGD(desde, dia) / dias, y = (v)=> T + (H - T - B) * (1 - v / 10);
  const visibles = series.map(s => ({ ...s, pts: s.pts.filter(p => p.dia >= desde && p.dia <= hasta) }));
  const hayPuntos = visibles.some(s => s.pts.length);
  const paso = todos ? 1 : Math.max(1, Math.ceil(dias / Math.max(4, Math.floor((W - L - R) / 52))));
  const marcas = []; for(let i = dias; i >= 0; i -= paso) marcas.push(fechaISO(sumarDias(parseFecha(hasta), -(dias - i))));
  const etq = (dia)=> dias > 8 && todos ? String(parseFecha(dia).getDate())
    : parseFecha(dia).toLocaleDateString("es-PE", dias <= 8 ? { weekday: "short", day: "numeric" } : { day: "numeric", month: "short" }).replace(/\./g, "");
  const meses = dias > 8 && todos ? marcas.filter((d, i) => i === marcas.length - 1 || d.slice(8) === "01") : [];
  const tip = (s, p)=> `${s.nombre} · ${fmtFecha(p.dia)} · ${p.v} (${rangoDolor(p.v).toLowerCase()}) · ${p.sesion ? "llegó a la sesión" : "pico del día, sin sesión"}`;
  /* Resumen que se abre al pasar el cursor, tocar o enfocar un punto */
  const corta = (t)=> { t = String(t || "").trim(); return t.length > 160 ? t.slice(0, 157) + "…" : t; };
  const fila = (t, v)=> v ? `<p><b>${esc(t)}:</b> ${esc(corta(v))}</p>` : "";
  const resumen = (s, p)=> `<p class="gd-tip-zona"><i style="background:${s.color}"></i>${esc(s.nombre)}${s.maldita ? ` <span class="gd-maldita">zona maldita</span>` : ""}</p>
    <p class="gd-tip-fecha">${esc(mayuscula(fechaLarga(p.dia)))}${p.dia.slice(0, 4) !== todayStr().slice(0, 4) ? " " + p.dia.slice(0, 4) : ""} · ${p.sesion ? (p.enCurso ? "sesión de ahora" : "día de sesión") : "día sin sesión"}</p>
    <p class="gd-tip-valor"><span class="dolor-pill b-${nivelDolor(p.v)}">${p.implicito ? "Sin especificar · se toma como" : p.sesion ? "Llegó con" : "Pico del día"} <strong>${p.v}</strong> · ${esc(rangoDolor(p.v).toLowerCase())}</span>${p.sesion && p.salida !== null ? ` <span aria-hidden="true">→</span> <span class="dolor-pill b-${nivelDolor(p.salida)}">Se fue con <strong>${p.salida}</strong></span>` : ""}</p>
    ${p.sesion ? fila("Al llegar", p.nota) + fila("Al irse", p.notaSalida) + fila("Cómo llegó", p.comoLlego) + fila("Qué hizo", p.queHizo) + fila("Hallazgos clave", p.hallazgo) + fila("Pendientes", p.pendiente) + (p.autor ? `<p class="gd-tip-autor">Bitácora de ${esc(primerNombre(p.autor))}</p>` : "")
      : `<p class="gd-tip-autor">Anotado como pico del dolor en la sesión del ${esc(fmtFecha(p.anotado))}</p>`}`;
  const svg = `<svg class="gd-svg" viewBox="0 0 ${W} ${H}" style="min-width:${dias <= 10 ? 0 : W}px" role="img" aria-label="${esc(opt.titulo || "Gráfica del dolor")}">
    ${[0, 2, 4, 6, 8, 10].map(v => `<line class="gd-grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="gd-eje" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
    ${marcas.map(d => `<text class="gd-eje${d === todayStr() ? " hoy" : ""}" x="${x(d)}" y="${H - B + 18}" text-anchor="middle">${esc(etq(d))}</text>`).join("")}
    ${meses.map(d => `<text class="gd-eje gd-mes" x="${x(d)}" y="${H - 6}" text-anchor="start">${esc(parseFecha(d).toLocaleDateString("es-PE", { month: "long", year: "numeric" }))}</text>`).join("")}
    ${visibles.map(s => `<path class="gd-curva" d="${curvaSuave(s.pts.map(p => [x(p.dia), y(p.v)]))}" stroke="${s.color}"/>`).join("")}
    ${visibles.map(s => s.pts.map(p => `<circle class="gd-pt ${p.sesion ? "sesion" : "libre"}" cx="${Math.round(x(p.dia) * 10) / 10}" cy="${Math.round(y(p.v) * 10) / 10}" r="${p.sesion ? 5 : 4.5}" stroke="${s.color}"/>`).join("")).join("")}
    ${visibles.map(s => s.pts.map(p => `<circle class="gd-toque" cx="${Math.round(x(p.dia) * 10) / 10}" cy="${Math.round(y(p.v) * 10) / 10}" r="13" tabindex="0" role="button" aria-label="${esc(tip(s, p))}" data-gd-tip="${esc(resumen(s, p))}"/>`).join("")).join("")}
  </svg>`;
  const ult = (s)=> s.pts.length ? s.pts[s.pts.length - 1].v : null;
  return `<div class="gd">
    ${hayPuntos ? `<div class="gd-scroll">${svg}</div>` : `<p class="gd-vacio muted">${esc(opt.vacio || "Todavía no hay dolores marcados.")}</p>`}
    <ul class="gd-zonas">${visibles.map(s => `<li><i style="background:${s.color}"></i>${esc(s.nombre)}${s.maldita ? ` <span class="gd-maldita">zona maldita</span>` : ""}${ult(s) !== null ? ` <b class="num">${ult(s)}</b>` : ` <span class="muted">sin datos</span>`}</li>`).join("")}</ul>
    ${hayPuntos ? `<p class="gd-leyenda"><span><i class="gd-pt-ley sesion"></i> Día de sesión: dolor con el que llegó</span><span><i class="gd-pt-ley libre"></i> Día sin sesión: pico del dolor</span></p>
      <p class="gd-ayuda muted">Pasa el cursor o toca un punto para ver su resumen.</p><div class="gd-tip" role="status" hidden></div>` : ""}
  </div>`;
}
/* Resumen flotante de un punto de la gráfica: con el cursor, al tocar (teléfono) o con el teclado */
function mostrarTipDolor(pt){
  const gd = pt.closest(".gd"), tip = gd && gd.querySelector(".gd-tip");
  if(!tip) return;
  gd.querySelectorAll(".gd-toque.activo").forEach(c => c.classList.remove("activo"));
  pt.classList.add("activo");
  tip.innerHTML = pt.dataset.gdTip; tip.hidden = false;
  const g = gd.getBoundingClientRect(), r = pt.getBoundingClientRect();
  const ancho = Math.min(280, g.width - 8);
  tip.style.width = ancho + "px";
  const cx = r.left + r.width / 2 - g.left;
  tip.style.left = Math.max(4, Math.min(g.width - ancho - 4, cx - ancho / 2)) + "px";
  const arriba = r.top - g.top - tip.offsetHeight - 6;
  tip.style.top = (arriba >= -40 ? arriba : r.bottom - g.top + 6) + "px";
}
function ocultarTipDolor(gd){
  if(!gd) return;
  const tip = gd.querySelector(".gd-tip"); if(tip) tip.hidden = true;
  gd.querySelectorAll(".gd-toque.activo").forEach(c => c.classList.remove("activo"));
}
document.addEventListener("pointerover", (e)=>{ const pt = e.target.closest && e.target.closest(".gd-toque"); if(pt && e.pointerType === "mouse") mostrarTipDolor(pt); });
document.addEventListener("pointerout", (e)=>{ const pt = e.target.closest && e.target.closest(".gd-toque"); if(pt && e.pointerType === "mouse" && document.activeElement !== pt) ocultarTipDolor(pt.closest(".gd")); });
document.addEventListener("focusin", (e)=>{ const pt = e.target.closest && e.target.closest(".gd-toque"); if(pt) mostrarTipDolor(pt); });
document.addEventListener("focusout", (e)=>{ const pt = e.target.closest && e.target.closest(".gd-toque"); if(pt) ocultarTipDolor(pt.closest(".gd")); });
document.addEventListener("click", (e)=>{
  const pt = e.target.closest && e.target.closest(".gd-toque");
  if(pt){ if(pt.classList.contains("activo") && e.detail && pt.dataset.fijo === "1"){ pt.dataset.fijo = ""; ocultarTipDolor(pt.closest(".gd")); } else { mostrarTipDolor(pt); pt.dataset.fijo = "1"; } return; }
  if(!(e.target.closest && e.target.closest(".gd-tip"))) document.querySelectorAll(".gd-tip:not([hidden])").forEach(t => ocultarTipDolor(t.closest(".gd")));
});
document.addEventListener("keydown", (e)=>{ if(e.key === "Escape") document.querySelectorAll(".gd-tip:not([hidden])").forEach(t => ocultarTipDolor(t.closest(".gd"))); });
/* Vista rápida del Mirador: la última semana, con lo ya guardado y lo que se está marcando en la tarjeta */
function vistaDolorHTML(atletaId, dia, actual){
  const entradas = (miradorUI.hist[atletaId] || []).slice();
  if(actual && actual.zonas) entradas.push({ fecha: dia, zonas: actual.zonas, que_hizo: actual.que_hizo, que_ocurrio: actual.que_ocurrio, pendiente: actual.pendiente, _enCurso: true });
  const desde = fechaISO(sumarDias(parseFecha(dia), -7));
  return `<p class="mir-dolor-tit">Vista rápida del dolor <span class="muted">· última semana</span></p>
    ${graficaDolorHTML(seriesDolor(entradas, malditasDe(atletaId)), desde, dia, { alto: 160, titulo: "Dolor de la última semana", vacio: "Sin dolores marcados en la última semana. Usa «Pico del dolor» para anotar los días entre sesiones." })}`;
}
let vistaDolorT = null;
function refrescarVistaDolor(card){
  const box = card && card.querySelector("[data-vista-dolor]");
  if(!box) return;
  const p = miradorUI.pend.find(x => x.reserva_id === card.dataset.reserva);
  box.innerHTML = vistaDolorHTML(card.dataset.atleta, (p && p.diaSesion) || todayStr(), leerCampos(card, card.dataset.pre));
}
["change", "input"].forEach(ev => document.addEventListener(ev, (e)=>{
  const card = e.target.closest && e.target.closest(".mir-card");
  if(!card || !e.target.closest(".bit-zonas")) return;
  clearTimeout(vistaDolorT); vistaDolorT = setTimeout(()=> refrescarVistaDolor(card), 250);
}));
/* Si la base todavía no acepta los datos nuevos de cada zona (pico del dolor, comentario al irse), se guarda sin ellos y se avisa */
async function guardarBitacoraSegura(hacer, datos){
  let r = await hacer(datos);
  const extras = (datos.zonas || []).some(z => z.picos || z.nota_salida);
  if(r.error && extras){
    const sin = { ...datos, zonas: datos.zonas.map(z => { const c = { ...z }; delete c.picos; delete c.nota_salida; return c; }) };
    const r2 = await hacer(sin);
    if(!r2.error){ r = r2; openDialog("Guardado sin el pico del dolor", `<p>La bitácora se guardó, pero la base todavía no aceptó el pico del dolor ni el comentario al irse. Avísale a Lorenzo.</p>`); }
  }
  return r;
}

/* ---------- Turno ---------- */
async function cargarTurno(){
  if(!esEquipo()) return;
  const { data, error } = await sb.from("turnos_coach").select("id, inicio").eq("coach_id", state.profile.id).is("fin", null).limit(1);
  if(error){ console.error(error); return; }
  miradorUI.turno = (data || [])[0] || null;
  /* Si quedó abierto de otro día, la base lo cierra sola: aquí tampoco cuenta */
  if(miradorUI.turno && String(new Date(miradorUI.turno.inicio).toLocaleDateString("en-CA", { timeZone: "America/Lima" })) !== todayStr()) miradorUI.turno = null;
  miradorUI.manuales = await cargarManuales();
  pintarTurno();
  if(miradorUI.turno){ actualizarMirador(); revisarIngresos(); }
}
/* Los coaches inician su turno con un botón, sin escanear el QR (rpc iniciar_turno_sin_qr).
   Mientras esa función no exista en la base: el master usa iniciar_turno_de y los demás el código del QR si pueden leerlo. */
async function iniciarTurnoSinQR(btn){
  const faltaFn = (e)=> e && (e.code === "PGRST202" || /could not find the function|does not exist/i.test(e.message || ""));
  const hacer = async ()=>{
    let r = await sb.rpc("iniciar_turno_sin_qr");
    if(faltaFn(r.error) && esMaster()){
      r = await sb.rpc("iniciar_turno_de", { p_coach: state.profile.id });
      if(!r.error){
        const t = await sb.from("turnos_coach").select("id, inicio").eq("coach_id", state.profile.id).is("fin", null).limit(1);
        r = { data: (t.data || [])[0] || null, error: t.error };
      }
    } else if(faltaFn(r.error)){
      const q = await sb.from("checkin_qr").select("codigo").eq("id", 1).single();
      /* Si su cuenta no puede leer el código, se abre el escáner como antes (el turno se inicia igual) */
      if(q.error || !q.data){ abrirEscanerQR(); return; }
      r = await sb.rpc("iniciar_turno", { p_codigo: q.data.codigo });
    }
    turnoIniciado(r.data, r.error);
  };
  if(btn) await withBusy(btn, "Iniciando…", hacer); else await hacer();
}
async function iniciarTurnoConQR(codigo){
  const { data, error } = await sb.rpc("iniciar_turno", { p_codigo: codigo });
  turnoIniciado(data, error);
}
async function turnoIniciado(data, error){
  if(error){
    openDialog("No se inició tu turno", `<div class="checkin-res bad"><span class="ck-icon" aria-hidden="true">!</span><p>${esc(errorES(error))}</p></div>`);
    return;
  }
  const res = typeof data === "string" ? JSON.parse(data) : (data || {});
  if(!res.id){ await cargarTurno(); return; }
  miradorUI.turno = { id: res.id, inicio: res.inicio };
  miradorUI.vistos = new Set(); miradorUI.hist = {};
  pintarTurno();
  const dlg = openDialog(res.ya_abierto ? "Ya estabas en turno" : "Turno iniciado", `
    <div class="checkin-res ok"><span class="ck-icon" aria-hidden="true">✓</span>
      <p class="ck-name">${res.ya_abierto ? "Tu turno sigue abierto" : "¡Buen turno, " + esc(primerNombre(state.profile.nombre)) + "!"}</p>
      <p>Empezó a las <strong>${esc(horaDe(res.inicio))}</strong>. Cada persona que llegue y escanee el QR te aparecerá en el Mirador para llenar su bitácora.</p>
      <p class="muted">Cuando termines, toca «Fin de turno».</p>
    </div>`);
  await actualizarMirador();
  if(miradorUI.pend.length) dlg.close();
}
function confirmarFinTurno(){
  const dlg = openDialog("Fin de turno", `
    <p>¿Terminas tu turno? El Mirador deja de abrirse solo hasta que vuelvas a iniciar tu turno.</p>
    ${miradorUI.pend.length ? `<p class="muted">Quedan ${plural(miradorUI.pend.length, "persona", "personas")} sin bitácora de hoy. Otro coach en turno o tú mismo pueden llenarla desde la Bitácora.</p>` : ""}
    <div class="sheet-actions"><button type="button" class="btn-outline" data-no>Seguir en turno</button><button type="button" class="btn-primary" data-si>Terminar turno</button></div>
    <div id="finTurnoMsg" aria-live="polite"></div>`);
  dlg.el.querySelector("[data-no]").onclick = dlg.close;
  const b = dlg.el.querySelector("[data-si]");
  b.onclick = ()=> withBusy(b, "Cerrando…", async ()=>{
    const { error } = await sb.rpc("terminar_turno");
    if(error){ showError(dlg.el.querySelector("#finTurnoMsg"), error); return; }
    miradorUI.turno = null; miradorUI.pend = []; miradorUI.vistos = new Set(); miradorUI.borradores = {}; miradorUI.hist = {};
    const m = document.getElementById("modalMirador");
    if(m){ if(m.open) m.close(); m.remove(); }
    pintarTurno();
    dlg.close();
  });
}
/* Barra del turno en «Hoy» + botón flotante del Mirador en todo el panel */
function turnoBarHTML(){ return `<section class="panel span-12 turno-bar" id="turnoBar" aria-live="polite"></section>`; }
function pintarTurno(){
  const bar = document.getElementById("turnoBar");
  const t = miradorUI.turno, n = miradorUI.pend.length;
  if(bar){
    bar.classList.toggle("activo", !!t);
    bar.innerHTML = t ? `
      <span class="turno-luz" aria-hidden="true"></span>
      <div class="turno-txt"><strong>En turno desde las ${esc(horaDe(t.inicio))}</strong>
        <span class="muted">Mirador activo · ${n ? plural(n, "persona presente sin bitácora", "personas presentes sin bitácora") : "nadie pendiente por ahora"}</span></div>
      <div class="turno-acc"><button type="button" class="btn-outline sm" data-abrir-mirador>Abrir Mirador${n ? ` (${n})` : ""}</button>
        <button type="button" class="btn-outline sm" data-agregar-mirador>+ Agregar persona</button>
        <button type="button" class="btn-danger sm" data-fin-turno>Fin de turno</button></div>` : `
      <span class="turno-luz off" aria-hidden="true"></span>
      <div class="turno-txt"><strong>No has iniciado tu turno</strong>
        <span class="muted">Inícialo al llegar. Así se activa el Mirador con cada persona que llegue.</span></div>
      <div class="turno-acc"><button type="button" class="btn-primary sm" data-iniciar-turno>Iniciar turno</button></div>`;
    bar.querySelector("[data-abrir-mirador]")?.addEventListener("click", ()=> abrirMirador());
    bar.querySelector("[data-agregar-mirador]")?.addEventListener("click", ()=> abrirAgregarMirador());
    bar.querySelector("[data-fin-turno]")?.addEventListener("click", confirmarFinTurno);
    bar.querySelector("[data-iniciar-turno]")?.addEventListener("click", (e)=> iniciarTurnoSinQR(e.currentTarget));
  }
  let fab = document.getElementById("miradorFab");
  document.body.classList.toggle("mirador-activo", !!t);
  if(!t){ if(fab) fab.remove(); return; }
  if(!fab){
    fab = document.createElement("button");
    fab.type = "button"; fab.id = "miradorFab"; fab.className = "mirador-fab";
    fab.onclick = ()=> abrirMirador();
    document.body.appendChild(fab);
  }
  fab.classList.toggle("con-pend", n > 0);
  fab.innerHTML = `<span class="turno-luz" aria-hidden="true"></span>Mirador${n ? `<span class="fab-n">${n}</span>` : ""}`;
  fab.setAttribute("aria-label", "Abrir el Mirador" + (n ? `: ${plural(n, "persona pendiente", "personas pendientes")}` : ""));
  fab.hidden = !!document.querySelector("#modalMirador[open]");
}

/* ---------- Mirador ---------- */
async function actualizarMirador(){
  if(!miradorUI.turno || miradorUI.cargando) return;
  miradorUI.cargando = true;
  try{
    const [{ data: todos, error }, manuales, { data: bors }] = await Promise.all([
      sb.rpc("mirador_pendientes"), cargarManuales(),
      sb.from("mirador_borradores").select("clave, datos, autor_id, autor_nombre, updated_at").eq("fecha", todayStr())
    ]);
    if(error){ console.error(error); return; }
    /* Performance no entra como tarjeta: se lleva en la vista «Asistencia» */
    const data = (todos || []).filter(x => x.categoria !== "fortalecimiento");
    miradorUI.manuales = manuales;
    (bors || []).forEach(b => recibirBorrador(b, true));
    const lista = (data || []).concat(miradorUI.manuales.filter(m => !(data || []).some(x => x.reserva_id === m.reserva_id || (m.sinReserva && x.atleta_id === m.atleta_id))));
    await cargarReferencias(lista.map(p => p.atleta_id));
    const nuevos = lista.filter(p => !miradorUI.vistos.has(p.reserva_id));
    nuevos.forEach(p => miradorUI.vistos.add(p.reserva_id));
    miradorUI.pend = lista;
    pintarTurno();
    const dlg = document.getElementById("modalMirador");
    if(dlg && dlg.open){ sincronizarTarjetas(dlg); if(miradorUI.vista === "asis") verAsistenciaFort(dlg, true); }
    else if(nuevos.length) abrirMirador(nuevos[0].reserva_id);
  } finally { miradorUI.cargando = false; }
}
/* Referencia en cada tarjeta: primero lo pendiente de la sesión anterior, justo después sus descubrimientos clave
   y todo su historial (todas las sesiones registradas, de la más reciente a la más antigua) */
async function cargarReferencias(ids){
  const faltan = [...new Set(ids)].filter(id => !(id in miradorUI.hist));
  miradorUI.desc = miradorUI.desc || {};
  await Promise.all(faltan.map(async id => {
    const [{ data, error }, { data: desc }] = await Promise.all([
      sb.from("bitacora").select("id, atleta_id, fecha, created_at, autor_nombre, dolor_inicio, dolor_salida, zonas, como_llego, que_hizo, que_ocurrio, estiramientos, pendiente")
        .eq("atleta_id", id).order("fecha", { ascending: false }).order("created_at", { ascending: false }).limit(500),
      sb.from("comentarios_internos").select("id, texto, autor_nombre, created_at").eq("user_id", id).order("created_at", { ascending: false }).limit(200)
    ]);
    if(!error){ miradorUI.hist[id] = data || []; miradorUI.desc[id] = desc || []; }
  }));
}
/* Descubrimientos clave de una persona: los que el equipo escribió en su bitácora + los hallazgos clave de cada sesión */
function descubrimientosDe(sesiones, comentarios){
  const a = (comentarios || []).map(c => ({ texto: c.texto, cuando: c.created_at, fecha: fechaLima(c.created_at), autor: c.autor_nombre, sesion: false }));
  const b = (sesiones || []).filter(esHallazgo).map(s => ({ texto: s.que_ocurrio, cuando: s.created_at || s.fecha, fecha: s.fecha, autor: s.autor_nombre, sesion: true }));
  return [...a, ...b].sort((x, y) => String(y.cuando).localeCompare(String(x.cuando)));
}
function descubrimientosHTML(lista){
  const item = (d)=> `<li><p class="mir-desc-meta"><strong>${esc(fmtFecha(d.fecha))}</strong>${d.autor ? " · " + esc(primerNombre(d.autor)) : ""}${d.sesion ? ` <span class="badge soft">Sesión</span>` : ""}</p><p class="mir-desc-txt">${esc(d.texto)}</p></li>`;
  return `<div class="mir-desc${lista.length ? "" : " vacio"}">
    <p class="mir-desc-tit">Descubrimientos clave${lista.length ? ` <span class="muted">(${lista.length})</span>` : ""}</p>
    ${lista.length ? `<ol>${lista.slice(0, 3).map(item).join("")}</ol>
      ${lista.length > 3 ? `<details class="mir-ult"><summary>Ver los ${lista.length - 3} anteriores</summary><ol>${lista.slice(3).map(item).join("")}</ol></details>` : ""}`
      : `<p class="mir-desc-txt muted">Todavía no hay descubrimientos clave.</p>`}</div>`;
}
function referenciasHTML(lista, comentarios){
  if(!lista) return "";
  const desc = descubrimientosHTML(descubrimientosDe(lista, comentarios));
  if(!lista.length) return desc + `<p class="mir-ref-vacio muted">Primera vez en la bitácora: todavía no hay sesiones anteriores.</p>`;
  const ant = lista[0];
  const quien = (b)=> `${esc(fmtFecha(b.fecha))}${b.autor_nombre ? " · " + esc(primerNombre(b.autor_nombre)) : ""}`;
  const dolor = (b)=> zonasDe(b).filter(z => hayValor(z.inicio) || hayValor(z.salida)).map(z =>
    `<span class="mir-ult-dolor b-${nivelDolor(hayValor(z.inicio) ? z.inicio : z.salida)}">${esc(z.zona || "Dolor")} ${hayValor(z.inicio) ? z.inicio : "–"} → ${hayValor(z.salida) ? z.salida : "–"}${z.nota ? ` · «${esc(z.nota)}»` : ""}${z.nota_salida ? ` · al irse: «${esc(z.nota_salida)}»` : ""}</span>`).join("");
  const linea = (t, v)=> v ? `<p><strong>${esc(t)}:</strong> ${esc(v)}</p>` : "";
  return `<div class="mir-pend${ant.pendiente ? "" : " vacio"}">
      <p class="mir-pend-tit">Pendiente de la sesión anterior <span class="muted">(${quien(ant)})</span></p>
      <p class="mir-pend-txt">${ant.pendiente ? esc(ant.pendiente) : "No se dejó nada pendiente."}</p></div>${desc}
    <details class="mir-ult"><summary>Historial: ${lista.length === 1 ? "1 sesión" : lista.length + " sesiones"}</summary>
      <ol>${lista.map(b => `<li><p class="mir-ult-meta"><strong>${quien(b)}</strong>${dolor(b)}</p>
        ${camposEntrada(b).map(([t, v]) => linea(t.replace(/[¿?]/g, ""), v)).join("")}</li>`).join("")}</ol></details>`;
}
function tarjetaMiradorHTML(p){
  const pre = "m" + p.reserva_id.replace(/[^a-z0-9]/gi, "").slice(0, 12) + "_";
  const cat = (CATEGORIAS[p.categoria] || {}).nombre || "";
  return `<article class="mir-card" data-reserva="${esc(p.reserva_id)}" data-atleta="${esc(p.atleta_id)}" data-pre="${pre}" aria-label="${esc(p.nombre || "Alumno")}">
    <header class="mir-head"><span class="avatar" aria-hidden="true">${esc(initials(p.nombre || ""))}</span>
      <div><h3>${esc(p.nombre || "Alumno")}</h3>
        <p class="muted">${esc(cat)}${p.sinReserva ? ` · sin reserva · agregado a las ${esc(horaDe(p.checkin_at))}` : p.diaSesion && p.diaSesion !== todayStr() ? ` · ${esc(horaDe(p.inicio))}` : ` · ${esc(horaDe(p.inicio))} · llegó ${esc(horaDe(p.checkin_at))}`}</p></div>
      <a class="link-inline mir-hist" href="#/bitacora/${encodeURIComponent(p.atleta_id)}" data-ir-bitacora>Historial</a></header>
    ${p.diaSesion && p.diaSesion !== todayStr() ? `<p class="mir-otro-dia">Sesión del ${esc(fechaLarga(p.diaSesion).toLowerCase())} · se sube hoy</p>` : ""}
    ${malditaChipHTML(p.atleta_id)}<p class="mir-vivo" hidden></p>
    ${tieneLesion(p.lesiones) ? `<p class="mir-lesion"><strong>Lesión:</strong> ${esc(p.lesiones)}</p>` : ""}
    ${referenciasHTML(miradorUI.hist[p.atleta_id], (miradorUI.desc || {})[p.atleta_id])}
    ${camposBitacoraHTML(pre, miradorUI.borradores[p.reserva_id] || {}, p.atleta_id)}
    <div class="mir-dolor" data-vista-dolor>${vistaDolorHTML(p.atleta_id, p.diaSesion || todayStr(), miradorUI.borradores[p.reserva_id])}</div>
    <div class="mir-acc">${p.sinReserva ? `<button type="button" class="btn-link" data-mir-quitar>Quitar del Mirador</button>` : ""}<span class="mir-msg" aria-live="polite"></span><button type="button" class="btn-primary" data-guardar-mir>Guardar</button></div>
  </article>`;
}
function abrirMirador(irA){
  let dlg = document.getElementById("modalMirador");
  if(!dlg){
    dlg = document.createElement("dialog");
    dlg.id = "modalMirador"; dlg.className = "modal-pago modal-mirador";
    dlg.setAttribute("aria-labelledby", "mirTitulo");
    dlg.innerHTML = `
      <div class="mir-top"><div><p class="eyebrow">Mirador · en turno</p><h2 id="mirTitulo"></h2></div>
        <button type="button" class="btn-outline sm mir-agregar" data-mir-agregar>+ Agregar</button>
        <button type="button" class="icon-btn" data-mir-cerrar aria-label="Cerrar el Mirador">✕</button></div>
      <div class="mir-horas" role="group" aria-label="Ver el turno por horas"></div>
      <div class="mir-hora" hidden aria-live="polite"></div>
      <div class="mir-nav"><button type="button" class="icon-btn" data-mir-prev aria-label="Anterior">‹</button>
        <span class="mir-pos num" aria-live="polite"></span>
        <button type="button" class="icon-btn" data-mir-next aria-label="Siguiente">›</button>
        <button type="button" class="btn-primary sm mir-todos" data-mir-todos hidden>Guardar todos</button></div>
      <div class="mir-track" tabindex="-1"></div>
      <div class="mir-puntos" aria-hidden="true"></div>
      <div class="mir-pie"><button type="button" class="btn-link" data-mir-fin>Fin de turno</button><button type="button" class="btn-outline sm" data-mir-cerrar>Cerrar por ahora</button></div>`;
    document.body.appendChild(dlg);
    const track = dlg.querySelector(".mir-track");
    enlazarCampos(track);
    const alEscribir = (e)=>{ const card = e.target.closest && e.target.closest(".mir-card"); if(card) programarBorrador(card); };
    track.addEventListener("input", alEscribir);
    track.addEventListener("change", alEscribir);
    const cerrar = ()=>{ guardarBorradores(dlg); if(dlg.open) dlg.close(); pintarTurno(); };
    dlg.addEventListener("cancel", (e)=>{ e.preventDefault(); cerrar(); });
    dlg.addEventListener("click", (e)=>{
      if(e.target.closest("[data-mir-cerrar]")){ cerrar(); return; }
      if(e.target.closest("[data-mir-fin]")){ cerrar(); confirmarFinTurno(); return; }
      if(e.target.closest("[data-ir-bitacora]")){ cerrar(); return; }
      if(e.target.closest("[data-mir-agregar]")){ cerrar(); abrirAgregarMirador(); return; }
      const qt = e.target.closest("[data-mir-quitar]");
      if(qt){ quitarManual(dlg, qt.closest(".mir-card")); return; }
      if(e.target.closest("[data-mir-prev]")){ moverMirador(dlg, -1); return; }
      if(e.target.closest("[data-mir-next]")){ moverMirador(dlg, 1); return; }
      const p = e.target.closest(".mir-puntos button");
      if(p){ irATarjeta(dlg, Number(p.dataset.i)); return; }
      const hb = e.target.closest("[data-mir-vista]");
      if(hb){ if(hb.dataset.mirVista === "asis") verAsistenciaFort(dlg); else verHoraMirador(dlg, hb.dataset.mirVista === "pend" ? "pend" : Number(hb.dataset.mirVista)); return; }
      const ac = e.target.closest("[data-asis-clase]");
      if(ac){ miradorUI.asisClase = ac.dataset.asisClase; verAsistenciaFort(dlg, true); return; }
      const am = e.target.closest("[data-asis-marca]");
      if(am){ marcarAsistenciaFort(dlg, am); return; }
      const ab = e.target.closest("[data-asis-bit]");
      if(ab){ abrirBitacoraFort(dlg, ab.dataset.asisBit); return; }
      const comp = e.target.closest("[data-mir-completar]");
      if(comp){ completarDesdeHora(dlg, comp.dataset.mirCompletar); return; }
      const gt = e.target.closest("[data-mir-todos]");
      if(gt){ guardarTodas(dlg, gt); return; }
      const g = e.target.closest("[data-guardar-mir]");
      if(g) guardarTarjeta(dlg, g.closest(".mir-card"), g);
    });
    let t = null;
    track.addEventListener("scroll", ()=>{ clearTimeout(t); t = setTimeout(()=> marcarPosicion(dlg), 60); }, { passive: true });
  }
  if(!dlg.open){
    miradorUI.vista = "pend";
    dlg.querySelector(".mir-track").hidden = false; dlg.querySelector(".mir-puntos").hidden = false; dlg.querySelector(".mir-hora").hidden = true;
  }
  sincronizarTarjetas(dlg);
  pintarHorasMirador(dlg);
  /* Las horas del día (con todos sus asistentes) se cargan al abrir para que aparezcan sus pestañas */
  cargarHorasTurno().then(hs => { miradorUI.horas = hs; if(dlg.open) pintarHorasMirador(dlg); }, (err)=> console.error(err));
  if(!dlg.open){ try{ dlg.showModal(); } catch { dlg.setAttribute("open", ""); } }
  pintarTurno();
  if(!irA && !miradorUI.pend.length && veFortalecimiento() && miradorUI.vista === "pend") verAsistenciaFort(dlg);
  if(irA){
    const cards = [...dlg.querySelectorAll(".mir-card")];
    const i = cards.findIndex(c => c.dataset.reserva === irA);
    if(i >= 0) requestAnimationFrame(()=> irATarjeta(dlg, i, "instant"));
  }
}
function guardarBorradores(dlg){
  dlg.querySelectorAll(".mir-card").forEach(c => { miradorUI.borradores[c.dataset.reserva] = leerCampos(c, c.dataset.pre); });
}
/* Agrega a los que llegaron y quita a los que otro coach ya registró, sin borrar lo que se está escribiendo */
function sincronizarTarjetas(dlg){
  const track = dlg.querySelector(".mir-track");
  const ids = new Set(miradorUI.pend.map(p => p.reserva_id));
  track.querySelectorAll(".mir-card").forEach(c => { if(!ids.has(c.dataset.reserva) && !c.classList.contains("saliendo")) c.remove(); });
  const hay = new Set([...track.querySelectorAll(".mir-card")].map(c => c.dataset.reserva));
  miradorUI.pend.forEach(p => { if(!hay.has(p.reserva_id)) track.insertAdjacentHTML("beforeend", tarjetaMiradorHTML(p)); });
  const vacio = track.querySelector(".mir-vacio");
  if(!miradorUI.pend.length && !track.querySelector(".mir-card")){
    if(!vacio) track.insertAdjacentHTML("beforeend", `<div class="mir-vacio"><p class="empty-title">Nadie pendiente</p><p class="muted">Cuando alguien escanee el QR al llegar, aparecerá aquí. Si no lo escaneó, agrégalo con «+ Agregar».</p></div>`);
  } else if(vacio) vacio.remove();
  marcarPosicion(dlg);
}
function tarjetas(dlg){ return [...dlg.querySelectorAll(".mir-card:not(.saliendo)")]; }
function indiceActual(dlg){
  const track = dlg.querySelector(".mir-track");
  const cards = tarjetas(dlg);
  if(!cards.length) return 0;
  const x = track.scrollLeft;
  let mejor = 0, dist = Infinity;
  cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft - track.offsetLeft - x); if(d < dist){ dist = d; mejor = i; } });
  return mejor;
}
function irATarjeta(dlg, i, comportamiento){
  const cards = tarjetas(dlg);
  const c = cards[Math.max(0, Math.min(cards.length - 1, i))];
  if(!c) return;
  const track = dlg.querySelector(".mir-track");
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  track.scrollTo({ left: c.offsetLeft - track.offsetLeft, behavior: comportamiento || (reducido ? "instant" : "smooth") });
  setTimeout(()=> marcarPosicion(dlg), comportamiento === "instant" || reducido ? 0 : 380);
}
function moverMirador(dlg, d){ irATarjeta(dlg, indiceActual(dlg) + d); }
function marcarPosicion(dlg){
  const cards = tarjetas(dlg), n = cards.length, i = indiceActual(dlg);
  const btnPend = dlg.querySelector('[data-mir-vista="pend"]');
  if(btnPend) btnPend.innerHTML = `Pendientes${miradorUI.pend.length ? ` <span class="num">(${miradorUI.pend.length})</span>` : ""}`;
  if((miradorUI.vista || "pend") !== "pend"){ const gt = dlg.querySelector("[data-mir-todos]"); if(gt) gt.hidden = true; return; }
  dlg.querySelector("#mirTitulo").textContent = n === 0 ? "Sin pendientes" : n === 1 ? "1 persona presente" : `${n} personas presentes`;
  dlg.querySelector(".mir-pos").textContent = n ? `${i + 1} de ${n}` : "";
  dlg.querySelector(".mir-nav").hidden = n < 2;
  const todos = dlg.querySelector("[data-mir-todos]");
  if(todos && !todos.disabled){ todos.hidden = n < 2; todos.textContent = `Guardar todos (${n})`; }
  dlg.querySelector("[data-mir-prev]").disabled = i <= 0;
  dlg.querySelector("[data-mir-next]").disabled = i >= n - 1;
  dlg.querySelector(".mir-puntos").innerHTML = n > 1 ? cards.map((c, k) => `<button type="button" tabindex="-1" data-i="${k}" class="${k === i ? "on" : ""}"></button>`).join("") : "";
}
/* Guarda de una vez la bitácora de todos los presentes, tal como está escrita cada tarjeta */
async function guardarTodas(dlg, btn){
  const cards = tarjetas(dlg);
  if(!cards.length) return;
  if(!confirm(`¿Guardar la bitácora de las ${cards.length} personas presentes? Se guarda lo que esté escrito en cada tarjeta; las que estén en blanco también.`)) return;
  await withBusy(btn, "Guardando…", async ()=>{
    for(const card of cards){
      if(!card.isConnected) continue;
      const b = card.querySelector("[data-guardar-mir]");
      if(b) await guardarTarjeta(dlg, card, b);
    }
  });
  btn.hidden = tarjetas(dlg).length < 2;
}
async function guardarTarjeta(dlg, card, btn){
  const reserva = card.dataset.reserva;
  const p = miradorUI.pend.find(x => x.reserva_id === reserva);
  if(!p) return;
  const msg = card.querySelector(".mir-msg");
  malditasEnCero(card, card.dataset.pre);
  await withBusy(btn, "Guardando…", async ()=>{
    const { data: nueva, error } = await guardarBitacoraSegura((d)=> sb.from("bitacora").insert({ atleta_id: p.atleta_id, reserva_id: p.sinReserva ? null : reserva, ...(p.sinReserva && p.diaSesion ? { fecha: p.diaSesion } : {}), ...d }).select("id").single(), leerCampos(card, card.dataset.pre));
    if(error && !/23505|duplicate|unique/i.test((error.code || "") + " " + (error.message || ""))){ msg.textContent = errorES(error); return; }
    if(error) msg.textContent = "Otro coach ya guardó la bitácora de esta sesión.";
    let fallas = 0;
    const fotos = fotosDe(card).nuevas;
    if(!error && nueva && fotos.length){ msg.textContent = "Subiendo fotos…"; fallas = await subirFotos(p.atleta_id, nueva.id, fotos); }
    if(fallas) msg.textContent = `Se guardó, pero ${plural(fallas, "foto no se subió", "fotos no se subieron")}. Agrégalas desde la Bitácora.`;
    delete miradorUI.borradores[reserva];
    delete miradorUI.hist[p.atleta_id];
    clearTimeout(miradorUI.timers[reserva]); miradorUI.guardados.add(reserva);
    if(miradorUI.manuales.some(m => m.reserva_id === reserva)){ miradorUI.manuales = miradorUI.manuales.filter(m => m.reserva_id !== reserva); quitarManualDB(reserva); }
    sb.from("mirador_borradores").delete().eq("clave", reserva).then(()=>{}, ()=>{});
    miradorUI.pend = miradorUI.pend.filter(x => x.reserva_id !== reserva);
    const i = tarjetas(dlg).indexOf(card);
    card.classList.add("saliendo");
    const fuera = ()=>{
      card.remove();
      if(!tarjetas(dlg).length){ sincronizarTarjetas(dlg); if(dlg.open) dlg.close(); pintarTurno(); return; }
      irATarjeta(dlg, Math.min(i, tarjetas(dlg).length - 1), "instant");
      pintarTurno();
    };
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches && !fallas) fuera(); else setTimeout(fuera, error || fallas ? 2200 : 320);
    if(document.getElementById("bitLista") && routeBitacoraId() === p.atleta_id) pintarHistorial(p.atleta_id);
  });
}

/* ---------- Sección Bitácora ---------- */
async function renderCoachBitacora(main){
  const id = routeBitacoraId();
  if(id){ await renderBitacoraAtleta(main, id); return; }
  const area = areaCoach();
  main.innerHTML = `<div class="detail"><header class="detail-head">
      <a class="back" href="#/">← Atletas</a>
      <p class="eyebrow">Herramienta del equipo</p><h1>Bitácora</h1>
      <p class="lede">El historial de trabajo de cada persona. Toca un nombre para ver su bitácora y escribir la de hoy.</p></header>
    <section class="panel span-12 bit-panel">
      <div class="bit-filtros">
        <label class="sr-only" for="bitBuscar">Buscar cliente</label>
        <input type="search" id="bitBuscar" placeholder="Buscar por nombre" value="${esc(bitUI.q)}" autocomplete="off">
        ${area ? "" : `<div class="seg" role="group" aria-label="Filtrar por categoría">${[["", "Todos"], ["terapia", "Ejercicios correctivos"], ["fortalecimiento", "Performance"]].map(([v, t]) =>
          `<button type="button" data-bit-filtro="${v}" aria-pressed="${bitUI.filtro === v}">${t}</button>`).join("")}</div>`}
      </div>
      <div id="bitClientes"><div class="skel skel-block"></div></div>
    </section></div>`;
  const { data, error } = await sb.from("bitacora").select("atleta_id, fecha, created_at").order("fecha", { ascending: false }).order("created_at", { ascending: false }).limit(5000);
  if(routeCoachSeccion() !== "bitacora" || routeBitacoraId()) return;
  const resumen = {};
  (data || []).forEach(b => { const r = resumen[b.atleta_id] = resumen[b.atleta_id] || { n: 0, ultima: b.fecha }; r.n++; });
  const pintar = ()=>{
    const q = normalizar(bitUI.q);
    const lista = (state.athleteList || []).filter(a =>
      (!bitUI.filtro || catsDe(a.categoria).includes(bitUI.filtro)) && (!q || normalizar(a.nombre).includes(q)));
    const box = document.getElementById("bitClientes");
    if(!box) return;
    if(error){ box.innerHTML = `<div class="error" role="alert">${esc(errorES(error))}</div>`; return; }
    box.innerHTML = lista.length ? `<ul class="bit-clientes">${lista.map(a => {
      const r = resumen[a.id];
      return `<li><a href="#/bitacora/${encodeURIComponent(a.id)}">
        <span class="avatar" aria-hidden="true">${esc(initials(a.nombre))}</span>
        <span class="bit-cli"><strong>${esc(a.nombre || "(sin nombre)")}</strong>
          <span class="muted">${a.categoria ? esc(CATEGORIAS[a.categoria].nombre) + " · " : ""}${r ? `${plural(r.n, "entrada", "entradas")} · última ${fmtFecha(r.ultima)}` : "Sin entradas todavía"}</span></span>
        <span class="bit-ir" aria-hidden="true">›</span></a></li>`;
    }).join("")}</ul>` : emptyHTML(state.athleteList.length ? "Nadie coincide con la búsqueda." : "Todavía no hay clientes registrados.");
  };
  pintar();
  const buscar = document.getElementById("bitBuscar");
  buscar.oninput = ()=>{ bitUI.q = buscar.value; pintar(); };
  main.querySelectorAll("[data-bit-filtro]").forEach(b => { b.onclick = ()=>{
    bitUI.filtro = b.dataset.bitFiltro;
    main.querySelectorAll("[data-bit-filtro]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    pintar();
  }; });
}
async function renderBitacoraAtleta(main, id){
  const a = (state.athleteList || []).find(x => x.id === id);
  if(!a){
    main.innerHTML = `<a class="back" href="#/bitacora">← Bitácora</a>
      <div class="empty" style="padding:48px 20px;margin-top:8px"><p class="empty-title">No encontramos a esta persona</p>
      <p>${areaCoach() ? "Puede que no sea de tu área." : "Puede que se haya borrado."}</p></div>`;
    return;
  }
  main.innerHTML = `<div class="detail"><header class="detail-head">
      <a class="back" href="#/bitacora">← Bitácora</a>
      <p class="eyebrow">Bitácora${a.categoria ? " · " + esc(CATEGORIAS[a.categoria].nombre) : ""}</p><h1>${esc(a.nombre || "(sin nombre)")}</h1>
      ${tieneLesion(a.lesiones) ? `<p class="lede"><strong>Lesión:</strong> ${esc(a.lesiones)}</p>` : ""}
      <p class="bit-maldita">${malditaChipHTML(a.id)} <button type="button" class="btn-link" id="btnMaldita">${malditasDe(a.id).length ? "Cambiar zonas malditas" : "Marcar zona maldita"}</button></p>
      ${a.categoria === "fortalecimiento" ? "" : `<div class="bit-hitos" id="bitHitos"></div>`}
      <div class="bit-head-acc"><button type="button" class="btn-primary" id="btnNuevaBit">+ Nueva entrada</button>
        <button type="button" class="btn-outline" id="btnNuevaEval" hidden>+ Agregar evaluación</button>
        <button type="button" class="eval-ya" id="evalYa" hidden><span aria-hidden="true">✓</span> Ya cuenta con una evaluación guardada</button>
        <a class="btn-outline" href="#/atleta/${encodeURIComponent(a.id)}">Ver ficha</a></div></header>
    <div class="seg bit-tabs" role="tablist" aria-label="Secciones de la bitácora">
      <button type="button" role="tab" data-bit-tab="sesiones" aria-selected="true">Sesiones</button>
      <button type="button" role="tab" data-bit-tab="consejos" aria-selected="false">Consejos al atleta</button>
      <button type="button" role="tab" data-bit-tab="internos" aria-selected="false">Descubrimientos clave</button>
      <button type="button" role="tab" data-bit-tab="evals" aria-selected="false">Evaluaciones</button>
      <button type="button" role="tab" data-bit-tab="externos" aria-selected="false">Fuera de Gymnika</button>
    </div>
    <section class="panel span-12" data-bit-panel="sesiones" aria-labelledby="bitHist"><div class="panel-head"><h2 id="bitHist">Historial de sesiones</h2><span class="muted" id="bitCuenta"></span></div>
      <div id="bitGrafica" class="bit-grafica" hidden></div>
      <div id="bitLista"><div class="skel skel-block"></div></div></section>
    <section class="panel span-12" data-bit-panel="consejos" hidden aria-labelledby="bitCons"><div class="panel-head"><h2 id="bitCons">Consejos al atleta</h2><span class="muted">El atleta ve el último en su inicio</span></div>
      <div id="bitConsejos"><div class="skel skel-block"></div></div></section>
    <section class="panel span-12" data-bit-panel="internos" hidden aria-labelledby="bitInt"><div class="panel-head"><h2 id="bitInt">Descubrimientos clave</h2><span class="muted">Solo los ve el equipo</span></div>
      <div id="bitInternos"><div class="skel skel-block"></div></div></section>
    <section class="panel span-12" data-bit-panel="evals" hidden aria-labelledby="bitEv"><div class="panel-head"><h2 id="bitEv">Evaluaciones</h2><span class="muted">Solo las ve el equipo</span></div>
      <div id="bitEvals"><div class="skel skel-block"></div></div></section>
    <section class="panel span-12" data-bit-panel="externos" hidden aria-labelledby="bitExt"><div class="panel-head"><h2 id="bitExt">Entrenamiento fuera de Gymnika</h2><span class="muted">Del reloj o anotado a mano</span></div>
      <div id="bitExternos"><div class="skel skel-block"></div></div></section></div>`;
  document.getElementById("btnNuevaBit").onclick = ()=> abrirEntradaBitacora(a);
  document.getElementById("btnNuevaEval").onclick = ()=> abrirEvaluacion(a);
  document.getElementById("evalYa").onclick = ()=>{ const t = main.querySelector('[data-bit-tab="evals"]'); t.click(); t.scrollIntoView({ block: "nearest" }); };
  pintarHitosCoach(document.getElementById("bitHitos"), a.id);
  document.getElementById("btnMaldita").onclick = ()=> abrirSilueta({ eyebrow: "Ficha · zona maldita", titulo: "Zona maldita de " + (primerNombre(a.nombre) || "este atleta"),
    malditas: malditasDe(a.id), onMaldita: async (nombres)=>{
      const err = await guardarZonaMaldita(a.id, nombres);
      const b = document.getElementById("btnMaldita"); if(b && !err) b.textContent = nombres.length ? "Cambiar zonas malditas" : "Marcar zona maldita";
      return err;
    } });
  main.querySelectorAll("[data-bit-tab]").forEach(b => { b.onclick = ()=>{
    main.querySelectorAll("[data-bit-tab]").forEach(x => x.setAttribute("aria-selected", String(x === b)));
    main.querySelectorAll("[data-bit-panel]").forEach(p => { p.hidden = p.dataset.bitPanel !== b.dataset.bitTab; });
  }; });
  await Promise.all([pintarHistorial(id), pintarNotasHistorial(a, "consejos"), pintarNotasHistorial(a, "internos"), pintarEvaluaciones(a),
    renderExternos(document.getElementById("bitExternos"), a.id, { esCoach: true })]);
}
/* ---------- Evaluaciones ----------
   Cada evaluación de la persona queda en su bitácora: con fotos de la hoja de evaluación, o llenando sus valores aquí mismo.
   EVAL_PREGUNTAS es la lista de preguntas de la evaluación (clave, etiqueta, tipo "texto" | "numero" | "escala"); lo que se llena va en evaluaciones.valores. */
const EVAL_PREGUNTAS = [];
function evalCampoHTML(q, v){
  const id = "ev_" + q.clave, val = v === undefined || v === null ? "" : v;
  if(q.tipo === "escala") return `<fieldset class="bit-dolor"><legend>${esc(q.etiqueta)}</legend><div class="burbujas">${[0,1,2,3,4,5,6,7,8,9,10].map(n =>
    `<label class="burbuja"><input type="radio" name="${id}" value="${n}"${String(val) === String(n) ? " checked" : ""}><span>${n}</span></label>`).join("")}</div></fieldset>`;
  if(q.tipo === "numero") return `<label for="${id}">${esc(q.etiqueta)}${q.unidad ? ` <span class="muted">(${esc(q.unidad)})</span>` : ""}</label><input type="number" inputmode="decimal" step="any" id="${id}" data-eval="${esc(q.clave)}" value="${esc(val)}">`;
  return `<label for="${id}">${esc(q.etiqueta)}</label><textarea id="${id}" data-eval="${esc(q.clave)}" rows="2" maxlength="600">${esc(val)}</textarea>`;
}
function abrirEvaluacion(a, previa){
  const dlg = openDialog(previa ? "Editar evaluación" : "Evaluación · " + primerNombre(a.nombre), `
    <p class="muted" style="margin-top:0">Sube una foto de la hoja de evaluación o llena sus valores aquí. Solo la ve el equipo.</p>
    <label for="evDia">Día de la evaluación</label>
    <input type="date" id="evDia" value="${esc((previa && previa.fecha) || todayStr())}" max="${todayStr()}">
    <div class="eval-maldita"><p class="bit-fotos-tit">Zona maldita${a.categoria === "fortalecimiento" ? ` <span class="muted">(opcional en Performance)</span>` : `<span class="req" aria-hidden="true">*</span>`} <span class="muted">· la zona principal de dolor (puede tener varias)</span></p>
      <p class="eval-maldita-fila">${malditaChipHTML(a.id)} <button type="button" class="btn-outline sm" data-ficha-maldita="${esc(a.id)}">${malditasDe(a.id).length ? "Cambiar zonas malditas" : "+ Agregar zona maldita"}</button></p>
      <p class="muted eval-maldita-ayuda">Queda en su ficha: cada vez que llegue, el Mirador ya trae su zona maldita lista para marcar el dolor. Si un día no se marca, se guarda como 0.</p></div>
    <div class="bit-fotos-campo"><p class="bit-fotos-tit">Fotos de la evaluación</p>
      <div class="fotos-previa" id="evPrevia">${((previa && previa._fotos) || []).map(f => `<div class="foto-mini" data-ev-path="${esc(f.path)}"><img src="${esc(f.url || "")}" alt="Foto guardada"><button type="button" class="foto-quitar" data-ev-quitar aria-label="Quitar foto">✕</button></div>`).join("")}</div>
      <div class="foto-botones">
        <label class="btn-outline sm foto-add"><span aria-hidden="true">📷</span> Tomar foto<input type="file" accept="image/*" capture="environment" data-ev-fotos class="sr-only"></label>
        <label class="btn-outline sm foto-add"><span aria-hidden="true">🖼️</span> Elegir de la galería<input type="file" accept="image/*" multiple data-ev-fotos class="sr-only"></label>
      </div></div>
    ${EVAL_PREGUNTAS.length ? `<div class="eval-preguntas">${EVAL_PREGUNTAS.map(q => evalCampoHTML(q, previa && previa.valores ? previa.valores[q.clave] : undefined)).join("")}</div>` : ""}
    <label for="evNotas">${EVAL_PREGUNTAS.length ? "Observaciones" : "Valores y observaciones de la evaluación"}</label>
    <textarea id="evNotas" rows="5" maxlength="4000" placeholder="Ej: movilidad de cadera, fuerza, pruebas que se hicieron y sus resultados.">${esc((previa && previa.notas) || "")}</textarea>
    <div id="evMsg" aria-live="polite"></div>
    <button type="button" class="btn-primary" id="btnGuardarEval">Guardar evaluación</button>`);
  dlg.el.classList.add("bit-dialog");
  const nuevas = [], quitar = [];
  const previaBox = dlg.el.querySelector("#evPrevia");
  dlg.el.querySelectorAll("[data-ev-fotos]").forEach(inp => { inp.onchange = ()=>{
    [...inp.files].forEach(f => {
      const i = nuevas.push(f) - 1, url = URL.createObjectURL(f);
      previaBox.insertAdjacentHTML("beforeend", `<div class="foto-mini" data-ev-nueva="${i}"><img src="${url}" alt="Foto por subir"><button type="button" class="foto-quitar" data-ev-quitar aria-label="Quitar foto">✕</button></div>`);
    });
    inp.value = "";
  }; });
  previaBox.onclick = (e)=>{
    const b = e.target.closest("[data-ev-quitar]"); if(!b) return;
    const m = b.closest(".foto-mini");
    if(m.dataset.evNueva !== undefined) nuevas[Number(m.dataset.evNueva)] = null; else quitar.push(m.dataset.evPath);
    m.remove();
  };
  const btn = dlg.el.querySelector("#btnGuardarEval");
  btn.onclick = ()=> withBusy(btn, "Guardando…", async ()=>{
    const msg = dlg.el.querySelector("#evMsg");
    const fecha = dlg.el.querySelector("#evDia").value || todayStr();
    const notas = dlg.el.querySelector("#evNotas").value.trim();
    const valores = {};
    EVAL_PREGUNTAS.forEach(q => {
      const el = q.tipo === "escala" ? dlg.el.querySelector(`input[name="ev_${q.clave}"]:checked`) : dlg.el.querySelector(`[data-eval="${q.clave}"]`);
      const v = el ? String(el.value).trim() : "";
      if(v !== "") valores[q.clave] = q.tipo === "texto" || !q.tipo ? v : Number(v);
    });
    const porSubir = nuevas.filter(Boolean);
    const quedan = ((previa && previa.fotos) || []).filter(p => !quitar.includes(p));
    if(fecha > todayStr()){ showMsg(msg, "error", "El día de la evaluación no puede ser futuro."); return; }
    /* La zona maldita es obligatoria en la evaluación, salvo en Performance */
    if(a.categoria !== "fortalecimiento" && !malditasDe(a.id).length){
      showMsg(msg, "error", "Falta la zona maldita. Márcala con «+ Agregar zona maldita» antes de guardar la evaluación.");
      dlg.el.querySelector(".eval-maldita").scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if(!porSubir.length && !quedan.length && !notas && !Object.keys(valores).length){ showMsg(msg, "error", "Agrega una foto o escribe los valores de la evaluación."); return; }
    if(porSubir.length + quedan.length > 20){ showMsg(msg, "error", "Máximo 20 fotos por evaluación."); return; }
    let id = previa && previa.id;
    if(!id){
      const { data, error } = await sb.from("evaluaciones").insert({ atleta_id: a.id, fecha, notas: notas || null, valores }).select("id").single();
      if(error){ showMsg(msg, "error", errorES(error)); return; }
      id = data.id;
    }
    const paths = quedan.slice(); let fallas = 0;
    for(let i = 0; i < porSubir.length; i++){
      const listo = await prepararFoto(porSubir[i]);
      const ext = listo.type === "image/jpeg" ? "jpg" : ((porSubir[i].name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg");
      const path = `${a.id}/eval-${id}/${Date.now()}-${i}.${ext}`;
      const { error: e1 } = await sb.storage.from("bitacora").upload(path, listo, { contentType: listo.type || "image/jpeg", upsert: false });
      if(e1){ console.error(e1); fallas++; } else paths.push(path);
    }
    const { error: e2 } = await sb.from("evaluaciones").update({ fecha, notas: notas || null, valores, fotos: paths }).eq("id", id);
    if(e2){ showMsg(msg, "error", errorES(e2)); return; }
    if(quitar.length) await sb.storage.from("bitacora").remove(quitar);
    dlg.close();
    await pintarEvaluaciones(a);
    const tab = document.querySelector('[data-bit-tab="evals"]'); if(tab) tab.click();
    if(fallas) openDialog("Faltaron fotos", `<p>La evaluación se guardó, pero ${fallas === 1 ? "una foto no subió" : fallas + " fotos no subieron"}. Ábrela con «Editar» y vuelve a agregarlas.</p>`);
  });
}
async function pintarEvaluaciones(a){
  const box = document.getElementById("bitEvals");
  if(!box) return;
  const { data, error } = await sb.from("evaluaciones").select("id, fecha, notas, valores, fotos, autor_id, autor_nombre, created_at").eq("atleta_id", a.id)
    .order("fecha", { ascending: false }).order("created_at", { ascending: false }).limit(200);
  if(error){ box.innerHTML = `<p class="msg error">No se pudieron cargar las evaluaciones. ${esc(errorES(error))}</p>`; return; }
  const lista = data || [], paths = lista.flatMap(e => e.fotos || []), url = {};
  /* Quien ya tiene una evaluación guardada no vuelve a ver «Agregar evaluación»: se le avisa que ya cuenta con una (se edita desde la pestaña) */
  const bNueva = document.getElementById("btnNuevaEval"), bYa = document.getElementById("evalYa");
  if(bNueva && bYa){ bNueva.hidden = lista.length > 0; bYa.hidden = !lista.length; }
  if(paths.length){
    const { data: urls } = await sb.storage.from("bitacora").createSignedUrls(paths, 3600);
    (urls || []).forEach(u => { if(u && u.signedUrl) url[u.path] = u.signedUrl; });
  }
  lista.forEach(e => { e._fotos = (e.fotos || []).map(p => ({ path: p, url: url[p] || null })); });
  const puede = (e)=> esMaster() || e.autor_id === state.profile.id;
  box.innerHTML = lista.length ? lista.map(e => `<article class="eval-item" data-eval-id="${esc(e.id)}">
      <header class="eval-head"><h3>${esc(mayuscula(fechaLarga(e.fecha)))}${e.fecha.slice(0, 4) !== todayStr().slice(0, 4) ? " " + e.fecha.slice(0, 4) : ""}</h3>
        <span class="muted">por ${esc(primerNombre(e.autor_nombre || "") || "el equipo")}</span></header>
      ${EVAL_PREGUNTAS.filter(q => e.valores && e.valores[q.clave] !== undefined).length ? `<dl class="eval-valores">${EVAL_PREGUNTAS.filter(q => e.valores[q.clave] !== undefined).map(q =>
        `<div><dt>${esc(q.etiqueta)}</dt><dd>${esc(e.valores[q.clave])}${q.unidad ? " " + esc(q.unidad) : ""}</dd></div>`).join("")}</dl>` : ""}
      ${e.notas ? `<p class="eval-notas">${esc(e.notas)}</p>` : ""}
      ${e._fotos.length ? `<div class="bit-fotos">${e._fotos.map(f => f.url ? `<button type="button" class="foto-mini" data-ver-foto="${esc(f.url)}" aria-label="Ver foto de la evaluación"><img src="${esc(f.url)}" alt="Foto de la evaluación" loading="lazy"></button>` : "").join("")}</div>` : ""}
      ${puede(e) ? `<p class="eval-acc"><button type="button" class="btn-link" data-eval-editar>Editar</button> <button type="button" class="btn-link danger" data-eval-borrar>Borrar</button></p>` : ""}
    </article>`).join("") : emptyHTML("Todavía no tiene evaluación. Usa «+ Agregar evaluación» para subir una foto o escribir sus valores.");
  box.querySelectorAll("[data-ver-foto]").forEach(b => { b.onclick = ()=> verFoto(b.dataset.verFoto); });
  box.querySelectorAll("[data-eval-editar]").forEach(b => { b.onclick = ()=> abrirEvaluacion(a, lista.find(e => e.id === b.closest("[data-eval-id]").dataset.evalId)); });
  box.querySelectorAll("[data-eval-borrar]").forEach(b => { b.onclick = ()=>{
    const e = lista.find(x => x.id === b.closest("[data-eval-id]").dataset.evalId);
    const d = openDialog("Borrar evaluación", `<p style="margin-top:0">Se borra la evaluación del ${esc(fechaLarga(e.fecha).toLowerCase())} con sus fotos. No se puede deshacer.</p>
      <div id="evBorrarMsg" aria-live="polite"></div><button type="button" class="btn-danger" id="btnEvBorrar">Sí, borrar</button>`);
    const bb = d.el.querySelector("#btnEvBorrar");
    bb.onclick = ()=> withBusy(bb, "Borrando…", async ()=>{
      const { error: er } = await sb.from("evaluaciones").delete().eq("id", e.id);
      if(er){ showMsg(d.el.querySelector("#evBorrarMsg"), "error", errorES(er)); return; }
      if((e.fotos || []).length) await sb.storage.from("bitacora").remove(e.fotos);
      d.close(); await pintarEvaluaciones(a);
    });
  }; });
}
/* Consejos al atleta (profiles.consejos_coach) y comentarios internos (ficha_interna.comentarios):
   cada vez que se guarda uno nuevo, la base lo deja en su historial con autor y fecha */
const NOTAS_BIT = {
  consejos: { caja: "bitConsejos", tabla: "consejos_historial", placeholder: "Ej: esta semana prioriza dormir bien y hacer tus estiramientos al despertar.",
    etiqueta: "Nuevo consejo para el atleta", ayuda: "El atleta lo ve en su inicio como «Consejo de tu coach».", vacio: "Todavía no hay consejos." },
  internos: { caja: "bitInternos", tabla: "comentarios_internos", placeholder: "Ej: refiere menos dolor al subir escaleras; evaluar carga la próxima semana.",
    etiqueta: "Nuevo descubrimiento clave", ayuda: "Solo lo ve el equipo. Aparece primero en el Mirador cuando la persona llega. Los hallazgos clave de cada sesión también se suman aquí.", vacio: "Todavía no hay descubrimientos clave." }
};
async function pintarNotasHistorial(a, tipo){
  const cfg = NOTAS_BIT[tipo];
  const box = document.getElementById(cfg.caja);
  if(!box) return;
  const { data, error } = await sb.from(cfg.tabla).select("id, texto, autor_nombre, created_at").eq("user_id", a.id).order("created_at", { ascending: false }).limit(200);
  let lista = data || [];
  /* Descubrimientos clave: se suman los «hallazgos clave» de cada sesión */
  if(tipo === "internos" && !error){
    const { data: ses } = await sb.from("bitacora").select("id, fecha, created_at, autor_nombre, que_ocurrio").eq("atleta_id", a.id).order("created_at", { ascending: false }).limit(500);
    lista = lista.concat((ses || []).filter(esHallazgo).map(s => ({ id: "s" + s.id, texto: s.que_ocurrio, autor_nombre: s.autor_nombre, created_at: s.created_at, sesion: true })))
      .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
  }
  if(!document.getElementById(cfg.caja) || routeBitacoraId() !== a.id) return;
  /* Si llega un cambio en vivo mientras se escribe, se conserva lo escrito */
  const previo = document.getElementById("nota_" + tipo);
  const borrador = previo ? previo.value : "", enfocado = previo && document.activeElement === previo;
  box.innerHTML = `
    <label for="nota_${tipo}" style="margin-top:0">${esc(cfg.etiqueta)}</label>
    <textarea id="nota_${tipo}" rows="3" placeholder="${esc(cfg.placeholder)}"></textarea>
    <p class="muted" style="margin:4px 0 0">${esc(cfg.ayuda)}</p>
    <button type="button" class="btn-primary" id="btnNota_${tipo}">Guardar</button>
    <div id="notaMsg_${tipo}" aria-live="polite"></div>
    ${error ? `<div class="error" role="alert">${esc(errorES(error))}</div>`
      : lista.length ? `<ol class="nota-hist">${lista.map((n, i) => `<li${i === 0 && tipo === "consejos" ? ` class="actual"` : ""}>
          <p class="nota-meta"><strong>${esc(mayuscula(fechaLarga(fechaLima(n.created_at))))}</strong> <span class="muted">por ${esc(n.autor_nombre || "el equipo")} · ${esc(horaDe(n.created_at))}</span>${i === 0 && tipo === "consejos" ? ` <span class="badge soft">El que ve hoy</span>` : ""}${n.sesion ? ` <span class="badge soft">Hallazgo de la sesión</span>` : ""}</p>
          <p class="nota-txt">${esc(n.texto)}</p></li>`).join("")}</ol>`
      : `<p class="muted" style="margin-top:14px">${esc(cfg.vacio)}</p>`}`;
  const ta = document.getElementById("nota_" + tipo);
  if(borrador){ ta.value = borrador; }
  if(enfocado){ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  const btn = document.getElementById("btnNota_" + tipo);
  btn.onclick = ()=> withBusy(btn, "Guardando…", async ()=>{
    const texto = document.getElementById("nota_" + tipo).value.trim();
    const msg = document.getElementById("notaMsg_" + tipo);
    if(!texto){ showMsg(msg, "error", "Escribe el texto antes de guardar."); return; }
    const { error: e } = tipo === "consejos"
      ? await sb.from("profiles").update({ consejos_coach: texto }).eq("id", a.id)
      : await sb.from("ficha_interna").upsert({ user_id: a.id, comentarios: texto });
    if(e){ showError(msg, e); return; }
    if(tipo === "consejos") a.consejos_coach = texto;
    document.getElementById("nota_" + tipo).value = "";
    await pintarNotasHistorial(a, tipo);
    showMsg(document.getElementById("notaMsg_" + tipo), "ok", "Guardado.");
  });
}
/* Comportamiento del dolor en la bitácora de cada persona: todo su historial, en orden cronológico */
function pintarGraficaDolor(id, lista){
  const box = document.getElementById("bitGrafica");
  if(!box) return;
  const series = seriesDolor(lista, malditasDe(id));
  if(!series.length){ box.hidden = true; box.innerHTML = ""; return; }
  const dias = series.flatMap(s => s.pts.map(p => p.dia)).sort();
  const hasta = dias.length && dias[dias.length - 1] > todayStr() ? dias[dias.length - 1] : todayStr();
  const desde = dias.length ? dias[0] : fechaISO(sumarDias(parseFecha(hasta), -7));
  box.hidden = false;
  box.innerHTML = `<h3 class="bit-grafica-tit">Comportamiento del dolor</h3>
    ${graficaDolorHTML(series, diasGD(desde, hasta) < 7 ? fechaISO(sumarDias(parseFecha(hasta), -7)) : desde, hasta, { titulo: "Comportamiento del dolor por zona en el tiempo", vacio: "Todavía no hay dolores marcados. Aparecerán aquí con cada sesión y con el «Pico del dolor»." })}`;
  const sc = box.querySelector(".gd-scroll"); if(sc) sc.scrollLeft = sc.scrollWidth;
}
const fechaLima = (iso)=> new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Lima" });
async function pintarHistorial(id){
  const box = document.getElementById("bitLista");
  if(!box) return;
  const { data, error } = await sb.from("bitacora").select("*").eq("atleta_id", id).order("fecha", { ascending: false }).order("created_at", { ascending: false });
  if(!document.getElementById("bitLista") || routeBitacoraId() !== id) return;
  if(error){ box.innerHTML = `<div class="error" role="alert">${esc(errorES(error))}</div>`; return; }
  const lista = data || [];
  const fotos = await cargarFotos(id);
  if(!document.getElementById("bitLista") || routeBitacoraId() !== id) return;
  lista.forEach(b => { b._fotos = fotos.filter(f => f.bitacora_id === b.id); });
  document.getElementById("bitCuenta").textContent = lista.length ? plural(lista.length, "entrada", "entradas") : "";
  pintarGraficaDolor(id, lista);
  if(!lista.length){ box.innerHTML = emptyHTML("Todavía no hay entradas. Se llena desde el Mirador cuando llega, o con «Nueva entrada»."); return; }
  const puede = (b)=> b.autor_id === state.profile.id || esMaster();
  /* Permiso especial (lo da un master): editar la bitácora que escribió otro coach */
  const puedeEditar = (b)=> puede(b) || !!state.profile.edita_bitacoras;
  box.innerHTML = `<ol class="bit-timeline">${lista.map(b => {
    const dolor = dolorZonasHTML(b);
    const filas = camposEntrada(b).map(([t, v]) => `<div class="bit-fila"><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`);
    return `<li class="bit-entrada">
      <div class="bit-meta"><strong>${esc(mayuscula(fechaLarga(b.fecha)))}${b.fecha.slice(0, 4) !== todayStr().slice(0, 4) ? " " + b.fecha.slice(0, 4) : ""}</strong>
        <span class="muted">por ${esc(b.autor_nombre || "el equipo")} · ${esc(horaDe(b.created_at))}${b.reserva_id ? " · sesión" : ""}</span>
        ${b.created_at && fechaLima(b.created_at) !== b.fecha ? `<span class="bit-subida">Subida el ${esc(fechaLarga(fechaLima(b.created_at)).toLowerCase())}</span>` : ""}</div>
      ${dolor}
      ${filas.length ? `<dl class="bit-datos">${filas.join("")}</dl>` : (dolor || b._fotos.length ? "" : `<p class="muted">Sin notas.</p>`)}
      ${b._fotos.length ? `<div class="bit-fotos">${b._fotos.map(f => f.url ? `<button type="button" class="foto-mini" data-ver-foto="${esc(f.url)}" aria-label="Ver foto"><img src="${esc(f.url)}" alt="" loading="lazy"></button>` : "").join("")}</div>` : ""}
      <div class="bit-acc">
        <label class="btn-outline sm foto-add bit-foto-add"><span aria-hidden="true">📷</span> Agregar fotos<input type="file" accept="image/*" multiple class="sr-only" data-bit-foto="${esc(b.id)}"></label>
        ${puedeEditar(b) ? `<button type="button" class="btn-link" data-bit-editar="${esc(b.id)}">Editar</button>` : ""}${puede(b) ? `<button type="button" class="btn-link danger" data-bit-borrar="${esc(b.id)}">Borrar</button>` : ""}
      </div>
      <div data-bit-foto-msg="${esc(b.id)}" aria-live="polite"></div>
    </li>`;
  }).join("")}</ol>`;
  box.querySelectorAll("[data-ver-foto]").forEach(b => { b.onclick = ()=> verFoto(b.dataset.verFoto); });
  /* Fotos directo a una sesión del historial (el teléfono ofrece cámara o galería) */
  box.querySelectorAll("[data-bit-foto]").forEach(inp => { inp.onchange = async ()=>{
    const files = [...(inp.files || [])].filter(f => !f.type || f.type.startsWith("image/"));
    const eid = inp.dataset.bitFoto;
    const msg = box.querySelector(`[data-bit-foto-msg="${CSS.escape(eid)}"]`);
    inp.value = "";
    if(!files.length) return;
    inp.disabled = true;
    showMsg(msg, "ok", files.length === 1 ? "Subiendo la foto…" : `Subiendo ${files.length} fotos…`);
    const fallas = await subirFotos(id, eid, files);
    await pintarHistorial(id);
    const nuevo = document.querySelector(`#bitLista [data-bit-foto-msg="${CSS.escape(eid)}"]`);
    if(nuevo) showMsg(nuevo, fallas ? "error" : "ok", fallas
      ? `${plural(fallas, "foto no se subió", "fotos no se subieron")}. Inténtalo de nuevo.`
      : files.length === 1 ? "Foto agregada." : `${files.length} fotos agregadas.`);
  }; });
  box.querySelectorAll("[data-bit-editar]").forEach(btn => { btn.onclick = ()=>{
    const b = lista.find(x => x.id === btn.dataset.bitEditar);
    abrirEntradaBitacora((state.athleteList || []).find(x => x.id === id), b);
  }; });
  box.querySelectorAll("[data-bit-borrar]").forEach(btn => { btn.onclick = ()=>{
    const dlg = openDialog("Borrar entrada", `<p>¿Borrar esta entrada de la bitácora? No se puede deshacer.</p>
      <div class="sheet-actions"><button type="button" class="btn-outline" data-no>Cancelar</button><button type="button" class="btn-danger" data-si>Borrar</button></div><div id="bitBorrarMsg"></div>`);
    dlg.el.querySelector("[data-no]").onclick = dlg.close;
    const si = dlg.el.querySelector("[data-si]");
    si.onclick = ()=> withBusy(si, "Borrando…", async ()=>{
      const entrada = lista.find(x => x.id === btn.dataset.bitBorrar);
      if(entrada && entrada._fotos.length) await borrarFotos(entrada._fotos);
      const { error: e } = await sb.from("bitacora").delete().eq("id", btn.dataset.bitBorrar);
      if(e){ showError(dlg.el.querySelector("#bitBorrarMsg"), e); return; }
      dlg.close(); pintarHistorial(id);
    });
  }; });
}
function abrirEntradaBitacora(a, previa){
  const pre = "nb_";
  const dlg = openDialog(previa ? "Editar entrada" : "Nueva entrada · " + primerNombre(a.nombre), `
    <p class="muted" style="margin-top:0">${previa ? esc(fechaLarga(previa.fecha)) + " · por " + esc(previa.autor_nombre || "el equipo") : "Si no marcas el dolor de llegada de una zona maldita, se guarda como 0. Las zonas malditas."}</p>
    ${previa ? "" : `<label for="nbDia">Día de la sesión</label>
    <input type="date" id="nbDia" value="${todayStr()}" max="${todayStr()}" min="${fechaISO(sumarDias(parseFecha(todayStr()), -60))}">
    <p class="mir-otro-dia" id="nbDiaTxt" hidden></p>`}
    ${camposBitacoraHTML(pre, previa || {}, previa ? null : (a && a.id) || null)}
    <div id="nbMsg" aria-live="polite"></div>
    <button type="button" class="btn-primary" id="btnGuardarBit">Guardar</button>`);
  dlg.el.classList.add("bit-dialog");
  dlg.el.dataset.atleta = a ? a.id : (previa && previa.atleta_id) || "";
  if(previa) dlg.el.dataset.dia = previa.fecha;
  enlazarCampos(dlg.el);
  const btn = dlg.el.querySelector("#btnGuardarBit");
  const inpDia = dlg.el.querySelector("#nbDia");
  const diaElegido = ()=> inpDia && inpDia.value && inpDia.value <= todayStr() && inpDia.value >= inpDia.min ? inpDia.value : todayStr();
  if(inpDia) inpDia.onchange = ()=>{
    const t = dlg.el.querySelector("#nbDiaTxt"), f = diaElegido();
    inpDia.value = f;
    t.hidden = f === todayStr();
    t.textContent = f === todayStr() ? "" : `Sesión del ${fechaLarga(f).toLowerCase()}. Se guarda con ese día y figura que se subió hoy.`;
  };
  btn.onclick = ()=> withBusy(btn, "Guardando…", async ()=>{
    malditasEnCero(dlg.el, pre);
    const datos = leerCampos(dlg.el, pre);
    const msg = dlg.el.querySelector("#nbMsg");
    /* Día anterior: si ese día vino a una sesión que quedó sin bitácora, la entrada se une a esa sesión */
    const extra = {};
    if(!previa && diaElegido() !== todayStr()){
      extra.fecha = diaElegido();
      const { data: rs } = await sb.from("reservas").select("id").eq("user_id", a.id).eq("fecha", extra.fecha).eq("estado", "asistio").order("inicio");
      const ids = (rs || []).map(r => r.id);
      const { data: hechas } = ids.length ? await sb.from("bitacora").select("reserva_id").in("reserva_id", ids) : { data: [] };
      const libre = ids.find(x => !(hechas || []).some(h => h.reserva_id === x));
      if(libre) extra.reserva_id = libre;
    }
    const { data: fila, error } = await guardarBitacoraSegura((d)=> previa
      ? sb.from("bitacora").update(d).eq("id", previa.id).select("id").single()
      : sb.from("bitacora").insert({ atleta_id: a.id, ...extra, ...d }).select("id").single(), datos);
    if(error){ showError(msg, error); return; }
    const { nuevas, borrar } = fotosDe(dlg.el);
    if(borrar.length) await borrarFotos((previa._fotos || []).filter(f => borrar.includes(f.id)));
    let fallas = 0;
    if(nuevas.length){ showMsg(msg, "ok", "Subiendo fotos…"); fallas = await subirFotos(a.id, (fila && fila.id) || (previa && previa.id), nuevas); }
    if(fallas){ showMsg(msg, "error", `Se guardó, pero ${plural(fallas, "foto no se subió", "fotos no se subieron")}. Inténtalo de nuevo con «Editar».`); pintarHistorial(a.id); return; }
    dlg.close();
    pintarHistorial(a.id);
  });
}

/* ---------- Mirador por horas: todos los que tenían esa hora hoy ----------
   Nadie sale del Mirador del día: cada hora lista a todos sus asistentes con su estado
   (bitácora guardada, pendiente, no vino, por llegar), para poder contar después. */
async function cargarHorasTurno(){
  if(!miradorUI.turno) return [];
  const hoy = todayStr();
  const [horarios, { data, error }, { data: bits, error: e2 }] = await Promise.all([
    cargarHorarios(),
    sb.from("reservas").select("id, user_id, inicio, checkin_at, horario_id, estado").eq("fecha", hoy).in("estado", ["confirmada", "asistio", "no_asistio"]).order("inicio"),
    sb.from("bitacora").select("id, reserva_id, atleta_id, autor_nombre, dolor_inicio, dolor_salida, zonas, como_llego, que_hizo, que_ocurrio, estiramientos, pendiente, fecha, created_at").eq("fecha", hoy)
  ]);
  if(error) throw error;
  if(e2) throw e2;
  const h = (id)=> horarios.find(x => x.id === id) || {};
  const ahora = Date.now();
  const filas = (data || []).map(r => {
    const bit = (bits || []).find(b => b.reserva_id === r.id) || null;
    const fin = new Date(r.inicio).getTime() + (h(r.horario_id).duracion_min || 60) * 60000;
    const vino = r.estado === "asistio" || !!bit;
    const estado = vino ? (bit ? "guardada" : "pendiente") : (r.estado === "no_asistio" || fin < ahora) ? "falto" : new Date(r.inicio).getTime() <= ahora ? "espera" : "porvenir";
    return { ...r, categoria: h(r.horario_id).categoria, bit, estadoMir: estado };
  });
  /* Bitácoras de hoy guardadas sin reserva (agregados a mano): cuentan en la hora en que se guardaron */
  const sueltas = (bits || []).filter(b => !b.reserva_id).map(b => ({ id: "bit-" + b.id, user_id: b.atleta_id, inicio: b.created_at, checkin_at: null, sinReserva: true,
    categoria: ((state.athleteList || []).find(x => x.id === b.atleta_id) || {}).categoria, bit: b, estadoMir: "guardada" }));
  return filas.concat(sueltas).sort((x, y) => new Date(x.inicio) - new Date(y.inicio));
}
/* Horas con gente hoy, más las del turno (desde que empezó hasta ahora) */
function horasDelTurno(){
  const t = miradorUI.turno;
  if(!t) return [];
  const hs = new Set((miradorUI.horas || []).map(r => new Date(r.inicio).getHours()));
  for(let x = new Date(t.inicio).getHours(), fin = new Date().getHours(); x <= fin; x++) hs.add(x);
  return [...hs].sort((x, y) => x - y);
}
function pintarHorasMirador(dlg){
  const box = dlg.querySelector(".mir-horas");
  if(!box) return;
  const vista = miradorUI.vista || "pend";
  const hs = horasDelTurno();
  box.innerHTML = `<button type="button" data-mir-vista="pend" aria-pressed="${vista === "pend"}">Pendientes${miradorUI.pend.length ? ` <span class="num">(${miradorUI.pend.length})</span>` : ""}</button>
    ${veFortalecimiento() ? `<button type="button" data-mir-vista="asis" aria-pressed="${vista === "asis"}">Asistencia</button>` : ""}
    ${hs.map(x => `<button type="button" data-mir-vista="${x}" aria-pressed="${vista === x}" class="num">${x}:00</button>`).join("")}`;
  box.hidden = !hs.length && !veFortalecimiento();
  const sel = box.querySelector('[aria-pressed="true"]');
  if(sel && vista !== "pend") sel.scrollIntoView({ block: "nearest", inline: "center" });
}
async function verHoraMirador(dlg, vista){
  guardarBorradores(dlg);
  miradorUI.vista = vista;
  const enPend = vista === "pend";
  dlg.querySelector(".mir-track").hidden = !enPend;
  dlg.querySelector(".mir-puntos").hidden = !enPend;
  dlg.querySelector(".mir-nav").hidden = !enPend || tarjetas(dlg).length < 2;
  const caja = dlg.querySelector(".mir-hora");
  caja.hidden = enPend;
  pintarHorasMirador(dlg);
  if(enPend){ marcarPosicion(dlg); return; }
  dlg.querySelector("#mirTitulo").textContent = `${vista}:00 a ${vista + 1}:00`;
  caja.innerHTML = `<div class="skel skel-block"></div>`;
  try{ miradorUI.horas = await cargarHorasTurno(); }
  catch(err){ caja.innerHTML = `<div class="error" role="alert">${esc(errorES(err))}</div>`; return; }
  if(miradorUI.vista !== vista) return;
  pintarHorasMirador(dlg);
  const lista = miradorUI.horas.filter(r => new Date(r.inicio).getHours() === vista);
  const n = (e)=> lista.filter(r => r.estadoMir === e).length;
  const resumen = [[n("guardada"), "con bitácora guardada"], [n("pendiente"), n("pendiente") === 1 ? "pendiente" : "pendientes"], [n("falto"), n("falto") === 1 ? "no vino" : "no vinieron"],
    [n("espera") + n("porvenir"), "por llegar"]].filter(x => x[0]).map(x => `${x[0]} ${x[1]}`).join(" · ");
  dlg.querySelector("#mirTitulo").textContent = `${vista}:00 · ${lista.length ? plural(lista.length, "persona", "personas") : "nadie"}`;
  caja.innerHTML = lista.length ? `
    <p class="mir-hora-res muted">${esc(resumen)}</p>
    <ul class="mir-hora-lista">${lista.map(filaHoraHTML).join("")}</ul>`
    : `<div class="mir-vacio"><p class="empty-title">Nadie en esta hora</p><p class="muted">No hay reservas a las ${vista}:00 de hoy.</p></div>`;
}
function filaHoraHTML(r){
  const a = (state.athleteList || []).find(x => x.id === r.user_id) || {};
  const b = r.bit;
  const linea = (t, v)=> v ? `<p><strong>${t}</strong> ${esc(v)}</p>` : "";
  const dolor = b ? zonasDe(b).filter(z => hayValor(z.inicio) || hayValor(z.salida)).map(z =>
    `<span class="mir-ult-dolor">${esc(z.zona || "Dolor")} ${hayValor(z.inicio) ? z.inicio : "–"} → ${hayValor(z.salida) ? z.salida : "–"}</span>`).join("") : "";
  const e = r.estadoMir || (b ? "guardada" : "pendiente");
  if(e === "falto" || e === "espera" || e === "porvenir") return `<li class="mir-hora-fila ${e === "falto" ? "falto" : "porvenir"}">
    <div class="mir-hora-cab"><strong>${esc(a.nombre || "Alumno")}</strong>
      ${r.categoria && CATEGORIAS[r.categoria] ? `<span class="badge soft">${esc(CATEGORIAS[r.categoria].nombre)}</span>` : ""}</div>
    <p class="mir-hora-estado">${e === "falto" ? "✕ No vino" : e === "espera" ? "Aún no llega" : "Por llegar"}</p>
  </li>`;
  return `<li class="mir-hora-fila${b ? " hecha" : ""}">
    <div class="mir-hora-cab"><strong>${esc(a.nombre || "Alumno")}</strong>
      ${r.categoria && CATEGORIAS[r.categoria] ? `<span class="badge soft">${esc(CATEGORIAS[r.categoria].nombre)}</span>` : ""}
      <span class="muted">${r.sinReserva ? "Sin reserva" : r.checkin_at ? "Llegó " + esc(horaDe(r.checkin_at)) : "Sin registro de llegada"}</span></div>
    ${b ? `<p class="mir-hora-ok">✓ Bitácora guardada${b.autor_nombre ? " de " + esc(primerNombre(b.autor_nombre)) : ""}</p>
      <details class="mir-ult"><summary>Ver lo que se escribió</summary>
        ${dolor ? `<p class="mir-ult-meta">${dolor}</p>` : ""}
        ${linea("Llegó:", b.como_llego)}${linea("Hizo:", b.que_hizo)}${linea("Ocurrió:", b.que_ocurrio)}${linea("Pendiente:", b.pendiente)}
        <a class="btn-link" href="#/bitacora/${encodeURIComponent(r.user_id)}" data-ir-bitacora>Abrir su bitácora</a></details>`
      : `<div class="mir-hora-pend"><span>Pendiente · sin bitácora</span><button type="button" class="btn-primary sm" ${r.categoria === "fortalecimiento" ? `data-asis-bit="${esc(r.id)}"` : `data-mir-completar="${esc(r.id)}"`}>Completar ahora</button></div>`}
  </li>`;
}
async function completarDesdeHora(dlg, reservaId){
  if(!miradorUI.pend.some(p => p.reserva_id === reservaId)) await actualizarMirador();
  await verHoraMirador(dlg, "pend");
  sincronizarTarjetas(dlg);
  const i = tarjetas(dlg).findIndex(c => c.dataset.reserva === reservaId);
  if(i >= 0) requestAnimationFrame(()=> irATarjeta(dlg, i, "instant"));
}

/* ---------- Agregar personas al Mirador a mano (no escanearon el QR) ----------
   Con reserva hoy: se marca su llegada y entra como si hubiera escaneado.
   Sin reserva: tarjeta «sin reserva» que guarda la bitácora sin sesión; se recuerda en este navegador hasta guardarla. */
/* Las personas agregadas a mano quedan en la base: todo el equipo en turno las ve al instante */
async function cargarManuales(){
  const { data, error } = await sb.from("mirador_manual").select("clave, atleta_id, datos").eq("fecha", todayStr());
  if(error){ console.error(error); return miradorUI.manuales || []; }
  return (data || []).map(r => ({ ...(r.datos || {}), reserva_id: r.clave, atleta_id: r.atleta_id }));
}
async function guardarManualDB(p){
  const { error } = await sb.from("mirador_manual").upsert({ clave: p.reserva_id, atleta_id: p.atleta_id, fecha: todayStr(), datos: p });
  if(error) console.error(error);
}
function quitarManualDB(clave){ sb.from("mirador_manual").delete().eq("clave", clave).then(()=>{}, (e)=> console.error(e)); }
function abrirAgregarMirador(){
  if(!miradorUI.turno) return;
  const area = areaCoach();
  const alumnos = (state.athleteList || []).filter(a => !area || catsDe(a.categoria).includes(area))
    .sort((x, y) => String(x.nombre || "").localeCompare(String(y.nombre || ""), "es"));
  const d = openDialog("Agregar al Mirador", `
    <p class="muted" style="margin-top:0">Para quien llegó y no escaneó el QR, o para completar la bitácora de un día anterior. Si tiene reserva ese día, se marca su llegada; si no, entra «sin reserva».</p>
    <div class="mir-dia" role="group" aria-label="¿De qué día es la sesión?">
      <button type="button" data-mir-dia="hoy" aria-pressed="true">Hoy</button>
      <button type="button" data-mir-dia="ayer" aria-pressed="false">Ayer</button>
      <label class="sr-only" for="mirAddDia">Otro día</label>
      <input type="date" id="mirAddDia" max="${fechaISO(sumarDias(parseFecha(todayStr()), -1))}" min="${fechaISO(sumarDias(parseFecha(todayStr()), -30))}" aria-label="Otro día">
    </div>
    <p class="mir-otro-dia" id="mirAddDiaTxt" hidden></p>
    <label class="sr-only" for="mirAddQ">Buscar por nombre</label>
    <input type="search" id="mirAddQ" placeholder="Buscar por nombre" autocomplete="off">
    <div id="mirAddMsg" aria-live="polite"></div>
    <ul class="mir-add-lista" id="mirAddLista"></ul>`);
  const lista = d.el.querySelector("#mirAddLista"), q = d.el.querySelector("#mirAddQ");
  /* Día de la sesión: hoy, ayer u otro día (hasta 30 días atrás). La bitácora queda con ese día y con la fecha en que se subió. */
  const hoy = todayStr(), ayer = fechaISO(sumarDias(parseFecha(hoy), -1));
  let dia = hoy;
  const inpDia = d.el.querySelector("#mirAddDia"), txtDia = d.el.querySelector("#mirAddDiaTxt");
  const ponerDia = (f)=>{
    dia = f || hoy;
    d.el.querySelector('[data-mir-dia="hoy"]').setAttribute("aria-pressed", String(dia === hoy));
    d.el.querySelector('[data-mir-dia="ayer"]').setAttribute("aria-pressed", String(dia === ayer));
    inpDia.value = dia !== hoy && dia !== ayer ? dia : "";
    txtDia.hidden = dia === hoy;
    txtDia.textContent = dia === hoy ? "" : `Sesión del ${fechaLarga(dia).toLowerCase()}. Se guarda con ese día y figura que se subió hoy.`;
    d.el.querySelector("#mirAddMsg").innerHTML = "";
    pintar();
  };
  d.el.querySelector('[data-mir-dia="hoy"]').onclick = ()=> ponerDia(hoy);
  d.el.querySelector('[data-mir-dia="ayer"]').onclick = ()=> ponerDia(ayer);
  inpDia.onchange = ()=> ponerDia(inpDia.value && inpDia.value < hoy && inpDia.value >= inpDia.min ? inpDia.value : hoy);
  const pintar = ()=>{
    const t = normalizar(q.value || "");
    const vis = alumnos.filter(a => !t || normalizar(a.nombre || "").includes(t)).slice(0, 40);
    lista.innerHTML = vis.length ? vis.map(a => {
      const ya = dia === hoy && miradorUI.pend.some(p => p.atleta_id === a.id);
      return `<li><button type="button" class="mir-add-item" data-mir-add="${esc(a.id)}">
        <span class="avatar" aria-hidden="true">${esc(initials(a.nombre || ""))}</span>
        <span class="mir-add-txt"><strong>${esc(a.nombre || "(sin nombre)")}</strong><span class="muted">${esc((CATEGORIAS[a.categoria] || {}).nombre || "")}${ya ? " · ya está en el Mirador" : ""}</span></span>
        <span class="mir-add-mas" aria-hidden="true">${ya ? "→" : "+"}</span></button></li>`;
    }).join("") : `<li class="muted" style="padding:10px 4px">Nadie con ese nombre.</li>`;
  };
  pintar();
  q.oninput = pintar;
  setTimeout(()=> q.focus(), 30);
  lista.onclick = (e)=>{
    const b = e.target.closest("[data-mir-add]");
    if(b) agregarAlMirador(alumnos.find(a => a.id === b.dataset.mirAdd), d, b, dia);
  };
}
async function agregarAlMirador(a, d, btn, dia){
  if(!a) return;
  const msg = d.el.querySelector("#mirAddMsg");
  dia = dia || todayStr();
  const pasado = dia !== todayStr();
  const ya = miradorUI.pend.find(p => p.atleta_id === a.id && (pasado ? p.diaSesion === dia : !p.diaSesion || p.diaSesion === dia));
  if(ya){ d.close(); abrirMirador(ya.reserva_id); return; }
  btn.disabled = true;
  const listo = (id)=>{ d.close(); abrirMirador(id); };
  try{
    const { data: rs, error } = await sb.from("reservas").select("id, horario_id, inicio, estado, checkin_at")
      .eq("user_id", a.id).eq("fecha", dia).in("estado", ["confirmada", "asistio", "no_asistio"]).order("inicio");
    if(error){ showError(msg, error); return; }
    const ahora = Date.now();
    const ids = (rs || []).map(r => r.id);
    const { data: hechas } = ids.length ? await sb.from("bitacora").select("reserva_id").in("reserva_id", ids) : { data: [] };
    const conBit = new Set((hechas || []).map(x => x.reserva_id));
    /* La sesión de hoy más cercana a esta hora que todavía no tiene bitácora */
    const libres = (rs || []).filter(r => !conBit.has(r.id)).sort((x, y) => Math.abs(new Date(x.inicio) - ahora) - Math.abs(new Date(y.inicio) - ahora));
    if((rs || []).length && !libres.length){
      showMsg(msg, "error", `${primerNombre(a.nombre) || "Esta persona"} ya tiene bitácora de ${rs.length === 1 ? "su sesión de las " + horaDe(rs[0].inicio) : "sus sesiones"} ${pasado ? "del " + fechaLarga(dia).toLowerCase() : "de hoy"}.`);
      return;
    }
    const cand = libres[0];
    if(cand){
      if(cand.estado !== "asistio" || !cand.checkin_at){
        const { error: e2 } = await sb.rpc("marcar_asistencia", { p_reserva: cand.id, p_asistio: true });
        if(e2){ showError(msg, e2); return; }
      }
      miradorUI.vistos.add(cand.id);
      if(!pasado){
        miradorUI.cargando = false;
        await actualizarMirador();
      } else await cargarReferencias([a.id]);
      if(miradorUI.pend.some(p => p.reserva_id === cand.id)){ listo(cand.id); return; }
      /* Su sesión terminó antes de tu turno: igual se agrega con su reserva */
      const [h] = (await cargarHorarios()).filter(x => x.id === cand.horario_id);
      const p = { reserva_id: cand.id, atleta_id: a.id, nombre: a.nombre, categoria: (h || {}).categoria || a.categoria, inicio: cand.inicio, checkin_at: cand.checkin_at || new Date().toISOString(), lesiones: a.lesiones, ...(pasado ? { diaSesion: dia } : {}) };
      miradorUI.manuales.push(p); await guardarManualDB(p);
      miradorUI.pend.push(p);
      pintarTurno();
      listo(p.reserva_id);
      return;
    }
    const ahoraISO = new Date().toISOString();
    const p = { reserva_id: "manual-" + a.id, atleta_id: a.id, nombre: a.nombre, categoria: a.categoria === "transicion" ? "fortalecimiento" : a.categoria,
      inicio: ahoraISO, checkin_at: ahoraISO, lesiones: a.lesiones, sinReserva: true, ...(pasado ? { diaSesion: dia } : {}) };
    /* Si ya había una tarjeta «sin reserva» de esta persona, se reemplaza por la del día elegido */
    miradorUI.manuales = miradorUI.manuales.filter(m => m.reserva_id !== p.reserva_id);
    miradorUI.pend = miradorUI.pend.filter(m => m.reserva_id !== p.reserva_id);
    miradorUI.manuales.push(p); await guardarManualDB(p);
    miradorUI.vistos.add(p.reserva_id);
    await cargarReferencias([a.id]);
    miradorUI.pend.push(p);
    pintarTurno();
    listo(p.reserva_id);
  } finally { btn.disabled = false; }
}
function quitarManual(dlg, card){
  if(!card) return;
  const id = card.dataset.reserva;
  miradorUI.manuales = miradorUI.manuales.filter(m => m.reserva_id !== id); quitarManualDB(id);
  sb.from("mirador_borradores").delete().eq("clave", id).then(()=>{}, ()=>{});
  miradorUI.pend = miradorUI.pend.filter(p => p.reserva_id !== id);
  delete miradorUI.borradores[id];
  card.remove();
  sincronizarTarjetas(dlg);
  pintarTurno();
}

/* ---------- Mirador en vivo: lo que cada coach escribe se comparte con el equipo en turno ---------- */
function programarBorrador(card){
  const clave = card.dataset.reserva;
  if(!clave || miradorUI.guardados.has(clave)) return;
  clearTimeout(miradorUI.timers[clave]);
  miradorUI.timers[clave] = setTimeout(()=> enviarBorrador(card), 700);
}
async function enviarBorrador(card){
  const clave = card.dataset.reserva;
  if(!card.isConnected || miradorUI.guardados.has(clave)) return;
  const datos = leerCampos(card, card.dataset.pre);
  miradorUI.borradores[clave] = datos;
  miradorUI.enviado[clave] = Date.now();
  const { error } = await sb.from("mirador_borradores").upsert({ clave, atleta_id: card.dataset.atleta, fecha: todayStr(), datos,
    autor_id: state.profile.id, autor_nombre: state.profile.nombre || null, updated_at: new Date().toISOString() });
  if(error) console.error(error);
}
function recibirBorrador(fila, inicial){
  if(!fila || !fila.clave || miradorUI.guardados.has(fila.clave)) return;
  const propio = fila.autor_id === state.profile.id;
  /* Lo que acabo de enviar desde este teléfono vuelve como eco: se ignora */
  if(propio && (inicial ? miradorUI.borradores[fila.clave] : Date.now() - (miradorUI.enviado[fila.clave] || 0) < 4000)) return;
  const dlg = document.getElementById("modalMirador");
  const card = dlg ? [...dlg.querySelectorAll(".mir-card")].find(c => c.dataset.reserva === fila.clave) : null;
  const quien = propio ? "otro dispositivo tuyo" : primerNombre(fila.autor_nombre) || "otro coach";
  miradorUI.borradores[fila.clave] = fila.datos || {};
  if(!card) return;
  /* En vivo, campo por campo: lo que estás escribiendo no se toca; todo lo demás se actualiza al instante */
  const activo = card.contains(document.activeElement) ? document.activeElement : null;
  const diferidas = aplicarBorrador(card, fila.datos || {}, activo);
  refrescarVistaDolor(card);
  if(diferidas){ miradorUI.pendienteVivo = miradorUI.pendienteVivo || {}; miradorUI.pendienteVivo[fila.clave] = fila; }
  if(!inicial) avisoVivo(card, `✎ ${quien} está editando esta tarjeta`);
}
function avisoVivo(card, texto){
  const el = card.querySelector(".mir-vivo");
  if(!el) return;
  el.textContent = texto; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(()=>{ el.hidden = true; }, 5000);
}
/* Pone en la tarjeta lo que escribió otro coach, sin tocar las fotos ni el campo que tienes abierto.
   Devuelve true si las zonas quedaron pendientes (las estabas editando y cambió su cantidad). */
function aplicarBorrador(card, d, activo){
  const pre = card.dataset.pre, campos = card.querySelector(".bit-campos");
  if(!campos) return false;
  BIT_CAMPOS.forEach(([c]) => { const t = campos.querySelector(`[data-campo="${c}"]`); if(t && t !== activo) t.value = d[c] || ""; });
  const est = campos.querySelectorAll(`input[name="${pre}estiramientos"]`);
  if(![...est].includes(activo)) est.forEach(i => { i.checked = (i.value === "si" && d.estiramientos === true) || (i.value === "no" && d.estiramientos === false); });
  const malditas = malditasDe(card.dataset.atleta);
  const zs = zonasConMalditas(zonasDe(d), malditas);
  const lleg = campos.querySelector('[data-lista="llegada"] .zonas-lista'), sal = campos.querySelector('[data-lista="salida"] .zonas-lista');
  const filas = [...lleg.querySelectorAll(".zona-row")];
  const enZonas = activo && (lleg.contains(activo) || sal.contains(activo));
  if(!enZonas){
    lleg.innerHTML = zs.map((z, k) => zonaLlegadaHTML(pre, k, z, malditas.some(m => mismaZona(z.zona, m)))).join("");
    sal.innerHTML = zs.map((z, k) => zonaSalidaHTML(pre, k, z)).join("");
    campos.dataset.zn = zs.length;
    return false;
  }
  if(filas.length !== zs.length) return true;
  /* Misma cantidad de zonas: se actualiza cada una en su lugar, salvo lo que tienes abierto */
  filas.forEach((row, i) => {
    const z = zs[i] || {}, k = row.dataset.z;
    const sel = row.querySelector("[data-zona-sel]"), otra = row.querySelector("[data-zona-otra]"), nota = row.querySelector("[data-zona-nota]");
    const conocida = !z.zona || ZONAS_DOLOR.includes(z.zona);
    if(sel !== activo){ sel.value = z.zona ? (conocida ? z.zona : "__otra") : ""; }
    if(otra !== activo){ otra.value = z.zona && !conocida ? z.zona : ""; otra.hidden = conocida; }
    if(nota && nota !== activo) nota.value = z.nota || "";
    if(!(activo && activo.closest && activo.closest("[data-pico-panel]") && row.contains(activo))){
      const pc = picosLimpios(z.picos);
      if(Object.keys(pc).length) row.dataset.picos = JSON.stringify(pc); else delete row.dataset.picos;
      pintarPico(row);
    }
    const ns = sal.querySelector(`.zona-row[data-z="${k}"] [data-zona-nota-salida]`); if(ns && ns !== activo) ns.value = z.nota_salida || "";
    const marcar = (nombre, v)=>{ const rs = campos.querySelectorAll(`input[name="${pre}${nombre}${k}"]`); if(![...rs].includes(activo)) rs.forEach(r => { r.checked = hayValor(v) && Number(r.value) === Number(v); }); };
    marcar("zi", z.inicio); marcar("zs", z.salida);
    const nom = sal.querySelector(`.zona-row[data-z="${k}"] .zona-nombre`); if(nom) nom.textContent = nombreZona(z);
  });
  refrescarRangos(card);
  return false;
}
/* Al salir de un campo, si quedó algo pendiente de otro coach, se aplica */
document.addEventListener("focusout", (e)=>{
  const card = e.target.closest && e.target.closest(".mir-card");
  if(!card || !miradorUI.pendienteVivo) return;
  const fila = miradorUI.pendienteVivo[card.dataset.reserva];
  if(!fila) return;
  setTimeout(()=>{
    delete miradorUI.pendienteVivo[card.dataset.reserva];
    recibirBorrador(fila);
  }, 150);
});

/* ---------- Bitácora en vivo ----------
   Cualquier cambio del equipo (entradas, fotos, consejos, comentarios internos, turnos) llega al instante a todas las
   pantallas abiertas. Realtime de Supabase respeta las políticas: cada coach solo recibe lo de su área. */
const vivoUI = { canal: null, espera: {} };
function suscribirBitacoraEnVivo(){
  if(vivoUI.canal || typeof sb.channel !== "function" || !esEquipo()) return;
  const ch = sb.channel("bitacora-en-vivo");
  ["bitacora", "bitacora_fotos", "comentarios_internos", "consejos_historial", "turnos_coach", "mirador_borradores", "mirador_manual", "reservas", "solicitudes_ingreso"].forEach(t => {
    ch.on("postgres_changes", { event: "*", schema: "public", table: t }, (payload)=>{
      if(t === "mirador_borradores"){ refrescarEnVivo(t, payload || {}); return; }
      if(t === "solicitudes_ingreso"){ revisarIngresos(); return; }
      clearTimeout(vivoUI.espera[t]);
      vivoUI.espera[t] = setTimeout(()=> refrescarEnVivo(t, payload || {}), 350);
    });
  });
  vivoUI.canal = ch.subscribe();
}
function quitarBitacoraEnVivo(){
  if(vivoUI.canal){ try { sb.removeChannel(vivoUI.canal); } catch { /* ya cerrado */ } vivoUI.canal = null; }
}
/* Ficha de un alumno abierta por el coach: si su reserva cambió en otra pantalla (Horario, otro coach, el propio alumno),
   «Agendar a …» y sus sesiones se vuelven a cargar. */
async function refrescarAgendaAlumno(uid){
  if(!document.getElementById("reservarCard") || !reservaUI.perfil || document.querySelector(".overlay")) return;
  if(uid && uid !== reservaUI.uid) return;
  const perfil = reservaUI.perfil;
  state.plan = null;
  const plan = document.getElementById("planCard");
  if(plan && document.getElementById("coachMain") && !plan.contains(document.activeElement)) await renderPlanCoach(perfilReal(perfil));
  if(document.getElementById("reservarCard") && reservaUI.perfil === perfil){ state.plan = null; await renderReservasAlumno(perfil); }
}
function refrescarEnVivo(tabla, payload){
  const fila = payload.new && Object.keys(payload.new).length ? payload.new : (payload.old || {});
  if(tabla === "mirador_borradores"){ if(payload.eventType !== "DELETE" && payload.new) recibirBorrador(payload.new); return; }
  if(tabla === "mirador_manual" || tabla === "reservas"){
    if(miradorUI.turno) actualizarMirador();
    if(tabla === "reservas") refrescarAgendaAlumno(fila.user_id);
    return;
  }
  if(tabla === "turnos_coach"){
    if(!fila.coach_id || fila.coach_id === state.profile.id) cargarTurno();
    if(document.getElementById("eqLista")) pintarTurnosEquipo();
    return;
  }
  const id = routeBitacoraId();
  const uid = fila.atleta_id || fila.user_id;
  if(tabla === "bitacora" || tabla === "bitacora_fotos"){
    if(uid) delete miradorUI.hist[uid];
    if(miradorUI.turno) actualizarMirador();
    const dlg = document.getElementById("modalMirador");
    if(dlg && dlg.open && miradorUI.vista !== undefined && miradorUI.vista !== "pend") verHoraMirador(dlg, miradorUI.vista);
    if(id && document.getElementById("bitLista") && (!uid || uid === id)) pintarHistorial(id);
    if(!id && document.getElementById("bitClientes") && (!document.activeElement || document.activeElement.id !== "bitBuscar")) renderCoachBitacora(document.getElementById("coachMain"));
    return;
  }
  if(id && (!uid || uid === id)){
    const a = (state.athleteList || []).find(x => x.id === id);
    if(a) pintarNotasHistorial(a, tabla === "consejos_historial" ? "consejos" : "internos");
  }
}

/* ====================== Mirador de fortalecimiento: tomar asistencia ======================
   Lista de la clase: quien escaneó el QR ya sale «Asistió»; a los demás se les marca a mano.
   De cada presente solo se abre una bitácora corta: dolor al llegar, comentario de la clase y dolor al irse. */
function veFortalecimiento(){ const a = areaCoach(); return !a || a === "fortalecimiento"; }
async function cargarAsistenciaFort(){
  const horarios = (await cargarHorarios()).filter(h => h.categoria === "fortalecimiento");
  const { data, error } = await sb.from("reservas").select("id, user_id, horario_id, inicio, estado, checkin_at, asistencia_por, calificacion")
    .eq("fecha", todayStr()).in("horario_id", horarios.map(h => h.id)).in("estado", ["confirmada", "asistio", "no_asistio"]).order("inicio");
  if(error) throw error;
  const ids = (data || []).map(r => r.id);
  const { data: bits, error: e2 } = ids.length ? await sb.from("bitacora").select("id, reserva_id").in("reserva_id", ids) : { data: [], error: null };
  if(e2) throw e2;
  const clases = [];
  (data || []).forEach(r => {
    let c = clases.find(x => x.inicio === r.inicio);
    if(!c){ c = { inicio: r.inicio, dur: (horarios.find(h => h.id === r.horario_id) || {}).duracion_min || 60, lista: [] }; clases.push(c); }
    c.lista.push({ ...r, bit: (bits || []).some(b => b.reserva_id === r.id) });
  });
  const nombre = (r)=> ((state.athleteList || []).find(a => a.id === r.user_id) || {}).nombre || "";
  clases.forEach(c => c.lista.sort((x, y) => nombre(x).localeCompare(nombre(y), "es")));
  return clases;
}
async function verAsistenciaFort(dlg, silencioso){
  if(miradorUI.vista !== "asis") guardarBorradores(dlg);
  miradorUI.vista = "asis";
  dlg.querySelector(".mir-track").hidden = true;
  dlg.querySelector(".mir-puntos").hidden = true;
  dlg.querySelector(".mir-nav").hidden = true;
  const caja = dlg.querySelector(".mir-hora");
  caja.hidden = false;
  pintarHorasMirador(dlg);
  if(!silencioso || !miradorUI.asis){
    dlg.querySelector("#mirTitulo").textContent = "Asistencia · Performance";
    if(!miradorUI.asis) caja.innerHTML = `<div class="skel skel-block"></div>`;
  }
  let clases;
  try{ clases = await cargarAsistenciaFort(); }
  catch(err){ caja.innerHTML = `<div class="error" role="alert">${esc(errorES(err))}</div>`; return; }
  if(miradorUI.vista !== "asis") return;
  miradorUI.asis = clases;
  if(!clases.length){
    dlg.querySelector("#mirTitulo").textContent = "Asistencia · Performance";
    caja.innerHTML = `<div class="mir-vacio"><p class="empty-title">Nadie reservó hoy</p><p class="muted">Cuando alguien reserve una clase de Performance de hoy, aparecerá aquí.</p></div>`;
    return;
  }
  /* Por defecto, la clase en curso; si no, la más cercana a esta hora */
  const ahora = Date.now();
  let c = clases.find(x => x.inicio === miradorUI.asisClase);
  if(!c){
    c = clases.find(x => ahora >= new Date(x.inicio).getTime() - 25 * 60000 && ahora <= new Date(x.inicio).getTime() + x.dur * 60000)
      || clases.slice().sort((x, y) => Math.abs(new Date(x.inicio) - ahora) - Math.abs(new Date(y.inicio) - ahora))[0];
    miradorUI.asisClase = c.inicio;
  }
  const vino = c.lista.filter(r => r.estado === "asistio").length;
  dlg.querySelector("#mirTitulo").textContent = `Asistencia · ${horaDe(c.inicio)}`;
  caja.innerHTML = `
    <div class="asis-clases" role="group" aria-label="Clase de Performance">${clases.map(x =>
      `<button type="button" class="num" data-asis-clase="${esc(x.inicio)}" aria-pressed="${x === c}">${esc(horaDe(x.inicio))} <span class="muted">${x.lista.filter(r => r.estado === "asistio").length}/${x.lista.length}</span></button>`).join("")}</div>
    <p class="mir-hora-res muted">${vino} de ${plural(c.lista.length, "reservado", "reservados")} ${vino === 1 ? "asistió" : "asistieron"}.</p>
    <ul class="asis-lista">${c.lista.map(filaAsistenciaHTML).join("")}</ul>
    <p class="asis-msg" aria-live="polite"></p>`;
}
function filaAsistenciaHTML(r){
  const a = (state.athleteList || []).find(x => x.id === r.user_id) || {};
  const escaneo = r.estado === "asistio" && (!r.asistencia_por || r.asistencia_por === r.user_id || r.asistencia_por === a.tutor_id);
  const estado = r.estado === "asistio"
    ? `<span class="asis-estado ok">✓ Asistió</span><span class="muted">${escaneo ? "escaneó el QR" + (r.checkin_at ? " · " + esc(horaDe(r.checkin_at)) : "") : "marcado a mano"}</span>${r.calificacion ? `<span class="asis-nota" title="Cómo calificó la clase">★ ${r.calificacion}/5</span>` : ""}`
    : r.estado === "no_asistio" ? `<span class="asis-estado no">No vino</span>` : `<span class="asis-estado">Sin marcar</span>`;
  const acc = r.estado === "asistio"
    ? `${r.bit ? `<span class="asis-bit-ok">✓ Bitácora</span><a class="btn-link" href="#/bitacora/${encodeURIComponent(r.user_id)}" data-ir-bitacora>Ver</a>` : `<button type="button" class="btn-outline sm" data-asis-bit="${esc(r.id)}">Bitácora</button>`}
       ${escaneo || r.bit ? "" : `<button type="button" class="btn-link" data-asis-marca="no" data-reserva="${esc(r.id)}">No vino</button>`}`
    : `<button type="button" class="btn-primary sm" data-asis-marca="si" data-reserva="${esc(r.id)}">Asistió</button>
       ${r.estado === "no_asistio" ? "" : `<button type="button" class="btn-outline sm" data-asis-marca="no" data-reserva="${esc(r.id)}">No vino</button>`}`;
  return `<li class="asis-fila ${r.estado === "asistio" ? "ok" : r.estado === "no_asistio" ? "no" : ""}">
    <span class="avatar" aria-hidden="true">${esc(initials(a.nombre || ""))}</span>
    <div class="asis-quien"><strong>${esc(a.nombre || "Alumno")}</strong><div class="asis-linea">${estado}</div></div>
    <div class="asis-acc">${acc}</div>
  </li>`;
}
async function marcarAsistenciaFort(dlg, btn){
  const msg = dlg.querySelector(".asis-msg");
  btn.disabled = true;
  const { error } = await sb.rpc("marcar_asistencia", { p_reserva: btn.dataset.reserva, p_asistio: btn.dataset.asisMarca === "si" });
  if(error){ btn.disabled = false; if(msg) msg.textContent = errorES(error); return; }
  await verAsistenciaFort(dlg, true);
}
/* Bitácora corta de fortalecimiento (encima del Mirador) */
function camposFortHTML(pre){
  return `<div class="bit-campos" data-pre="${pre}" data-zn="1">
    <fieldset class="bit-zonas" data-lista="llegada"><legend>¿Llegó con dolor?</legend>
      ${rangosLeyendaHTML()}
      <div class="zonas-lista">${zonaLlegadaHTML(pre, 0, {})}</div>
      <div class="zona-botones"><button type="button" class="btn-outline sm" data-zona-cuerpo>Marcar en el cuerpo</button>
      <button type="button" class="btn-outline sm zona-add" data-zona-add>+ Agregar zona</button></div></fieldset>
    <div class="bit-campo"><label for="${pre}que_ocurrio">Comentario de la clase</label>
      <textarea id="${pre}que_ocurrio" data-campo="que_ocurrio" rows="3"></textarea></div>
    <fieldset class="bit-zonas" data-lista="salida"><legend>¿Con cuánto dolor se va?</legend>
      <div class="zonas-lista">${zonaSalidaHTML(pre, 0, {})}</div></fieldset>
  </div>`;
}
function abrirBitacoraFort(mir, reservaId){
  const r = (miradorUI.asis || []).flatMap(c => c.lista).find(x => x.id === reservaId) || (miradorUI.horas || []).find(x => x.id === reservaId);
  if(!r) return;
  const a = (state.athleteList || []).find(x => x.id === r.user_id) || {};
  const pre = "fb_";
  const dlg = document.createElement("dialog");
  dlg.className = "modal-pago asis-bit";
  dlg.dataset.atleta = r.user_id;
  dlg.setAttribute("aria-labelledby", "asisBitT");
  dlg.innerHTML = `
    <div class="asis-bit-top"><div><p class="eyebrow">Performance · ${esc(horaDe(r.inicio))}</p><h2 id="asisBitT">${esc(a.nombre || "Alumno")}</h2></div>
      <button type="button" class="icon-btn" data-asis-cerrar aria-label="Cerrar sin guardar">✕</button></div>
    <div class="asis-bit-cuerpo">
      ${malditaChipHTML(r.user_id)}
      ${tieneLesion(a.lesiones) ? `<p class="mir-lesion"><strong>Lesión:</strong> ${esc(a.lesiones)}</p>` : ""}
      ${camposFortHTML(pre)}
    </div>
    <div class="asis-bit-pie"><span class="mir-msg" aria-live="polite"></span><button type="button" class="btn-primary" data-asis-guardar>Guardar</button></div>`;
  document.body.appendChild(dlg);
  enlazarCampos(dlg);
  const cerrar = ()=>{ if(dlg.open) dlg.close(); dlg.remove(); };
  dlg.addEventListener("cancel", (e)=>{ e.preventDefault(); cerrar(); });
  dlg.querySelector("[data-asis-cerrar]").onclick = cerrar;
  const btn = dlg.querySelector("[data-asis-guardar]"), msg = dlg.querySelector(".mir-msg");
  btn.onclick = ()=> withBusy(btn, "Guardando…", async ()=>{
    const d = leerCampos(dlg, pre);
    const { error } = await guardarBitacoraSegura((x)=> sb.from("bitacora").insert({ atleta_id: r.user_id, reserva_id: r.id, zonas: x.zonas, dolor_inicio: x.dolor_inicio, dolor_salida: x.dolor_salida, que_ocurrio: x.que_ocurrio }), d);
    if(error && !/23505|duplicate|unique/i.test((error.code || "") + " " + (error.message || ""))){ msg.textContent = errorES(error); return; }
    cerrar();
    if(mir.isConnected && mir.open){ if(miradorUI.vista === "asis") verAsistenciaFort(mir, true); else if(miradorUI.vista !== "pend") verHoraMirador(mir, miradorUI.vista); }
  });
  try{ dlg.showModal(); } catch { dlg.setAttribute("open", ""); }
}

/* ====================== Ingreso sin reserva (fortalecimiento) ======================
   Alguien escaneó el QR sin estar apuntado a la clase en curso: a los coaches en turno les sale una ventana para aceptarlo o no.
   Si lo acepta uno, a los demás se les cierra sola. */
const ingresoUI = { abiertos: {}, timer: null };
function revisarIngresos(avisado){
  clearTimeout(ingresoUI.timer);
  ingresoUI.timer = setTimeout(async ()=>{
    /* En turno siempre; fuera de turno solo si la base le avisó (pasa cuando no hay nadie en turno) */
    if(!esEquipo() || !veFortalecimiento() || !(miradorUI.turno || avisado)) return;
    const desde = new Date(Date.now() - 30 * 60000).toISOString();
    const { data, error } = await sb.from("solicitudes_ingreso").select("id, user_id, inicio, estado, created_at").gte("created_at", desde).order("created_at");
    if(error){ console.error(error); return; }
    const pend = (data || []).filter(s => s.estado === "pendiente");
    /* Las que ya resolvió otro coach se cierran */
    Object.keys(ingresoUI.abiertos).forEach(id => { if(!pend.some(s => s.id === id)){ const d = ingresoUI.abiertos[id]; delete ingresoUI.abiertos[id]; if(d.open) d.close(); d.remove(); } });
    pend.forEach(s => { if(!ingresoUI.abiertos[s.id]) abrirIngreso(s); });
  }, 250);
}
function abrirIngreso(s){
  const a = (state.athleteList || []).find(x => x.id === s.user_id) || {};
  const dlg = document.createElement("dialog");
  dlg.className = "modal-pago ingreso-dlg";
  dlg.setAttribute("aria-labelledby", "ing_" + s.id);
  dlg.innerHTML = `
    <p class="eyebrow">Performance · clase de las ${esc(horaDe(s.inicio))}</p>
    <span class="avatar ingreso-av" aria-hidden="true">${esc(initials(a.nombre || ""))}</span>
    <h2 id="ing_${esc(s.id)}">${esc(a.nombre || "Un alumno")} quiere entrar</h2>
    <p>Escaneó el QR a las ${esc(horaDe(s.created_at))}, pero <strong>no está apuntado</strong> a esta clase.</p>
    ${a.horario_especial ? `<p><span class="flag especial">Horario especial</span></p>` : ""}
    <p class="ingreso-msg" aria-live="polite"></p>
    <div class="sheet-actions"><button type="button" class="btn-outline" data-ing="no">No aceptar</button><button type="button" class="btn-primary" data-ing="si">Aceptar ingreso</button></div>
    <button type="button" class="btn-link" data-ing="luego">Que decida otro coach</button>`;
  document.body.appendChild(dlg);
  ingresoUI.abiertos[s.id] = dlg;
  const quitar = ()=>{ delete ingresoUI.abiertos[s.id]; if(dlg.open) dlg.close(); dlg.remove(); };
  dlg.addEventListener("cancel", (e)=> e.preventDefault());
  dlg.querySelector('[data-ing="luego"]').onclick = ()=>{ if(dlg.open) dlg.close(); dlg.remove(); };   // se queda anotada para no volver a abrirse aquí
  dlg.querySelectorAll('[data-ing="si"], [data-ing="no"]').forEach(b => { b.onclick = ()=> withBusy(b, "…", async ()=>{
    const { data, error } = await sb.rpc("resolver_ingreso", { p_id: s.id, p_aceptar: b.dataset.ing === "si" });
    if(error){ dlg.querySelector(".ingreso-msg").textContent = errorES(error); return; }
    const r = typeof data === "string" ? JSON.parse(data) : (data || {});
    if(r.ya){ dlg.querySelector(".ingreso-msg").textContent = r.estado === "aceptada" ? "Otro coach ya lo aceptó." : "Otro coach ya respondió."; setTimeout(quitar, 1400); return; }
    quitar();
    const mir = document.getElementById("modalMirador");
    if(mir && mir.open && miradorUI.vista === "asis") verAsistenciaFort(mir, true);
  }); });
  try{ dlg.showModal(); } catch { dlg.setAttribute("open", ""); }
  try{ if(navigator.vibrate) navigator.vibrate(120); } catch { /* sin vibración */ }
}
