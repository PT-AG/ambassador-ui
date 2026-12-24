import { inject, bindable, computedFrom } from 'aurelia-framework';
import { Service } from './service';
import { PurchasingService } from './purchasing-service';
import moment from 'moment';
import numeral from 'numeral';

const BankLoader = require('../shared/bank-account-loader');
const SupplierLoader = require('../shared/garment-supplier-loader');
// const CurrencyLoader = require('../shared/garment-currency-loader');
const CurrencyLoader = require('../../../loader/garment-currencies-by-latest-date-loader');

@inject(Service, PurchasingService)
export class DataForm {
    @bindable title;
    @bindable readOnly;

    formOptions = {
        cancelText: "Kembali",
        saveText: "Simpan",
        deleteText: "Hapus",
        editText: "Ubah",
    };

    controlOptions = {
        label: {
            length: 4,
        },
        control: {
            length: 4,
        },
    };

    typingAmount = null;
    typingOtherExpense = null;

    constructor(service, purchasingService) {
        this.service = service;
        this.purchasingService = purchasingService;
    }

    bind(context) {
        this.context = context;
        this.data = this.context.data;
        this.error = this.context.error;

        console.log(this);

        this.isNotEditable = this.context.isNotEditable;

        this.cancelCallback = this.context.cancelCallback;

        const originalSaveCallback = this.context.saveCallback;
        if (originalSaveCallback) {
            this.saveCallback = (event) => {
                if (this.typingAmount !== null && this.typingAmount !== undefined) {
                    this.data.Amount = this.typingAmount;
                }
                if (this.typingOtherExpense !== null && this.typingOtherExpense !== undefined) {
                    this.data.OtherExpense = this.typingOtherExpense;
                }
                originalSaveCallback(event);
            };
        } else {
            this.saveCallback = this.context.saveCallback;
        }

        if (!this.data.IsPosted) {
            this.deleteCallback = this.context.deleteCallback;
            this.editCallback = this.context.editCallback;
        }

        if (!this.readOnly) {
            this.collection = {
                columns: ['__check', 'No NI', 'Tanggal NI', 'Tanggal Jatuh Tempo', 'Supplier', 'PPN', 'PPh', 'Total Harga ((DPP + PPN) - PPh)', 'Mata Uang', 'Total Outstanding', '']
            };
        } else {
            this.collection = {
                columns: ['No NI', 'Tanggal NI', 'Tanggal Jatuh Tempo', 'Supplier', 'PPN', 'PPh', 'Total Harga ((DPP + PPN) - PPh)', 'Mata Uang', 'Total Outstanding', '']
            };
        }

        this.bankAccount = this.data.Bank || null;
        this.currency = this.data.Currency || null;
        this.supplier = this.data.Supplier || null;

        this.sameCurrency = true;
        this.bankCurrency = null;
        this.currencyCodeValue = null;

        this.collectionOptions = {
            readOnly: this.readOnly,
            calculateTotal: () => {
                this.calculateAmount();
            }
        };

        this.typingAmount = null;
        this.typingOtherExpense = null;
        this.dpDualPathNotice = "";
        this.dpDualPathSettled = false;
        this.data.Amount = this.data.Amount || 0;
        this.data.OtherExpense = this.data.OtherExpense || 0;
        this.lastOtherExpense = this.data.OtherExpense;

        if (this.data.Items && this.data.Items.length > 0) {
            this.enrichDpPaymentInfo();
        }
    }

