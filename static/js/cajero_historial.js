// Lógica exclusiva de la página: cajero/historial.html

let ventas = [];
const porPagina = 10;
let paginaActual = 1;

async function cargar() {
  document.getElementById("tbody").innerHTML = filaCargando(6);
  try {
    ventas = await apiRequest("/api/ventas?propio=1");
  } catch (e) {
    document.getElementById("tbody").innerHTML = filaError(6);
    mostrarToast(e.message, "error");
    return;
  }
  renderTabla();
}

function renderTabla() {
  const filtro = document.getElementById("buscador").value.toLowerCase();
  const filtrados = ventas.filter(v =>
    v.numero_venta.toLowerCase().includes(filtro) || v.cliente_nombre.toLowerCase().includes(filtro)
  );

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  if (paginaActual > totalPaginas) paginaActual = totalPaginas;
  const pagina = paginar(filtrados, paginaActual, porPagina);

  document.getElementById("tbody").innerHTML = pagina.map(v => `
    <tr>
      <td class="font-mono text-xs">${escapeHtml(v.numero_venta)}</td>
      <td>${escapeHtml(v.cliente_nombre)}</td>
      <td>${formatearFecha(v.fecha)}</td>
      <td><span class="badge badge-green">${escapeHtml(v.metodo_pago)}</span></td>
      <td class="font-semibold">${formatearMoneda(v.total)}</td>
      <td class="whitespace-nowrap">
        <button data-id="${v.id}" class="btn-ver-boleta text-inka-green"><i class="fa-solid fa-receipt mr-1"></i>Ver boleta</button>
      </td>
    </tr>`).join("") || `<tr><td colspan="6" class="text-center text-gray-400 py-6">Aún no registraste ventas</td></tr>`;

  renderPaginacion("paginacion", filtrados.length, paginaActual, porPagina, (p) => { paginaActual = p; renderTabla(); });
}

function mostrarBoleta(venta) {
  const subtotal = venta.detalles.reduce((a, d) => a + d.subtotal, 0);
  const descuento = venta.descuento || 0;
  const igv = venta.total - (subtotal - descuento);

  document.getElementById("boletaNumero").innerText = "N° " + venta.numero_venta;
  document.getElementById("boletaCliente").innerText = venta.cliente_nombre;
  document.getElementById("boletaFecha").innerText = formatearFecha(venta.fecha);
  document.getElementById("boletaVendedor").innerText = venta.usuario;
  document.getElementById("boletaMetodo").innerText = venta.metodo_pago;
  document.getElementById("boletaItems").innerHTML = venta.detalles.map(d => `
    <tr>
      <td class="py-0.5">${escapeHtml(d.medicamento)}${d.promocion ? `<br><span class="text-[10px] text-inka-green"><i class="fa-solid fa-tag"></i> ${escapeHtml(d.promocion)}</span>` : ''}</td>
      <td>${d.cantidad}</td><td class="text-right">${formatearMoneda(d.subtotal)}</td>
    </tr>`).join("");
  document.getElementById("boletaSubtotal").innerText = formatearMoneda(subtotal);
  document.getElementById("boletaFilaDescuento").style.display = descuento > 0 ? "flex" : "none";
  document.getElementById("boletaDescuento").innerText = "- " + formatearMoneda(descuento);
  document.getElementById("boletaIgv").innerText = formatearMoneda(igv);
  document.getElementById("boletaTotal").innerText = formatearMoneda(venta.total);
  document.getElementById("boletaFilaCupon").classList.toggle("hidden", !venta.cupon_codigo);
  document.getElementById("boletaCupon").innerText = venta.cupon_codigo || "";

  document.getElementById("modalBoleta").classList.remove("hidden");
}
function cerrarBoleta() { document.getElementById("modalBoleta").classList.add("hidden"); }

document.getElementById("tbody").addEventListener("click", (e) => {
  const btn = e.target.closest(".btn-ver-boleta");
  if (!btn) return;
  const venta = ventas.find(v => v.id === Number(btn.dataset.id));
  if (venta) mostrarBoleta(venta);
});

cargar();