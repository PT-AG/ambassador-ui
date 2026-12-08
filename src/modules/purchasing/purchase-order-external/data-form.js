import { inject, bindable, containerless, computedFrom, BindingEngine } from 'aurelia-framework'
import { Service } from "./service";
var SupplierLoader = require('../../../loader/supplier-loader');
var CurrencyLoader = require('../../../loader/currency-loader');
var UnitLoader = require('../../../loader/unit-loader');

var IncomeTaxLoader = require('../../../loader/income-tax-loader');
var VatTaxLoader = require('../../../loader/vat-tax-loader');

@containerless()
@inject(Service, BindingEngine)
export class DataForm {
  @bindable readOnly = false;
  @bindable data = {};
  @bindable error = {};
  @bindable title;
  @bindable selectedSupplier;
  @bindable selectedCurrency;
  @bindable selectedIncomeTax;
  @bindable selectedVatTax;
  @bindable selectedUnit;
  @bindable options = { useVat: false };

  IncomeTaxByOptions = ["Supplier", "AG"];
  poCashTypeOption = ["", "Disposisi", "VB"]

  termPaymentOptions = ['CASH', 'KREDIT', 'DP (DOWN PAYMENT) + BP (BALANCE PAYMENT)', 'DP (DOWN PAYMENT) + TERMIN 1 + BP (BALANCE PAYMENT)', 'RETENSI'];
  freightCostByOptions = ['Penjual', 'Pembeli'];
  controlOptions = {
    label: {
      length: 4
    },
    control: {
      length: 5
    }
  }
  itemsColumns = [{ header: "Nomor PR", value: "purchaseRequest.no" }]

  constructor(service, bindingEngine) {
    this.service = service;
    this.bindingEngine = bindingEngine;
  }

  bind(context) {
    this.context = context;
    this.data = this.context.data;
    this.error = this.context.error;

    if (this.data.supplier) {
      this.selectedSupplier = this.data.supplier;
    }
    if (this.data.unit) {
      this.selectedUnit = this.data.unit;
      this.options.unitCode = this.data.unit.name || this.data.unit.Name || "";
    }
    if (this.data.currency) {
      this.selectedCurrency = this.data.currency;
      this.data.currencyRate = this.data.currency.rate;
    }
    if (this.data.incomeTax) {
      this.selectedIncomeTax = this.data.incomeTax;
      this.data.incomeTaxRate = this.data.incomeTax.rate;
    }
    if (this.data.vatTax) {
      this.selectedVatTax = this.data.vatTax;
      this.options.useVat = true;
    }
    if (this.data.useVat) {
      this.options.useVat = true;
    }
  }

  @computedFrom("data._id")
  get isEdit() {
    return (this.data._id || '').toString() != '';
  }

  selectedSupplierChanged(newValue) {
    var _selectedSupplier = newValue;
    if (_selectedSupplier && (_selectedSupplier._id || _selectedSupplier.Id)) {
      this.data.supplier = _selectedSupplier;
      this.data.supplierId = _selectedSupplier._id || _selectedSupplier.Id || "";
    }
  }

  selectedUnitChanged(newValue) {
    var _selectedUnit = newValue;
    if (this.data.unit && this.data.unit != newValue) {
      if (this.data && this.data.items && this.data.items.length > 0) {
        this.data.items.splice(0);
      }
    }
    if (_selectedUnit && (_selectedUnit.Id || _selectedUnit._id)) {
      var unitId = _selectedUnit.Id || _selectedUnit._id;
      var division = _selectedUnit.Division || _selectedUnit.division;
      this.data.unit = _selectedUnit;
      this.data.unit._id = unitId;
      this.data.unit.name = _selectedUnit.Name || _selectedUnit.name;
      this.data.unit.code = _selectedUnit.Code || _selectedUnit.code;
      this.data.unitId = unitId || "";
      this.options.unitCode = this.data.unit.name || "";
      if (division) {
        var divId = division.Id || division._id;
        this.data.division = division;
        this.data.unit.division = division;
        this.data.unit.division._id = divId;
        this.data.unit.division.name = division.Name || division.name;
        this.data.unit.division.code = division.Code || division.code;
      }
    } else {
      this.data.unit = null;
      this.data.unitId = "";
      this.data.division = null;
      this.options.unitCode = "";
    }
  }

  selectedCurrencyChanged(newValue) {
    var _selectedCurrency = newValue;
    if (_selectedCurrency.Id) {
      var currencyRate = parseInt(_selectedCurrency.Rate ? _selectedCurrency.Rate : _selectedCurrency.rate ? _selectedCurrency.rate : 1, 10);
      this.data.currency = _selectedCurrency;
      this.data.currencyRate = currencyRate;
      this.data.currency._id = _selectedCurrency.Id;
      this.data.currency.code = _selectedCurrency.Code;
      this.data.currency.rate = this.data.currencyRate;

    }
    else {
      this.data.currencyRate = 0;
      if (_selectedCurrency.rate) {
        this.data.currencyRate = _selectedCurrency.rate;
      }
    }
  }

  paymentMethodChanged(e) {
    var selectedPayment = e.srcElement.value;
    if (selectedPayment) {
      this.data.paymentMethod = selectedPayment;
      if (this.data.paymentMethod == "CASH") {
        this.data.paymentDueDays = 0;
      }
      else {
        this.data.paymentDueDays = 30;
      }
    }
  }

