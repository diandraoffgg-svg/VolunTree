import { t } from "./i18n.js";
import { bucket } from "./services/opportunity-cover.js";

// No file input name. FormData, OAuth drafts and the RPC contain no file contents.
export function coverPicker(form) {
    const input = form.querySelector("#cover-file");
    const preview = form.querySelector("#cover-preview");
    const remove = form.querySelector("#cover-remove");
    const status = form.querySelector("#cover-status");
    let image = null;
    let revision = 0;
    let state = "empty";

    function reset() {
        revision++;
        state = "empty";
        image = null;
        input.value = "";
        if (preview.src) URL.revokeObjectURL(preview.src);
        preview.removeAttribute("src");
        preview.hidden = remove.hidden = true;
        status.textContent = "";
    }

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
        get selected() { return state !== "empty"; },
        get ready() { return state === "empty" || state === "ready"; },
        reselect() {
            state = "invalid";
            remove.hidden = false;
            status.textContent = t("After signing in, choose your photo again or remove it to continue.");
        },
        reset
    };
}
