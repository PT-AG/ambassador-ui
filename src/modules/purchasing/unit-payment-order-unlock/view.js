import { inject, Lazy } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service, AzureService } from './service';
import { Base64Helper } from '../../../utils/base-64-coded-helper';
import { Dialog } from '../../../au-components/dialog/dialog';
import { UnlockReasonModal } from '../../../utils/unlock-reason-modal/unlock-reason-modal';


@inject(Router, Service, AzureService, Dialog)
export class View {
    hasCancel = true;isUnlock = true;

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

    unlock(event) {
        this.dialog.show(UnlockReasonModal, {
            documentType: 'SPB',
            documentNo: this.data.no || this.data.UPONo || '-'
        }).then(response => {
            if (!response.wasCancelled && response.output) {
                this.service.unlock(this.data.Id || this.data._id, response.output)
                    .then(() => {
                        this.cancel();
                    })
                    .catch(e => {
                        alert((e && e.message) ? e.message : 'Gagal membuka kunci SPB.');
                    });
            }
        });
    }
}
