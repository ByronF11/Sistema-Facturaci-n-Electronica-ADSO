"use client";

import { formatCurrency, formatDate, formatLabel } from "@/utils/uiFormatters";

const money = (value) => formatCurrency(value);

const dateTime = (value) => (value ? `${formatDate(value)} · ${new Intl.DateTimeFormat("es-CO", { timeStyle: "short" }).format(new Date(value))}` : "—");

const facNumber = (factura) => factura?.numero || `FAC-${String(factura?.id || 0).padStart(4, "0")}`;
const facStatus = (factura) => (factura?.estado === "ANULADA" ? "ANULADA" : factura?.estado === "PAGADA" ? "PAGADA" : "PENDIENTE");

async function loadImageAsDataUrl(url) {
  if (!url) return null;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function buildCompanyName(config = {}) {
  return config.NOMBRE_EMPRESA || config.RAZON_SOCIAL || "Empresa no configurada";
}

function buildCompanyLines(config = {}) {
  return [
    buildCompanyName(config),
    `NIT: ${config.NIT || "No configurado"}`,
    config.RESOLUCION || "Resolución no configurada",
  ];
}

async function buildFacturaPdfDoc({ factura, pagos = [], config = {}, format = "thermal" }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf/dist/jspdf.es.min.js"),
    import("jspdf-autotable"),
  ]);

  const isThermal = format === "thermal";
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: isThermal ? [80, 240] : "letter",
    compress: true,
  });

  const marginX = isThermal ? 6 : 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - marginX * 2;
  const rightEdge = pageWidth - marginX;
  let cursorY = isThermal ? 8 : 14;

  const logoDataUrl = await loadImageAsDataUrl(config.LOGO_URL);
  if (logoDataUrl) {
    try {
      const logoWidth = isThermal ? 24 : 36;
      const x = pageWidth / 2 - logoWidth / 2;
      doc.addImage(logoDataUrl, "PNG", x, cursorY, logoWidth, isThermal ? 12 : 18, undefined, "FAST");
      cursorY += isThermal ? 16 : 22;
    } catch {
      // Ignorar logos incompatibles sin romper la impresión.
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(isThermal ? 11 : 16);
  doc.text(buildCompanyName(config), pageWidth / 2, cursorY, { align: "center", maxWidth: contentWidth });
  cursorY += isThermal ? 5 : 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(isThermal ? 7.5 : 10);
  buildCompanyLines(config).slice(1).forEach((line) => {
    doc.text(line, pageWidth / 2, cursorY, { align: "center", maxWidth: contentWidth });
    cursorY += isThermal ? 4 : 5;
  });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.35);
  doc.line(marginX, cursorY + 1, rightEdge, cursorY + 1);
  cursorY += isThermal ? 6 : 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(isThermal ? 9 : 13);
  doc.text(`Factura ${facNumber(factura)}`, marginX, cursorY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(isThermal ? 7.5 : 10);
  doc.text(`Estado: ${facStatus(factura)}`, rightEdge, cursorY, { align: "right" });
  cursorY += isThermal ? 5 : 7;

  const metaLines = [
    [formatLabel("created_at"), dateTime(factura.creado_en)],
    [formatLabel("cliente_nombre"), factura.cliente_nombre || "—"],
    [formatLabel("numero_documento"), factura.cliente_documento || "—"],
    [formatLabel("email"), factura.cliente_email || "—"],
    [formatLabel("vendedor_id"), factura.usuario_nombre || "—"],
  ];

  metaLines.forEach(([label, value]) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, marginX, cursorY);
    doc.setFont("helvetica", "normal");
    doc.text(String(value), marginX + (isThermal ? 17 : 22), cursorY, { maxWidth: contentWidth - (isThermal ? 17 : 22) });
    cursorY += isThermal ? 4.4 : 5.6;
  });

  cursorY += isThermal ? 2 : 3;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    styles: {
      font: "helvetica",
      fontSize: isThermal ? 7.2 : 9.5,
      textColor: [15, 23, 42],
      cellPadding: isThermal ? 1.3 : 2.2,
      lineColor: [15, 23, 42],
      lineWidth: 0.15,
    },
    headStyles: {
      fillColor: [245, 158, 11],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: isThermal
      ? {
          0: { cellWidth: 28 },
          1: { cellWidth: 8, halign: "center" },
          2: { cellWidth: 14, halign: "right" },
          3: { cellWidth: 18, halign: "right" },
        }
      : {
          0: { cellWidth: 80 },
          1: { cellWidth: 18, halign: "center" },
          2: { cellWidth: 35, halign: "right" },
          3: { cellWidth: 35, halign: "right" },
        },
    head: [[formatLabel("producto_nombre"), formatLabel("cantidad"), formatLabel("precio_unitario"), formatLabel("total")]],
    body: (factura.detalles || []).map((item) => [
      [item.producto_nombre, item.producto_sku ? `SKU ${item.producto_sku}` : null].filter(Boolean).join("\n"),
      Number(item.cantidad || 0),
      money(item.precio_unitario),
      money(item.total_linea),
    ]),
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + (isThermal ? 5 : 8);

  autoTable(doc, {
    startY: cursorY,
    margin: { left: isThermal ? marginX + 18 : pageWidth / 2, right: marginX },
    styles: {
      font: "helvetica",
      fontSize: isThermal ? 7.4 : 10,
      textColor: [15, 23, 42],
      cellPadding: isThermal ? 1.2 : 1.8,
      lineColor: [203, 213, 225],
      lineWidth: 0.1,
    },
    columnStyles: {
      0: { halign: "left" },
      1: { halign: "right" },
    },
    body: [
      [formatLabel("subtotal"), money(factura.subtotal)],
      [formatLabel("impuesto_total"), money(factura.impuesto_total)],
      [formatLabel("total"), money(factura.total)],
      [formatLabel("total_pagado"), money(factura.total_pagado)],
      [formatLabel("saldo_pendiente"), money(factura.saldo_pendiente)],
    ],
    didParseCell: (data) => {
      if (data.row.index === 2 || data.row.index === 4) {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  cursorY = (doc.lastAutoTable?.finalY || cursorY) + (isThermal ? 5 : 8);

  if (pagos.length) {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      styles: {
        font: "helvetica",
        fontSize: isThermal ? 7.1 : 9.5,
        textColor: [15, 23, 42],
        cellPadding: isThermal ? 1.2 : 2,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      head: [[formatLabel("fecha_pago"), formatLabel("metodo_pago"), formatLabel("monto")]],
      body: pagos.map((pago) => [dateTime(pago.created_at), pago.metodo_pago, money(pago.monto)]),
      columnStyles: isThermal
        ? {
            0: { cellWidth: 20 },
            1: { cellWidth: 26 },
            2: { cellWidth: 16, halign: "right" },
          }
        : {
            0: { cellWidth: 42 },
            1: { cellWidth: 60 },
            2: { cellWidth: 34, halign: "right" },
          },
    });
    cursorY = (doc.lastAutoTable?.finalY || cursorY) + (isThermal ? 5 : 8);
  }

  doc.setFont("helvetica", "italic");
  doc.setFontSize(isThermal ? 7.2 : 9.2);
  doc.setTextColor(71, 85, 105);
  doc.text("Documento generado desde el módulo de facturas.", pageWidth / 2, cursorY, {
    align: "center",
    maxWidth: contentWidth,
  });

  return doc;
}

export async function createFacturaPdfFile({ factura, pagos = [], config = {}, format = "letter" }) {
  const doc = await buildFacturaPdfDoc({ factura, pagos, config, format });
  const blob = doc.output("blob");
  return new File([blob], `${facNumber(factura)}-${format === "thermal" ? "80mm" : "carta"}.pdf`, {
    type: "application/pdf",
  });
}

export async function generateFacturaPdf({ factura, pagos = [], config = {}, format = "thermal" }) {
  const doc = await buildFacturaPdfDoc({ factura, pagos, config, format });

  doc.autoPrint();
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    doc.save(`${facNumber(factura)}-${format === "thermal" ? "80mm" : "carta"}.pdf`);
    return false;
  }

  return true;
}
