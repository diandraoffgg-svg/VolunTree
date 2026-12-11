
export const APP_CONFIG = Object.freeze({

    name: "VolunTree",

    version: "1.0.0",

    defaultLanguage: "en",

    supportedLanguages: ["en", "id"],

    defaultTheme: "light",

    pagination: Object.freeze({
        defaultPageSize: 12,
        maximumPageSize: 50
    }),

    search: Object.freeze({
        minimumLength: 2,
        maximumLength: 100,
        debounceDelay: 350
    }),

    authentication: Object.freeze({
        provider: "google"
    }),

    routes: Object.freeze({
        home: new URL(
            "../../html/index.html",
            import.meta.url
        ).href,

        habitat: new URL(
            "../../habitat/index.html",
            import.meta.url
        ).href
    })

});
