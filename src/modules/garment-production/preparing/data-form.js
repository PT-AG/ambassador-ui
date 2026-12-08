import { inject, bindable, containerless, computedFrom, BindingEngine } from 'aurelia-framework'
import { Service, PurchasingService,SalesService } from './service';
import { debug } from 'util';

var moment = require('moment');
var UENLoader = require('../../../loader/unit-expenditure-note-gpreparing-loader');
const UnitLoader = require('../../../loader/garment-units-loader');

@containerless()
@inject(Service, BindingEngine, PurchasingService,SalesService)
export class DataForm {
    @bindable isCreate = false;
    @bindable isEdit = false;
    @bindable isView = false;
    @bindable hasDelete = false;
    @bindable readOnly;
    @bindable data = {};
    @bindable options = {};
    @bindable error;
    @bindable title;
    @bindable uenNo;
    @bindable selectedUnit;


    formOptions = {
        cancelText: "Kembali",
        saveText: "Simpan",
        editText: "Ubah",
        deleteText: "Hapus",
    };

    controlOptions = {
        label: {
            length: 2
        },
        control: {
            length: 5
        }
    }

    @computedFrom("data.Unit")
    get filterUen(){
        return{
            ExpenditureType : "PROSES",
            UnitRequestId: this.data.Unit.Id
        }
    }

    constructor(service, bindingEngine, purchasingService,salesService) {
        this.service = service;
        this.bindingEngine = bindingEngine;
        this.purchasingService = purchasingService;
        this.salesService = salesService;
        this._uenRequestSeq = 0;
    }

    setLoadingUEN(isLoading) {
        if (this.context) {
            this.context.isLoadingUEN = isLoading;
        }
    }

    clearError(fields) {
        const currentError = (this.context && this.context.error) || this.error;
        if (!currentError || typeof currentError !== "object") {
            return;
        }
        const updated = Object.assign({}, currentError);
        for (const field of fields) {
            delete updated[field];
        }
        if (this.context) {
            this.context.error = updated;
        }
        this.error = updated;
    }

    clearUENData() {
        this.data.ExpenditureDate = null;
        this.data.UENId = null;
        this.data.UENNo = null;
        this.data.RONo = null;
        this.data.Article = null;
        this.data.Buyer = null;
        this.data.buyerView = "";
        this.data.ProcessDate = null;
        if (this.data.Items) {
            this.data.Items.splice(0);
        }
        this.clearError(["Buyer", "UENId", "RONo", "Article", "Items"]);
    }

    applyDeliveryOrderItems(deliveryOrder) {
        const doItems = deliveryOrder && deliveryOrder.Items ? deliveryOrder.Items : [];
        const items = this.data && this.data.Items ? this.data.Items : [];
        for (const item of items) {
            item.Product = {
                Id: item.ProductId,
                Code: item.ProductCode,
                Name: item.ProductName
            };
            item.Uom = {
                Id: item.UomId,
                Unit: item.UomUnit
            };
            const matchedDoItem = doItems.find(doItem => doItem.Id == item.UnitDOItemId);
            if (matchedDoItem) {
                item.ROSource = matchedDoItem.RONo;
                item.DesignColor = matchedDoItem.DesignColor;
                item.CustomsCategory = matchedDoItem.CustomsCategory;
            }
        }
    }

    async resolveBuyer(roNo) {
        if (!roNo) {
            return null;
        }
        try {
            const pr = await this.purchasingService.getGarmentPR({ size: 1, filter: JSON.stringify({ RONo: roNo }) });
            if (pr && pr.data && pr.data.length > 0 && pr.data[0].Buyer && pr.data[0].Buyer.Code) {
                return pr.data[0].Buyer;
            }
        } catch (e) {
            // fallback to cost calculation below
        }
        try {
            const cc = await this.salesService.getCostCalculationByRONo({ size: 1, filter: JSON.stringify({ RO_Number: roNo }) });
            if (cc && cc.data && cc.data.length > 0) {
                const ccData = cc.data[0];
                if (ccData.Buyer && ccData.Buyer.Code) {
                    return ccData.Buyer;
                }
                if (ccData.BuyerBrand && ccData.BuyerBrand.Code) {
                    return ccData.BuyerBrand;
                }
            }
        } catch (e) {
        }
        return null;
    }

