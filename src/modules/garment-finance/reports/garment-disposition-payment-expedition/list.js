import { inject } from "aurelia-framework";
import moment from "moment";
import numeral from "numeral";
import { Service } from "./service";
const SupplierLoader = require("../../../../loader/garment-supplier-loader");
const AccountLoader = require("../../../../loader/account-loader");
const DispositionLoader = require("../../shared/disposition-note-loader");
const PurchaseOrderExternalLoader = require("../../../../loader/garment-purchase-order-external-loader");

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const formatDate = (value) => (value ? moment(value).format("DD MMM YYYY") : "-");
const formatText = (value) => (value ? value : "-");
const formatNumber = (value) => numeral(value || 0).format("0,0.00");

const parseLines = (value) => {
  if (value === null || value === undefined || value === "") return [];
  return String(value)
    .split(/\r?\n/)
    .map((line) => line.replace(/^-\s+/, "").trim())
    .filter(Boolean);
};

const formatMultilineDate = (value) => {
  const lines = parseLines(value);
  if (!lines.length) return "-";
  return lines
    .map((line) => {
      const parsed = moment(line, ["DD/MM/YYYY", moment.ISO_8601, "YYYY-MM-DD"], true);
      return parsed.isValid() ? parsed.format("DD MMM YYYY") : escapeHtml(line);
    })
    .join("<br>");
};

const formatMultilineText = (value) => {
  const lines = parseLines(value);
  if (!lines.length) return "-";
  return lines.map((line) => escapeHtml(line)).join("<br>");
};

const formatMultilineAmount = (value) => {
  const lines = parseLines(value);
  if (!lines.length) return "-";
  return lines
    .map((line) => {
      const parsed = numeral(line).value();
      return parsed !== null && !Number.isNaN(parsed) ? numeral(parsed).format("0,0.00") : escapeHtml(line);
    })
    .join("<br>");
};

@inject(Service)
export class List {
  columns = [
    [
      { field: "DispositionNoteNo", title: "No. Disposisi", rowspan: 2 },
      {
        field: "DispositionNoteDate",
        title: "Tgl. Disposisi",
        formatter: formatDate,
        rowspan: 2,
      },
      {
        field: "DispositionNoteDueDate",
        title: "Tgl. Jatuh Tempo",
        formatter: formatDate,
        rowspan: 2,
      },
      { field: "ProformaNo", title: "Nomor Proforma", formatter: formatText, rowspan: 2 },
      { field: "SupplierName", title: "Supplier", formatter: formatText, rowspan: 2, align: "left", width: "180px" },
      { field: "CurrencyCode", title: "Mata Uang", formatter: formatText, rowspan: 2 },
      { field: "CurrencyRate", title: "Kurs", formatter: formatNumber, rowspan: 2, align: "right" },
      { title: "Jumlah", colspan: 5, align: "center" },
      { field: "CategoryName", title: "Kategori", formatter: formatText, rowspan: 2 },
      { field: "PositionDescription", title: "Posisi", formatter: formatText, rowspan: 2 },
      { field: "SendToPurchasingRemark", title: "Alasan Retur", formatter: formatText, rowspan: 2 },
      {
        field: "SendToVerificationDate",
        title: "Tanggal Pembelian Kirim",
        formatter: formatDate,
        rowspan: 2,
      },
      { field: "Remark", title: "Keterangan", formatter: formatText, rowspan: 2 },
      { title: "Verifikasi", colspan: 2 },
      { field: "VerifiedBy", title: "Verifikator", formatter: formatText, rowspan: 2 },
      { title: "Kasir", colspan: 5 },
      { field: "ExternalPurchaseOrderNo", title: "PO Eksternal", formatter: formatText, rowspan: 2 },
      {
        field: "DispositionQuantity",
        title: "Qty Disposisi",
        rowspan: 2,
        formatter: formatNumber,
        align: "right",
      },
      { field: "DeliveryOrderNo", title: "Nomor Surat Jalan", formatter: formatText, rowspan: 2 },
      {
        field: "DeliveryOrderQuantity",
        title: "Qty Surat Jalan",
        rowspan: 2,
        formatter: formatNumber,
        align: "right",
      },
      { field: "PaymentBillsNo", title: "Nomor BP Kecil", formatter: formatText, rowspan: 2 },
      { field: "BillsNo", title: "Nomor BP Besar", formatter: formatText, rowspan: 2 },
      { field: "CustomsNoteNo", title: "Nomor Beacukai", formatter: formatText, rowspan: 2 },
      {
        field: "CustomsNoteDate",
        title: "Tanggal Beacukai",
        formatter: formatDate,
        rowspan: 2,
      },
      { field: "UnitReceiptNoteNo", title: "Nomor Bon Terima", formatter: formatText, rowspan: 2 },
      { field: "InternalNoteNo", title: "Nomor Nota Intern", formatter: formatText, rowspan: 2 },
      {
        field: "InternalNoteDate",
        title: "Tanggal Nota Intern",
        formatter: formatDate,
        rowspan: 2,
      },
      { field: "SendToVerificationby", title: "Staff Ekspedisi", formatter: formatText, rowspan: 2 },
      { field: "PurchaseBy", title: "Staff Pembelian", formatter: formatText, rowspan: 2 },
    ],
    [
      { field: "DPPAmount", title: "DPP", formatter: formatNumber, align: "right" },
      { field: "VATAmount", title: "PPN", formatter: formatNumber, align: "right" },
      { field: "IncomeTaxAmount", title: "PPh", formatter: formatNumber, align: "right" },
      { field: "OthersExpenditureAmount", title: "Biaya Lain-lain", formatter: formatNumber, align: "right" },
      { field: "TotalAmount", title: "Total", formatter: formatNumber, align: "right" },
      { field: "VerificationAcceptedDate", title: "Tgl Terima", formatter: formatDate },
      { field: "VerifiedDate", title: "Tgl Kirim", formatter: formatDate },
      { field: "CashierAcceptedDate", title: "Tgl Terima", formatter: formatDate },
      { field: "BankExpenditureNoteDate", title: "Tgl Bayar", formatter: formatMultilineDate },
      { field: "BankExpenditureNoteNo", title: "No Bukti Pengeluaran Bank", formatter: formatMultilineText },
      { field: "PaidAmount", title: "Nominal Yang Dibayar", formatter: formatMultilineAmount, align: "right" },
      { field: "CurrencyCode", title: "Mata Uang", formatter: formatText },
    ],
  ];

