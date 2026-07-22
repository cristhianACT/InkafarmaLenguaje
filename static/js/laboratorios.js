// Lógica exclusiva de la página: laboratorios.html

let laboratorios = [];
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  document.getElementById("tbody").innerHTML = filaCargando(7);
  try {
    laboratorios = await apiRequest("/api/laboratorios");
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(7);
    mostrarToast(e.message, "error");
    return;
  }
  renderTabla();
}

function renderTabla() {
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const filtrados = laboratorios.filter(l =>
    l.nombre.toLowerCase().includes(filtro) ||
    (l.ruc || "").toLowerCase().includes(filtro) ||
    (l.email || "").toLowerCase().includes(filtro)
  );

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(l => `
    <tr>
      <td class="font-medium text-gray-700"><i class="fa-solid fa-industry"></i>${escapeHtml(l.nombre)}</td>
      <td>${escapeHtml(l.ruc) || '-'}</td><td>${escapeHtml(l.telefono) || '-'}</td><td>${escapeHtml(l.email) || '-'}</td><td>${escapeHtml(l.direccion) || '-'}</td>
      <td>${l.activo ? '<span class="badge badge-green">Activo</span>' : '<span class="badge badge-gray">Inactivo</span>'}</td>
      <td class="whitespace-nowrap">
        <button data-id="${l.id}" class="btn-editar text-inka-green mr-2"><i class="fa-solid fa-pen"></i></button>
        <button data-id="${l.id}" class="btn-eliminar text-inka-red"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>`).join("") || `<tr><td colspan="7" class="text-center text-gray-400 py-6">Sin laboratorios</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

// ------------------------------------------------------------------
// Mapa (Leaflet): un clic sobre el mapa fija la ubicación (lat/lng) del
// laboratorio y autocompleta la dirección por geocodificación inversa
// (Nominatim/OpenStreetMap). Más simple que el de Sucursales: acá no
// hace falta buscar por nombre, solo marcar el punto en el mapa.
// ------------------------------------------------------------------
const LIMA_CENTRO = [-12.0464, -77.0428];
let mapaLaboratorio = null;
let marcadorSeleccionado = null;

function inicializarMapa() {
  if (mapaLaboratorio) return;
  mapaLaboratorio = L.map("mapaLaboratorio").setView(LIMA_CENTRO, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(mapaLaboratorio);
  mapaLaboratorio.on("click", alHacerClicEnMapa);
}

function iconoLaboratorio() {
  return L.divIcon({
    className: "",
    html: '<div class="marcador-laboratorio"><i class="fa-solid fa-industry"></i></div>',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

// El display_name de Nominatim para un POI viene como
// "Nombre, Av. X 123, Distrito, Provincia, ...". Si el primer segmento
// coincide con el nombre del laboratorio ya escrito en el formulario, se
// quita para que la Dirección no quede duplicada.
function limpiarDireccion(displayName) {
  const nombre = (document.getElementById("f_nombre").value || "").trim().toLowerCase();
  const partes = displayName.split(",").map(p => p.trim());
  if (nombre && partes.length > 1 && partes[0].toLowerCase().includes(nombre)) {
    return partes.slice(1).join(", ");
  }
  return displayName;
}

function actualizarBadgeUbicacion(tieneUbicacion) {
  const badge = document.getElementById("badgeUbicacion");
  if (tieneUbicacion) {
    badge.className = "badge badge-green";
    badge.innerHTML = '<i class="fa-solid fa-circle-check mr-1"></i>Ubicado';
  } else {
    badge.className = "badge badge-gray";
    badge.innerHTML = '<i class="fa-solid fa-circle-question mr-1"></i>Sin ubicar';
  }
}

async function alHacerClicEnMapa(e) {
  const { lat, lng } = e.latlng;
  fijarUbicacionSeleccionada(lat, lng, null);

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`
    );
    const resultado = await resp.json();
    if (resultado && resultado.display_name) {
      document.getElementById("f_direccion").value = limpiarDireccion(resultado.display_name);
    }
    mostrarToast("Ubicación asignada al laboratorio", "exito");
  } catch (err) {
    mostrarToast("Ubicación asignada (no se pudo autocompletar la dirección, escríbela manualmente)", "exito");
  }
}

