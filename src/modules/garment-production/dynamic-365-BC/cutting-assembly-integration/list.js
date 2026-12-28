import { computedFrom, inject } from 'aurelia-framework';
import moment from 'moment';
import { Service } from './service';

@inject(Service)
export class List {
    constructor(service) {
        this.service = service;
        this.dateFrom = '';
        this.dateTo = '';
        this.roNo = '';
        this.isDownloading = false;
        this.downloadError = '';
    }

    controlOptions = {
        label: {
            length: 4
        },
        control: {
            length: 3
        }
    }

    @computedFrom('dateFrom', 'dateTo', 'roNo')
    get hasFilters() {
        return !!((this.dateFrom && moment(this.dateFrom).isValid()
            && this.dateTo && moment(this.dateTo).isValid()) || (this.roNo || '').trim());
    }

    @computedFrom('dateFrom', 'dateTo')
    get dateRangeError() {
        return this.dateFrom && this.dateTo && moment(this.dateFrom).isAfter(this.dateTo, 'day')
            ? 'Tanggal akhir tidak boleh sebelum tanggal awal.'
            : '';
    }

    async downloadExcel() {
        if (this.isDownloading) return;

        if (!this.hasFilters || this.dateRangeError) {
            this.downloadError = this.dateRangeError || 'Tanggal awal, tanggal akhir, dan No. RO harus diisi.';
            return;
        }

        this.isDownloading = true;
        this.downloadError = '';
        try {
            await this.service.generateExcel({
                dateFrom: moment(this.dateFrom).format('YYYY-MM-DD'),
                dateTo: moment(this.dateTo).format('YYYY-MM-DD'),
                roNo: this.roNo.trim()
            });
        } catch (error) {
            this.downloadError = error && error.message
                ? error.message
                : 'Gagal mengunduh Excel. Silakan coba lagi.';
        } finally {
            this.isDownloading = false;
        }
    }
}
