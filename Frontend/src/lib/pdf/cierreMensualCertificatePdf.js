"use client";

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

const monthLabel = (year, month) =>
  new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" }).format(new Date(Number(year), Number(month) - 1, 1));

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

function companyName(config = {}) {
  return config.NOMBRE_EMPRESA || config.RAZON_SOCIAL || "Empresa";
}

async function buildDoc({ cierre, config = {} }) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf/dist/jspdf.es.min.js"),
    import("jspdf-autotable"),
  ]);

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "letter",
    compress: true,
  });

  const margin = 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;

  const logo = await loadImageAsDataUrl(config.LOGO_URL);
  if (logo) {
    try {
      doc.addImage(logo, "PNG", margin, y, 28, 18, undefined, "FAST");
    } catch {
      // Ignorar logo inválido.
    }
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(companyName(config), pageWidth - margin, y + 7, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Certificado de cierre mensual`, pageWidth - margin, y + 14, { align: "right" });
  y += 28;

  doc.setFillColor(245, 158, 11);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 16, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`Periodo ${monthLabel(cierre?.anio, cierre?.mes)}`, pageWidth / 2, y + 10, { align: "center" });

  y += 24;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `Se certifica que el periodo contable comprendido entre ${cierre?.rango?.desde || "—"} y ${cierre?.rango?.hasta || "—"} fue consolidado y bloqueado en el sistema.`,
    margin,
    y,
    { maxWidth: pageWidth - margin * 2 }
  );

  autoTable(doc, {
    startY: y + 10,
    theme: "grid",
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [15, 23, 42] },
    bodyStyles: { textColor: [15, 23, 42] },
    head: [["Indicador", "Valor"]],
    body: [
      ["Ingresos reales", money(cierre?.ingresos_reales)],
      ["Ventas totales", money(cierre?.total_ventas)],
      ["Facturado bruto", money(cierre?.total_facturado)],
      ["Notas de crédito", money(cierre?.total_notas_credito)],
      ["Impuestos recaudados", money(cierre?.total_impuestos)],
      ["Utilidad bruta", money(cierre?.utilidad_bruta)],
      ["Facturas procesadas", String(cierre?.total_facturas || 0)],
    ],
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    theme: "grid",
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [245, 158, 11] },
    head: [["Categoría", "Base gravable", "IVA"]],
    body: (cierre?.impuestos_por_categoria || []).map((item) => [
      item.categoria,
      money(item.base_gravable),
      money(item.iva_generado),
    ]),
  });

  const footerY = doc.internal.pageSize.getHeight() - 28;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Sello de cierre definitivo", margin, footerY + 8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Emitido por: ${cierre?.cerrado_por_nombre || "Sistema"}`, margin, footerY + 14);
  doc.text(`Fecha de emisión: ${new Date().toLocaleString("es-CO")}`, pageWidth - margin, footerY + 14, { align: "right" });

  return doc;
}

export async function generateCierreMensualCertificatePdf({ cierre, config = {} }) {
  const doc = await buildDoc({ cierre, config });
  const fileName = `certificado-cierre-${cierre?.anio || "periodo"}-${String(cierre?.mes || "").padStart(2, "0")}.pdf`;
  const blobUrl = doc.output("bloburl");
  const win = window.open(blobUrl, "_blank", "noopener,noreferrer");
  if (!win) {
    doc.save(fileName);
    return false;
  }
  return true;
}
