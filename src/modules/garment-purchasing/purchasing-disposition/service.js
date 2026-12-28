import { inject, Lazy } from 'aurelia-framework';
import { HttpClient } from 'aurelia-fetch-client';
import { RestService } from '../../../utils/rest-service';
import { Container } from 'aurelia-dependency-injection';
import { Config } from "aurelia-api";

const serviceUri = 'garment-disposition-purchase';
const serviceEPOUri = 'garment-external-purchase-orders';

export class Service extends RestService {

    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "purchasing-azure");
    }

    search(info) {
        var endpoint = `${serviceUri}`;
        return super.list(endpoint, info);
    }

    getById(id) {
        var endpoint = `${serviceUri}/${id}`;
        return super.get(endpoint);
    }

    create(data) {
        var endpoint = `${serviceUri}`;
        return super.post(endpoint, data);
    }

    update(data) {
        var endpoint = `${serviceUri}/${data.Id}`;
        return super.put(endpoint, data);
    }

    delete(data) {
        var endpoint = `${serviceUri}/${data}`;
        return super.delete(endpoint, data);
    }

    getDispositions(info) {
        var endpoint = `${serviceUri}/disposition`;
        return super.list(endpoint, info);
    }

    getPdfById(id) {
        var endpoint = `${serviceUri}/${id}`;
        return super.getPdf(endpoint);
    } 

    post(data) {
        var endpoint = `${serviceUri}/posting`;
        return super.post(endpoint, data);
    }

    searchPaymentDispo(epoNo) {
        var endpoint = `${serviceEPOUri}/by-epo-no/?keyword=${epoNo}`;

        return super.find(endpoint)
            .then(result => {
                return result.data;
            });
    }

    getEPOById(param){
        var endpoint = `${serviceUri}/po-external-id/${param.Id}?supplierId=${param.supplierId}&currencyCode=${param.currencyCode}`
        
        return super.get(endpoint)
    }
}

const servicePurchSectionUri = 'master/purchasing-sections';
export class ServiceCore extends RestService {
    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "core");
    }

    searchSection(info) {
        var endpoint = `${servicePurchSectionUri}`;
        return super.list(endpoint, info);
    }
}

function isBlank(value) {
    return value === null || value === undefined || String(value).trim() === "";
}

function collectErrorMessages(err, keyPrefix) {
    const messages = [];
    if (!err) {
        return messages;
    }

    if (typeof err === "string") {
        if (err.trim()) {
            messages.push(keyPrefix ? `${keyPrefix}: ${err}` : err);
        }
        return messages;
    }

    if (Array.isArray(err)) {
        err.forEach((item, index) => {
            const label = keyPrefix === "DocumentsFile"
                ? `File Dokumen baris ${index + 1}`
                : keyPrefix === "Items"
                    ? `Item baris ${index + 1}`
                    : `${keyPrefix || "Baris"} ${index + 1}`;
            messages.push(...collectErrorMessages(item, label));
        });
        return messages;
    }

    if (typeof err === "object") {
        Object.keys(err).forEach(key => {
            if (key === "statusCode" || key === "apiVersion") {
                return;
            }
            const nextPrefix = key === "DocumentsFile" || key === "Items" ? key : "";
            messages.push(...collectErrorMessages(err[key], nextPrefix));
        });
    }

    return messages;
}

export function validateDispositionDocuments(data, error, existingPaths = []) {
    let isValid = true;
    const safeData = data || {};
    const safeError = error || {};

    const documentsFile = Array.isArray(safeData.DocumentsFile) ? safeData.DocumentsFile : [];
    const documentsFileName = Array.isArray(safeData.DocumentsFileName) ? safeData.DocumentsFileName : [];
    const paths = Array.isArray(existingPaths) ? existingPaths : [];
    const rowCount = Math.max(documentsFile.length, documentsFileName.length);

    if (safeData.PaymentType === "T/T AFTER" && rowCount === 0) {
        safeError.DocumentsFile = "Dokumen harus diisi";
        return false;
    }

    const docErrors = [];
    for (let i = 0; i < rowCount; i++) {
        const fileContent = documentsFile[i];
        const hasExistingPath = Boolean(paths[i] && String(paths[i]).trim() !== "");
        if (isBlank(fileContent) && !hasExistingPath) {
            docErrors[i] = "File harus di-upload";
            isValid = false;
        } else {
            docErrors[i] = "";
        }
    }

    safeError.DocumentsFile = rowCount > 0 ? docErrors : [];
    return isValid;
}

