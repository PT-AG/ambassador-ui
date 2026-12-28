import { inject } from 'aurelia-framework';
import moment from 'moment';
import { Service } from './service';

const UnitPaymentOrderLoader = require('../../../loader/unit-payment-order-all-loader');
const AccountLoader = require('../../../loader/account-loader');

@inject(Service)
export class List {
  data = [];
  controlOptions = {
    label: { length: 5 },
    control: { length: 4 },
  };
  info = { page: 1, size: 25, total: 0 };

  constructor(service) {
    this.service = service;
  }

  get unitPaymentOrderLoader() {
    return UnitPaymentOrderLoader;
  }

  get accountLoader() {
    return AccountLoader;
  }

  spbView = (item) => {
    return item ? (item.no || item.UPONo || '') : '';
  }

  accountView = (item) => {
    return item ? (item.username || '') : '';
  }

  activate() {
    this.data = [];
    this.info.total = 0;
  }

  _buildFilter() {
    return {
      documentNo: this.selectedDocument ? (this.selectedDocument.no || this.selectedDocument.UPONo || '').trim() : '',
      unlockedBy: this.selectedUser ? (this.selectedUser.username || '').trim() : '',
      dateFrom: this.dateFrom ? moment(this.dateFrom).format('YYYY-MM-DD') : '',
      dateTo: this.dateTo ? moment(this.dateTo).format('YYYY-MM-DD') : '',
      page: this.info.page,
      size: this.info.size,
    };
  }

  loadData() {
    this.service.search(this._buildFilter()).then((result) => {
      if (Array.isArray(result)) {
        this.data = result;
        this.info.total = result.length;
      } else {
        this.data = result && result.data ? result.data : [];
        this.info.total = result && result.info ? result.info.total : this.data.length;
      }
    });
  }

  searching() {
    this.info.page = 1;
    this.loadData();
  }

  changePage(e) {
    this.info.page = e.detail;
    this.loadData();
  }

  exportToExcel() {
    this.service.generateExcel(this._buildFilter());
  }

  reset() {
    this.selectedDocument = null;
    this.selectedUser = null;
    this.dateFrom = null;
    this.dateTo = null;
    this.data = [];
    this.info.page = 1;
    this.info.total = 0;
  }

  formatDate(value) {
    return value ? moment(value).format('DD MMM YYYY') : '-';
  }

  formatDateTime(value) {
    return value ? moment(value).format('DD MMM YYYY HH:mm') : '-';
  }
}
