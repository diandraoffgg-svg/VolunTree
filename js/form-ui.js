import { t } from "./i18n.js";
import { client, connectNavigation } from "./data.js";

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
    if (error?.code === "PGRST202") return t("The form service still needs its database setup.");
    if (error?.code === "42501") return t("Your session does not have permission. Sign in and try again.");
    if (error?.code === "P0001") return error.message;
    return t("We couldn’t confirm delivery. Your entries are still here. Please try again.");
}