  selectedIncomeTaxChanged(newValue) {
    var _selectedIncomeTax = newValue;

    if (!_selectedIncomeTax) {
      this.data.incomeTaxRate = 0;
      this.data.useIncomeTax = false;
      this.data.incomeTax = {};
      this.data.incomeTaxBy = "";
    } else if (_selectedIncomeTax._id || _selectedIncomeTax.Id) {
      this.data.incomeTaxRate = _selectedIncomeTax.rate ? _selectedIncomeTax.rate : 0;
      this.data.useIncomeTax = true;
      this.data.incomeTax = _selectedIncomeTax;
      this.data.incomeTax._id = _selectedIncomeTax.Id || _selectedIncomeTax._id;
    }
  }

  async useVatChanged(e) {
    var selectedUseVat = e.srcElement.checked || false;
    if (!selectedUseVat) {
      this.data.useVat = selectedUseVat;
      this.data.vatTax = {};
      this.options.useVat = false;
      for (var po of this.data.items) {
        for (var poItem of po.items) {
          poItem.useVat = false;
          poItem.pricePerDealUnit = poItem.priceBeforeTax;
        }
      }
      if (this.data.items) {
        for (var item of this.data.items) {
          if (item.details)
            for (var detail of item.details) {
              detail.includePpn = false;
            }
        }
      }

    } else {
     
      this.options.useVat = true;
      this.data.useVat = selectedUseVat;

        if(this.data.useVat){

          let info = {
              keyword:'',
              order: '{ "Rate" : "desc" }',
              size: 1,
          };

          var defaultVat = await this.service.getDefaultVat(info);
          console.log(defaultVat);

          if(defaultVat.length > 0){
              if(defaultVat[0]){
                  if(defaultVat[0].Id){
                     // this.data.vatTax = defaultVat[0];
                      
                      
                      this.selectedVatTax = defaultVat[0];
                      console.log(this.selectedVatTax);
                      //this.data.vatTax = this.selectedVatTax;
                      this.data.vatTax= {
                        _id : this.selectedVatTax.Id || this.selectedVatTax._id,
                        rate : this.selectedVatTax.Rate || this.selectedVatTax.rate
                      } 

                      console.log(this.data.vatTax);
                      //this.data.vatTax.rate = this.selectedVatTax.Rate || this.selectedVatTax.rate;
                  }
              }
          }
     }

    }
  }

  selectedVatTaxChanged(newValue) {
    console.log(newValue);
    
    var _selectedVatTax = newValue;
    if (_selectedVatTax) {
      this.data.vatTax= {
        _id : _selectedVatTax.Id || _selectedVatTax._id,
        rate : _selectedVatTax.Rate || _selectedVatTax.rate
      } 
    } else {
        this.data.vatTax = {};
    }
}

  // selectedVatTaxChanged(newValue) {
  //   var _selectedVatTax = newValue;
  //   console.log(_selectedVatTax);
  //   if (!_selectedVatTax) {
  //     this.data.useVat = false;
  //     this.options.useVat = false;
  //     this.data.vatTaxRate = 0;
  //     this.data.vatTaxId = 0;
  //     this.data.vatTax = {};
  //     for (var po of this.data.items) {
  //       for (var poItem of po.items) {
  //         poItem.useVat = false;
  //         poItem.pricePerDealUnit = poItem.priceBeforeTax;
  //       }
  //     }
  //     if (this.data.items) {
  //       for (var item of this.data.items) {
  //         if (item.details)
  //           for (var detail of item.details) {
  //             detail.includePpn = false;
  //           }
  //       }
  //     }
  //   } else if (_selectedVatTax._id || _selectedVatTax.Id) {
  //     this.data.vatTaxRate = _selectedVatTax.rate ? _selectedVatTax.rate : 0;
  //     this.data.useVatTax = true;
  //     this.options.useVat = true;
  //     this.data.useVat = true;
  //     this.data.vatTax = _selectedVatTax;
  //     this.data.vatTax._id = _selectedVatTax.Id || _selectedVatTax._id;
  //   }
  // }

  get supplierLoader() {
    return SupplierLoader;
  }

  get currencyLoader() {
    return CurrencyLoader;
  }

  get incomeTaxLoader() {
    return IncomeTaxLoader;
  }

  get vatTaxLoader() {
    return VatTaxLoader;
  }

  get unitLoader() {
    return UnitLoader;
  }


  get addItems() {
    return (event) => {
      this.data.items.push({ purchaseRequest: { no: "" } })
    };
  }

  supplierView = (supplier) => {
    return `${supplier.code} - ${supplier.name}`
  }

  unitView = (unit) => {
    if (!unit) return "";
    if (unit.division) {
      return `${unit.division.name || unit.division.Name || ""} - ${unit.name || unit.Name || ""}`;
    }
    if (unit.Division) {
      return `${unit.Division.Name || unit.Division.name || ""} - ${unit.Name || unit.name || ""}`;
    }
    return unit.name || unit.Name || "";
  }

  currencyView = (currency) => {
    return currency.Code ? currency.Code : currency.code;
  }

  incomeTaxView = (incomeTax) => {
    return incomeTax.name ? `${incomeTax.name} - ${incomeTax.rate}` : "";
  }

  vatTaxView = (vatTax) => {
    console.log(vatTax);
    return vatTax.rate ? `${vatTax.rate}` : `${vatTax.Rate}`;
  }

} 
