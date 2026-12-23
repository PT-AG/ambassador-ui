import { inject } from 'aurelia-framework';
import { Service } from "./service";
import { Router } from 'aurelia-router';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { DocumentActivityLogModal } from '../../../utils/document-activity-log-modal/document-activity-log-modal';
var moment = require("moment");

@inject(Router, Service, Dialog)
export class List {
    dataToBePosted = [];

    rowFormatter(data, index) {
        if (data.ReasonRejected){
            return { classes: "danger" }
        }
        else if (data.IsApprovedKasie && data.TotalAmount > 25000000 && data.IsApprovedKabag) {
            return { classes: "success" }
        } else if (data.IsApprovedKasie && data.TotalAmount <= 25000000) {
            return { classes: "success" }
        }
        else
            return {}
    }
    
    columns = [
        {
            field: "Check", title: "Post", checkbox: true, sortable: false,
            formatter: function (value, data, index) {
                this.checkboxEnabled = !data.isPosted; 
                return "";
            }
        },
        { field: "inNo", title: "No. Nota Intern" },
        {
            field: "inDate", title: "Tanggal Nota Intern", formatter: function (value, data, index){
                return moment(value).format("DD MMM YYYY");
            }
        },
        { field: "supplier.Name", title: "Supplier" },
        { field: "items", title: "List No. Invoice", sortable: false },
        { field: "CreatedBy", title: "Admin Pembelian" },
        { 
            field: "IsPosted", title: "Status", formatter: function(value, data, index) {
                if(data.ReasonRejected && data.IsApprovedVerification) return data.BudgetStatusLabel || (data.BudgetSubmissionDate != null ? "Ditolak oleh Bagian Anggaran (Alasan: " + data.ReasonRejected + ") — Diajukan kembali pada periode " + moment(data.BudgetSubmissionDate).format("MM/YY") : "Ditolak oleh Bagian Anggaran (Alasan: " + data.ReasonRejected + ")");
                if(data.ReasonRejected) return "DITOLAK dengan alasan: " + data.ReasonRejected;
                if(data.IsApprovedBudget1) return "SUDAH DISETUJUI ANGGARAN";
                if(data.IsApprovedVerification) return "SUDAH DISETUJUI VERIFIKASI";
                if(data.IsApprovedKabag) return "SUDAH DISETUJUI MANAGER 2";
                if(data.IsApprovedKasie) return "SUDAH DISETUJUI MANAGER 1";
                if(data.IsApprovedStaff) return "SUDAH DISETUJUI STAFF";
                if(data.isPosted) return "SUDAH DIPOSTING";
                return "DRAFT";
            }
        }
    ];
    
    context = ["Rincian", "Cetak PDF", "Log Aktivitas"];

    loader = (info) => {
        var order = {};
        if (info.sort)
            order[info.sort] = info.order;

        var arg = {
            page: parseInt(info.offset / info.limit, 10) + 1,
            size: info.limit,
            keyword: info.search,
            order: order
        };

        this.saveState({
            pageNumber: arg.page,
            pageSize: arg.size,
            searchText: info.search || "",
            sortName: info.sort || "",
            sortOrder: info.order || "asc"
        });

        return this.service.search(arg)
            .then(result => {
                var data = {}
                data.total = result.info.total;
                data.data = result.data;
                data.data.forEach(s => {
                    s.items.toString = function () {
                        var str = "<ul>";
                        for (var item of s.items) {
                            str += `<li>${item.garmentInvoice.invoiceNo}</li>`;
                        }
                        str += "</ul>";
                        return str;
                    }
                });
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
        this._stateKey = "garment-intern-note-list-state";
        this._keepStateOnLeave = false;
        const saved = this.loadSavedState();
        this.tableOptions = {
            pageSize: saved.pageSize || 25,
            pageNumber: saved.pageNumber || 1,
            searchText: saved.searchText || ""
        };
        if (saved.sortName) {
            this.tableOptions.sortName = saved.sortName;
            this.tableOptions.sortOrder = saved.sortOrder || "asc";
        }
    }

    loadSavedState() {
        try {
            const raw = sessionStorage.getItem(this._stateKey);
            return raw ? (JSON.parse(raw) || {}) : {};
        } catch (e) {
            return {};
        }
    }

    saveState(state) {
        try {
            sessionStorage.setItem(this._stateKey, JSON.stringify(state));
        } catch (e) { }
    }

    deactivate() {
        if (!this._keepStateOnLeave) {
            try {
                sessionStorage.removeItem(this._stateKey);
            } catch (e) { }
        }
        this._keepStateOnLeave = false;
    }

    create() {
        this._keepStateOnLeave = true;
        this.router.navigateToRoute('create');
    }

    contextClickCallback(event) {
        var arg = event.detail;
        var data = arg.data;
        switch (arg.name) {
            case "Rincian":
                this._keepStateOnLeave = true;
                const encoded = Base64Helper.encode(data.Id);
                this.router.navigateToRoute('view', { id: encoded });
                break;
            case "Cetak PDF":
                this.service.getPdfById(data.Id);
                break;
            case "Log Aktivitas":
                this.dialog.show(DocumentActivityLogModal, {
                    documentType: "NI",
                    id: data.Id,
                    documentNo: data.inNo
                });
                break;
        }
    }

	checkStatus(data) {
        var items = data.items || [];
        var isCetak = true;

        var totalAmount = 0;
        for(var item of items){
            if(item.garmentInvoice && item.garmentInvoice.items){
                for(var invItem of item.garmentInvoice.items){
                    for(var detail of invItem.details){
                        totalAmount += (detail.priceTotal || detail.PriceTotal || 0);
                    }
                }
            }
            
            for(var detail of item.details){
                var deliveryOrderItems = detail.deliveryOrder.items || [];
                var invoiceItems = item.garmentInvoice.items || [];
                var received=[];
                for(var invoiceItem of invoiceItems){
                    for(var det of invoiceItem.details){
                        for(let coba of deliveryOrderItems){
                            for(let deliveryOrderDetail of coba.fulfillments){
                                if(deliveryOrderDetail.Id == det.dODetailId){
                                    if(!received[deliveryOrderDetail.Id]){
                                        received[deliveryOrderDetail.Id]=deliveryOrderDetail.receiptQuantity;
                                    } else{
                                        received[deliveryOrderDetail.Id] +=deliveryOrderDetail.receiptQuantity;
                                    }
                                }
                            }
                        }
                    }
                }
                for(var flag of received){
                    if(flag===0){
                        isCetak = false;
                        break;
                    }
                }
            }
        }

        if (isCetak === false) {
            return false;
        }

        var isKasie = data.IsApprovedKasie;
        var isKabag = data.IsApprovedKabag;
        var isPosted = data.isPosted;

        if (totalAmount >= 25000000) {
            return isPosted && isKasie && isKabag;
        } else {
            return isPosted && isKasie;
        }
    }

    contextShowCallback(index, name, data) {
        switch (name) {
            case "Cetak PDF":
                return this.checkStatus(data);
            default:
                return true;
        }
    }
    
    posting() {
        if (this.dataToBePosted.length > 0) {
            if (confirm(`Posting ${this.dataToBePosted.length} data?`)) {
                var list = this.dataToBePosted.map(d => {
                    return { 
                        Id: d.Id, 
                        INNo: d.INNo 
                    } 
                });

                this.service.post(list)
                    .then(result => {
                        alert("Data berhasil diposting");
                        this.table.refresh();
                        this.dataToBePosted = [];
                    })
                    .catch(e => {
                        this.error = e;
                    })
            }
        }
    }
}
