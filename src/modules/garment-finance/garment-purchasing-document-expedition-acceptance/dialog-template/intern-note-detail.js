import { inject, useView } from "aurelia-framework";
import { DialogController } from "aurelia-dialog";
import moment from "moment";
import numeral from "numeral";
import XLSX from "xlsx";
import { PurchasingService } from "../../shared/purchasing-service";

const IMAGE_MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
  ".webp": "image/webp",
};

function formatDate(value) {
  return value ? moment(value).format("DD MMM YYYY") : "-";
}

function formatNumber(value, format = "0,000.00") {
  return numeral(Number(value || 0)).format(format);
}

export function getDocumentPreviewConfig(fileName) {
  const lowerFileName = (fileName || "").toLowerCase();
  if (lowerFileName.endsWith(".pdf")) {
    return { mode: "pdf", mimeType: "application/pdf", title: "Preview PDF" };
  }
  if (lowerFileName.endsWith(".xlsx") || lowerFileName.endsWith(".xls")) {
    return { mode: "excel", mimeType: null, title: "Preview Excel" };
  }

  const matchedExt = Object.keys(IMAGE_MIME_BY_EXT).find((ext) => lowerFileName.endsWith(ext));
  if (matchedExt) {
    return { mode: "image", mimeType: IMAGE_MIME_BY_EXT[matchedExt], title: "Preview Gambar" };
  }
  return null;
}

function decodeBase64DataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") {
    return null;
  }
  const trimmed = dataUrl.trim();
  const commaIndex = trimmed.indexOf(",");
  const base64Part = commaIndex >= 0 ? trimmed.slice(commaIndex + 1) : trimmed;
  if (!base64Part) {
    return null;
  }

  const headerMatch = /^data:([^;]+);base64,/i.exec(trimmed);
  const mimeType = headerMatch ? headerMatch[1] : "application/octet-stream";
  const binary = atob(base64Part.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { mimeType, bytes };
}

function renderExcelHtml(bytes) {
  const workbook = XLSX.read(bytes, { type: "array" });
  const sheetName = workbook.SheetNames && workbook.SheetNames[0];
  if (!sheetName) {
    return "<p>Sheet Excel kosong.</p>";
  }
  const html = XLSX.utils.sheet_to_html(workbook.Sheets[sheetName]);
  return html.replace("<table", '<table class="table table-bordered table-striped table-condensed"');
}

export function buildInternNoteSummary(expedition, internalNote) {
  const exp = expedition || {};
  const ni = internalNote || {};
  const files = Array.isArray(ni.DocumentsFile) ? ni.DocumentsFile : [];
  const fileNames = Array.isArray(ni.DocumentsFileName) ? ni.DocumentsFileName : [];

  const documents = files
    .map((fileData, idx) => {
      const fileName = fileNames[idx] || `Dokumen-${idx + 1}`;
      return {
        fileData,
        fileName,
        previewConfig: getDocumentPreviewConfig(fileName),
      };
    })
    .filter((doc) => Boolean(doc.fileData));

  return {
    inNo: ni.inNo || exp.InternalNoteNo || "-",
    inDateText: formatDate(ni.inDate || exp.InternalNoteDate),
    supplierName: (ni.supplier && ni.supplier.Name) || exp.SupplierName || "-",
    currencyCode: (ni.currency && ni.currency.Code) || exp.CurrencyCode || "-",
    remark: ni.remark || exp.Remark || "-",
    dppText: formatNumber(exp.AmountDPP),
    vatText: formatNumber(exp.VAT),
    incomeTaxText: formatNumber(exp.IncomeTax),
    correctionText: formatNumber(exp.CorrectionAmount),
    amountText: formatNumber(exp.Amount),
    documents,
  };
}

