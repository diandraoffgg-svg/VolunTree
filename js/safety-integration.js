
import {
    createSafetyCenter
} from "./components/safety-center.js";

let component = null;
let activeLanguage = null;
let activeHost = null;
let activeMode = null;

function ensureStyles() {

    const id = "vt-safety-center-styles";

    if (document.getElementById(id)) return;

    const link = document.createElement("link");

    link.id = id;
    link.rel = "stylesheet";

    link.href = new URL(
        "../css/safety-center.css",
        import.meta.url
    ).href;

    document.head.append(link);

}

function destroySafetyIntegration() {

    if (component) {

        component.destroy();

        component = null;

    }

    activeLanguage = null;
    activeHost = null;
    activeMode = null;

}

function mountSafetyIntegration() {

    const host = document.querySelector(
        "[data-vt-safety-host]"
    );

    if (!host || !host.isConnected) {

        destroySafetyIntegration();

        return;

    }

    const mode = host.dataset.vtSafetyHost;

    if (!["community", "team"].includes(mode)) {

        destroySafetyIntegration();

        return;

    }

    const language =

        document.documentElement.lang === "id"

            ? "id"

            : "en";

    if (

        component &&

        component.element.isConnected &&

        activeLanguage === language &&

        activeMode === mode &&

        activeHost === host

    ) {

        return;

    }

    destroySafetyIntegration();

    ensureStyles();

    component = createSafetyCenter({

        mode,

        language

    });

    activeLanguage = language;
    activeMode = mode;
    activeHost = host;

    component.element.id =
        "vt-permanent-safety-center";

    host.replaceChildren(
        component.element
    );

    component.load();

}

const languageObserver =
    new MutationObserver(() => {

        mountSafetyIntegration();

    });

languageObserver.observe(

    document.documentElement,

    {

        attributes: true,

        attributeFilter: ["lang"]

    }

);

window.addEventListener("pagehide", event => {

    if (!event.persisted) {

        languageObserver.disconnect();

        destroySafetyIntegration();

    }

});

if (document.readyState === "loading") {

    document.addEventListener(

        "DOMContentLoaded",

        mountSafetyIntegration,

        { once: true }

    );

} else {

    mountSafetyIntegration();

}
