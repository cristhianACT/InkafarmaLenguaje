// Lógica exclusiva de la página: medicamentos.html

let medicamentos = [], laboratorios = [];
const puedeEditar = document.body.dataset.usuarioRol === "Administrador";
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  const colspan = puedeEditar ? 8 : 7;
  document.getElementById("tbody").innerHTML = filaCargando(colspan);
  try {
    [medicamentos, laboratorios] = await Promise.all([
      apiRequest("/api/medicamentos"),
      apiRequest("/api/laboratorios"),
    ]);
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(colspan);
    mostrarToast(e.message, "error");
    return;
  }
  document.getElementById("f_laboratorio").innerHTML = laboratorios.map(l => `<option value="${l.id}">${escapeHtml(l.nombre)}</option>`).join("");
  renderTabla();
}

function renderTabla() {
  const colspan = puedeEditar ? 8 : 7;
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const filtrados = medicamentos.filter(m => m.nombre.toLowerCase().includes(filtro) || m.codigo.toLowerCase().includes(filtro));

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(m => `
    <tr>
      <td class="font-mono text-xs">${escapeHtml(m.codigo)}</td>
      <td class="font-medium text-gray-700">${escapeHtml(m.nombre)} ${m.requiere_receta ? '<span class="badge badge-yellow ml-1">Receta</span>' : ''}</td>
      <td>${escapeHtml(m.laboratorio) || '-'}</td>
      <td>${escapeHtml(m.categoria) || '-'}</td>
      <td>${formatearMoneda(m.precio_venta)}</td>
      <td>${m.stock_total <= m.stock_minimo ? `<span class="badge badge-red">${m.stock_total}</span>` : `<span class="badge badge-green">${m.stock_total}</span>`}</td>
      <td>${m.activo ? '<span class="badge badge-green">Activo</span>' : '<span class="badge badge-gray">Inactivo</span>'}</td>
      ${puedeEditar ? `<td class="whitespace-nowrap">
        <button data-id="${m.id}" class="btn-editar text-inka-green mr-2"><i class="fa-solid fa-pen"></i></button>
        <button data-id="${m.id}" class="btn-eliminar text-inka-red"><i class="fa-solid fa-trash"></i></button>
      </td>` : ''}
    </tr>`).join("") || `<tr><td colspan="${colspan}" class="text-center text-gray-400 py-6">Sin resultados</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

function abrirModal(m = null) {
  document.getElementById("form").reset();
  document.getElementById("modalTitulo").innerText = m ? "Editar medicamento" : "Nuevo medicamento";
  document.getElementById("f_id").value = m ? m.id : "";
  document.getElementById("f_codigo").value = m ? m.codigo : "";
  document.getElementById("f_codigo").disabled = !!m;
  document.getElementById("f_nombre").value = m ? m.nombre : "";
  document.getElementById("f_laboratorio").value = m ? m.laboratorio_id : "";
  document.getElementById("f_categoria").value = m ? (m.categoria || "") : "";
  document.getElementById("f_presentacion").value = m ? (m.presentacion || "") : "";
  document.getElementById("f_precio_compra").value = m ? m.precio_compra : "";
  document.getElementById("f_precio_venta").value = m ? m.precio_venta : "";
  document.getElementById("f_stock_minimo").value = m ? m.stock_minimo : 10;
  document.getElementById("f_receta").checked = m ? m.requiere_receta : false;
  document.getElementById("modal").classList.remove("hidden");
}
function cerrarModal() { document.getElementById("modal").classList.add("hidden"); }

async function guardar(e) {
  e.preventDefault();
  const id = document.getElementById("f_id").value;
  const payload = {
    codigo: document.getElementById("f_codigo").value,
    nombre: document.getElementById("f_nombre").value,
    laboratorio_id: parseInt(document.getElementById("f_laboratorio").value),
    categoria: document.getElementById("f_categoria").value,
    presentacion: document.getElementById("f_presentacion").value,
    precio_compra: parseFloat(document.getElementById("f_precio_compra").value),
    precio_venta: parseFloat(document.getElementById("f_precio_venta").value),
    stock_minimo: parseInt(document.getElementById("f_stock_minimo").value),
    requiere_receta: document.getElementById("f_receta").checked,
  };
  try {
    if (id) await apiRequest(`/api/medicamentos/${id}`, { method: "PUT", body: payload });
    else await apiRequest("/api/medicamentos", { method: "POST", body: payload });
    notificarAccion("Medicamento guardado correctamente");
    cerrarModal();
    cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

async function eliminar(id) {
  if (!(await confirmarAccion("¿Desactivar este medicamento?"))) return;
  try {
    await apiRequest(`/api/medicamentos/${id}`, { method: "DELETE" });
    notificarAccion("Medicamento desactivado");
    cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

document.getElementById("tbody").addEventListener("click", (e) => {
  const btnEditar = e.target.closest(".btn-editar");
  if (btnEditar) return abrirModal(medicamentos.find(m => m.id === Number(btnEditar.dataset.id)));
  const btnEliminar = e.target.closest(".btn-eliminar");
  if (btnEliminar) eliminar(Number(btnEliminar.dataset.id));
});

cargar();
