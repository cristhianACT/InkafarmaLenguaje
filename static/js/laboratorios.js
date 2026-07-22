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
      <td class="font-medium text-gray-700">${l.nombre}</td>
      <td>${l.ruc || '-'}</td><td>${l.telefono || '-'}</td><td>${l.email || '-'}</td><td>${l.direccion || '-'}</td>
      <td>${l.activo ? '<span class="badge badge-green">Activo</span>' : '<span class="badge badge-gray">Inactivo</span>'}</td>
      <td class="whitespace-nowrap">
        <button data-id="${l.id}" class="btn-editar text-inka-green mr-2"><i class="fa-solid fa-pen"></i></button>
        <button data-id="${l.id}" class="btn-eliminar text-inka-red"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>`).join("") || `<tr><td colspan="7" class="text-center text-gray-400 py-6">Sin laboratorios</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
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
  document.getElementById("modal").classList.remove("hidden");
}
function cerrarModal() { document.getElementById("modal").classList.add("hidden"); }

async function guardar(e) {
  e.preventDefault();
  const id = document.getElementById("f_id").value;
  const payload = {
    nombre: document.getElementById("f_nombre").value,
    ruc: document.getElementById("f_ruc").value,
    telefono: document.getElementById("f_telefono").value,
    email: document.getElementById("f_email").value,
    direccion: document.getElementById("f_direccion").value,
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
