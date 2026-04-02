"use client";

import { formatCurrency, formatDate, formatLabel } from "@/utils/uiFormatters";

const money = (value) => formatCurrency(value);

const dateTime = (value) => (value ? `${formatDate(value)} · ${new Intl.DateTimeFormat("es-CO", { timeStyle: "short" }).format(new Date(value))}` : "—");

async function buildReciboDoc({ pago, config = {}, format = "thermal" }) {
  const { jsPDF } = await import("jspdf/dist/jspdf.es.min.js");
  const isThermal = format === "thermal";
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: isThermal ? [80, 180] : "letter",
    compress: true,
  });

  const marginX = isThermal ? 7 : 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  const rightEdge = pageWidth - marginX;
  const centerX = pageWidth / 2;
  let y = isThermal ? 10 : 16;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(isThermal ? 11 : 17);
  doc.text(config.NOMBRE_EMPRESA || config.RAZON_SOCIAL || "Empresa", centerX, y, { align: "center" });
  y += isThermal ? 5 : 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(isThermal ? 7.5 : 10);
  doc.text(`NIT: ${config.NIT || "No configurado"}`, centerX, y, { align: "center" });
  y += isThermal ? 4 : 5;
  doc.text("Comprobante de Ingreso", centerX, y, { align: "center" });
  y += isThermal ? 6 : 8;

  doc.setDrawColor(15, 23, 42);
  doc.line(marginX, y, rightEdge, y);
  y += isThermal ? 6 : 8;

  const lines = [
    [formatLabel("id"), `RC-${String(pago.pago_id || 0).padStart(4, "0")}`],
    [formatLabel("factura_id"), pago.factura_numero || "—"],
    [formatLabel("cliente_nombre"), pago.cliente_nombre || "—"],
    [formatLabel("fecha_pago"), dateTime(pago.fecha_pago || pago.created_at)],
    [formatLabel("metodo_pago"), pago.metodo_pago || "—"],
  ];

  lines.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.text(String(value), marginX + (isThermal ? 18 : 24), y, { maxWidth: pageWidth - marginX * 2 - 24 });
    y += isThermal ? 4.5 : 6;
  });

  y += isThermal ? 2 : 4;
  doc.setFont("helvetica", "bold");
  doc.text("Monto recibido:", marginX, y);
  doc.text(money(pago.monto), rightEdge, y, { align: "right" });
  y += isThermal ? 5 : 7;
  doc.text("Saldo pendiente:", marginX, y);
  doc.text(money(pago.saldo_pendiente), rightEdge, y, { align: "right" });
  y += isThermal ? 5 : 7;
  doc.text("Estado factura:", marginX, y);
  doc.text(String(pago.estado_factura || "—"), rightEdge, y, { align: "right" });

  y += isThermal ? 10 : 14;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(isThermal ? 7 : 9);
  doc.text("Documento generado desde el modulo de pagos.", centerX, y, { align: "center" });

  return doc;
}

export async function generatePagoReceiptPdf({ pago, config = {}, format = "thermal" }) {
  const doc = await buildReciboDoc({ pago, config, format });
  doc.autoPrint();
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    doc.save(`recibo-${String(pago.pago_id || 0).padStart(4, "0")}.pdf`);
    return false;
  }
  return true;
}
