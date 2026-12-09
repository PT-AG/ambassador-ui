import { inject, Lazy } from 'aurelia-framework';
import { HttpClient } from 'aurelia-fetch-client';
import { RestService } from '../../../utils/rest-service';

const serviceUri = 'expedition/purchasing-document-acceptance';

export class Service extends RestService {
    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, 'purchasing-azure');
    }

    create(data) {
        let endpoint = `${serviceUri}`;
        return super.post(endpoint, data);
    }

    delete(data) {
        let endpoint = `${serviceUri}/${data.Id}`;
        return super.delete(endpoint, data);
    }

    getExpeditionByIdSilent(id) {
        return this.endpoint.find(`expedition/purchasing-document-expeditions/${id}`)
            .then((result) => (result && result.data ? result.data : result));
    }

    searchUnitPaymentOrderSilent(uponNo) {
        return this.endpoint.find('unit-payment-orders', {
            page: 1,
            size: 1,
            filter: JSON.stringify({ UPONo: uponNo }),
        });
    }

    getUnitPaymentOrderByIdSilent(id) {
        return this.endpoint.find(`unit-payment-orders/${id}`)
            .then((result) => (result && result.data ? result.data : result));
    }
}
