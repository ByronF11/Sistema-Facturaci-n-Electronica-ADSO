"use client";

import { formatCurrency, formatDate, formatLabel } from "@/utils/uiFormatters";

const money = (value) => formatCurrency(value);

async function buildReportDoc({ report, config = {} }) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf/dist/jspdf.es.min.js"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
    compress: true,
  });

  let y = 16;
  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(config.NOMBRE_EMPRESA || config.RAZON_SOCIAL || "Empresa", margin, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Reporte ejecutivo: ${report?.periodo?.etiqueta || "Periodo"}`, margin, y);
  y += 5;
  doc.text(`Rango: ${formatDate(report?.periodo?.desde) || "—"} a ${formatDate(report?.periodo?.hasta) || "—"}`, margin, y);
  y += 9;

  doc.setDrawColor(71, 85, 105);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    theme: "grid",
    headStyles: { fillColor: [71, 85, 105] },
    bodyStyles: { textColor: [15, 23, 42] },
    head: [["Indicador", "Valor"]],
    body: [
      [formatLabel("venta_bruta"), money(report?.resumen?.venta_bruta)],
      ["Devoluciones", money(report?.resumen?.devoluciones)],
      [formatLabel("venta_neta"), money(report?.resumen?.venta_neta)],
      [formatLabel("cartera_pendiente"), money(report?.resumen?.cartera_pendiente)],
      [formatLabel("recaudacion_total"), money(report?.resumen?.recaudacion_total)],
      [formatLabel("impuestos_neto"), money(report?.resumen?.impuestos_neto)],
    ],
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    theme: "grid",
    headStyles: { fillColor: [15, 23, 42] },
    head: [[formatLabel("metodo_pago"), "Movimientos", formatLabel("total_recaudado")]],
    body: (report?.recaudacion_por_metodo || []).map((row) => [
      row.metodo_pago,
      String(row.total_movimientos || 0),
      money(row.total_recaudado),
    ]),
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    theme: "grid",
    headStyles: { fillColor: [15, 23, 42] },
    head: [[formatLabel("iva_generado"), formatLabel("base_gravable"), "Devuelto", "Neto"]],
    body: (report?.impuestos_a_pagar || []).map((row) => [
      `${row.tarifa}%`,
      money(row.base_gravable),
      money(row.impuesto_devuelto),
      money(row.impuesto_neto),
    ]),
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    theme: "grid",
    headStyles: { fillColor: [51, 65, 85] },
    head: [["Top Producto", "Cantidad", "Venta Neta", "Rentabilidad"]],
    body: (report?.top_productos || []).map((row) => [
      row.producto_nombre,
      String(row.cantidad_neta || 0),
      money(row.venta_neta),
      money(row.rentabilidad),
    ]),
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    theme: "grid",
    headStyles: { fillColor: [51, 65, 85] },
    head: [["Top Cliente", "Facturas", "Venta Neta", "Ticket"]],
    body: (report?.top_clientes || []).map((row) => [
      row.cliente_nombre,
      String(row.total_facturas || 0),
      money(row.venta_neta),
      money(row.ticket_promedio),
    ]),
  });

  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text("Documento generado desde el modulo de reportes.", margin, doc.internal.pageSize.getHeight() - 10);

  return doc;
}

export async function generateReporteCierrePdf({ report, config = {} }) {
  const doc = await buildReportDoc({ report, config });
  const fileName = `reporte-cierre-${report?.periodo?.desde || "periodo"}-${report?.periodo?.hasta || "periodo"}.pdf`;
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    doc.save(fileName);
    return false;
  }
  return true;
}
