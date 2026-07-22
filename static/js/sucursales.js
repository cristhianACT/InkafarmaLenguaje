// Lógica exclusiva de la página: admin/sucursales.html

let sucursales = [];
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  document.getElementById("tbody").innerHTML = filaCargando(5);
  try {
    sucursales = await apiRequest("/api/sucursales");
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(5);
    mostrarToast(e.message, "error");
    return;
  }
  renderTabla();
}

function renderTabla() {
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const filtrados = sucursales.filter(s =>
    s.nombre.toLowerCase().includes(filtro) || (s.direccion || "").toLowerCase().includes(filtro)
  );

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(s => `
    <tr>
      <td class="font-medium text-gray-700"><i class="fa-solid fa-shop text-inka-green mr-1"></i>${escapeHtml(s.nombre)}</td>
      <td>${escapeHtml(s.direccion) || '-'}</td>
      <td>${escapeHtml(s.telefono) || '-'}</td>
      <td>${s.activo ? '<span class="badge badge-green">Activa</span>' : '<span class="badge badge-gray">Inactiva</span>'}</td>
      <td class="whitespace-nowrap">
        <button data-id="${s.id}" class="btn-editar text-inka-green mr-2"><i class="fa-solid fa-pen"></i></button>
        <button data-id="${s.id}" class="btn-eliminar text-inka-red"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>`).join("") || `<tr><td colspan="5" class="text-center text-gray-400 py-6">Sin sucursales registradas</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

// ------------------------------------------------------------------
// Mapa (Leaflet): buscar locales de Inkafarma cercanos por ciudad/zona
// (vía Nominatim/OpenStreetMap) y elegir uno con un clic para fijar la
// ubicación (lat/lng) de la sucursal.
// ------------------------------------------------------------------
const LIMA_CENTRO = [-12.0464, -77.0428];
let mapaSucursal = null;
let marcadoresBusqueda = [];
let marcadorSeleccionado = null;

function inicializarMapa() {
  if (mapaSucursal) return;
  mapaSucursal = L.map("mapaSucursal").setView(LIMA_CENTRO, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(mapaSucursal);
  // Fuera de Lima, OpenStreetMap casi no tiene locales de Inkafarma
  // etiquetados por nombre (la cobertura de negocios es mucho más pobre
  // en provincias), así que la búsqueda por nombre puede no encontrar
  // nada aunque el local exista. Por eso siempre se puede hacer clic
  // directo en el mapa para ubicar manualmente cualquier sucursal, en
  // cualquier ciudad del país.
  mapaSucursal.on("click", alHacerClicEnMapa);
}

// Pin con el logo de Inkafarma en vez del marcador azul por defecto de
// Leaflet: verde para resultados de búsqueda, rojo para la ubicación ya
// elegida (para distinguirlos de un vistazo).
function iconoInkafarma(seleccionado = false) {
  return L.divIcon({
    className: "",
    html: `<div class="marcador-inkafarma${seleccionado ? " marcador-seleccionado" : ""}"><i class="fa-solid fa-shop"></i></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

function limpiarMarcadoresBusqueda() {
  marcadoresBusqueda.forEach(m => mapaSucursal.removeLayer(m));
  marcadoresBusqueda = [];
}

// El display_name de Nominatim para un POI viene como
// "Inkafarma, Av. X 123, Distrito, Provincia, ...". Como el nombre del
// local ya se guarda aparte (campo Nombre), acá se quita ese primer
// segmento redundante para que la Dirección quede limpia.
function limpiarDireccion(displayName) {
  const partes = displayName.split(",").map(p => p.trim());
  if (partes.length > 1 && partes[0].toLowerCase().includes("inkafarma")) {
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

async function buscarEnNominatim(query) {
  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=15&countrycodes=pe&q=${encodeURIComponent(query)}`
    );
    return await resp.json();
  } catch (e) {
    return [];
  }
}

function agregarMarcadorBusqueda(r) {
  const lat = parseFloat(r.lat), lon = parseFloat(r.lon);
  const nombreCorto = r.display_name.split(",")[0];

  const contenido = document.createElement("div");
  contenido.className = "text-xs";
  const titulo = document.createElement("b");
  titulo.textContent = nombreCorto;
  const direccion = document.createElement("p");
  direccion.className = "text-gray-500 my-1";
  direccion.textContent = r.display_name;
  const boton = document.createElement("button");
  boton.type = "button";
  boton.textContent = "Usar esta ubicación";
  boton.className = "btn-inka px-2 py-1 text-xs";
  boton.onclick = () => elegirUbicacion(lat, lon, r.display_name);
  contenido.append(titulo, direccion, boton);

  const marcador = L.marker([lat, lon], { icon: iconoInkafarma() }).addTo(mapaSucursal).bindPopup(contenido);
  marcadoresBusqueda.push(marcador);
}

async function buscarInkafarmaEnMapa() {
  inicializarMapa();
  const texto = document.getElementById("f_buscar_mapa").value.trim();
  if (!texto) {
    mostrarToast("Escribe una ciudad o zona para buscar", "error");
    return;
  }

  limpiarMarcadoresBusqueda();
  const encontrados = await buscarEnNominatim(`Inkafarma ${texto}`);
  if (encontrados.length) {
    encontrados.forEach(agregarMarcadorBusqueda);
    mapaSucursal.fitBounds(marcadoresBusqueda.map(m => m.getLatLng()), { padding: [30, 30] });
    return;
  }

  // Sin resultados por nombre: pasa mucho en provincias, donde
  // OpenStreetMap casi no tiene locales de Inkafarma etiquetados. Como
  // alternativa, se centra el mapa en la zona buscada (la ciudad,
  // distrito o referencia) para que el administrador ubique el local
  // manualmente con un clic (funciona en cualquier parte del país).
  const zona = await buscarEnNominatim(texto);
  if (zona.length) {
    mapaSucursal.setView([parseFloat(zona[0].lat), parseFloat(zona[0].lon)], 16);
    mostrarToast(
      "No se encontró un Inkafarma con ese nombre en OpenStreetMap para esta zona. Acércate en el mapa y haz clic exactamente sobre el local para ubicarlo manualmente.",
      "error"
    );
  } else {
    mostrarToast("No se encontró esa ubicación. Intenta con otra ciudad o distrito.", "error");
  }
}

function elegirUbicacion(lat, lon, direccion) {
  fijarUbicacionSeleccionada(lat, lon, limpiarDireccion(direccion));
  mostrarToast("Ubicación asignada a la sucursal", "exito");
}

// Ubicación manual: al hacer clic en cualquier punto del mapa (dentro o
// fuera de Lima) se fija el pin ahí mismo y se intenta autocompletar la
// dirección por geocodificación inversa. Es el camino que sí garantiza
// cobertura a nivel nacional, sin depender de que el local ya esté
// etiquetado como "Inkafarma" en OpenStreetMap.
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
    mostrarToast("Ubicación asignada a la sucursal", "exito");
  } catch (err) {
    mostrarToast("Ubicación asignada (no se pudo autocompletar la dirección, escríbela manualmente)", "exito");
  }
}

function fijarUbicacionSeleccionada(lat, lon, direccion) {
  document.getElementById("f_latitud").value = lat;
  document.getElementById("f_longitud").value = lon;
  // Siempre se sincroniza con el pin elegido (tanto al crear como al
  // editar): si no se actualizara acá, al editar una sucursal que ya
  // tenía dirección, el campo se quedaría con el texto viejo aunque el
  // pin ya apunte a otro lugar.
  if (direccion) document.getElementById("f_direccion").value = direccion;
  if (marcadorSeleccionado) mapaSucursal.removeLayer(marcadorSeleccionado);
  marcadorSeleccionado = L.marker([lat, lon], { icon: iconoInkafarma(true) }).addTo(mapaSucursal).bindPopup("Ubicación seleccionada").openPopup();
  mapaSucursal.setView([lat, lon], 16);
  actualizarBadgeUbicacion(true);
}

function abrirModal(s = null) {
  document.getElementById("form").reset();
  document.getElementById("modalTitulo").innerText = s ? "Editar sucursal" : "Nueva sucursal";
  document.getElementById("f_id").value = s ? s.id : "";
  document.getElementById("f_nombre").value = s ? s.nombre : "";
  document.getElementById("f_direccion").value = s ? (s.direccion || "") : "";
  document.getElementById("f_telefono").value = s ? (s.telefono || "") : "";
  document.getElementById("f_buscar_mapa").value = "";
  document.getElementById("f_latitud").value = s && s.latitud != null ? s.latitud : "";
  document.getElementById("f_longitud").value = s && s.longitud != null ? s.longitud : "";
  actualizarBadgeUbicacion(!!(s && s.latitud != null && s.longitud != null));
  document.getElementById("modal").classList.remove("hidden");

  requestAnimationFrame(() => {
    inicializarMapa();
    mapaSucursal.invalidateSize();
    limpiarMarcadoresBusqueda();
    if (marcadorSeleccionado) { mapaSucursal.removeLayer(marcadorSeleccionado); marcadorSeleccionado = null; }
    if (s && s.latitud != null && s.longitud != null) {
      marcadorSeleccionado = L.marker([s.latitud, s.longitud], { icon: iconoInkafarma(true) }).addTo(mapaSucursal).bindPopup(s.nombre);
      mapaSucursal.setView([s.latitud, s.longitud], 16);
    } else {
      mapaSucursal.setView(LIMA_CENTRO, 12);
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
    direccion: document.getElementById("f_direccion").value,
    telefono: document.getElementById("f_telefono").value,
    latitud: lat ? parseFloat(lat) : null,
    longitud: lon ? parseFloat(lon) : null,
  };
  try {
    if (id) await apiRequest(`/api/sucursales/${id}`, { method: "PUT", body: payload });
    else await apiRequest("/api/sucursales", { method: "POST", body: payload });
    notificarAccion("Sucursal guardada correctamente");
    cerrarModal(); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

async function eliminar(id) {
  if (!(await confirmarAccion("¿Desactivar esta sucursal?"))) return;
  try {
    await apiRequest(`/api/sucursales/${id}`, { method: "DELETE" });
    notificarAccion("Sucursal desactivada");
    cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

document.getElementById("tbody").addEventListener("click", (e) => {
  const btnEditar = e.target.closest(".btn-editar");
  if (btnEditar) return abrirModal(sucursales.find(s => s.id === Number(btnEditar.dataset.id)));
  const btnEliminar = e.target.closest(".btn-eliminar");
  if (btnEliminar) eliminar(Number(btnEliminar.dataset.id));
});

document.getElementById("f_buscar_mapa").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); buscarInkafarmaEnMapa(); }
});

cargar();