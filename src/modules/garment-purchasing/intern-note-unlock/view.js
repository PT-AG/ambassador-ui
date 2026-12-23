import { inject, Lazy } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service } from './service';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { UnlockReasonModal } from '../../../utils/unlock-reason-modal/unlock-reason-modal';


@inject(Router, Service, Dialog)
export class View {
    
    constructor(router, service, dialog) {
        this.router = router;
        this.service = service;
        this.dialog = dialog;
        this.hasCancel = true;
        this.hasDelete = false;
        this.isUnlock = true;
    }

    async activate(params) {
        const decoded = Base64Helper.decode(params.id);
        var id = decoded;
        this.hasDelete = false;
        this.isUnlock = true;
        this.data = await this.service.getById(id);
        this.currency = this.data.currency;
        this.supplier = this.data.supplier;
        this.data.isView = true;

        if (!this.data.isEdit ){
            this.hasDelete = false;
        }
        if(this.data.IsApprovedKasie){
            this.hasDelete = false;
        }
    }

    cancel(event) {
        this.router.navigateToRoute('list');
    }

    edit(event) {
        const encoded = Base64Helper.encode(this.data.Id);
        this.router.navigateToRoute('view', { id: encoded });
        //this.router.navigateToRoute('view', { id: this.data.Id });
    }

    delete(event) {
        this.service.delete(this.data).then(result => {
            this.cancel();
        });
    }
    unlock(event) {
        this.dialog.show(UnlockReasonModal, {
            documentType: 'NI',
            documentNo: this.data.inNo || this.data.INNo || '-'
        }).then(response => {
            if (!response.wasCancelled && response.output) {
                this.service.unlock(this.data.Id, response.output)
                    .then(() => {
                        this.cancel();
                    })
                    .catch(e => {
                        alert((e && e.message) ? e.message : 'Gagal membuka kunci Nota Intern.');
                    });
            }
        });
    }
}
