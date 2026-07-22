// Lógica exclusiva de la página: dashboard.html

let chartVentas, chartCategorias;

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

async function cargarSucursalesFiltro() {
  const select = document.getElementById("filtroSucursal");
  if (!select) return;
  try {
    const sucursales = await apiRequest("/api/sucursales");
    select.innerHTML = '<option value="">Todas las sucursales</option>' +
      sucursales.map(s => `<option value="${s.id}">${escapeHtml(s.nombre)}</option>`).join("");
  } catch (e) { /* si falla, se queda con "Todas las sucursales" */ }
}

async function cargarDashboard() {
  document.getElementById("kpis").innerHTML = `<div class="col-span-2 md:col-span-4">${bloqueCargando()}</div>`;
  document.getElementById("topVendidos").innerHTML = bloqueCargando();
  document.getElementById("alertasCriticas").innerHTML = bloqueCargando();
  document.getElementById("alertasFuncionales").innerHTML = bloqueCargando();
  try {
    const sucursalId = document.getElementById("filtroSucursal") ? document.getElementById("filtroSucursal").value : "";
    const query = sucursalId ? `?sucursal_id=${sucursalId}` : "";
    const data = await apiRequest(`/api/dashboard/resumen${query}`);
    const k = data.kpis;

    document.getElementById("kpis").innerHTML = [
      tarjetaKpi("fa-pills", "bg-inka-green", "Medicamentos activos", k.total_medicamentos),
      tarjetaKpi("fa-sack-dollar", "bg-inka-green", "Valor de inventario", formatearMoneda(k.valor_inventario)),
      tarjetaKpi("fa-hourglass-half", "bg-inka-yellow", "Lotes por vencer (30d)", k.lotes_por_vencer),
      tarjetaKpi("fa-triangle-exclamation", "bg-inka-red", "Stock crítico", k.stock_critico),
    ].join("");

    // Gráfico de ventas por día (Chart.js con datos calculados por pandas/numpy)
    const ventasPorDia = data.multiparadigma.ventas.ventas_por_dia;
    if (chartVentas) chartVentas.destroy();
    chartVentas = new Chart(document.getElementById("chartVentas"), {
      type: "line",
      data: {
        labels: ventasPorDia.map(v => v.dia),
        datasets: [{
          label: "Ventas (S/)",
          data: ventasPorDia.map(v => v.monto),
          borderColor: "#1c8b3c",
          backgroundColor: "rgba(28,139,60,0.12)",
          fill: true,
          tension: 0.3,
        }],
      },
      options: { plugins: { legend: { display: false } } },
    });

    // Unidades vendidas por día (arreglo de tamaño fijo, Semana 13)
    const arreglo = data.multiparadigma.unidades_por_dia_arreglo || [];
    document.getElementById("arregloUnidades").innerHTML = arreglo.map(d => `
      <div class="shrink-0 text-center bg-gray-50 rounded-lg px-3 py-2 min-w-[64px]">
        <p class="text-[10px] text-gray-400 uppercase">${d.dia}</p>
        <p class="text-sm font-bold text-gray-700">${d.unidades_vendidas}</p>
      </div>`).join("");

    // Gráfico de categorías
    const categorias = data.multiparadigma.categorias;
    if (chartCategorias) chartCategorias.destroy();
    chartCategorias = new Chart(document.getElementById("chartCategorias"), {
      type: "doughnut",
      data: {
        labels: categorias.map(c => c.categoria),
        datasets: [{
          data: categorias.map(c => c.cantidad),
          backgroundColor: ["#1c8b3c", "#ffd400", "#e2231a", "#146b2d", "#93c5a4", "#f5d76e"],
        }],
      },
      options: { plugins: { legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } } },
    });

    // Top vendidos (funcional)
    const topVendidos = data.funcional.top_vendidos;
    document.getElementById("topVendidos").innerHTML = topVendidos.length
      ? topVendidos.map((p, i) => `
          <div class="flex items-center justify-between border-b border-gray-50 pb-2">
            <span class="text-gray-600"><b class="text-inka-green">#${i + 1}</b> ${escapeHtml(p.medicamento)}</span>
            <span class="badge badge-green">${p.cantidad_vendida} unid.</span>
          </div>`).join("")
      : `<p class="text-gray-400 text-sm">Aún no hay ventas registradas.</p>`;

    // Alertas críticas (lógica / Prolog)
    const criticas = data.logica.medicamentos_alerta_critica;
    document.getElementById("alertasCriticas").innerHTML = criticas.length
      ? criticas.map(m => `
          <div class="flex items-center justify-between border-b border-gray-50 pb-2">
            <span class="text-gray-600">${escapeHtml(m.nombre)}</span>
            <span class="badge badge-red">Stock: ${m.stock_total} / mín. ${m.stock_minimo}</span>
          </div>`).join("")
      : `<p class="text-gray-400 text-sm">No hay alertas críticas por el momento.</p>`;

    document.getElementById("motorLogico").innerText =
      "Motor de reglas activo: " + data.logica.motor;

    // Alertas por medicamento (funcional: componer() + generar_alerta())
    const BADGE_NIVEL = {
      VENCIDO: "badge-red", STOCK_BAJO: "badge-yellow", POR_VENCER: "badge-yellow",
    };
    const alertasFuncionales = data.funcional.alertas || [];
    document.getElementById("alertasFuncionales").innerHTML = alertasFuncionales.length
      ? alertasFuncionales.map(a => `
          <div class="flex items-center justify-between border-b border-gray-50 pb-2">
            <span class="text-gray-600">${escapeHtml(a.medicamento)}</span>
            <span class="badge ${BADGE_NIVEL[a.nivel] || 'badge-gray'}">${a.nivel.replace('_', ' ')}</span>
          </div>`).join("")
      : `<p class="text-gray-400 text-sm">Sin alertas por el momento.</p>`;

  } catch (e) {
    document.getElementById("kpis").innerHTML = `<div class="col-span-2 md:col-span-4">${bloqueError()}</div>`;
    document.getElementById("topVendidos").innerHTML = bloqueError();
    document.getElementById("alertasCriticas").innerHTML = bloqueError();
    document.getElementById("alertasFuncionales").innerHTML = bloqueError();
    mostrarToast(e.message, "error");
  }
}

cargarSucursalesFiltro();
cargarDashboard();
