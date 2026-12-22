import { inject, Lazy } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service, AzureService } from './service';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { DocumentActivityLogModal } from '../../../utils/document-activity-log-modal/document-activity-log-modal';

@inject(Router, Service, AzureService, Dialog)
export class View {
    hasCancel = true;
    hasEdit = true;
    hasDelete = true;
    hasCreate = false;
    hasCreateDisposition = false;
    hasRebudget = false;
    hasActivityLog = true;
    budgetStatusNotice = "";

    constructor(router, service, azureService, dialog) {
        this.router = router;
        this.service = service;
        this.azureService = azureService;
        this.dialog = dialog;
    }

    async activate(params) {
        const decoded = Base64Helper.decode(params.id);
        var id = decoded;
        this.data = await this.service.getById(id);
        if (this.data.division) {
            this.selectedDivision = this.data.division;
        }
        if (this.data.supplier) {
            this.selectedSupplier = this.data.supplier;
        }
        if (this.data.category) {
            this.selectedCategory = this.data.category;
        }
        if (this.data.currency) {
            this.selectedCurrency = this.data.currency;
        }
        if (this.data.incomeTax) {
            this.selectedIncomeTax = this.data.incomeTax;
        }

        if (this.data.vatTax) {
            this.selectedVatTax = this.data.vatTax;
        }

        let totalAmount = 0;
        if (this.data.items) {
            for (let item of this.data.items) {
                if (item.unitReceiptNote && item.unitReceiptNote.items) {
                    for (let urnItem of item.unitReceiptNote.items) {
                        totalAmount += (urnItem.PriceTotal || 0);
                    }
                }
            }
        }

        this.hasEdit = true;
        this.hasDelete = true;

        const today = new Date();
        const firstDayOfCurrentMonth = new Date(
            today.getFullYear(),
            today.getMonth(),
            1
        );
        const date = new Date(this.data.date);
        if(date < firstDayOfCurrentMonth){
            this.hasDelete = false;
            this.hasEdit = false;
        }
        
        if (this.data.isPosted) {
            this.hasEdit = false;
            this.hasDelete = false;
        }

        // if (this.data.items) {
        //     // this.isCorrection = this.data.items
        //     //     .map((item) => {
        //     //         return item.unitReceiptNote.items
        //     //             .map((urnItem) => urnItem.correction.length > 0)
        //     //             .reduce((prev, curr, index) => {
        //     //                 return prev || curr
        //     //             }, false);
        //     //     })
        //     //     .reduce((prev, curr, index) => {
        //     //         return prev || curr
        //     //     }, false);


        //     // if (!this.isCorrection) {
        //     //     this.hasEdit = true;
        //     //     this.hasDelete = true;
        //     // }
        // }

        // if (this.data.position !== 1 && this.data.position !== 6) {
        //     this.hasEdit = false;
        //     this.hasDelete = false;
        // }

        const isDisposition = Boolean(this.data.IsDisposition || this.data.isDisposition || this.data.position == 9);
        if (this.data.IsCorrection || isDisposition) {
            this.hasEdit = false;
            this.hasDelete = false;
        }

        this.hasCreateDisposition = Boolean(this.data.IsApprovedVerification) && !this.data.isPaid && !isDisposition;

        const isRejectedByBudget = !this.data.IsApprovedBudget1
            && this.data.IsApprovedVerification
            && Boolean(this.data.ReasonRejected)
            && !isDisposition;

        this.hasRebudget = isRejectedByBudget && this.data.BudgetSubmissionDate == null;
        this.budgetStatusNotice = isRejectedByBudget
            ? (this.data.BudgetStatusLabel || ("Ditolak oleh Bagian Anggaran (Alasan: " + this.data.ReasonRejected + ")")) + " — Pilih 'Ajukan Budget Bulan Depan' untuk pengajuan ulang atau 'Buat Disposisi' untuk mengalihkan ke Disposisi."
            : "";
    }

    rebudget(event) {
        if (confirm("Ajukan Budget Bulan Depan?")) {
            this.service.rebudget(this.data._id)
                .then(() => {
                    alert("Berhasil diajukan untuk periode bulan depan.");
                    this.cancel(event);
                })
                .catch(e => {
                    this.error = e;
                    alert((e && e.message) || "Gagal menyimpan, silakan coba lagi!");
                });
        }
    }

    createDisposition(event) {
        if (confirm("Buat Disposisi Pembayaran dari SPB ini?")) {
            if (this.router && this.router.parent) {
                this.router.parent.navigate('purchasing-disposition/create');
            } else {
                window.location.href = '#/purchasing-disposition/create';
            }
        }
    }

    cancel(event) {
        this.router.navigateToRoute('list');
    }

    edit(event) {
        const encoded = Base64Helper.encode(this.data._id);
        this.router.navigateToRoute('edit', { id: encoded });
    }

    delete(event) {
        Promise.all([this.service.delete(this.data), this.azureService.delete(this.data)])
            .then(result => {
                this.cancel();
            });
    }

    showActivityLog() {
        this.dialog.show(DocumentActivityLogModal, {
            documentType: "SPB",
            id: this.data._id,
            documentNo: this.data.no
        });
    }
}
