
import { supabase } from "../supabase.js";

import {
    signInWithGoogle
} from "../services/auth.service.js";

const button =
    document.getElementById("auth-button");

let currentUser = null;
let authReady = false;
let generation = 0;
let signingIn = false;
let disposed = false;

function translate(en, id) {

    return document.documentElement.lang === "id"
        ? id
        : en;

}

function renderButton() {

    if (!button || disposed) return;

    button.hidden = false;

    button.disabled =
        !authReady || signingIn;

    const label = signingIn

        ? translate(
            "Signing in...",
            "Sedang masuk..."
        )

        : !authReady

            ? translate(
                "Checking account...",
                "Memeriksa akun..."
            )

            : currentUser

                ? translate(
                    "My Profile",
                    "Profil Saya"
                )

                : translate(
                    "Sign in",
                    "Masuk"
                );

    button.textContent = label;

    button.setAttribute(
        "aria-label",
        label
    );

}

async function synchronizeAuthentication() {

    if (disposed) return;

    const ticket = ++generation;

    authReady = false;
    currentUser = null;

    renderButton();

    try {

        const { data, error } =
            await supabase.auth.getSession();

        if (error) throw error;

        let verifiedUser = null;

        if (data.session) {

            const auth =
                await supabase.auth.getUser();

            if (auth.error || !auth.data?.user) {

                throw new Error(
                    "AUTH_VERIFICATION_FAILED"
                );

            }

            verifiedUser = auth.data.user;

        }

        if (
            disposed ||
            ticket !== generation
        ) return;

        currentUser = verifiedUser;

        authReady = true;

    } catch {

        if (
            disposed ||
            ticket !== generation
        ) return;

        currentUser = null;

        authReady = true;

    }

    renderButton();

}

async function handleAuthentication() {

    if (
        disposed ||
        !authReady ||
        signingIn
    ) return;

    if (currentUser) {

        location.href = "./profile.html";

        return;

    }

    signingIn = true;

    renderButton();

    try {

        const result =
            await signInWithGoogle();

        if (result?.error) {

            throw result.error;

        }

    } catch {

        alert(

            translate(

                "Sign-in failed. Please try again.",

                "Login gagal. Silakan coba kembali."

            )

        );

    } finally {

        signingIn = false;

        renderButton();

    }

}

if (
    location.pathname.endsWith("/global-phrases.html") &&
    button
) {

    button.type = "button";

    button.addEventListener(
        "click",
        handleAuthentication
    );

    const observer = new MutationObserver(
        renderButton
    );

    observer.observe(
        document.documentElement,
        {
            attributes: true,
            attributeFilter: ["lang"]
        }
    );

    const {
        data: { subscription }
    } = supabase.auth.onAuthStateChange(
        (event, session) => {

            if (disposed) return;

            generation++;

            currentUser = null;

            authReady = false;

            renderButton();

            if (!session) {

                authReady = true;

                renderButton();

                return;

            }

            setTimeout(() => {

                if (!disposed) {

                    synchronizeAuthentication();

                }

            }, 0);

        }
    );

    window.addEventListener(
        "pageshow",
        event => {

            if (event.persisted) {

                synchronizeAuthentication();

            }

        }
    );

    window.addEventListener(
        "pagehide",
        event => {

            generation++;

            currentUser = null;

            authReady = false;

            renderButton();

            if (!event.persisted) {

                disposed = true;

                observer.disconnect();

                subscription.unsubscribe();

                button.removeEventListener(
                    "click",
                    handleAuthentication
                );

            }

        }
    );

    renderButton();

    synchronizeAuthentication();

}