import { inject } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import numeral from 'numeral';
import { Service } from './service';
import { PurchasingService } from '../shared/purchasing-service';
import { Dialog } from '../../../au-components/dialog/dialog';
import { Base64Helper } from '../../../utils/base-64-coded-helper';

@inject(Router, Service, PurchasingService, Dialog)
export class View {
    controlOptions = {
        label: {
            length: 5
        },
        control: {
            length: 6
        }
    };

    columns = ['No. Invoice', 'No. Surat Jalan', 'No. PO Eksternal', 'Barang', 'Jumlah', 'Satuan', 'Harga Total'];

    constructor(router, service, purchasingService, dialog) {
        this.router = router;
        this.service = service;
        this.purchasingService = purchasingService;
        this.dialog = dialog;
    }

    async activate(params) {
        const decoded = Base64Helper.decode(params.id);
        this.data = await this.service.getById(decoded);

        this.amountDppText = numeral(this.data.AmountDPP || 0).format('0,000.00');
        this.vatText = numeral(this.data.VAT || 0).format('0,000.00');
        this.incomeTaxText = numeral(this.data.IncomeTax || 0).format('0,000.00');
        this.correctionAmountText = numeral(this.data.CorrectionAmount || 0).format('0,000.00');
        this.amountText = numeral(this.data.Amount || 0).format('0,000.00');

        this.items = [];
        if (this.data && this.data.InternalNoteId) {
            try {
                const internalNote = await this.purchasingService.getInternalNoteById(this.data.InternalNoteId);
                const noteItems = (internalNote && internalNote.items) ? internalNote.items : [];
                for (const noteItem of noteItems) {
                    const invoiceNo = (noteItem.garmentInvoice && noteItem.garmentInvoice.invoiceNo) ? noteItem.garmentInvoice.invoiceNo : '-';
                    const details = noteItem.details || [];
                    for (const detail of details) {
                        this.items.push({
                            invoiceNo: invoiceNo,
                            doNo: (detail.deliveryOrder && detail.deliveryOrder.doNo) ? detail.deliveryOrder.doNo : '-',
                            ePONo: detail.ePONo || '-',
                            productName: (detail.product && detail.product.Name) ? detail.product.Name : '-',
                            quantity: numeral(detail.quantity || 0).format('0,000.00'),
                            uomUnit: (detail.uomUnit && detail.uomUnit.Unit) ? detail.uomUnit.Unit : '-',
                            priceTotal: numeral(detail.priceTotal || 0).format('0,000.00')
                        });
                    }
                }
            } catch (e) {
            }
        }
    }

    list() {
        this.router.navigateToRoute('list');
    }

    cancelCallback(event) {
        this.list();
    }

    deleteCallback(event) {
        this.dialog.prompt('Apakah anda yakin akan menghapus data ini?', 'Hapus Data Penyerahan Dokumen Pembelian Garment')
            .then(response => {
                if (response.ok) {
                    this.service.sendToPurchasing(this.data)
                        .then(() => {
                            alert('Data berhasil dihapus');
                            this.cancelCallback();
                        })
                        .catch(e => {
                            const message = (e && (e.message || (typeof e.error === 'string' ? e.error : null))) || 'Terjadi kesalahan!';
                            alert(message);
                            this.error = e;
                        });
                }
            });
    }
}
