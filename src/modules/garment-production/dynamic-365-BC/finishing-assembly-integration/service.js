import { RestService } from '../../../../utils/rest-service';

const serviceUri = 'finishing-outs/xls/finishing-out/dynamics-integration';

export class Service extends RestService {
    constructor(http, aggregator, config) {
        super(http, aggregator, config, 'garment-production');
    }

    generateExcel({ dateFrom, dateTo, roNo }) {
        const query = `dateFrom=${dateFrom}&dateTo=${dateTo}&roNo=${encodeURIComponent(roNo)}`;
        return super.getXls(`${serviceUri}?${query}`);
    }
}
