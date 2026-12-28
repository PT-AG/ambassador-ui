import { inject, useView } from 'aurelia-framework';
import { DialogController } from 'aurelia-dialog';

@inject(DialogController)
@useView('./unlock-reason-modal.html')
export class UnlockReasonModal {
  documentType = '';
  documentLabel = 'Dokumen';
  documentNo = '';
  reason = '';
  errorMessage = '';
  exampleText = '';

  constructor(controller) {
    this.controller = controller;
  }

  activate(model) {
    this.documentType = (model && model.documentType) ? String(model.documentType).toUpperCase() : '';
    this.documentNo = (model && model.documentNo) ? model.documentNo : '-';
    this.reason = '';
    this.errorMessage = '';

    if (this.documentType === 'SPB') {
      this.documentLabel = 'Surat Perintah Bayar (SPB)';
      this.exampleText = 'Permintaan dari [Nama / Jabatan - Divisi] untuk membuka kunci SPB karena [alasan revisi / keterlambatan proses dokumen].';
    } else if (this.documentType === 'NI') {
      this.documentLabel = 'Nota Intern (NI)';
      this.exampleText = 'Permintaan dari [Nama / Jabatan - Divisi] untuk membuka kunci NI karena [alasan revisi / keterlambatan proses dokumen].';
    } else {
      this.documentLabel = 'Dokumen';
      this.exampleText = 'Permintaan dari [Nama / Jabatan - Divisi] untuk membuka kunci dokumen karena [alasan jelas & singkat].';
    }
  }

  get charCount() {
    return (this.reason || '').length;
  }

  applyExample() {
    this.reason = this.exampleText;
    this.errorMessage = '';
  }

  submit() {
    const trimmed = String(this.reason || '').trim();
    if (!trimmed) {
      this.errorMessage = 'Alasan buka kunci wajib diisi.';
      return;
    }
    if (trimmed.length > 500) {
      this.errorMessage = 'Alasan buka kunci maksimal 500 karakter.';
      return;
    }
    this.errorMessage = '';
    this.controller.ok(trimmed);
  }
}
