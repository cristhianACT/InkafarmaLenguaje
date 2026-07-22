// Lógica exclusiva de la página: cajero/dashboard.html
// Versión simplificada del dashboard, enfocada en ventas y stock (sin KPIs
// ni gráficos de administración general).

function tarjetaKpi(icono, color, titulo, valor) {
  return `
    <div class="card card-hover flex items-center gap-3">
      <div class="w-11 h-11 rounded-xl ${color} flex items-center justify-center text-white text-lg">
        <i class="fa-solid ${icono}"></i>
      </div>
      <div>
        <p class="text-xs text-gray-400">${titulo}</p>
        <p class="text-lg font-extrabold text-gray-800">${valor}</p>
      </div>
    </div>`;
}

function saludoYFecha() {
  const ahora = new Date();
  const hora = ahora.getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  document.getElementById("saludoHora").innerText = saludo;
  document.getElementById("fechaHoy").innerText = ahora.toLocaleDateString("es-PE", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

async function cargarDashboard() {
  saludoYFecha();
  document.getElementById("kpis").innerHTML = `<div class="col-span-2 lg:col-span-3">${bloqueCargando()}</div>`;
  document.getElementById("topVendidos").innerHTML = bloqueCargando();
  document.getElementById("alertasCriticas").innerHTML = bloqueCargando();
  try {
    const data = await apiRequest("/api/dashboard/resumen");
    const k = data.kpis;

    document.getElementById("kpis").innerHTML = [
      tarjetaKpi("fa-receipt", "bg-inka-green", "Ventas de hoy", k.total_ventas_hoy),
      tarjetaKpi("fa-sack-dollar", "bg-inka-green", "Monto vendido hoy", formatearMoneda(k.monto_vendido_hoy)),
      tarjetaKpi("fa-ticket", "bg-inka-yellow", "Ticket promedio (hoy)", formatearMoneda(k.ticket_promedio_hoy)),
    ].join("");

    const topVendidos = data.funcional.top_vendidos;
    document.getElementById("topVendidos").innerHTML = topVendidos.length
      ? topVendidos.map((p, i) => `
          <div class="flex items-center justify-between border-b border-gray-50 pb-2">
            <span class="text-gray-600"><b class="text-inka-green">#${i + 1}</b> ${escapeHtml(p.medicamento)}</span>
            <span class="badge badge-green">${p.cantidad_vendida} unid.</span>
          </div>`).join("")
      : `<p class="text-gray-400 text-sm">Aún no hay ventas registradas.</p>`;

    const criticas = data.logica.medicamentos_alerta_critica;
    document.getElementById("alertasCriticas").innerHTML = criticas.length
      ? criticas.map(m => `
          <div class="flex items-center justify-between border-b border-gray-50 pb-2">
            <span class="text-gray-600">${escapeHtml(m.nombre)}</span>
            <span class="badge badge-red">Stock: ${m.stock_total} / mín. ${m.stock_minimo}</span>
          </div>`).join("")
      : `<p class="text-gray-400 text-sm">No hay alertas críticas por el momento.</p>`;

  } catch (e) {
    document.getElementById("kpis").innerHTML = `<div class="col-span-2 lg:col-span-3">${bloqueError()}</div>`;
    document.getElementById("topVendidos").innerHTML = bloqueError();
    document.getElementById("alertasCriticas").innerHTML = bloqueError();
    mostrarToast(e.message, "error");
  }
}

cargarDashboard();
