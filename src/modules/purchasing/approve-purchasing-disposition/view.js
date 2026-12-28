import { inject } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service } from './service';
import { Dialog } from "../../../au-components/dialog/dialog";
import { RejectReason } from "./dialog-template/reject-reason";
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { DocumentActivityLogModal } from '../../../utils/document-activity-log-modal/document-activity-log-modal';

const stages = {
    staff: { label: "Staff", done: d => d.IsApprovedStaff, ready: d => true },
    manager1: { label: "Manager 1", done: d => d.IsApprovedKasie, ready: d => d.IsApprovedStaff },
    manager2: { label: "Manager 2", done: d => d.IsApprovedKabag, ready: d => d.IsApprovedKasie },
    verification: { label: "Verifikasi", done: d => d.IsApprovedVerification, ready: d => d.IsApprovedKabag },
    budget1: { label: "Anggaran", done: d => d.IsApprovedBudget1, ready: d => d.IsApprovedVerification },
    budget2: { label: "Manager Keuangan", done: d => d.IsApprovedBudget2, ready: d => d.IsApprovedBudget1 },
    director: { label: "Direktur Keuangan", done: d => d.IsApprovedDirector, ready: d => d.IsApprovedBudget2 }
};

@inject(Router, Service, Dialog)
export class View {
    hasCancel = true;
    hasApprove = false;
    hasReject = false;
    hasActivityLog = true;

    constructor(router, service, dialog) {
        this.router = router;
        this.service = service;
        this.dialog = dialog;
        this.error = {};
    }

    async activate(params, routeConfig, navigationInstruction) {
        const instruction = navigationInstruction.getAllInstructions()[0];
        const parentInstruction = instruction.parentInstruction;
        this.title = parentInstruction.config.title;
        this.type = parentInstruction.config.settings.type;

        this.data = await this.service.getById(Base64Helper.decode(params.id));
        this.selectedCategory = this.data.Category;
        this.selectedSupplier = this.data.Supplier;
        this.selectedCurrency = this.data.Currency;

        const stage = stages[this.type];
        const canAct = !!stage && !stage.done(this.data) && stage.ready(this.data);
        this.hasApprove = canAct;
        this.hasReject = canAct && !this.data.ReasonRejected;
    }

    cancel(event) {
        this.router.navigateToRoute('list');
    }

    approve(event) {
        if (confirm("Approve Disposisi Pembayaran?")) {
            this.service.approve(this.data.Id, this.type)
                .then(() => {
                    alert("Disposisi Pembayaran berhasil di-approve.");
                    this.cancel();
                })
                .catch(e => {
                    this.error = e;
                    alert((e && e.message) || "Gagal menyimpan, silakan coba lagi!");
                });
        }
    }

    reject(event) {
        this.dialog.show(RejectReason, { message: "Silakan masukkan alasan reject:" })
            .then(response => {
                if (!response.wasCancelled) {
                    const reason = response.output;
                    if (!reason || String(reason).trim() === "") {
                        alert('Alasan tidak boleh kosong.');
                        return;
                    }
                    this.service.Rejected(this.data.Id, String(reason).trim(), this.type)
                        .then(() => {
                            alert("Disposisi Pembayaran berhasil di-reject.");
                            this.cancel();
                        })
                        .catch(e => {
                            this.error = e;
                            alert((e && e.message) || "Gagal reject disposisi, silakan coba lagi!");
                        });
                }
            });
    }

    showActivityLog() {
        this.dialog.show(DocumentActivityLogModal, {
            documentType: "DISPO_SPB",
            id: this.data.Id,
            documentNo: this.data.DispositionNo
        });
    }
}