    async enrichDpPaymentInfo() {
        const items = (this.data && this.data.Items) || [];
        const ids = Array.from(new Set(items.map(it => it.InternalNote && it.InternalNote.Id).filter(Boolean)));
        if (ids.length === 0) {
            this.dpDualPathNotice = "";
            return;
        }
        try {
            const excludeId = this.readOnly ? null : (this.data.Id || null);
            const [summaries, otherPaidMap] = await Promise.all([
                this.purchasingService.getDpPaymentSummary(ids).catch(() => []),
                this.service.getPaidByInternalNotes(ids, excludeId).catch(() => ({}))
            ]);
            const summaryMap = {};
            (summaries || []).forEach(s => { summaryMap[s.InternalNoteId] = s; });
            const paidMap = otherPaidMap || {};

            for (let it of items) {
                const niId = it.InternalNote && it.InternalNote.Id;
                const sum = niId ? summaryMap[niId] : null;
                if (sum && sum.IsDpDualPath) {
                    const niTotal = (it.InternalNote && it.InternalNote.TotalAmount) || 0;
                    const dispoPaid = Number(sum.DispositionPaidAmount) || 0;
                    const dispoCreated = Math.max(dispoPaid, Number(sum.DispositionCreatedAmount) || 0);
                    const dispoPending = Math.max(0, Math.round((dispoCreated - dispoPaid) * 100) / 100);
                    const otherNiPaid = Number(paidMap[niId]) || 0;
                    const deductedDispo = this.readOnly ? dispoPaid : dispoCreated;
                    it.IsDpDualPath = true;
                    it.DispositionPaidAmount = dispoPaid;
                    it.DispositionCreatedAmount = dispoCreated;
                    it.DispositionPendingAmount = dispoPending;
                    it.OtherNIPaidAmount = otherNiPaid;
                    it.DpRemainingAmount = Math.max(0, Math.round((niTotal - (deductedDispo + otherNiPaid)) * 100) / 100);
                } else {
                    it.IsDpDualPath = false;
                    it.DispositionPaidAmount = 0;
                    it.DispositionCreatedAmount = 0;
                    it.DispositionPendingAmount = 0;
                    it.OtherNIPaidAmount = 0;
                    it.DpRemainingAmount = null;
                }
            }
            this.updateDpDualPathNotice();
        } catch (e) {
            this.dpDualPathNotice = "";
        }
    }

    updateDpDualPathNotice() {
        const items = ((this.data && this.data.Items) || []).filter(it => (this.readOnly || it.Select) && it.IsDpDualPath);
        if (items.length === 0) {
            this.dpDualPathNotice = "";
            this.dpDualPathSettled = false;
            return;
        }
        const fmt = (n) => numeral(Number(n) || 0).format("0,000.00");
        let allSettled = true;
        const lines = items.map(it => {
            const no = (it.InternalNote && it.InternalNote.DocumentNo) || "-";
            const total = (it.InternalNote && it.InternalNote.TotalAmount) || 0;
            const dispo = it.DispositionPaidAmount || 0;
            const dispoPending = it.DispositionPendingAmount || 0;
            const niPaid = it.OtherNIPaidAmount || 0;
            const pendingText = dispoPending > 0.01 ? ` | Disposisi proses ${fmt(dispoPending)}` : "";
            const deductedDispo = this.readOnly ? dispo : Math.max(dispo, it.DispositionCreatedAmount || 0);
            const rem = it.DpRemainingAmount !== null && it.DpRemainingAmount !== undefined ? it.DpRemainingAmount : Math.max(0, total - deductedDispo - niPaid);
            if (rem > 0.01) {
                allSettled = false;
            }
            if (this.readOnly) {
                return `${no}: Total ${fmt(total)} | Disposisi ${fmt(dispo)}${pendingText} | Pembayaran NI ${fmt(niPaid)} | Sisa Gabungan ${fmt(rem)}`;
            }
            return `${no}: Total ${fmt(total)} | Disposisi ${fmt(dispo)}${pendingText} | NI sebelumnya ${fmt(niPaid)} | Sisa Maks ${fmt(rem)}`;
        });
        if (this.readOnly) {
            this.dpDualPathSettled = allSettled;
            const statusLabel = allSettled ? "LUNAS" : "BELUM LUNAS";
            this.dpDualPathNotice = `Jalur DP+DP / DP+BP (${statusLabel}) — ${lines.join(" ; ")}`;
        } else {
            this.dpDualPathSettled = false;
            this.dpDualPathNotice = `Jalur DP+DP / DP+BP aktif — default Pembayaran Keluar diisi Sisa Belum Dibayar (boleh diedit lebih kecil, tidak boleh melebihi sisa): ${lines.join(" ; ")}`;
        }
    }

