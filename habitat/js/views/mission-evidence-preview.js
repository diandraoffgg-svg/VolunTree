import { supabase } from "../../../js/supabase.js";

// VT_PRIVATE_EVIDENCE_PREVIEW_V1

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_BYTES = 2097152;

function element(tag, text = "", className = "") {

    const node = document.createElement(tag);

    node.textContent = text;

    if (className) {
        node.className = className;
    }

    return node;
}

export function createPrivateEvidencePreview(record) {

    const root = element(
        "section",
        "",
        "vt-evidence-preview"
    );

    const status = element(
        "p",
        "Private image. Load only when required for review.",
        "vt-muted"
    );

    status.setAttribute("role", "status");

    const load = element(
        "button",
        "Load private image",
        "vt-button"
    );

    const close = element(
        "button",
        "Close preview",
        "vt-button"
    );

    load.type = "button";
    close.type = "button";
    close.hidden = true;

    const image = document.createElement("img");

    image.alt = "Private mission evidence";

    image.hidden = true;

    image.referrerPolicy = "no-referrer";

    image.decoding = "async";

    image.style.cssText = [
        "display:block",
        "max-width:100%",
        "max-height:420px",
        "width:auto",
        "height:auto",
        "object-fit:contain",
        "border-radius:8px",
        "margin:12px 0"
    ].join(";");

    image.style.display = "none";

    root.parentElement
        ?.querySelector(".vt-evidence-decision")
        ?.dispatchEvent(new Event("vt-preview-change"));

    root.append(
        status,
        load,
        close,
        image
    );

    if (!UUID.test(record?.id || "")) {

        load.disabled = true;

        status.textContent =
            "Invalid evidence reference.";

        return root;
    }

    let revision = 0;
    let objectURL = null;
    let owner = null;
    let busy = false;
    let disposed = false;
    let mounted = false;

    function release() {

        if (objectURL) {

            URL.revokeObjectURL(objectURL);

            objectURL = null;
        }

        delete image.dataset.reviewReady;
        image.removeAttribute("src");

        image.hidden = true;

        image.style.display = "none";

        root.parentElement
            ?.querySelector(".vt-evidence-decision")
            ?.dispatchEvent(new Event("vt-preview-change"));
    }

    function reset(message) {

        revision++;

        busy = false;

        owner = null;

        release();

        load.disabled = false;
        load.hidden = false;
        close.hidden = true;

        status.textContent = message;
    }

    const authListener =
        supabase.auth.onAuthStateChange(
            (event, session) => {

                if (

                    event === "SIGNED_OUT" ||

                    (
                        owner !== null &&
                        owner !== session?.user?.id
                    )

                ) {

                    reset("Session changed. Preview closed.");
                }
            }
        );

    const observer = new MutationObserver(() => {

        if (root.isConnected) {

            mounted = true;

            return;
        }

        if (!mounted) return;

        disposed = true;

        revision++;

        release();

        authListener.data.subscription.unsubscribe();

        observer.disconnect();
    });

    observer.observe(
        document.documentElement,
        {
            childList: true,
            subtree: true
        }
    );

    close.addEventListener("click", () => {

        reset("Private image preview closed.");

    });

    load.addEventListener("click", async () => {

        if (
            busy ||
            disposed ||
            !root.isConnected
        ) return;

        const ticket = ++revision;

        busy = true;

        load.disabled = true;

        status.textContent =
            "Authorizing private image...";

        release();

        const current = () =>
            !disposed &&
            root.isConnected &&
            ticket === revision;

        try {

            const auth =
                await supabase.auth.getUser();

            if (!current()) return;

            if (auth.error || !auth.data?.user?.id) {

                throw new Error("LOGIN_REQUIRED");
            }

            owner = auth.data.user.id;

            const sessionResult = await supabase.auth.getSession();

            if (!current()) return;

            const session = sessionResult.data?.session;

            if (
                sessionResult.error ||
                !session?.access_token ||
                session.user?.id !== owner
            ) {
                throw new Error("SESSION_CHANGED");
            }

            // VT_BINARY_PREVIEW_V2

            const http = await fetch(
                "https://hxfyftqaagyvsgksjeok.supabase.co/functions/v1/vt-evidence-upload",
                {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${session.access_token}`,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        mode: "preview_image",
                        evidence_id: record.id
                    }),
                    cache: "no-store",
                    redirect: "error",
                    referrerPolicy: "no-referrer"
                }
            );

            if (!current()) return;

            if (!http.ok) {

                let code = "PREVIEW_UNAVAILABLE";

                try {
                    const errorBody = await http.json();
                    code = errorBody.error || code;
                } catch { }

                console.error("VT_PREVIEW_HTTP_ERROR", {
                    status: http.status,
                    code
                });

                throw new Error("HTTP_" + http.status + "_" + (/^[A-Z0-9_]{2,55}$/.test(code) ? code : "PREVIEW_FAILED"));
            }

            const mime = (
                http.headers.get("content-type") || ""
            ).split(";")[0].trim().toLowerCase();

            if (mime !== "image/webp") {
                throw new Error("INVALID_IMAGE_CONTENT_TYPE");
            }

            const result = {
                data: await http.blob()
            };

            if (!current()) return;

            const blob = result.data;

            console.log("VT_PREVIEW_RESPONSE", {
                constructor: blob?.constructor?.name,
                isBlob: blob instanceof Blob,
                mime: blob?.type,
                size: blob?.size
            });

            if (

                !(blob instanceof Blob) ||

                blob.type.split(";")[0].trim().toLowerCase() !== "image/webp" ||

                blob.size <= 0 ||

                blob.size > MAX_BYTES

            ) {

                throw new Error("INVALID_IMAGE_RESPONSE");
            }

            const confirmation =
                await supabase.auth.getUser();

            if (!current()) return;

            if (

                confirmation.error ||

                confirmation.data?.user?.id !== owner

            ) {

                throw new Error("SESSION_CHANGED");
            }

            objectURL = URL.createObjectURL(blob);

            image.src = objectURL;

            await image.decode();

            if (!current()) return;

            if (

                image.naturalWidth <= 0 ||

                image.naturalHeight <= 0 ||

                image.naturalWidth > 1280 ||

                image.naturalHeight > 1280

            ) {

                throw new Error("INVALID_IMAGE_DIMENSIONS");
            }

            image.dataset.reviewReady = "yes";
            image.hidden = false;

            image.style.display = "block";

            root.parentElement
                ?.querySelector(".vt-evidence-decision")
                ?.dispatchEvent(new Event("vt-preview-change"));

            close.hidden = false;

            load.hidden = true;

            status.textContent =
                "Private image loaded. Inspect privacy and suitability before making a decision.";

        } catch (error) {
            console.error("VT_PREVIEW_ERROR", error.message);

            if (!current()) return;

            release();

            const langID = document.documentElement.lang === "id";
            const reason = /^[A-Z0-9_]{2,85}$/.test(error.message) ? error.message :
                error.name === "EncodingError" ? "DECODE_FAILED" : "NETWORK_OR_CORS";
            status.textContent = (langID ? "Gambar tidak terbuka. Periksa sesi admin dan alamat server. " : "Preview unavailable. Check your admin session and site address. ") + reason;
            if (["127.0.0.1", "localhost"].includes(location.hostname) && location.port !== "5500")
                status.textContent += langID ? " Gunakan port 5500." : " Use port 5500.";
        } finally {

            if (current()) {

                busy = false;

                load.disabled = false;
            }
        }
    });

    return root;
}
