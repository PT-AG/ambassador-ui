export class Index {
  configureRouter(config, router) {
    config.map([
      {
        route: ['', 'list'],
        moduleId: './list',
        name: 'list',
        nav: true,
        title: 'Monitoring Buka Kunci Nota Intern',
      },
    ]);

    this.router = router;
  }
}