    onCheckAll(event) {
        var isChecked = event.detail.target.checked;
        if (this.data && this.data.Items) {
            for (var item of this.data.Items) {
                item.Select = isChecked;
                if (item.InternalNote && item.InternalNote.Items) {
                    for (var itemInvoice of item.InternalNote.Items) {
                        itemInvoice.SelectInvoice = isChecked;
                    }
                }
                item.OutstandingAmount = isChecked ? 0 : ((item.InternalNote && item.InternalNote.TotalAmount) || 0);
            }
        }
        this.calculateAmount();
    }

    onTableChange(event) {
        this.calculateAmount();
    }

    onAmountInput(event) {
        if (event && event.target) {
            let val = event.target.value;
            if (!val || val.trim() === "") {
                this.typingAmount = 0;
            } else {
                let num = Number(val.replace(/,/g, ''));
                this.typingAmount = isNaN(num) ? 0 : num;
            }
        }
    }

    onAmountBlur(event) {
        if (this.typingAmount !== null && this.typingAmount !== undefined) {
            this.data.Amount = this.typingAmount;
        }
        this.typingAmount = null;
    }

    onOtherExpenseInput(event) {
        if (event && event.target) {
            let val = event.target.value;
            if (!val || val.trim() === "") {
                this.typingOtherExpense = 0;
            } else {
                let num = Number(val.replace(/,/g, ''));
                this.typingOtherExpense = isNaN(num) ? 0 : num;
            }
            this.syncAmountWithOtherExpense(this.typingOtherExpense);
        }
    }

    // Pembayaran Keluar = total NI + biaya lain-lain, jadi ikut berubah saat biaya lain-lain diubah
    syncAmountWithOtherExpense(newOther) {
        let previous = Number(this.lastOtherExpense) || 0;
        let current = Number(newOther) || 0;
        let delta = current - previous;
        if (delta !== 0) {
            this.data.Amount = (Number(this.data.Amount) || 0) + delta;
            this.typingAmount = null;
        }
        this.lastOtherExpense = current;
    }

    onOtherExpenseBlur(event) {
        if (this.typingOtherExpense !== null && this.typingOtherExpense !== undefined) {
            this.syncAmountWithOtherExpense(this.typingOtherExpense);
            this.data.OtherExpense = this.typingOtherExpense;
        }
        this.typingOtherExpense = null;
    }

