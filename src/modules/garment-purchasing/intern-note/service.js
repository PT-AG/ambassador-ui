import { inject, Lazy } from 'aurelia-framework';
import { HttpClient } from 'aurelia-fetch-client';
import { RestService } from '../../../utils/rest-service';
import { Container } from 'aurelia-dependency-injection';
import { Config } from "aurelia-api";


const serviceUri = 'garment-intern-notes';
const invoiceNoteUri = 'garment-invoices/no-intern-note';

export class Service extends RestService {

    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "purchasing-azure");
    }

    search(info) {
        var endpoint = `${serviceUri}/by-user`;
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
        var endpoint = `${serviceUri}/${data.Id}`;
        return super.delete(endpoint, data);
    }

    getPdfById(id) {
        var endpoint = `${serviceUri}/pdf/${id}`;
        return super.getPdf(endpoint);
    }

    getInvoiceNote(filter) {
        var endpoint = `${invoiceNoteUri}`;
        return super.list(endpoint, { filter: JSON.stringify(filter) });
    }

    getGarmentInvoiceById(id){
        var endpoint = `garment-invoices/${id}`;
        return super.get(endpoint);
    }

    post(data) {
        var endpoint = `${serviceUri}/posting`;
        return super.post(endpoint, data);
    }

    rebudget(id) {
        var endpoint = `${serviceUri}/re-budgeting/${id}`;
        return super.post(endpoint, null);
    }
}

export function getInternNotePaymentStatus(data) {
    if (!data || !data.IsApprovedVerification) {
        return "";
    }
    return (data.IsDisposition || data.Position === 9) ? "Disposisi" : "NI";
}

function collectInternNoteErrorMessages(err, seen) {
    var messages = [];
    if (!err) {
        return messages;
    }
    if (typeof err === "string") {
        var trimmed = err.trim();
        if (trimmed && !seen[trimmed]) {
            seen[trimmed] = true;
            messages.push(trimmed);
        }
        return messages;
    }
    if (Array.isArray(err)) {
        err.forEach(function (item) {
            messages = messages.concat(collectInternNoteErrorMessages(item, seen));
        });
        return messages;
    }
    if (typeof err === "object") {
        Object.keys(err).forEach(function (key) {
            if (key === "statusCode" || key === "apiVersion") {
                return;
            }
            messages = messages.concat(collectInternNoteErrorMessages(err[key], seen));
        });
    }
    return messages;
}

export function handleInternNoteSaveError(e) {
    if (e && e.statusCode === 500) {
        alert("Gagal menyimpan, silakan coba lagi!");
        return { message: e.message || "Gagal menyimpan" };
    }

    var messages = collectInternNoteErrorMessages(e, {});
    if (messages.length > 0) {
        alert("Gagal menyimpan Nota Intern:\n- " + messages.join("\n- "));
    } else {
        alert("Gagal menyimpan Nota Intern. Harap periksa kembali input yang ditandai merah.");
    }
    return e || {};
}