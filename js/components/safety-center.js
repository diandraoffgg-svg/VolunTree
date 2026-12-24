
import { supabase } from "../supabase.js";

import {
    getMySafetySnapshot
} from "../services/safety.service.js";

import {
    renderCommunitySafety
} from "./community-safety.js";

import {
    renderTeamSafety
} from "./team-safety.js";

export function createSafetyCenter({

    mode = "community",

    language = document.documentElement.lang,

    loadSnapshot = getMySafetySnapshot

} = {}) {

    const lang = language === "id"
        ? "id"
        : "en";

    const t = lang === "id"

        ? {

            title: "Informasi Keamanan",

            loading: "Memuat status keamanan...",

            refresh: "Perbarui status",

            error:
                "Status keamanan belum dapat dikonfirmasi.",

            session:
                "Sesi berubah. Perbarui status keamanan."

        }

        : {

            title: "Safety Information",

            loading: "Loading safety status...",

            refresh: "Refresh status",

            error:
                "Safety status could not be confirmed.",

            session:
                "Session changed. Refresh safety status."

        };

    const root = document.createElement("section");

    root.className = "vt-safety-center";

    root.setAttribute(
        "aria-label",
        t.title
    );

    const content =
        document.createElement("div");

    content.setAttribute(
        "aria-live",
        "polite"
    );

    const refresh =
        document.createElement("button");

    refresh.type = "button";

    refresh.className =
        "vt-button secondary vt-safety-refresh";

    refresh.textContent = t.refresh;

    root.append(content, refresh);

    let generation = 0;

    let disposed = false;

    let owner;

    function clear(message) {

        generation++;

        content.textContent = message;

        root.dataset.status = "restricted";

        root.setAttribute(
            "aria-busy",
            "false"
        );

        refresh.disabled = false;

    }

    const {

        data: { subscription }

    } = supabase.auth.onAuthStateChange(
        (event, session) => {

            const nextOwner =
                session?.user?.id ?? null;

            if (

                event === "SIGNED_OUT" ||

                (
                    owner !== undefined &&
                    owner !== nextOwner
                )

            ) {

                clear(t.session);

            }

            owner = nextOwner;

        }
    );

    async function load() {

        if (disposed) return;

        const ticket = ++generation;

        content.textContent = t.loading;

        root.dataset.status = "loading";

        root.setAttribute(
            "aria-busy",
            "true"
        );

        refresh.disabled = true;

        try {

            const {

                data: initial,

                error: initialError

            } = await supabase.auth.getSession();

            if (initialError) {

                throw new Error(
                    "SESSION_UNAVAILABLE"
                );

            }

            const initialOwner =
                initial.session?.user?.id ?? null;

            if (
                disposed ||
                ticket !== generation
            ) return;

            owner = initialOwner;

            const snapshot =
                await loadSnapshot();

            const {

                data: latest,

                error: latestError

            } = await supabase.auth.getSession();

            if (
                disposed ||
                ticket !== generation
            ) return;

            if (

                latestError ||

                (
                    latest.session?.user?.id ?? null
                ) !== initialOwner

            ) {

                clear(t.session);

                return;

            }

            const renderer = mode === "team"

                ? renderTeamSafety

                : renderCommunitySafety;

            content.replaceChildren(

                renderer(snapshot, lang)

            );

            root.dataset.status = "ready";

        } catch {

            if (
                disposed ||
                ticket !== generation
            ) return;

            content.textContent = t.error;

            root.dataset.status = "error";

        } finally {

            if (

                !disposed &&

                ticket === generation

            ) {

                root.setAttribute(
                    "aria-busy",
                    "false"
                );

                refresh.disabled = false;

            }

        }

    }

    function destroy() {

        if (disposed) return;

        disposed = true;

        generation++;

        subscription.unsubscribe();

        refresh.removeEventListener(
            "click",
            load
        );

        window.removeEventListener(
            "pagehide",
            onPageHide
        );

        window.removeEventListener(
            "pageshow",
            onPageShow
        );

        content.replaceChildren();

        root.remove();

    }

    function onPageHide(event) {

        if (event.persisted) {

            clear(t.session);

        } else {

            destroy();

        }

    }

    function onPageShow(event) {

        if (event.persisted && !disposed) {

            load();

        }

    }

    refresh.addEventListener(
        "click",
        load
    );

    window.addEventListener(
        "pagehide",
        onPageHide
    );

    window.addEventListener(
        "pageshow",
        onPageShow
    );

    return {

        element: root,

        load,

        destroy

    };

}
