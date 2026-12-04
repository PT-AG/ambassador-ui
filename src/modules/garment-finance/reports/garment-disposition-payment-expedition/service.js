import { inject, Lazy } from "aurelia-framework";
import { RestService } from "../../../../utils/rest-service";

const serviceUri = "garment-disposition-expeditions/report";

export class Service extends RestService {
  constructor(http, aggregator, config, endpoint) {
    super(http, aggregator, config, "finance");
  }

  search(info) {
    let endpoint = `${serviceUri}`;
    return super.list(endpoint, info);
  }

  getXls(info) {
    let query = `dispositionId=${info.dispositionId || 0}&epoId=${info.epoId || 0}&supplierId=${info.supplierId || 0}&purchasingStaff=${encodeURIComponent(info.purchasingStaff || "")}&position=${info.position || 0}`;
    if (info.startDate) {
      query += `&startDate=${encodeURIComponent(info.startDate)}`;
    }
    if (info.endDate) {
      query += `&endDate=${encodeURIComponent(info.endDate)}`;
    }
    let endpoint = `${serviceUri}/xls?${query}`;
    return super.getXls(endpoint);
  }

  getPosition() {
    let endpoint = `${serviceUri}/position-options`;
    return super.list(endpoint);
  }
}
