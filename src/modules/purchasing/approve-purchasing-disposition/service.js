import { RestService } from '../../../utils/rest-service';

const serviceUri = 'purchasing-dispositions';

export class Service extends RestService {

    constructor(http, aggregator, config, endpoint) {
        super(http, aggregator, config, "purchasing-azure");
    }

    search(info) {
        return super.list(serviceUri, info);
    }

    getById(id) {
        return super.get(`${serviceUri}/${id}`);
    }

    getPdfById(id) {
        return super.getPdf(`${serviceUri}/${id}`);
    }

    approve(id, stage) {
        return super.put(`${serviceUri}/approve/${id}`, { Stage: stage });
    }

    Rejected(id, reason, stage) {
        return super.put(`${serviceUri}/rejected/${id}`, { Reason: reason, Stage: stage });
    }
}
