import { client } from "./data.js";

export const bucket = "experience-photos";
export const formats = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);
export const maxBytes = 5 * 1024 * 1024;

export async function showPhoto(figure, value) {
    if (!value) return;
    try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
        let src = url.href;
        if (client) {
            const store = client.storage.from(bucket);
            const base = store.getPublicUrl("").data.publicUrl.replace(/\/?$/, "/");
            if (src.startsWith(base)) {
                const path = decodeURIComponent(src.slice(base.length));
                const { data, error } = await store.createSignedUrl(path, 3600);
                if (error) return;
                src = data.signedUrl;
            }
        }
        const image = document.createElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("load", () => { figure.hidden = false; });
        image.addEventListener("error", () => image.remove(), { once: true });
        figure.append(image);
        image.src = src;
    } catch { /* A missing photo should never hide the story. */ }
}
