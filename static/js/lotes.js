// Lógica exclusiva de la página: lotes.html

let lotes = [], medicamentos = [], sucursales = [];
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  document.getElementById("tbody").innerHTML = filaCargando(9);
  try {
    [lotes, medicamentos, sucursales] = await Promise.all([
      apiRequest("/api/lotes"), apiRequest("/api/medicamentos"), apiRequest("/api/sucursales"),
    ]);
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(9);
    mostrarToast(e.message, "error");
    return;
  }
  document.getElementById("f_medicamento").innerHTML = medicamentos.map(m => `<option value="${m.id}">${escapeHtml(m.nombre)} (${escapeHtml(m.codigo)})</option>`).join("");
  document.getElementById("f_sucursal").innerHTML = sucursales.map(s => `<option value="${s.id}">${escapeHtml(s.nombre)}</option>`).join("");
  document.getElementById("filtroSucursal").innerHTML = '<option value="">Todas las sucursales</option>' +
    sucursales.map(s => `<option value="${s.id}">${escapeHtml(s.nombre)}</option>`).join("");
  renderTabla();
}

function renderTabla() {
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const sucursalFiltro = document.getElementById("filtroSucursal").value;
  const filtrados = lotes.filter(l =>
    (l.medicamento.toLowerCase().includes(filtro) || l.numero_lote.toLowerCase().includes(filtro)) &&
    (!sucursalFiltro || l.sucursal_id === parseInt(sucursalFiltro))
  );

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(l => {
    const filaClase = l.dias_para_vencer < 0 ? "fila-vencida" : (l.dias_para_vencer <= 30 ? "fila-por-vencer" : "");
    return `
    <tr class="${filaClase}">
      <td class="font-medium text-gray-700">${escapeHtml(l.medicamento)}</td>
      <td class="text-sm text-gray-600">${escapeHtml(l.sucursal) || '-'}</td>
      <td class="font-mono text-xs">${escapeHtml(l.numero_lote)}</td>
      <td>${formatearFecha(l.fecha_vencimiento)}</td>
      <td>${badgeVencimiento(l.dias_para_vencer)}</td>
      <td>${l.cantidad_inicial}</td>
      <td>${l.cantidad_actual}</td>
      <td>${formatearMoneda(l.precio_compra_unitario)}</td>
      <td class="whitespace-nowrap">
        <button data-id="${l.id}" class="btn-editar text-inka-green mr-2"><i class="fa-solid fa-pen"></i></button>
        <button data-id="${l.id}" class="btn-eliminar text-inka-red"><i class="fa-solid fa-trash"></i></button>
      </td>
    </tr>`;
  }).join("") || `<tr><td colspan="9" class="text-center text-gray-400 py-6">Sin lotes registrados</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

function abrirModal(l = null) {
  document.getElementById("form").reset();
  document.getElementById("modalTitulo").innerText = l ? "Editar lote" : "Nuevo lote";
  document.getElementById("f_id").value = l ? l.id : "";
  document.getElementById("f_medicamento").value = l ? l.medicamento_id : "";
  document.getElementById("f_medicamento").disabled = !!l;
  document.getElementById("f_sucursal").value = l ? l.sucursal_id : (sucursales[0] ? sucursales[0].id : "");
  document.getElementById("f_sucursal").disabled = !!l;
  document.getElementById("f_numero").value = l ? l.numero_lote : "";
  document.getElementById("f_vencimiento").value = l ? l.fecha_vencimiento : "";
  document.getElementById("labelCantidad").innerText = l ? "Cantidad actual" : "Cantidad inicial";
  document.getElementById("f_cantidad").value = l ? l.cantidad_actual : "";
  document.getElementById("f_precio").value = l ? l.precio_compra_unitario : "";
  document.getElementById("modal").classList.remove("hidden");
}
function cerrarModal() { document.getElementById("modal").classList.add("hidden"); }

async function guardar(e) {
  e.preventDefault();
  const id = document.getElementById("f_id").value;
  const cantidad = parseInt(document.getElementById("f_cantidad").value);
  try {
    if (id) {
      await apiRequest(`/api/lotes/${id}`, { method: "PUT", body: {
        numero_lote: document.getElementById("f_numero").value,
        fecha_vencimiento: document.getElementById("f_vencimiento").value,
        cantidad_actual: cantidad,
        precio_compra_unitario: parseFloat(document.getElementById("f_precio").value),
      }});
      notificarAccion("Lote actualizado correctamente");
    } else {
      await apiRequest("/api/lotes", { method: "POST", body: {
        medicamento_id: parseInt(document.getElementById("f_medicamento").value),
        sucursal_id: parseInt(document.getElementById("f_sucursal").value),
        numero_lote: document.getElementById("f_numero").value,
        fecha_vencimiento: document.getElementById("f_vencimiento").value,
        cantidad_inicial: cantidad,
        precio_compra_unitario: parseFloat(document.getElementById("f_precio").value),
      }});
      notificarAccion("Lote registrado correctamente");
    }
    cerrarModal(); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

async function eliminar(id) {
  if (!(await confirmarAccion("¿Eliminar este lote?"))) return;
  try {
    await apiRequest(`/api/lotes/${id}`, { method: "DELETE" });
    notificarAccion("Lote eliminado"); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}

document.getElementById("tbody").addEventListener("click", (e) => {
  const btnEditar = e.target.closest(".btn-editar");
  if (btnEditar) return abrirModal(lotes.find(l => l.id === Number(btnEditar.dataset.id)));
  const btnEliminar = e.target.closest(".btn-eliminar");
  if (btnEliminar) eliminar(Number(btnEliminar.dataset.id));
});

cargar();
