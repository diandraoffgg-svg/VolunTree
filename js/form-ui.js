import { t } from "./i18n.js";
import { client, connectNavigation } from "./data.js";


export function requestId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, (byte, i) =>
        ([4,6,8,10].includes(i) ? "-" : "") + byte.toString(16).padStart(2,"0")
    ).join("");
}

// A timed-out write may already have committed. Keep the same ticket on retry.
export async function bounded(operation, ms = 20000) {
    const controller = new AbortController();
    const query = typeof operation?.abortSignal === "function"
        ? operation.abortSignal(controller.signal) : operation;
    let timer;
    try {
        return await Promise.race([query, new Promise((_, reject) => {
            timer = setTimeout(() => {
                reject(Object.assign(new Error("Request timed out"), {code:"VT_TIMEOUT"}));
                controller.abort();
            }, ms);
        })]);
    } finally {
        clearTimeout(timer);
    }
}

export function prepareForm(form) {
    const status = form.querySelector(".form-status");
    const announce = message => { status.textContent = message; };
    connectNavigation(announce);
    // Give users feedback even when the existing client or its CDN is unavailable.
    if (!client) announce(t("The form service is unavailable. Please try again later."));
    form.addEventListener("submit", event => event.preventDefault());
    return announce;
}

export function cleanValues(form) {
    return Object.fromEntries(
        Array.from(new FormData(form), ([key, value]) => [key, String(value).trim()])
    );
}

export function confirmSubmission(form, title, message, href, label) {
    const confirmation = document.createElement("section");
    confirmation.className = "form-card received";
    confirmation.setAttribute("role","status");
    const heading = document.createElement("h2");
    heading.tabIndex = -1;
    heading.textContent = title;
    const paragraph = document.createElement("p");
    paragraph.textContent = message;
    const footer = document.createElement("footer");
    footer.className = "form-actions";
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    footer.append(link);
    confirmation.append(heading, paragraph, footer);
    form.replaceWith(confirmation);
    heading.focus();
}

export function failureMessage(error) {
    if (error?.code === "VT_TIMEOUT") return document.documentElement.lang === "id"
        ? "Belum ada konfirmasi. Periksa koneksi dan coba lagi di halaman ini dengan data yang sama."
        : "Delivery is unconfirmed. Check your connection and retry on this page with the same details.";
    if (error?.code === "PGRST202") return t("The form service still needs its database setup.");
    if (error?.code === "42501") return t("Your session does not have permission. Sign in and try again.");
    if (error?.code === "P0001") return error.message;
    return t("We couldn’t confirm delivery. Your entries are still here. Please try again.");
}
