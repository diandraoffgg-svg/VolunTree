import { t } from "./i18n.js";
import { bucket } from "./services/opportunity-cover.js";

// No file input name. FormData, OAuth drafts and the RPC contain no file contents.
export function coverPicker(form) {
    const input = form.querySelector("#cover-file");
    const preview = form.querySelector("#cover-preview");
    const remove = form.querySelector("#cover-remove");
    const status = form.querySelector("#cover-status");
    const url = form.querySelector("#cover-url");
    const say = (en, id) => document.documentElement.lang === "id" ? id : en;
    let timer, active;
    let image = null;
    let revision = 0;
    let state = "empty";

    function reset(keepLink = false) {
        clearTimeout(timer);
        if (active) active.onload = active.onerror = null;
        if (!keepLink) url.value = "";
        revision++;
        state = "empty";
        image = null;
        input.value = "";
        if (preview.src.startsWith("blob:")) URL.revokeObjectURL(preview.src);
        preview.removeAttribute("src");
        preview.hidden = remove.hidden = true;
        status.textContent = "";
    }

    // A URL is stored as a link. A file uses the existing private WebP upload.
    function checkLink() {
        reset(true);
        const value = url.value.trim();
        if (!value) return;
        const token = revision;
        state = "invalid";
        remove.hidden = false;
        status.textContent = say("Use a direct public HTTPS image link.", "Gunakan tautan langsung gambar HTTPS publik.");
        let parsed;
        try { parsed = new URL(value); } catch { return; }
        if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port ||
            !/^(?:[a-z0-9-]+\.)+[a-z]{2,63}$/i.test(parsed.hostname) ||
            /\.(local|localhost|internal)$/i.test(parsed.hostname) || parsed.pathname === "/" ||
            parsed.href.length > 2048 || /[\s\\]/.test(value)) return;
        state = "checking";
        status.textContent = say("Checking image…", "Memeriksa gambar…");
        timer = setTimeout(() => {
            const photo = active = new Image();
            photo.referrerPolicy = "no-referrer";
            const done = ok => {
                if (token !== revision || state !== "checking") return;
                clearTimeout(timer);
                state = ok ? "linked" : "invalid";
                if (ok) {
                    preview.src = parsed.href;
                    preview.hidden = false;
                    status.textContent = say("Image link ready.", "Tautan gambar siap.");
                } else status.textContent = say("Cannot load this image. Use a direct link or choose a file.", "Gambar tidak dapat dimuat. Gunakan tautan langsung atau pilih berkas.");
            };
            timer = setTimeout(() => done(false), 10000);
            photo.onload = () => done(photo.naturalWidth > 0);
            photo.onerror = () => done(false);
            photo.src = parsed.href;
        }, 400);
    }
    url.addEventListener("input", checkLink);

    remove.addEventListener("click", () => {
        reset();
        input.focus();
    });

    input.addEventListener("change", async () => {
        const file = input.files[0];
        if (!file) return;
        reset();
        const token = revision;
        state = "processing";
        remove.hidden = false;
        status.textContent = t("Preparing photo…");
        try {
            const { prepareImage } = await import("./services/image-storage.service.js");
            const result = await prepareImage(file, bucket);
            if (token !== revision) return;
            if (result.type !== "image/webp") throw new Error("WebP unavailable");
            image = result;
            preview.src = URL.createObjectURL(image);
            preview.hidden = false;
            state = "ready";
            status.textContent = file.name + " · " + Math.ceil(image.size / 1024) + " KB";
        } catch {
            if (token !== revision) return;
            state = "invalid";
            status.textContent = t("Choose a valid JPG, PNG or WebP up to 5 MB, or remove the photo.");
        }
    });

    return {
        get image() { return image; },
        checkLink,
        get selected() { return !url.value && state !== "empty"; },
        get ready() { return state === "empty" || state === "ready" || state === "linked"; },
        reselect() {
            state = "invalid";
            remove.hidden = false;
            status.textContent = t("After signing in, choose your photo again or remove it to continue.");
        },
        reset
    };
}