function fijarUbicacionSeleccionada(lat, lon) {
  document.getElementById("f_latitud").value = lat;
  document.getElementById("f_longitud").value = lon;
  if (marcadorSeleccionado) mapaLaboratorio.removeLayer(marcadorSeleccionado);
  marcadorSeleccionado = L.marker([lat, lon], { icon: iconoLaboratorio() }).addTo(mapaLaboratorio).bindPopup("Ubicación seleccionada").openPopup();
  mapaLaboratorio.setView([lat, lon], 16);
  actualizarBadgeUbicacion(true);
}

function abrirModal(l = null) {
  document.getElementById("form").reset();
  document.getElementById("modalTitulo").innerText = l ? "Editar laboratorio" : "Nuevo laboratorio";
  document.getElementById("f_id").value = l ? l.id : "";
  document.getElementById("f_nombre").value = l ? l.nombre : "";
  document.getElementById("f_ruc").value = l ? (l.ruc || "") : "";
  document.getElementById("f_telefono").value = l ? (l.telefono || "") : "";
  document.getElementById("f_email").value = l ? (l.email || "") : "";
  document.getElementById("f_direccion").value = l ? (l.direccion || "") : "";
  document.getElementById("f_latitud").value = l && l.latitud != null ? l.latitud : "";
  document.getElementById("f_longitud").value = l && l.longitud != null ? l.longitud : "";
  actualizarBadgeUbicacion(!!(l && l.latitud != null && l.longitud != null));
  document.getElementById("modal").classList.remove("hidden");

  requestAnimationFrame(() => {
    inicializarMapa();
    mapaLaboratorio.invalidateSize();
    if (marcadorSeleccionado) { mapaLaboratorio.removeLayer(marcadorSeleccionado); marcadorSeleccionado = null; }
    if (l && l.latitud != null && l.longitud != null) {
      marcadorSeleccionado = L.marker([l.latitud, l.longitud], { icon: iconoLaboratorio() }).addTo(mapaLaboratorio).bindPopup(l.nombre);
      mapaLaboratorio.setView([l.latitud, l.longitud], 16);
    } else {
      mapaLaboratorio.setView(LIMA_CENTRO, 12);
    }
  });
}
function cerrarModal() { document.getElementById("modal").classList.add("hidden"); }

async function guardar(e) {
  e.preventDefault();
  const id = document.getElementById("f_id").value;
  const lat = document.getElementById("f_latitud").value;
  const lon = document.getElementById("f_longitud").value;
  const payload = {
    nombre: document.getElementById("f_nombre").value,
    ruc: document.getElementById("f_ruc").value,
    telefono: document.getElementById("f_telefono").value,
    email: document.getElementById("f_email").value,
    direccion: document.getElementById("f_direccion").value,
    latitud: lat ? parseFloat(lat) : null,
    longitud: lon ? parseFloat(lon) : null,
  };
  try {
    if (id) await apiRequest(`/api/laboratorios/${id}`, { method: "PUT", body: payload });
    else await apiRequest("/api/laboratorios", { method: "POST", body: payload });
    notificarAccion("Laboratorio guardado correctamente");
    cerrarModal(); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

async function eliminar(id) {
  if (!(await confirmarAccion("¿Desactivar este laboratorio?"))) return;
  try {
    await apiRequest(`/api/laboratorios/${id}`, { method: "DELETE" });
    notificarAccion("Laboratorio desactivado"); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

document.getElementById("tbody").addEventListener("click", (e) => {
  const btnEditar = e.target.closest(".btn-editar");
  if (btnEditar) return abrirModal(laboratorios.find(l => l.id === Number(btnEditar.dataset.id)));
  const btnEliminar = e.target.closest(".btn-eliminar");
  if (btnEliminar) eliminar(Number(btnEliminar.dataset.id));
});

cargar();
