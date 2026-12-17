import { inject } from "aurelia-framework";
import { Service } from "./service";
import { Router } from "aurelia-router";
import moment from "moment";
import { Base64Helper } from "../../../../utils/base-64-coded-helper";

@inject(Router, Service)
export class List {
  context = ["Rincian"];
  columns = [
    { field: "UserName", title: "User Name" },
    { field: "FullName", title: "Nama Lengkap" },
    {
      field: "CreatedUtc",
      title: "Tanggal Dibuat",
      formatter: function (value, data, index) {
        return value ? moment.utc(value).local().format("DD MMM YYYY") : "";
      },
    },
    { field: "Unit", title: "Nama Unit" },
  ];

  loader = (info) => {
    var order = {};
    if (info.sort) order[info.sort] = info.order;
    var arg = {
      page: parseInt(info.offset / info.limit, 10) + 1,
      size: info.limit,
      keyword: info.search,
      order: order,
    };

    return this.service.search(arg).then((result) => {
      var data = {};
      data.total = result.info.total;
      data.data = result.data;
      data.data.forEach((s) => {
        s.FullName = s.FirstName + " " + s.LastName;
        s.Unit = s.Unit.Code + " - " + s.Unit.Name;
      });
      return {
        total: result.info.total,
        data: result.data,
      };
    });
  };

  constructor(router, service) {
    this.service = service;
    this.router = router;
  }

  contextClickCallback(event) {
    var arg = event.detail;
    var data = arg.data;
    switch (arg.name) {
      case "Rincian":
        const encoded = Base64Helper.encode(data.Id);
        this.router.navigateToRoute("view", { id: encoded });
        //this.router.navigateToRoute('view', { id: data.Id });
        break;
    }
  }

  create() {
    this.router.navigateToRoute("create");
  }
}