export function validateDispositionBeforeSave(data) {
    const safeData = data || {};
    const error = {};

    if (isBlank(safeData.Category)) {
        error.Category = "Kategori harus diisi";
    }
    if (!safeData.SupplierCode && !safeData.SupplierId) {
        error.Supplier = "Supplier harus diisi";
    }
    if (!safeData.CurrencyCode && !safeData.CurrencyId) {
        error.Currency = "Mata Uang harus diisi";
    }
    if (isBlank(safeData.Bank)) {
        error.Bank = "Bank harus diisi";
    }
    if (isBlank(safeData.ConfirmationOrderNo)) {
        error.ConfirmationOrderNo = "No Order Confirmation harus diisi";
    }
    if (isBlank(safeData.PaymentType)) {
        error.PaymentType = "Term Pembayaran harus diisi";
    }
    if (isBlank(safeData.PaymentDueDate)) {
        error.PaymentDueDate = "Tanggal Jatuh Tempo harus diisi";
    }
    if (isBlank(safeData.ApprovedStaffBy)) {
        error.ApprovedStaffBy = "Nama Staff harus diisi";
    }

    const items = Array.isArray(safeData.Items) ? safeData.Items : [];
    if (items.length === 0) {
        error.itemscount = "Detail item harus diisi";
    } else {
        const isTTAfter = safeData.PaymentType === "T/T AFTER";
        const normPaymentType = String(safeData.PaymentType || "").trim().toUpperCase().replace(/\s+/g, "");
        const isDpDualPath = normPaymentType === "DP+DP"
            || normPaymentType === "DP+BP"
            || normPaymentType === "DP(DOWNPAYMENT)+BP(BALANCEPAYMENT)";
        let hasItemError = false;
        const itemErrors = items.map(item => {
            const rowErr = {};
            const hasDetails = item && Array.isArray(item.Details) && item.Details.length > 0;
            const hasPoOrIn = item && (!isBlank(item.EPONo) || item.EPOId > 0) && (!isTTAfter || !isBlank(item.INNo));
            if (!hasPoOrIn || !hasDetails) {
                rowErr.Epo = isTTAfter
                    ? "No Note Intern / EPO dan detail harus diisi"
                    : "No PO External dan detail harus diisi";
                hasItemError = true;
            } else if (!isTTAfter && !isDpDualPath && !isBlank(item.INNo)) {
                rowErr.Epo = `Nomor Nota Intern (${item.INNo}) tidak berlaku untuk tipe pembayaran ${safeData.PaymentType}`;
                hasItemError = true;
            } else if (isDpDualPath && item.IsDpDualPath && item.DpRemainingAmount !== undefined) {
                const detailsTotal = item.Details.reduce((sum, d) => sum + (Number(d.PaidPrice) || 0), 0);
                const itemTotal = detailsTotal + (Number(item.VatValue) || 0) + (Number(item.IncomeTaxValue) || 0);
                const remaining = Number(item.DpRemainingAmount) || 0;
                if (remaining <= 0.01) {
                    rowErr.Epo = `PO ${item.EPONo} sudah lunas melalui kombinasi Disposisi & NI.`;
                    hasItemError = true;
                } else if (itemTotal > remaining + 0.01) {
                    const fmt = (n) => Number(n || 0).toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                    rowErr.Epo = `Nominal Disposisi (${fmt(itemTotal)}) melebihi sisa belum dibayar (${fmt(remaining)}) setelah pembayaran Disposisi & NI sebelumnya.`;
                    hasItemError = true;
                }
            }
            return rowErr;
        });

        if (hasItemError) {
            error.Items = itemErrors;
        }
    }

    // Validate DocumentsFile without falling back to existing paths alone if backend Update re-uploads files
    validateDispositionDocuments(safeData, error, []);

    const messages = collectErrorMessages(error);
    return {
        isValid: messages.length === 0,
        error,
        messages
    };
}

export function handleDispositionSaveError(e) {
    if (e && e.statusCode == 500) {
        const detail = e.message ? `\nDetail: ${e.message}` : "";
        alert(`Terjadi Kesalahan Pada Sistem!${detail}\nHarap periksa data dan simpan kembali!`);
        return { message: e.message || "Terjadi Kesalahan Pada Sistem" };
    }

    if (typeof e === "string" && e.trim()) {
        alert(`Gagal menyimpan data:\n- ${e}`);
        return { message: e };
    }

    if (e instanceof Error) {
        const msg = e.message || "Terjadi kesalahan saat menghubungi server.";
        alert(`Gagal menyimpan data:\n- ${msg}`);
        return { message: msg };
    }

    if (e && typeof e === "object") {
        const messages = collectErrorMessages(e);
        if (messages.length > 0) {
            alert(`Gagal menyimpan data:\n- ${messages.join("\n- ")}`);
        } else {
            alert("Gagal menyimpan data. Harap periksa kembali input yang ditandai merah.");
        }
        return e;
    }

    alert("Terjadi kesalahan yang tidak diketahui saat menyimpan data.");
    return {};
}
