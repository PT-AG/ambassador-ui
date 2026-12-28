import { RestService } from '../../../utils/rest-service';

const serviceUri = 'document-lock-activities/monitoring';

export class Service extends RestService {
  constructor(http, aggregator, config, endpoint) {
    super(http, aggregator, config, 'purchasing-azure');
  }

  _buildQuery(info, includePaging) {
    const params = ['documentType=SPB'];
    if (info.documentNo) params.push(`documentNo=${encodeURIComponent(info.documentNo)}`);
    if (info.unlockedBy) params.push(`unlockedBy=${encodeURIComponent(info.unlockedBy)}`);
    if (info.dateFrom) params.push(`dateFrom=${encodeURIComponent(info.dateFrom)}`);
    if (info.dateTo) params.push(`dateTo=${encodeURIComponent(info.dateTo)}`);
    if (includePaging) {
      params.push(`page=${info.page || 1}`);
      params.push(`size=${info.size || 25}`);
    }
    return params.join('&');
  }

  search(info) {
    const query = {
      documentType: 'SPB',
      page: info.page || 1,
      size: info.size || 25,
    };
    if (info.documentNo) query.documentNo = info.documentNo;
    if (info.unlockedBy) query.unlockedBy = info.unlockedBy;
    if (info.dateFrom) query.dateFrom = info.dateFrom;
    if (info.dateTo) query.dateTo = info.dateTo;

    return super.list(serviceUri, query);
  }

  generateExcel(info) {
    const endpoint = `${serviceUri}/download?${this._buildQuery(info, false)}`;
    return super.getXls(endpoint);
  }
}