    calculateAmount() {
        this.typingAmount = null;
        let totalAmount = 0;
        let hasSelection = false;

        if (this.data && this.data.Items && this.data.Items.length > 0) {
            for (let item of this.data.Items) {
                let niTotal = (item.InternalNote && item.InternalNote.TotalAmount) ? item.InternalNote.TotalAmount : 0;
                let invoices = (item.InternalNote && item.InternalNote.Items) || [];
                let hasInvoices = invoices.length > 0;

                if (item.Select) {
                    hasSelection = true;
                    if (hasInvoices) {
                        let allInvoicesSelected = invoices.every(inv => inv.SelectInvoice);
                        let anyInvoiceSelected = invoices.some(inv => inv.SelectInvoice);

                        if (allInvoicesSelected || !anyInvoiceSelected) {
                            const maxPayable = item.IsDpDualPath && item.DpRemainingAmount !== null && item.DpRemainingAmount !== undefined
                                ? item.DpRemainingAmount
                                : niTotal;
                            totalAmount += maxPayable;
                            const committedDispo = Math.max(item.DispositionPaidAmount || 0, item.DispositionCreatedAmount || 0);
                            item.OutstandingAmount = Math.max(0, Math.round((niTotal - committedDispo - (item.OtherNIPaidAmount || 0) - maxPayable) * 100) / 100);
                        } else {
                            let dppTotal = item.InternalNote.DPP || invoices.reduce((acc, inv) => acc + ((inv.Invoice && inv.Invoice.Amount) ? inv.Invoice.Amount : 0), 0);
                            let selectedDpp = invoices.filter(inv => inv.SelectInvoice).reduce((acc, inv) => acc + ((inv.Invoice && inv.Invoice.Amount) ? inv.Invoice.Amount : 0), 0);
                            let paid = dppTotal > 0 ? Math.round((selectedDpp / dppTotal) * niTotal * 100) / 100 : selectedDpp;
                            if (item.IsDpDualPath && item.DpRemainingAmount !== null && item.DpRemainingAmount !== undefined) {
                                paid = Math.min(paid, item.DpRemainingAmount);
                            }
                            totalAmount += paid;
                            const committedDispo = Math.max(item.DispositionPaidAmount || 0, item.DispositionCreatedAmount || 0);
                            item.OutstandingAmount = Math.max(0, Math.round((niTotal - committedDispo - (item.OtherNIPaidAmount || 0) - paid) * 100) / 100);
                        }
                    } else {
                        const maxPayable = item.IsDpDualPath && item.DpRemainingAmount !== null && item.DpRemainingAmount !== undefined
                            ? item.DpRemainingAmount
                            : niTotal;
                        totalAmount += maxPayable;
                        const committedDispo = Math.max(item.DispositionPaidAmount || 0, item.DispositionCreatedAmount || 0);
                        item.OutstandingAmount = Math.max(0, Math.round((niTotal - committedDispo - (item.OtherNIPaidAmount || 0) - maxPayable) * 100) / 100);
                    }
                } else if (hasInvoices && invoices.some(inv => inv.SelectInvoice)) {
                    hasSelection = true;
                    let dppTotal = item.InternalNote.DPP || invoices.reduce((acc, inv) => acc + ((inv.Invoice && inv.Invoice.Amount) ? inv.Invoice.Amount : 0), 0);
                    let selectedDpp = invoices.filter(inv => inv.SelectInvoice).reduce((acc, inv) => acc + ((inv.Invoice && inv.Invoice.Amount) ? inv.Invoice.Amount : 0), 0);
                    let paid = dppTotal > 0 ? Math.round((selectedDpp / dppTotal) * niTotal * 100) / 100 : selectedDpp;
                    totalAmount += paid;
                    item.OutstandingAmount = Math.max(0, Math.round((niTotal - paid) * 100) / 100);
                } else {
                    item.OutstandingAmount = niTotal;
                }
            }
        }

        let other = (this.typingOtherExpense !== null && this.typingOtherExpense !== undefined)
            ? this.typingOtherExpense
            : (Number(this.data && this.data.OtherExpense) || 0);
        this.lastOtherExpense = other;

        if (hasSelection) {
            this.data.Amount = totalAmount + other;
        } else if (!this.readOnly) {
            this.data.Amount = 0;
        }
        this.updateDpDualPathNotice();
    }

    get bankLoader() {
        return BankLoader;
    }

    get currencyLoader() {
        return CurrencyLoader;
    }

    get supplierLoader() {
        return SupplierLoader;
    }

    bankView = (bank) => {
        return bank.BankName + " " + bank.Currency.Code + " - " + bank.AccountNumber
    }

    @bindable bankAccount;
    bankAccountChanged(newValue, oldValue) {
      this.data.Bank = newValue;
      if (newValue) {
        this.bankCurrency = newValue.Currency.Code;
        if (this.bankCurrency == "IDR" && this.currencyCodeValue != "IDR" && this.currencyCodeValue != null && !this.readOnly) {
            this.sameCurrency = false;
        }
        else {
            this.sameCurrency = true;
        }
      }
    }

