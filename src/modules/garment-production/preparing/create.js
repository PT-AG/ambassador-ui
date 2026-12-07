import {inject, Lazy} from 'aurelia-framework';
import {Router} from 'aurelia-router';
import {Service} from './service';
import {activationStrategy} from 'aurelia-router';
import moment from 'moment';

@inject(Router, Service)
export class Create {
    hasCancel = true;
    hasSave = true;
    isCreate = true;
    isLoadingUEN = false;

    constructor(router, service) {
        this.router = router;
        this.service = service;
    }
    activate(params) {

    }
    bind() {
        this.data = { Items: [] };
        this.error = {};
    }

    cancel(event) {
        this.router.navigateToRoute('list');
    }

    determineActivationStrategy() {
        return activationStrategy.replace; //replace the viewmodel with a new instance
        // or activationStrategy.invokeLifecycle to invoke router lifecycle methods on the existing VM
        // or activationStrategy.noChange to explicitly use the default behavior
        // return activationStrategy.invokeLifecycle;
    }

    save(event) {
        if (this.isSaving) {
            return;
        }
        if (this.isLoadingUEN) {
            alert("Data UEN & Buyer masih dimuat, mohon tunggu sebentar.");
            return;
        }
        if (this.data.UENId && (!this.data.Buyer || !this.data.Buyer.Code)) {
            const buyerError = "Buyer tidak boleh kosong. Pastikan data PR atau Cost Calculation untuk RO ini memiliki Buyer.";
            this.error = Object.assign({}, this.error, { Buyer: buyerError });
            alert(buyerError);
            return;
        }
        this.error = {};
        this.isSaving = true;
        this.hasSave = false;
        if(this.data.Unit && !this.data.Unit.Id){this.data.Unit.Id=0;}
        // this.data.ProcessDate = this.data.ProcessDate ? moment(this.data.ProcessDate).format("DD MMM YYYY") : null;
        this.service.create(this.data)
            .then(result => {
                alert("Data berhasil dibuat");
                this.router.navigateToRoute('create',{}, { replace: true, trigger: true });
            })
            .catch(e => {
                this.isSaving = false;
                this.hasSave = true;
                if (e && e.statusCode === 500 && e.message) {
                    alert(e.message);
                    return;
                }
                this.error = e;
                if (typeof (this.error) == "string") {
                    alert(this.error);
                } else if (this.error && this.error.Buyer) {
                    alert(this.error.Buyer);
                } else {
                    alert("Missing Some Data");
                }
            })
    }
}