  controlOptions = {
    label: {
      length: 4,
    },
    control: {
      length: 4,
    },
  };

  tableOptions = {
    showColumns: false,
    search: false,
    showToggle: false,
    sortable: false,
  };

  constructor(service) {
    this.service = service;
    this.info = {};
    this.error = {};
    this.data = [];
    this.flag = false;
  }

  async bind() {
    this.positionOptions = await this.service.getPosition().then((response) => response.data);
  }

  get poEksLoader() {
    return PurchaseOrderExternalLoader;
  }

  poEksLoaderView = (purchaseOrderExternal) => {
    return purchaseOrderExternal.EPONo;
  };

  get supplierLoader() {
    return SupplierLoader;
  }

  supplierView = (supplier) => {
    return supplier.code + " - " + supplier.name;
  };

  buildParams() {
    const dispositionId = this.info && this.info.dispositionNote ? this.info.dispositionNote.Id : 0;
    const supplierId = this.info && this.info.supplier ? this.info.supplier.Id : 0;
    const epoId = this.info && this.info.purchaseOrderExternal ? this.info.purchaseOrderExternal.Id : 0;
    const position = this.info && this.info.position ? this.info.position.Value : 0;
    const startDate =
      this.info.startDate && this.info.startDate != "Invalid Date"
        ? moment(this.info.startDate).format("YYYY-MM-DD")
        : "";
    const endDate =
      this.info.endDate && this.info.endDate != "Invalid Date"
        ? moment(this.info.endDate).format("YYYY-MM-DD")
        : "";
    const purchasingStaff = this.info && this.info.account ? this.info.account.username : "";

    return { dispositionId, epoId, supplierId, position, startDate, endDate, purchasingStaff };
  }

  loader = () => {
    const params = this.buildParams();
    if (!params.startDate) delete params.startDate;
    if (!params.endDate) delete params.endDate;

    return this.flag
      ? this.service.search(params).then((result) => {
          const rows = result && result.data ? result.data : [];
          return {
            total: rows.length,
            data: rows,
          };
        })
      : { total: 0, data: [] };
  };

  search() {
    this.error = {};
    this.flag = true;
    this.tableList.refresh();
  }

  excel() {
    this.service.getXls(this.buildParams());
  }

  reset() {
    this.flag = false;
    this.info.supplier = undefined;
    this.info.purchaseOrderExternal = undefined;
    this.info.position =
      this.positionOptions && this.positionOptions.length ? this.positionOptions[0] : undefined;
    this.info.dispositionNote = undefined;
    this.info.startDate = null;
    this.info.endDate = null;
    this.info.account = undefined;
    this.data = [];
    this.tableList.refresh();
  }

  get accountLoader() {
    return AccountLoader;
  }

  get dispositionLoader() {
    return DispositionLoader;
  }
}
