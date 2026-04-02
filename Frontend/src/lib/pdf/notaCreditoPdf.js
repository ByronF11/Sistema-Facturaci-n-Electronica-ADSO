"use client";

import { formatCurrency, formatDate, formatLabel } from "@/utils/uiFormatters";

const money = (value) => formatCurrency(value);

const dateTime = (value) => (value ? `${formatDate(value)} · ${new Intl.DateTimeFormat("es-CO", { timeStyle: "short" }).format(new Date(value))}` : "—");

async function buildNotaDoc({ nota, config = {}, format = "thermal" }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf/dist/jspdf.es.min.js"),
    import("jspdf-autotable"),
  ]);

  const isThermal = format === "thermal";
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: isThermal ? [80, 220] : "letter",
    compress: true,
  });

  const marginX = isThermal ? 7 : 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  const rightEdge = pageWidth - marginX;
  let y = isThermal ? 10 : 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(isThermal ? 11 : 17);
  doc.text(config.NOMBRE_EMPRESA || config.RAZON_SOCIAL || "Empresa", pageWidth / 2, y, { align: "center" });
  y += isThermal ? 5 : 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(isThermal ? 7.5 : 10);
  doc.text(`NIT: ${config.NIT || "No configurado"}`, pageWidth / 2, y, { align: "center" });
  y += isThermal ? 4 : 5;
  doc.text("Nota de Crédito", pageWidth / 2, y, { align: "center" });
  y += isThermal ? 6 : 8;
  doc.line(marginX, y, rightEdge, y);
  y += isThermal ? 6 : 8;

  const lines = [
    [formatLabel("id"), `NC-${String(nota.nota_credito_id || nota.id || 0).padStart(4, "0")}`],
    [formatLabel("factura_id"), nota.factura_numero || "—"],
    [formatLabel("cliente_nombre"), nota.cliente_nombre || "—"],
    [formatLabel("descripcion"), nota.motivo || "—"],
    [formatLabel("fecha_generado"), dateTime(nota.fecha || new Date())],
  ];

  lines.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.text(String(value), marginX + (isThermal ? 17 : 24), y, { maxWidth: pageWidth - marginX * 2 - 24 });
    y += isThermal ? 4.5 : 6;
  });

  y += isThermal ? 2 : 4;
  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    styles: {
      font: "helvetica",
      fontSize: isThermal ? 7.2 : 9.5,
      textColor: [15, 23, 42],
      cellPadding: isThermal ? 1.2 : 2,
    },
    headStyles: {
      fillColor: [244, 63, 94],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    head: [[formatLabel("producto_nombre"), formatLabel("cantidad"), formatLabel("iva_generado"), formatLabel("total")]],
    body: (nota.detalles || []).map((detail) => [
      detail.producto_nombre || "Producto",
      Number(detail.cantidad || 0),
      `${Number(detail.impuesto_porcentaje || 0)}%`,
      money(detail.total_linea),
    ]),
  });

  y = (doc.lastAutoTable?.finalY || y) + (isThermal ? 6 : 8);
  doc.setFont("helvetica", "bold");
  doc.text("Total devuelto:", marginX, y);
  doc.text(money(nota.total), rightEdge, y, { align: "right" });

  return doc;
}

export async function generateNotaCreditoPdf({ nota, config = {}, format = "thermal" }) {
  const doc = await buildNotaDoc({ nota, config, format });
  doc.autoPrint();
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    doc.save(`nota-credito-${String(nota.nota_credito_id || nota.id || 0).padStart(4, "0")}.pdf`);
    return false;
  }
  return true;
}
