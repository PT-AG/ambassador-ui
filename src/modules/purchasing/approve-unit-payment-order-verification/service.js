import { inject, Lazy } from 'aurelia-framework';
import { HttpClient } from 'aurelia-fetch-client';
import { Container } from 'aurelia-dependency-injection';
import { Config } from "aurelia-api";
import { RestService } from '../../../utils/rest-service';

const serviceUri = 'unit-payment-orders';

export class Service extends RestService {

    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "purchasing-azure");
    }

    search(info) {
        var endpoint = `${serviceUri}`;
        return super.list(endpoint, info);
    }

    getById(id) {
        var endpoint = `${serviceUri}/${id}`;
        return super.get(endpoint);
    }

    approveVerification(id) {
        return super.post(`${serviceUri}/approve-verification/${id}`, {});
    }

    getPdfById(id) {
        var endpoint = `${serviceUri}/${id}`;
        return super.getPdf(endpoint);
    }

    getDefaultVat(info){
        var config = Container.instance.get(Config);
        var _endpoint = config.getEndpoint("core");
        var _serviceUri = `master/vat`;
        return _endpoint.find(_serviceUri, info)
        .then(result => {
            return result.data;
        })
    }

    Rejected(id, reason) {
        let endpoint = `${serviceUri}/rejected/${id}`;
        let body = { Reason: reason };
        return super.put(endpoint, body);
    }
}


const servicePurchSectionUri = 'master/purchasing-sections';
export class ServiceCore extends RestService {
    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "core");
    }

    searchSection(info) {
        var endpoint = `${servicePurchSectionUri}`;
        return super.list(endpoint, info);
    }
}