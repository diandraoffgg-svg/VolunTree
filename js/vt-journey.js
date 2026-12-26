import {
    connectNavigation, client, signIn
} from "./data.js";


/* ==========================================
   PAGE CONFIGURATION
   ========================================== */

const pages = {

    "missions.html": {

        name: "missions",

        container: "mission-app",

        module: "./mission-pages.js"

    },

    "mission-detail.html": {

        name: "mission-detail",

        container: "mission-app",

        module: "./mission-pages.js"

    },

    "passport.html": {

        name: "passport",

        container: "mission-app",

        module: "./mission-pages.js"

    },

    "teams.html": {

        name: "teams",

        container: "team-app",

        module: "./team-pages.js"

    },

    "leaderboard.html": {

        name: "leaderboard",

        container: "team-app",

        module: "./team-pages.js"

    },

    "global-phrases.html": {

        name: "global-phrases",

        container: "phrases-app",

        module: "./global-phrases.js"

    }

};


/* ==========================================
   PAGE INITIALIZATION
   ========================================== */

const filename = location.pathname

    .split("/")

    .pop();

const config = pages[filename];

const content =

    document.getElementById("journey-content");

const statusElement =

    document.getElementById("journey-status");


function announce(message) {

    statusElement.textContent = message ?? "";

}


/* ==========================================
   APPEARANCE SYNCHRONIZATION
   ========================================== */

function synchronizeLanguage() {

    const language =

        document.documentElement.lang === "id"

            ? "id"

            : "en";


    try {

        localStorage.setItem(

            "vt-mission-language",

            language

        );

    } catch (error) {

        console.warn(

            "Language preference unavailable.",

            error.message

        );

    }


    const selector =

        document.getElementById("language-select");


    if (selector) {

        selector.value = language;

    }


    document.querySelectorAll(

        "[data-en][data-id]"

    ).forEach(element => {

        element.textContent =

            element.dataset[language];

    });

}


/* ==========================================
   ACTIVE NAVIGATION
   ========================================== */

function activateNavigation() {

    const current =

        filename === "mission-detail.html"

            ? "missions.html"

            : filename;


    document.querySelectorAll(

        ".nav-links a"

    ).forEach(link => {

        const url = new URL(

            link.href,

            location.href

        );

        const target =

            url.pathname.split("/").pop();


        const active = target === current;


        link.classList.toggle(

            "nav-active",

            active

        );


        if (active) {

            link.setAttribute(

                "aria-current",

                "page"

            );

        } else {

            link.removeAttribute("aria-current");

        }

    });

}


/* ==========================================
   PAGE LOADER
   ========================================== */

async function initializeJourney() {

    try {

        if (!config) {

            throw new Error(

                "Unknown VolunTree page."

            );

        }


        document.body.dataset.page =

            config.name;


        content.id = config.container;


        synchronizeLanguage();
        const selector = document.getElementById("language-select");
        const auth = document.getElementById("auth-button");
        let signedIn = false;
        function translateControls() {
            const id = document.documentElement.lang === "id";
            selector?.setAttribute("aria-label", id ? "Pilih bahasa" : "Select language");
            if (config.name === "global-phrases" && auth) {
                auth.textContent = signedIn ? (id ? "Paspor saya" : "My passport") : (id ? "Masuk" : "Sign in");
            }
        }
        translateControls();
        new MutationObserver(translateControls).observe(document.documentElement, {attributeFilter:["lang"]});
        if (config.name === "global-phrases" && auth) {
            auth.disabled = !client;
            client?.auth.onAuthStateChange((event, session) => {
                signedIn = Boolean(session?.user);
                translateControls();
            });
            auth.onclick = () => {
                if (signedIn) location.assign("./passport.html");
                else signIn().catch(() => announce("Sign-in unavailable"));
            };
        }


        activateNavigation();


        connectNavigation(announce);


        await import(config.module);


        if (config.name === "global-phrases") {

            content.setAttribute(

                "aria-busy",

                "false"

            );

        }


    } catch (error) {

        console.error(

            "VolunTree page error:",

            error

        );


        content.setAttribute(

            "aria-busy",

            "false"

        );


        const section =

            document.createElement("section");


        section.className = "vt-card";


        const heading =

            document.createElement("h2");


        heading.textContent =

            document.documentElement.lang === "id"

                ? "Halaman gagal dimuat"

                : "Unable to load page";


        const description =

            document.createElement("p");


        description.textContent =

            error.message;


        const retry =

            document.createElement("button");


        retry.className = "vt-button";


        retry.textContent =

            document.documentElement.lang === "id"

                ? "Coba lagi"

                : "Try again";


        retry.addEventListener(

            "click",

            () => location.reload()

        );


        section.append(

            heading,

            description,

            retry

        );


        content.replaceChildren(section);

    }

}


initializeJourney();