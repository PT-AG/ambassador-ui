import { inject } from 'aurelia-framework';
import { Service, PurchasingService } from "./service";
import { Router } from 'aurelia-router';
import moment from 'moment';
import numeral from 'numeral';
import { Base64Helper } from '../../../utils/base-64-coded-helper';

@inject(Router, Service, PurchasingService)
export class List {
    context = ["Rincian"];
    columns = [
        { field: "dispositionNo", title: "No Disposisi" },
        {
            field: "dispositionDate",
            title: "Tgl Disposisi",
            formatter: function(value, data, index) {
                return moment.utc(value).local().format('DD MMM YYYY');
            },
        },
        {
            field: "paymentDueDate",
            title: "Tgl Jatuh Tempo",
            formatter: function(value, data, index) {
                return moment.utc(value).local().format('DD MMM YYYY');
            },
        },
        { field: "supplier.name", title: "Supplier" },
        // { field: "IncomeTax", title: "PPH" },
        // { field: "Vat", title: "PPN" },
        {
            field: "payToSupplier",
            title: "Total Bayar",
            formatter: function(value, data, index) {
                return numeral(value).format('0,000.00');
            },
            align: 'right'
        },
        { field: "currency.code", title: "Mata Uang" },
        { field: "approvalStatus", title: "Keterangan", sortable: false },
        { field: "CreatedBy", title: "Nama Staff Pembelian" },
    ];

    loader = (info) => {
        let order = {};
        if (info.sort)
            order[info.sort] = info.order;

        let arg = {
            page: parseInt(info.offset / info.limit, 10) + 1,
            size: info.limit,
            keyword: info.search,
            order: order,
            filter: JSON.stringify({ Position: 2 }),
        };

        return this.service.search(arg)
            .then(async result => {
                const rows = result.data || [];
                const idSet = {};
                for (const row of rows) {
                    if (row.dispositionId && Number(row.dispositionId) > 0) {
                        idSet[row.dispositionId] = true;
                    }
                }
                const uniqueIds = Object.keys(idSet);
                const dispMap = {};
                await Promise.all(uniqueIds.map(id =>
                    this.purchasingService.getPDNo(id)
                        .then(disp => { dispMap[id] = disp; })
                        .catch(() => { dispMap[id] = null; })
                ));
                for (const row of rows) {
                    const disp = dispMap[row.dispositionId];
                    if (disp) {
                        row.IsApprovedDirector = disp.IsApprovedDirector;
                        row.ReasonRejected = disp.ReasonRejected;
                        row.RejectedBy = disp.RejectedBy;
                        row.RejectedStage = disp.RejectedStage;
                        if (disp.ReasonRejected) {
                            row.approvalStatus = disp.RejectedStage
                                ? `DITOLAK oleh ${disp.RejectedStage} dengan alasan: ${disp.ReasonRejected}`
                                : `DITOLAK dengan alasan: ${disp.ReasonRejected}`;
                        } else if (disp.IsApprovedDirector) {
                            row.approvalStatus = "SUDAH DISETUJUI DIREKTUR KEUANGAN";
                        } else if (disp.IsApprovedBudget2) {
                            row.approvalStatus = "SUDAH DISETUJUI MANAGER KEUANGAN";
                        } else if (disp.IsApprovedBudget1) {
                            row.approvalStatus = "SUDAH DISETUJUI ANGGARAN";
                        } else if (disp.IsApprovedVerification) {
                            row.approvalStatus = "SUDAH DISETUJUI VERIFIKASI";
                        } else if (disp.IsApprovedKabag) {
                            row.approvalStatus = "SUDAH DISETUJUI MANAGER 2";
                        } else if (disp.IsApprovedKasie) {
                            row.approvalStatus = "SUDAH DISETUJUI MANAGER 1";
                        } else if (disp.IsApprovedStaff) {
                            row.approvalStatus = "SUDAH DISETUJUI STAFF";
                        } else {
                            row.approvalStatus = "BELUM DISETUJUI";
                        }
                    } else {
                        row.approvalStatus = '-';
                    }
                }
                return {
                    total: result.info.total,
                    data: rows
                };
            });
    }

    rowFormatter(data, index) {
        if (data && data.ReasonRejected) return { classes: "danger" };
        if (data && data.IsApprovedDirector) return { classes: "success" };
        return {};
    }

    constructor(router, service, purchasingService) {
        this.service = service;
        this.purchasingService = purchasingService;
        this.router = router;
    }

    contextCallback(event) {
        let arg = event.detail;
        let data = arg.data;
        switch (arg.name) {
            case "Rincian":
                const encoded = Base64Helper.encode(data.Id);
                this.router.navigateToRoute('view', { id: encoded });
                //this.router.navigateToRoute('view', { id: data.Id });
        }
    }

    create() {
        this.router.navigateToRoute('create');
    }
}