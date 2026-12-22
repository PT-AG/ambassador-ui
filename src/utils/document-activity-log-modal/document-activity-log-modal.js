import { inject, useView } from 'aurelia-framework';
import { DialogController } from 'aurelia-dialog';
import { Config } from 'aurelia-api';
import moment from 'moment';

const MONTH_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

@inject(DialogController, Config)
@useView('./document-activity-log-modal.html')
export class DocumentActivityLogModal {
  loading = true;
  errorMessage = '';
  documentNo = '';
  activities = [];

  constructor(controller, config) {
    this.controller = controller;
    this.endpoint = config.getEndpoint('purchasing-azure');
  }

  activate(model) {
    this.documentNo = (model && model.documentNo) ? model.documentNo : '';
    const documentType = model && model.documentType;
    const id = model && model.id;

    if (!documentType || !id) {
      this.loading = false;
      this.errorMessage = 'Parameter dokumen tidak lengkap.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.endpoint.find('document-activity-logs', { documentType, id })
      .then((res) => {
        const data = res && res.data ? res.data : res;
        this.documentNo = (data && data.DocumentNo) ? data.DocumentNo : this.documentNo;
        this.activities = (data && Array.isArray(data.Activities)) ? data.Activities : [];
      })
      .catch((err) => {
        this.errorMessage = (err && err.message) ? err.message : 'Gagal memuat log aktivitas.';
      })
      .then(() => {
        this.loading = false;
      });
  }

  getStatusClass(status) {
    switch ((status || '').toUpperCase()) {
      case 'UNLOCKED': return 'dal-unlocked';
      case 'REJECTED': return 'dal-rejected';
      case 'INFO': return 'dal-info';
      case 'SKIPPED': return 'dal-skipped';
      case 'PENDING': return 'dal-pending';
      default: return 'dal-completed';
    }
  }

  getStatusIcon(status) {
    switch ((status || '').toUpperCase()) {
      case 'UNLOCKED': return 'fa-unlock-alt';
      case 'REJECTED': return 'fa-times';
      case 'INFO': return 'fa-calendar-plus-o';
      case 'SKIPPED': return 'fa-minus';
      case 'PENDING': return 'fa-clock-o';
      default: return 'fa-check';
    }
  }

  formatDateTime(value) {
    if (!value) return '-';
    const m = moment(value);
    if (!m.isValid() || m.year() <= 1900) return '-';
    return `${m.format('DD')} ${MONTH_ID[m.month()]} ${m.format('YYYY, HH:mm')} WIB`;
  }
}
