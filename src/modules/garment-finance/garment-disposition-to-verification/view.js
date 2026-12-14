import { inject } from 'aurelia-framework';
import { Router } from 'aurelia-router';
import { Service } from './service';
import { Dialog } from '../../../au-components/dialog/dialog';
import { Base64Helper } from '../../../utils/base-64-coded-helper';

@inject(Router, Service, Dialog)
export class View {
    controlOptions = {
        label: {
            length: 5
        },
        control: {
            length: 6
        }
    };

    constructor(router, service, dialog) {
        this.router = router;
        this.service = service;
        this.dialog = dialog;

        this.columns = ['Unit', 'Nama Barang', 'Jumlah', 'Harga'];
    }

    async activate(params) {
        const id = Base64Helper.decode(params.id);
        this.data = await this.service.getById(id);
        this.items = (this.data && Array.isArray(this.data.Items))
            ? this.data.Items.map(item => ({
                UnitName: item.UnitName,
                ProductName: item.ProductName,
                Quantity: item.Quantity,
                Price: item.Price
            }))
            : [];
    }

    list() {
        this.router.navigateToRoute('list');
    }

    cancelCallback(event) {
        this.list();
    }

    deleteCallback(event) {
        this.dialog.prompt('Apakah anda yakin mau menghapus data ini?', 'Hapus Data Penyerahan Dokumen Disposisi Garment')
            .then(response => {
                if (response.ok) {
                    this.service.sendToPurchasing(this.data)
                        .then(() => {
                            this.cancelCallback();
                        })
                        .catch(e => {
                            alert("Terjadi kesalahan!");
                            this.error = e;
                        });
                }
            });
    }
}
