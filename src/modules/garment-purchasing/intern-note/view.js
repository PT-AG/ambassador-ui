import { inject, Lazy } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service } from './service';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { DocumentActivityLogModal } from '../../../utils/document-activity-log-modal/document-activity-log-modal';


@inject(Router, Service, Dialog)
export class View {
    
    constructor(router, service, dialog) {
        this.router = router;
        this.service = service;
        this.dialog = dialog;
        this.hasCancel = true;
        this.hasEdit = true;
        this.hasDelete = true;
        this.hasRebudget = false;
        this.hasCreateDisposition = false;
        this.hasActivityLog = true;
        this.budgetStatusNotice = "";
    }

    async activate(params) {
        const decoded = Base64Helper.decode(params.id);
        var id = decoded;
        this.hasEdit = true;
        this.hasDelete = true;
        this.data = await this.service.getById(id);
        this.currency = this.data.currency;
        this.supplier = this.data.supplier;
        this.data.isView = true;
        const today = new Date();
        const firstDayOfCurrentMonth = new Date(
            today.getFullYear(),
            today.getMonth(),
            1
        );
        const inDate = new Date(this.data.inDate);
        this.hasDelete = !(inDate < firstDayOfCurrentMonth);
        if (!this.data.isEdit){
            this.hasEdit = false;
            this.hasDelete = false;
        }

        if(this.data.isPosted){
            this.hasEdit = false;
            this.hasDelete = false;
        }

        const hasPaymentVoucher = Boolean(this.data.DPPVATIsPaid || this.data.dppVATIsPaid)
            || Boolean(this.data.IsPphPaid || this.data.isPphPaid)
            || Boolean(this.data.IsCreatedVB || this.data.isCreatedVB);
        const isDpDualPathTerm = (pt) => {
            const norm = String(pt || "").trim().toUpperCase().replace(/\s+/g, "");
            return norm === "DP+DP" || norm === "DP+BP" || norm === "DP(DOWNPAYMENT)+BP(BALANCEPAYMENT)";
        };
        const isTTAfter = (this.data.items || []).some(it =>
            (it.details || []).some(d => d.deliveryOrder && (
                String(d.deliveryOrder.paymentType || "").toUpperCase() === "T/T AFTER" ||
                isDpDualPathTerm(d.deliveryOrder.paymentType)
            ))
        );

        const isRejectedByBudget = !this.data.IsApprovedBudget1
            && this.data.IsApprovedVerification
            && Boolean(this.data.ReasonRejected)
            && this.data.Position == 4
            && !this.data.IsDisposition;

        this.hasRebudget = isRejectedByBudget && this.data.BudgetSubmissionDate == null;
        this.hasCreateDisposition = isTTAfter && Boolean(this.data.IsApprovedVerification) && !this.data.IsDisposition && this.data.Position != 9 && !hasPaymentVoucher;
        this.budgetStatusNotice = isRejectedByBudget
            ? (this.data.BudgetStatusLabel || ("Ditolak oleh Bagian Anggaran (Alasan: " + this.data.ReasonRejected + ")")) + " — Pilih 'Ajukan Budget Bulan Depan' untuk pengajuan ulang atau 'Buat Disposisi' untuk mengalihkan ke Disposisi (T/T AFTER)."
            : "";
    }

    cancel(event) {
        this.router.navigateToRoute('list');
    }

    edit(event) {
        const encoded = Base64Helper.encode(this.data.Id);
        this.router.navigateToRoute('edit', { id: encoded });
    }

    delete(event) {
        this.service.delete(this.data).then(result => {
            this.cancel();
        });
    }

    rebudget(event) {
        if (confirm("Ajukan Budget Bulan Depan?")) {
            this.service.rebudget(this.data.Id)
                .then(result => {
                    alert("Berhasil diajukan untuk periode bulan depan.");
                    this.cancel(event);
                })
                .catch(e => {
                    this.error = e;
                    if (e.statusCode === 500) {
                        alert("Gagal menyimpan, silakan coba lagi!");
                    }
                });
        }
    }

    createDisposition(event) {
        if (confirm("Buat Disposisi Pembayaran (T/T AFTER) dari Nota Intern ini?")) {
            if (this.router && this.router.parent) {
                this.router.parent.navigate('garment-purchasing-disposition/create');
            } else {
                window.location.href = '#/garment-purchasing-disposition/create';
            }
        }
    }

    showActivityLog() {
        this.dialog.show(DocumentActivityLogModal, {
            documentType: "NI",
            id: this.data.Id,
            documentNo: this.data.inNo
        });
    }
}