export function mapInternNoteDetailRows(internalNote) {
  const items = internalNote && Array.isArray(internalNote.items) ? internalNote.items : [];
  const rows = [];

  for (const item of items) {
    const invoice = item.garmentInvoice || {};
    const details = Array.isArray(item.details) ? item.details : [];
    const invoiceNo = invoice.invoiceNo || "-";
    const invoiceDateText = formatDate(invoice.invoiceDate);

    for (const detail of details) {
      const deliveryOrder = detail.deliveryOrder || {};
      const product = detail.product || {};
      const uom = detail.uomUnit || {};
      const productCode = product.Code || "";
      const productName = product.Name || "";
      const productText =
        productCode && productName
          ? `${productCode} - ${productName}`
          : productCode || productName || "-";

      const paymentParts = [deliveryOrder.paymentMethod, deliveryOrder.paymentType].filter(Boolean);

      rows.push({
        invoiceNo,
        invoiceDateText,
        doNo: deliveryOrder.doNo || "-",
        ePONo: detail.ePONo || "-",
        poSerialNumber: detail.poSerialNumber || "-",
        roNo: detail.roNo || "-",
        productText,
        quantityText: formatNumber(detail.quantity),
        uomUnit: uom.Unit || "-",
        pricePerDealUnitText: formatNumber(detail.pricePerDealUnit, "0,000.0000"),
        priceTotalText: formatNumber(detail.priceTotal),
        paymentText: paymentParts.length > 0 ? paymentParts.join(" / ") : "-",
        paymentDueDateText: formatDate(detail.paymentDueDate),
      });
    }
  }

  return rows;
}

@inject(DialogController, PurchasingService)
@useView("./intern-note-detail.html")
export class InternNoteDetail {
  constructor(controller, purchasingService) {
    this.controller = controller;
    this.purchasingService = purchasingService;
    this.loading = false;
    this.errorMessage = "";
    this.summary = buildInternNoteSummary({}, null);
    this.detailRows = [];
    this.activePreview = null;
    this._previewBlobUrl = null;
  }

  async activate(model) {
    this.closePreview();
    this.expedition = model && model.expedition ? model.expedition : {};
    this.summary = buildInternNoteSummary(this.expedition, null);
    this.detailRows = [];
    this.errorMessage = "";

    const internalNoteId = this.expedition.InternalNoteId || this.expedition.internalNoteId || 0;
    if (!internalNoteId) {
      this.errorMessage = "ID Nota Intern tidak tersedia pada baris ini.";
      return;
    }

    this.loading = true;
    try {
      const internalNote = await this.purchasingService.getInternalNoteById(internalNoteId);
      this.summary = buildInternNoteSummary(this.expedition, internalNote);
      this.detailRows = mapInternNoteDetailRows(internalNote);
    } catch (e) {
      this.errorMessage = "Gagal memuat rincian item Nota Intern.";
    } finally {
      this.loading = false;
    }
  }

  deactivate() {
    this.closePreview();
  }

  revokePreviewUrl() {
    if (this._previewBlobUrl) {
      URL.revokeObjectURL(this._previewBlobUrl);
      this._previewBlobUrl = null;
    }
  }

  closePreview() {
    this.revokePreviewUrl();
    this.activePreview = null;
  }

  previewDocument(index) {
    if (this.activePreview && this.activePreview.index === index) {
      this.closePreview();
      return;
    }

    const doc = this.summary.documents && this.summary.documents[index];
    if (!doc || !doc.previewConfig) {
      return;
    }

    const decoded = decodeBase64DataUrl(doc.fileData);
    if (!decoded) {
      alert("Format file dokumen tidak valid untuk preview.");
      return;
    }

    this.revokePreviewUrl();

    if (doc.previewConfig.mode === "excel") {
      try {
        this.activePreview = {
          index,
          mode: "excel",
          title: doc.previewConfig.title,
          fileName: doc.fileName,
          excelHtml: renderExcelHtml(decoded.bytes),
        };
      } catch (error) {
        alert("Gagal membaca file Excel untuk preview.");
      }
      return;
    }

    const blobType = doc.previewConfig.mimeType || decoded.mimeType;
    this._previewBlobUrl = URL.createObjectURL(new Blob([decoded.bytes], { type: blobType }));
    this.activePreview = {
      index,
      mode: doc.previewConfig.mode,
      title: doc.previewConfig.title,
      fileName: doc.fileName,
      url: this._previewBlobUrl,
    };
  }

  downloadDocument(index) {
    const doc = this.summary.documents && this.summary.documents[index];
    if (!doc || !doc.fileData) {
      return;
    }

    const link = document.createElement("a");
    link.href = doc.fileData;
    link.download = doc.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
