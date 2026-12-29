export const APP_CONFIG = Object.freeze({

    name: "VolunTree Habitat",

    version: "1.1.0",

    tagline: "Your data. Your ecosystem.",

    defaultRoute: "workspace",

    routes: [
        "workspace",
        "collections",
        "review",
        "inbox",
        "insights",
        "system",
        "explorer"
    ],

    pagination: {
        defaultLimit: 20,
        maxLimit: 100
    },

    analytics: {
        defaultDays: 30,
        minDays: 1,
        maxDays: 365
    },

    timezone: "Asia/Jakarta",

    locale: "en-US"

});