    bind(context) {
        this.context = context;
        this.dataView = this.context.data;
        this.data = this.context.data;
        for(var a of this.context.data.Items){
            if(a.RemainingQuantity != a.Quantity){
                this.context.hasDelete=false;
            }
        }
        if(this.data){
            this.selectedUnit=this.data.Unit;
            this.data.buyerView= this.data.Buyer?this.data.Buyer.Code +"-"+this.data.Buyer.Name : "";
        }
        this.error = this.context.error;
        this.options.isCreate = this.context.isCreate;
        this.options.isView = this.context.isView;
        if(this.options.isView){
            this.purchasingService.getUnitExpenditureNoteById(this.dataView.UENId)
            .then((uenNo) => {
                this.uenNo = uenNo;
            });
        }
    }

    selectedUnitChanged(newValue){
        this._uenRequestSeq++;
        this.setLoadingUEN(false);
        if(newValue){
            this.data.Unit=newValue;
        }
        else{
            this.data.Unit = null;
        }
        if(!this.readOnly){
            this.clearUENData();
            this.uenNo=null;
        }
        
    }

    async uenNoChanged(newValue) {
        var selectedUEN = newValue;
        const requestSeq = ++this._uenRequestSeq;
        if(selectedUEN && this.options.isCreate){
            this.clearError(["Buyer", "UENId", "RONo", "Article", "Items"]);
            this.data.ExpenditureDate = selectedUEN.ExpenditureDate;
            this.data.UENId = selectedUEN.Id;
            this.data.UENNo = selectedUEN.UENNo;
            this.data.Items = selectedUEN.Items || [];
            this.data.Article = null;
            this.data.RONo = null;
            this.data.Buyer = null;
            this.data.buyerView = "";

            this.setLoadingUEN(true);
            try {
                const deliveryOrder = await this.purchasingService.getUnitDeliveryOrderById(selectedUEN.UnitDOId);
                if (requestSeq !== this._uenRequestSeq) {
                    return;
                }
                if (deliveryOrder) {
                    this.data.Article = deliveryOrder.Article;
                    this.data.RONo = deliveryOrder.RONo;
                    this.applyDeliveryOrderItems(deliveryOrder);

                    const roNo = deliveryOrder.RONo || (deliveryOrder.Items && deliveryOrder.Items.length > 0 ? deliveryOrder.Items[0].RONo : null);
                    const buyer = await this.resolveBuyer(roNo);
                    if (requestSeq !== this._uenRequestSeq) {
                        return;
                    }
                    if (buyer) {
                        this.data.Buyer = buyer;
                        this.data.buyerView = `${buyer.Code}-${buyer.Name}`;
                    }
                }
            } catch (e) {
                if (requestSeq === this._uenRequestSeq) {
                    alert("Gagal memuat detail Unit DO / Buyer. Silakan pilih ulang No Bukti Pengeluaran.");
                }
            } finally {
                if (requestSeq === this._uenRequestSeq) {
                    this.setLoadingUEN(false);
                }
            }
        } else if(!selectedUEN && this.options.isCreate){
            this.setLoadingUEN(false);
            this.clearUENData();
            if (this.context && this.context.UENViewModel) {
                this.context.UENViewModel.editorValue = "";
            }
        }
    }

    itemsInfo = {
      
        columns: [
            {header: "Kode Barang", value: "Product.Code"},
            {header: "Keterangan Barang", value: "DesignColor"},
            {header: "Jumlah", value: "Quantity"},
            {header: "Satuan", value: "Uom.Unit"},
            // {header: "Harga", value: "BasicPrice"},
            {header: "Mata Uang", value: "currency"},
            {header: "Tipe Fabric", value: "FabricType"},
        ]
    }
    detailsInfo = {
      
        columns: [
            {header: "Kode Barang", value: "Product.Code"},
            {header: "Keterangan Barang", value: "DesignColor"},
            {header: "Jumlah", value: "Quantity"},
            {header: "Sisa", value: "RemainingQuantity"},
            {header: "Satuan", value: "Uom.Unit"},
            // {header: "Harga", value: "BasicPrice"},
            {header: "Mata Uang", value: "currency"},
            {header: "Tipe Fabric", value: "FabricType"},
        ]
    }

    uenView = (uen) => {
        return `${uen.UENNo}`
    }

    get uenLoader() {
        return UENLoader;
    }

    unitView = (unit) => {
        return `${unit.Code} - ${unit.Name}`;
    }

    get unitLoader() {
        return UnitLoader;
    }

}