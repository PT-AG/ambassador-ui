import { inject } from 'aurelia-framework';
import { Service } from "./service";
import { Router, activationStrategy } from 'aurelia-router';
import moment from 'moment';
import numeral from 'numeral';
import { Base64Helper } from '../../../utils/base-64-coded-helper';

const stageFilters = {
    staff: { IsApprovedStaff: false },
    manager1: { IsApprovedStaff: true, IsApprovedKasie: false },
    manager2: { IsApprovedStaff: true, IsApprovedKasie: true, IsApprovedKabag: false },
    verification: { IsApprovedStaff: true, IsApprovedKasie: true, IsApprovedKabag: true, IsApprovedVerification: false, Position: 2 },
    budget1: { IsApprovedStaff: true, IsApprovedKasie: true, IsApprovedKabag: true, IsApprovedVerification: true, IsApprovedBudget1: false },
    budget2: { IsApprovedStaff: true, IsApprovedKasie: true, IsApprovedKabag: true, IsApprovedVerification: true, IsApprovedBudget1: true, IsApprovedBudget2: false },
    director: { IsApprovedStaff: true, IsApprovedKasie: true, IsApprovedKabag: true, IsApprovedVerification: true, IsApprovedBudget1: true, IsApprovedBudget2: true, IsApprovedDirector: false }
};

@inject(Router, Service)
export class List {
    context = ["Rincian", "Cetak PDF"];

    columns = [
        { field: "DispositionNo", title: "Nomor Disposisi Pembayaran" },
        {
            field: "CreatedUtc", title: "Tanggal Disposisi", formatter: function (value, data, index) {
                return moment(value).format("DD MMM YYYY");
            }
        },
        { field: "Category.name", title: "Kategori" },
        { field: "Supplier.name", title: "Supplier" },
        { field: "Currency.code", title: "Mata Uang" },
        {
            field: "PaymentDueDate", title: "Tanggal Jatuh Tempo", formatter: function (value, data, index) {
                return moment(value).format("DD MMM YYYY");
            }
        },
        {
            field: "Amount", title: "Nominal Disposisi", sortable: false, formatter: function (value, data, index) {
                return numeral(value || 0).format("0,000.00");
            }
        },
        { field: "externalPurchaseOrderNo", title: "Nomor External Purchase Order", sortable: false },
        {
            field: "ApprovalStatus", title: "Status", sortable: false, formatter: function (value, data, index) {
                if (data.ReasonRejected) {
                    return data.RejectedStage
                        ? `DITOLAK oleh ${data.RejectedStage} dengan alasan: ${data.ReasonRejected}`
                        : `DITOLAK dengan alasan: ${data.ReasonRejected}`;
                }
                if (data.IsApprovedDirector) return "SUDAH DISETUJUI DIREKTUR KEUANGAN";
                if (data.IsApprovedBudget2) return "SUDAH DISETUJUI MANAGER KEUANGAN";
                if (data.IsApprovedBudget1) return "SUDAH DISETUJUI ANGGARAN";
                if (data.IsApprovedVerification) return "SUDAH DISETUJUI VERIFIKASI";
                if (data.IsApprovedKabag) return "SUDAH DISETUJUI MANAGER 2";
                if (data.IsApprovedKasie) return "SUDAH DISETUJUI MANAGER 1";
                if (data.IsApprovedStaff) return "SUDAH DISETUJUI STAFF";
                return "BELUM DISETUJUI";
            }
        },
    ];

    loader = (info) => {
        var order = {};
        if (info.sort)
            order[info.sort] = info.order;
        var arg = {
            page: parseInt(info.offset / info.limit, 10) + 1,
            size: info.limit,
            keyword: info.search,
            order: order,
            filter: JSON.stringify(this.filter || {})
        };

        return this.service.search(arg)
            .then(result => {
                for (var _data of result.data) {
                    var epoList = (_data.Items || []).map(item => `<li>${item.EPONo}</li>`);
                    var unique = epoList.filter((item, idx) => epoList.indexOf(item) === idx);
                    _data.externalPurchaseOrderNo = `<ul>${unique.join("")}</ul>`;
                }
                return {
                    total: result.info.total,
                    data: result.data
                };
            });
    }

    constructor(router, service) {
        this.router = router;
        this.service = service;
    }

    determineActivationStrategy() {
        return activationStrategy.replace;
    }

    activate(params, routeConfig, navigationInstruction) {
        const instruction = navigationInstruction.getAllInstructions()[0];
        const parentInstruction = instruction.parentInstruction;
        this.title = parentInstruction.config.title;
        this.type = parentInstruction.config.settings.type;
        this.filter = stageFilters[this.type] || {};
    }

    contextClickCallback(event) {
        var arg = event.detail;
        var data = arg.data;
        switch (arg.name) {
            case "Rincian":
                this.router.navigateToRoute('view', { id: Base64Helper.encode(data.Id) });
                break;
            case "Cetak PDF":
                this.service.getPdfById(data.Id);
                break;
        }
    }

    rowFormatter(data, index) {
        if (data && data.ReasonRejected) return { classes: "danger" };
        if (data && data.IsApprovedDirector) return { classes: "success" };
        return {};
    }
}