    @bindable currency;
    async currencyChanged(newValue, oldValue) {
        this.data.Currency = newValue;

        if (newValue) {
            this.currencyCodeValue = this.data.Currency.Code;
            if (this.supplier && !this.readOnly) {
                let newItems = await this.purchasingService.dppVATBankExpenditureNotes({ supplierId: this.supplier.Id, currencyCode: this.currency.Code })
                    .then((items) => {
                        return items.map((item) => {
                            item.Id = 0;
                            item.InternalNote.Items = item.InternalNote.Items.map((internalNoteItem) => {
                                internalNoteItem.Id = 0;
                                return internalNoteItem;
                            })

                            return item;
                        })
                    });

                if (newItems) {
                    const isSameNote = (a, b) =>
                        Boolean(a && b && a.InternalNote && b.InternalNote && (
                            (a.InternalNote.Id && b.InternalNote.Id && a.InternalNote.Id == b.InternalNote.Id) ||
                            (a.InternalNote.DocumentNo && b.InternalNote.DocumentNo && a.InternalNote.DocumentNo === b.InternalNote.DocumentNo)
                        ));

                    this.data.Items = this.data.Items.map((item) => {
                        var newItem = newItems.find((element) => isSameNote(item, element));

                        if (newItem) {
                            let existingIds = (item.InternalNote.Items || []).map(i => i.Invoice && i.Invoice.Id);
                            let additions = newItem.InternalNote.Items.filter(i => !existingIds.includes(i.Invoice && i.Invoice.Id));
                            item.InternalNote.Items = (item.InternalNote.Items || []).concat(additions);
                        }

                        return item;
                    });

                    let items = newItems.filter((element) => !this.data.Items.some((item) => isSameNote(item, element)));
                    this.data.Items = this.data.Items.concat(items);
                }
                await this.enrichDpPaymentInfo();
            }
            if (this.bankCurrency == "IDR" && this.currencyCodeValue != "IDR" && this.currencyCodeValue != null && !this.readOnly) {
                this.sameCurrency = false;
            }
            else {
                this.sameCurrency = true;
            }
        } else {
            this.data.Items = [];
        }
    }

    @bindable supplier;
    async supplierChanged(newValue, oldValue) {
        this.data.Supplier = newValue;

        if (newValue) {
            if (this.currency && !this.readOnly) {
                let newItems = await this.purchasingService.dppVATBankExpenditureNotes({ supplierId: newValue.Id, currencyCode: this.currency.Code })
                    .then((items) => {
                        return items.map((item) => {
                            item.Id = 0;
                            item.InternalNote.Items = item.InternalNote.Items.map((internalNoteItem) => {
                                internalNoteItem.Id = 0;
                                return internalNoteItem;
                            })

                            return item;
                        })
                    });

                if (newItems) {
                    const isSameNote = (a, b) =>
                        Boolean(a && b && a.InternalNote && b.InternalNote && (
                            (a.InternalNote.Id && b.InternalNote.Id && a.InternalNote.Id == b.InternalNote.Id) ||
                            (a.InternalNote.DocumentNo && b.InternalNote.DocumentNo && a.InternalNote.DocumentNo === b.InternalNote.DocumentNo)
                        ));

                    this.data.Items = this.data.Items.map((item) => {
                        var newItem = newItems.find((element) => isSameNote(item, element));

                        if (newItem) {
                            let existingIds = (item.InternalNote.Items || []).map(i => i.Invoice && i.Invoice.Id);
                            let additions = newItem.InternalNote.Items.filter(i => !existingIds.includes(i.Invoice && i.Invoice.Id));
                            item.InternalNote.Items = (item.InternalNote.Items || []).concat(additions);
                        }

                        return item;
                    });

                    let items = newItems.filter((element) => !this.data.Items.some((item) => isSameNote(item, element)));
                    this.data.Items = this.data.Items.concat(items);
                }

            }
        } else {
            this.data.Items = [];
        }
    }

    @computedFrom("data.Amount", "data.OtherExpense", "typingAmount", "typingOtherExpense")
    get totalPaid() {
        let amount = (this.typingAmount !== null && this.typingAmount !== undefined)
            ? this.typingAmount
            : (Number(this.data && this.data.Amount) || 0);

        // Pembayaran Keluar sudah termasuk biaya lain-lain
        return amount;
    }

    set totalPaid(val) {
        // no-op to allow bindings safely
    }

    @computedFrom("data.Amount", "data.OtherExpense", "typingAmount", "typingOtherExpense")
    get totalPaidFormatted() {
        return numeral(this.totalPaid || 0).format("0,000.0000");
    }

    @computedFrom("data.Currency.Code", "data.Bank.Currency.Code", "currencyCodeValue", "bankCurrency")
    get currencyCode() {
        return (this.data && this.data.Currency && this.data.Currency.Code)
            || (this.data && this.data.Bank && this.data.Bank.Currency && this.data.Bank.Currency.Code)
            || this.currencyCodeValue
            || "";
    }
}
