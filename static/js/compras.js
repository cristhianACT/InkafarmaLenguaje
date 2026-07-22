// Lógica exclusiva de la página: compras.html

let compras = [], medicamentos = [], laboratorios = [], sucursales = [], itemsCompra = [];
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  document.getElementById("tbody").innerHTML = filaCargando(7);
  try {
    [compras, medicamentos, laboratorios, sucursales] = await Promise.all([
      apiRequest("/api/compras"), apiRequest("/api/medicamentos"), apiRequest("/api/laboratorios"), apiRequest("/api/sucursales"),
    ]);
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(7);
    mostrarToast(e.message, "error");
    return;
  }
  document.getElementById("f_laboratorio").innerHTML = laboratorios.map(l => `<option value="${l.id}">${escapeHtml(l.nombre)}</option>`).join("");
  document.getElementById("f_sucursal").innerHTML = sucursales.map(s => `<option value="${s.id}">${escapeHtml(s.nombre)}</option>`).join("");
  document.getElementById("item_medicamento").innerHTML = medicamentos.map(m => `<option value="${m.id}" data-precio="${m.precio_compra}">${escapeHtml(m.nombre)}</option>`).join("");
  renderTabla();
}

function renderTabla() {
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const filtrados = compras.filter(c =>
    c.numero_compra.toLowerCase().includes(filtro) || (c.laboratorio || "").toLowerCase().includes(filtro)
  );

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(c => `
    <tr class="${c.estado === 'Anulada' ? 'opacity-50' : ''}">
      <td class="font-mono text-xs">${escapeHtml(c.numero_compra)}</td>
      <td>${escapeHtml(c.laboratorio)}</td>
      <td class="text-sm text-gray-600">${escapeHtml(c.sucursal) || '-'}</td>
      <td>${escapeHtml(c.usuario)}</td><td>${formatearFecha(c.fecha)}</td>
      <td class="font-semibold">${formatearMoneda(c.total)}</td>
      <td>${c.detalles.length} ítem(s)</td>
      <td>${c.estado === 'Anulada' ? '<span class="badge badge-red">Anulada</span>' : '<span class="badge badge-green">Completada</span>'}</td>
      <td class="whitespace-nowrap">
        ${c.estado === 'Anulada' ? '-' : `<button data-id="${c.id}" class="btn-anular text-inka-red text-sm font-semibold hover:underline">Anular</button>`}
      </td>
    </tr>`).join("") || `<tr><td colspan="9" class="text-center text-gray-400 py-6">Sin compras registradas</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

async function anular(id) {
  const compra = compras.find(c => c.id === id);
  if (!compra) return;
  if (!(await confirmarAccion(`¿Anular la compra ${compra.numero_compra}? Se revertirá el stock que ingresó.`))) return;
  try {
    await apiRequest(`/api/compras/${id}/anular`, { method: "POST" });
    notificarAccion("Compra anulada y stock revertido");
    cargar();
  } catch (e) {
    mostrarToast(e.message, "error");
  }
}

document.getElementById("tbody").addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-anular");
  if (btn) anular(Number(btn.dataset.id));
});

function abrirModal() {
  itemsCompra = [];
  renderItems();
  document.getElementById("modal").classList.remove("hidden");
}
function cerrarModal() { document.getElementById("modal").classList.add("hidden"); }

function agregarItem() {
  const sel = document.getElementById("item_medicamento");
  const medicamento_id = parseInt(sel.value);
  const nombre = sel.options[sel.selectedIndex].text;
  const numero_lote = document.getElementById("item_lote").value || `L-${Date.now()}`;
  const fecha_vencimiento = document.getElementById("item_vencimiento").value;
  const cantidad = parseInt(document.getElementById("item_cantidad").value);
  const precio_unitario = parseFloat(document.getElementById("item_precio").value);

  if (!fecha_vencimiento || !cantidad || !precio_unitario) {
    mostrarToast("Completa fecha de vencimiento, cantidad y precio", "error"); return;
  }
  itemsCompra.push({ medicamento_id, nombre, numero_lote, fecha_vencimiento, cantidad, precio_unitario });
  renderItems();
}

function renderItems() {
  document.getElementById("items_tbody").innerHTML = itemsCompra.map((it, i) => `
    <tr class="border-b border-gray-50">
      <td class="py-1">${escapeHtml(it.nombre)}</td><td>${escapeHtml(it.numero_lote)}</td><td>${escapeHtml(it.fecha_vencimiento)}</td>
      <td>${it.cantidad} x ${formatearMoneda(it.precio_unitario)}</td>
      <td class="text-right"><button onclick="quitarItem(${i})" class="text-inka-red"><i class="fa-solid fa-xmark"></i></button></td>
    </tr>`).join("");
  const total = itemsCompra.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0);
  document.getElementById("totalCompra").innerText = formatearMoneda(total);
}
function quitarItem(i) { itemsCompra.splice(i, 1); renderItems(); }

async function guardarCompra() {
  if (!itemsCompra.length) { mostrarToast("Agrega al menos un ítem", "error"); return; }
  const payload = {
    laboratorio_id: parseInt(document.getElementById("f_laboratorio").value),
    sucursal_id: parseInt(document.getElementById("f_sucursal").value),
    items: itemsCompra,
  };
  try {
    await apiRequest("/api/compras", { method: "POST", body: payload });
    notificarAccion("Compra registrada e inventario actualizado");
    cerrarModal(); cargar();
  } catch (e) { mostrarToast(e.message, "error"); }
}
cargar();
