import { inject } from 'aurelia-framework';
import { Service } from "./service";
import { Router } from 'aurelia-router';
import moment from 'moment';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { DocumentActivityLogModal } from '../../../utils/document-activity-log-modal/document-activity-log-modal';

@inject(Router, Service, Dialog)
export class List {
    dataToBePosted = [];

    info = { page: 1, keyword: '' };

    context = ["Rincian", "Cetak PDF", "Log Aktivitas"]

    rowFormatter(data, index) {
        if (data.ReasonRejected){
            return { classes: "danger" }
        }
        else if (data.isPosted && data.IsApprovedKasie && data.IsApprovedKabag)
            return { classes: "success" }
        else
            return {}
    }

    columns = [
        {
            field: "isPosting", title: "Post", checkbox: true, sortable: false,
            formatter: function (value, data, index) {
                this.checkboxEnabled = !data.isPosted;
                return ""
            }
        },
        // [Archived 78be6890] DivisionName column was hidden:
        // // { field: "DivisionName", title: "Divisi" },
        { field: "DivisionName", title: "Divisi" },
        { field: "SupplierName", title: "Supplier" },
        {
            field: "date", title: "Tanggal Surat Perintah Bayar", formatter: function (value, data, index) {
                return moment(value).format("DD MMM YYYY");
            }
        },
        { field: "UPONo", title: "Nomor Surat Perintah Bayar" },
        { field: "unitReceiptNoteNo", title: "List Nomor Bon Unit-Nomor Surat Jalan", sortable: false },
        {
            field: "isPosted", title: "Status",
            formatter: function (value, data, index) {
                if(data.ReasonRejected && data.IsApprovedVerification) return data.BudgetStatusLabel || (data.BudgetSubmissionDate != null ? "Ditolak oleh Bagian Anggaran (Alasan: " + data.ReasonRejected + ") — Diajukan kembali pada periode " + moment(data.BudgetSubmissionDate).format("MM/YY") : "Ditolak oleh Bagian Anggaran (Alasan: " + data.ReasonRejected + ")");
                if(data.ReasonRejected && data.position == 6) return "Ditolak oleh Bagian Verifikasi (Alasan: " + data.ReasonRejected + ")";
                if(data.ReasonRejected) return "DITOLAK dengan alasan: " + data.ReasonRejected;
                if(data.IsApprovedBudget1) return "SUDAH DISETUJUI ANGGARAN";
                if(data.IsApprovedVerification) return "SUDAH DISETUJUI VERIFICATION";
                if(data.IsApprovedKabag) return "SUDAH DISETUJUI MANAGER 2";
                if(data.IsApprovedKasie) return "SUDAH DISETUJUI MANAGER 1";
                if(data.IsApprovedStaff) return "SUDAH DISETUJUI STAFF";
                if(data.isPosted) return "SUDAH DIPOSTING";
                return "DRAFT";
            }
        },
        {
            field: "IsDisposition", title: "Status Pembayaran", sortable: false,
            formatter: function (value, data, index) {
                if (data.IsDisposition || data.isDisposition || data.position == 9) return "Disposisi";
                if (data.IsApprovedVerification) return "SPB";
                return "-";
            }
        }
    ];

    loader = (info) => {
        var order = {};
        if (info.sort)
            order[info.sort] = info.order;
        var arg = {
            page: parseInt(info.offset / info.limit, 10) + 1,
            size: info.limit,
            keyword: info.search,
            select: ["date", "no", "supplier.name", "division.name", "items.unitReceiptNote.no", "items.unitReceiptNote.deliveryOrder.no", "isPosted", "IsApprovedKasie", "IsApprovedKabag", "items.unitReceiptNote.items.PriceTotal"],
            order: order
        }

        return this.service.search(arg)
            .then(result => {
                for (var _data of result.data) {
                    var btuNo = _data.items.map(function (item) {
                        return `<li>${item.unitReceiptNote.no} - ${item.unitReceiptNote.deliveryOrder.no} </li>`;
                    });
                    _data.unitReceiptNoteNo = `<ul>${btuNo.join()}</ul>`;
                    _data.UPONo = _data.no;
                    _data.DivisionName = _data.division ? _data.division.name : "-";
                    _data.SupplierName = _data.supplier.name;
                }
                return {
                    total: result.info.total,
                    data: result.data
                }
            });
    }

    constructor(router, service, dialog) {
        this.service = service;
        this.router = router;
        this.dialog = dialog;
    }

    contextClickCallback(event) {
        var arg = event.detail;
        var data = arg.data;
        switch (arg.name) {
            case "Rincian":
                const encoded = Base64Helper.encode(data._id);
                this.router.navigateToRoute('view', { id: encoded });
                //this.router.navigateToRoute('view', { id: data.Id });
                break;
            case "Cetak PDF":
                this.service.getPdfById(data._id);
                break;
            case "Log Aktivitas":
                this.dialog.show(DocumentActivityLogModal, {
                    documentType: "SPB",
                    id: data._id,
                    documentNo: data.UPONo || data.no
                });
                break;
        }
    }

    contextShowCallback(index, name, data) {
        switch (name) {
            case "Cetak PDF":
                let totalAmount = 0;
                if (data.items) {
                    data.items.forEach(item => {
                        if (item.unitReceiptNote && item.unitReceiptNote.items) {
                            item.unitReceiptNote.items.forEach(urnItem => {
                                totalAmount += (urnItem.PriceTotal || 0);
                            });
                        }
                    });
                }

                if (totalAmount <= 3000000) {
                    return data.isPosted && data.IsApprovedKasie;
                } else {
                    return data.isPosted && data.IsApprovedKasie && data.IsApprovedKabag;
                }

            default:
                return true;
        }
    }

    create() {
        this.router.navigateToRoute('create');
    }

    posting() {
        if (this.dataToBePosted.length > 0) {
            this.service.post(this.dataToBePosted).then(result => {
                this.table.refresh();
            }).catch(e => {
                this.error = e;
            })
        }
    }
}