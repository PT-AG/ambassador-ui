import { inject, useView } from "aurelia-framework";
import { DialogController } from "aurelia-dialog";
import moment from "moment";
import numeral from "numeral";
import XLSX from "xlsx";
import { Service } from "../service";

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

function getDocumentPreviewConfig(fileName) {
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

function buildSpbSummary(expedition, upo) {
  const exp = expedition || {};
  const u = upo || {};
  const files = Array.isArray(u.DocumentsFile) ? u.DocumentsFile : [];
  const fileNames = Array.isArray(u.DocumentsFileName) ? u.DocumentsFileName : [];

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

  const totalPaid = Number(exp.TotalPaid || 0);
  const vat = Number(exp.Vat || 0);
  const incomeTax = Number(exp.IncomeTax || 0);
  const dpp = totalPaid - vat;
  const incomeTaxBy = (exp.IncomeTaxBy || u.incomeTaxBy || "").toUpperCase();
  const isSupplierIncomeTax = incomeTaxBy === "SUPPLIER";
  const netSupplierPayment = isSupplierIncomeTax ? Math.max(0, totalPaid - incomeTax) : totalPaid;
  const incomeTaxLabel = incomeTaxBy
    ? (isSupplierIncomeTax ? "PPh (Ditanggung Supplier)" : "PPh (Ditanggung Perusahaan)")
    : "PPh";

  return {
    upoNo: exp.UnitPaymentOrderNo || u.no || "-",
    upoDateText: formatDate(exp.UPODate || u.date),
    dueDateText: formatDate(exp.DueDate || u.dueDate),
    invoiceNo: exp.InvoiceNo || u.invoiceNo || "-",
    supplierName: exp.SupplierName || (u.supplier && u.supplier.name) || "-",
    divisionName: exp.DivisionName || (u.division && u.division.name) || "-",
    currencyCode: exp.Currency || (u.currency && u.currency.code) || "-",
    remark: u.remark || exp.Remark || "-",
    dppText: formatNumber(dpp),
    vatText: formatNumber(vat),
    incomeTaxLabel,
    incomeTaxText: formatNumber(incomeTax),
    totalPaidText: formatNumber(totalPaid),
    netSupplierPaymentText: formatNumber(netSupplierPayment),
    documents,
  };
}

function mapSpbDetailRows(expeditionDetail) {
  const items = expeditionDetail && Array.isArray(expeditionDetail.Items) ? expeditionDetail.Items : [];
  return items.map((item) => ({
    unitName: item.UnitName || "-",
    productName: item.ProductName || "-",
    quantityText: formatNumber(item.Quantity),
    uom: item.Uom || "-",
    priceText: formatNumber(item.Price),
  }));
}

@inject(DialogController, Service)
@useView("./unit-payment-order-detail.html")
export class UnitPaymentOrderDetail {
  constructor(controller, acceptanceService) {
    this.controller = controller;
    this.acceptanceService = acceptanceService;
    this.loading = false;
    this.errorMessage = "";
    this.summary = buildSpbSummary({}, null);
    this.detailRows = [];
    this.activePreview = null;
    this._previewBlobUrl = null;
  }

  activate(model) {
    this.closePreview();
    this.expedition = model && model.expedition ? model.expedition : {};
    this.summary = buildSpbSummary(this.expedition, null);
    this.detailRows = [];
    this.errorMessage = "";

    const expeditionId = this.expedition.Id || 0;
    const upoNo = this.expedition.UnitPaymentOrderNo || "";
    if (!expeditionId) {
      this.errorMessage = "ID Ekspedisi SPB tidak tersedia pada baris ini.";
      return;
    }

    this.loadDetails(expeditionId, upoNo);
  }

  async loadDetails(expeditionId, upoNo) {
    this.loading = true;
    try {
      const [expeditionDetail, upoSearch] = await Promise.all([
        this.acceptanceService.getExpeditionByIdSilent(expeditionId),
        upoNo ? this.acceptanceService.searchUnitPaymentOrderSilent(upoNo).catch(() => null) : Promise.resolve(null),
      ]);

      let fullUpo = null;
      const firstUpo = upoSearch && Array.isArray(upoSearch.data) && upoSearch.data[0];
      const upoId = firstUpo ? (firstUpo._id || firstUpo.Id) : 0;
      if (upoId) {
        fullUpo = await this.acceptanceService.getUnitPaymentOrderByIdSilent(upoId).catch(() => firstUpo);
      }

      const mergedExp = Object.assign({}, this.expedition, expeditionDetail || {});
      this.summary = buildSpbSummary(mergedExp, fullUpo);
      this.detailRows = mapSpbDetailRows(mergedExp);
    } catch (e) {
      this.errorMessage = "Gagal memuat rincian item SPB.";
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
