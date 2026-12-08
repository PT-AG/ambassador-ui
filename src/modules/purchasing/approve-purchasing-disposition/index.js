export class Index {
    configureRouter(config, router) {
        config.map([
            { route: ['', 'list'], moduleId: './list', name: 'list', nav: false, title: 'List: Disposisi Pembayaran' },
            { route: 'view/:id', moduleId: './view', name: 'view', nav: false, title: 'View: Disposisi Pembayaran' },
        ]);

        this.router = router;
    }
}
