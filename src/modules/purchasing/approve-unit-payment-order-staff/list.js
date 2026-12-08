import {inject} from 'aurelia-framework';
import { Service,ServiceCore } from "./service";
import { Router } from 'aurelia-router';
import { AuthService } from "aurelia-authentication";
import moment from 'moment';

@inject(Router, Service,ServiceCore, AuthService)
export class List {
    info = { page: 1, keyword: '' };

    context = ["Rincian", "Cetak PDF"];

    async activate(params, routeConfig, navigationInstruction) {
        const instruction = navigationInstruction.getAllInstructions()[0];
        const parentInstruction = instruction.parentInstruction;
        this.title = parentInstruction.config.title;
        this.type = parentInstruction.config.settings.type;
        
        this.username = null;
        if (this.authService.authenticated) {
            const me = this.authService.getTokenPayload();
            this.username = me.username;
        }
        
        this.filterSection={};
        var filter=`ApprovedStaffBy=="${this.username}"`;
        this.filterSection[`${filter}`]=true
    }

    columns = [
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
                if(data.ReasonRejected) return "DITOLAK dengan alasan: " + data.ReasonRejected;
                if(data.IsApprovedVerification) return "SUDAH DISETUJUI VERIFICATION";
                if(data.IsApprovedKabag) return "SUDAH DISETUJUI MANAGER 2";
                if(data.IsApprovedKasie) return "SUDAH DISETUJUI MANAGER 1";
                if(data.IsApprovedStaff) return "SUDAH DISETUJUI STAFF";
                if(data.isPosted) return "SUDAH DIPOSTING";
                return "DRAFT";
            }
        }
    ];

    rowFormatter(data, index) {
        if (data.ReasonRejected){
            return { classes: "danger" }
        }
        else if (data.isPosted && data.IsApprovedKasie && data.IsApprovedKabag)
            return { classes: "success" }
        else
            return {}
    }

    loader = (info) => {
        var order = {};
        this.filterSection["IsApprovedStaff==false"]=true;
        this.filterSection["IsApprovedStaff==false"]=true;
        this.filterSection["IsPosted==true"]=true;

        if (info.sort)
            order[info.sort] = info.order;
        var arg = {
            page: parseInt(info.offset / info.limit, 10) + 1,
            size: info.limit,
            keyword: info.search,
            select: ["date", "no", "supplier.name", "division.name", "items.unitReceiptNote.no", "items.unitReceiptNote.deliveryOrder.no", "isPosted", "isApprovedKasie", "isApprovedStaff"],
            filter: JSON.stringify(this.filterSection),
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
                    _data.DivisionName = _data.division.name;
                    _data.SupplierName = _data.supplier.name;
                }
                return {
                    total: result.info.total,
                    data: result.data
                }
            });
    }

    constructor(router, service,serviceCore, authService) {
        this.service = service;
        this.router = router;
        this.serviceCore=serviceCore;
        this.authService=authService;
    }

    contextClickCallback(event) {
        var arg = event.detail;
        var data = arg.data;
        switch (arg.name) {
            case "Rincian":
                this.router.navigateToRoute('view', { id: data.Id || data._id });
                break;
            case "Cetak PDF":
                this.service.getPdfById(data._id || data.Id);
                break;
        }
    }

    contextShowCallback(index, name, data) {
        return true;
    }
}