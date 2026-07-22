// Utilidades compartidas por todas las páginas del sistema

// Escapa texto antes de insertarlo en innerHTML. Todo campo de texto libre
// (nombre, dirección, email, notas...) viene de datos que un usuario pudo
// escribir, así que sin esto un valor como "<img src=x onerror=...>"
// guardado en un registro se ejecutaría como HTML/JS para cualquiera que
// abra esa tabla (XSS almacenado).
function escapeHtml(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function csrfToken() {
  const meta = document.querySelector('meta[name="csrf-token"]');
  return meta ? meta.content : "";
}

async function apiRequest(url, options = {}) {
  const opts = {
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
    ...options,
  };
  if (opts.body && typeof opts.body !== "string") {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    throw new Error((data && data.error) || `Error ${res.status}`);
  }
  return data;
}

function mostrarToast(mensaje, tipo = "exito") {
  const contenedor = document.getElementById("toast-container") || crearContenedorToast();
  const toast = document.createElement("div");
  const colores = {
    exito: "bg-inka-green",
    error: "bg-inka-red",
  };
  toast.className = `${colores[tipo] || colores.exito} text-white px-4 py-3 rounded-lg shadow-lg mb-2 text-sm font-medium animate-fade-in`;
  toast.textContent = mensaje;
  contenedor.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

function crearContenedorToast() {
  const div = document.createElement("div");
  div.id = "toast-container";
  div.className = "fixed top-4 right-4 z-[100]";
  document.body.appendChild(div);
  return div;
}

function formatearMoneda(valor) {
  return "S/ " + Number(valor || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatearFecha(fechaISO) {
  if (!fechaISO) return "-";
  const f = new Date(fechaISO);
  return f.toLocaleDateString("es-PE", { year: "numeric", month: "short", day: "numeric" });
}

function badgeVencimiento(dias) {
  if (dias < 0) return `<span class="badge badge-red">Vencido</span>`;
  if (dias <= 30) return `<span class="badge badge-yellow">Vence en ${dias} días</span>`;
  return `<span class="badge badge-green">Vigente</span>`;
}

// Fila de "cargando" / "error" para <tbody> de tablas
function filaCargando(colspan) {
  return `<tr><td colspan="${colspan}" class="text-center text-gray-400 py-10">
    <i class="fa-solid fa-circle-notch fa-spin mr-2"></i>Cargando...
  </td></tr>`;
}

function filaError(colspan, mensaje = "No se pudo cargar la información. Intenta de nuevo.") {
  return `<tr><td colspan="${colspan}" class="text-center text-inka-red py-10">
    <i class="fa-solid fa-triangle-exclamation mr-2"></i>${mensaje}
  </td></tr>`;
}

// Bloque de "cargando" / "error" para contenedores que no son tablas (tarjetas, listas)
function bloqueCargando() {
  return `<div class="text-center text-gray-400 text-sm py-6">
    <i class="fa-solid fa-circle-notch fa-spin mr-2"></i>Cargando...
  </div>`;
}

function bloqueError(mensaje = "No se pudo cargar la información. Intenta de nuevo.") {
  return `<div class="text-center text-inka-red text-sm py-6">
    <i class="fa-solid fa-triangle-exclamation mr-2"></i>${mensaje}
  </div>`;
}

// Paginación client-side reutilizable para tablas.
function paginar(array, pagina, porPagina) {
  const inicio = (pagina - 1) * porPagina;
  return array.slice(inicio, inicio + porPagina);
}

// Pinta los controles "anterior / siguiente" dentro de #contenedorId.
// callback recibe el número de página al que el usuario quiere ir.
function renderPaginacion(contenedorId, totalItems, paginaActual, porPagina, callback) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;
  const totalPaginas = Math.max(1, Math.ceil(totalItems / porPagina));

  if (totalPaginas <= 1) { contenedor.innerHTML = ""; return; }

  contenedor.innerHTML = `
    <div class="flex items-center justify-between mt-4 text-sm text-gray-500">
      <span>Página ${paginaActual} de ${totalPaginas} · ${totalItems} registro(s)</span>
      <div class="flex gap-1">
        <button data-pagina="${paginaActual - 1}" ${paginaActual === 1 ? "disabled" : ""} class="btn-paginacion px-3 py-1 border border-gray-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50">
          <i class="fa-solid fa-chevron-left"></i>
        </button>
        <button data-pagina="${paginaActual + 1}" ${paginaActual === totalPaginas ? "disabled" : ""} class="btn-paginacion px-3 py-1 border border-gray-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50">
          <i class="fa-solid fa-chevron-right"></i>
        </button>
      </div>
    </div>`;

  contenedor.querySelectorAll(".btn-paginacion").forEach(btn => {
    btn.addEventListener("click", () => callback(Number(btn.dataset.pagina)));
  });
}

// Modal de confirmación reutilizable, reemplaza a confirm() del navegador.
// Uso: if (!(await confirmarAccion("¿Eliminar este registro?"))) return;
function confirmarAccion(mensaje) {
  const modal = document.getElementById("modal-confirmacion");
  const btnAceptar = document.getElementById("confirmacionAceptar");
  const btnCancelar = document.getElementById("confirmacionCancelar");

  document.getElementById("confirmacionMensaje").innerText = mensaje;
  modal.classList.remove("hidden");

  return new Promise((resolve) => {
    const limpiar = () => {
      modal.classList.add("hidden");
      btnAceptar.removeEventListener("click", onAceptar);
      btnCancelar.removeEventListener("click", onCancelar);
    };
    const onAceptar = () => { limpiar(); resolve(true); };
    const onCancelar = () => { limpiar(); resolve(false); };
    btnAceptar.addEventListener("click", onAceptar);
    btnCancelar.addEventListener("click", onCancelar);
  });
}

// ------------------------------------------------------------------
// Sonido + campanita de notificaciones.
// Se guardan por rol (Administrador / Cajero) en localStorage, así el
// panel de un rol nunca mezcla las notificaciones del otro.
// ------------------------------------------------------------------
const SONIDO_NOTIFICACION = new Audio("/static/audio/notification-sound.mp3");

function reproducirSonidoNotificacion() {
  SONIDO_NOTIFICACION.currentTime = 0;
  SONIDO_NOTIFICACION.play().catch(() => {});
}

function _claveNotificaciones() {
  const rol = document.body.dataset.usuarioRol || "invitado";
  return `inkafarma_notificaciones_${rol}`;
}

function _leerNotificaciones() {
  try {
    return JSON.parse(localStorage.getItem(_claveNotificaciones())) || [];
  } catch (e) {
    return [];
  }
}

function _guardarNotificaciones(lista) {
  localStorage.setItem(_claveNotificaciones(), JSON.stringify(lista.slice(0, 30)));
}

function renderNotificaciones() {
  const badge = document.getElementById("badgeNotificaciones");
  const contenedor = document.getElementById("listaNotificaciones");
  if (!badge || !contenedor) return;

  const lista = _leerNotificaciones();
  const noLeidas = lista.filter(n => !n.leida).length;
  badge.classList.toggle("hidden", noLeidas === 0);
  badge.innerText = noLeidas > 9 ? "9+" : noLeidas;

  contenedor.innerHTML = lista.length
    ? lista.map(n => `
        <div class="px-4 py-3 text-sm ${n.leida ? "" : "notif-no-leida"}">
          <p class="text-gray-700"><i class="fa-solid ${n.tipo === "error" ? "fa-circle-exclamation text-inka-red" : "fa-circle-check text-inka-green"} mr-1.5"></i>${n.mensaje}</p>
          <p class="text-[11px] text-gray-400 mt-0.5 ml-5">${n.fecha}</p>
        </div>`).join("")
    : `<div class="px-4 py-8 text-center text-gray-400 text-sm">Sin notificaciones</div>`;
}

// Muestra el toast de siempre, además reproduce el sonido y registra la
// notificación en la campanita. Úsalo en vez de mostrarToast() para
// acciones de crear/editar/eliminar/activar (no para errores de carga).
function notificarAccion(mensaje, tipo = "exito") {
  mostrarToast(mensaje, tipo);
  reproducirSonidoNotificacion();

  const lista = _leerNotificaciones();
  lista.unshift({
    mensaje,
    tipo,
    fecha: new Date().toLocaleString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    leida: false,
  });
  _guardarNotificaciones(lista);
  renderNotificaciones();
}

function limpiarNotificaciones() {
  _guardarNotificaciones([]);
  renderNotificaciones();
}

function marcarNotificacionesLeidas() {
  const lista = _leerNotificaciones().map(n => ({ ...n, leida: true }));
  _guardarNotificaciones(lista);
  renderNotificaciones();
}

document.addEventListener("DOMContentLoaded", () => {
  renderNotificaciones();

  const btnCampana = document.getElementById("btnCampana");
  const panel = document.getElementById("panelNotificaciones");
  const btnLimpiar = document.getElementById("btnLimpiarNotificaciones");
  if (!btnCampana || !panel) return;

  btnCampana.addEventListener("click", (e) => {
    e.stopPropagation();
    panel.classList.toggle("hidden");
    if (!panel.classList.contains("hidden")) marcarNotificacionesLeidas();
  });
  document.addEventListener("click", (e) => {
    if (!panel.contains(e.target) && e.target !== btnCampana) panel.classList.add("hidden");
  });
  if (btnLimpiar) {
    btnLimpiar.addEventListener("click", (e) => {
      e.stopPropagation();
      limpiarNotificaciones();
    });
  }
});
