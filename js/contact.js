import { t } from "./i18n.js";
import { client } from "./data.js";
import { cleanValues, confirmSubmission, prepareForm } from "./form-ui.js";

const form = document.querySelector("#contact");
const announce = prepareForm(form);
const send = form.querySelector('[type="submit"]');
// HTTP Live Server on a LAN can lack randomUUID.
function newRequest() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
}
let request = newRequest();
form.addEventListener("input", () => { if (!send.disabled) request = newRequest(); });

// An editable reference lets visitors flag listing problems through the existing inbox.
const listing = new URLSearchParams(location.search).get("opportunity");
const messageBox = form.elements.namedItem("message");
if (/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(listing) && !messageBox.value) {
    messageBox.value = t("Opportunity reference") + " " + listing + "\n\n";
    messageBox.placeholder = t("Describe the issue without sharing sensitive information.");
    announce(t("Describe the issue without sharing sensitive information."));
}

form.addEventListener("submit", async () => {
    if (send.disabled || !form.isConnected) return;
    if (!client) return announce(t("The contact service is unavailable. Please try again later."));
    const { name, email, phone, message } = cleanValues(form);
    if (!name || !email || !message || message === t("Opportunity reference") + " " + listing) {
        return announce(t("Please enter your name, email and a message."));
    }
    send.disabled = true;
    form.setAttribute("aria-busy", "true");
    announce(t("Sending…"));
    try {
        const { error } = await client.rpc("send_voluntree_message", {
            p_request: request, p_name: name, p_email: email,
            p_phone: phone || null, p_message: message
        });
        if (error) throw error;
        confirmSubmission(form, t("Message received"), (document.documentElement.lang === "id" ? "Terima kasih! Masukanmu sudah dikirim secara pribadi kepada tim VolunTree." : "Thank you! Your feedback was sent privately to the VolunTree team."),
            "./index.html", t("Back to home"));
    } catch (error) {
        const code = String(error?.code || "");
        const suffix = /^(PGRST[0-9]{3}|[0-9]{5})$/.test(code) ? " [" + code + "]" : "";
        announce((document.documentElement.lang === "id" ? "Pesan belum terkonfirmasi. Isi formulir tetap tersimpan di halaman ini." : "Message not confirmed. Your entries are still on this page.") + suffix);
    } finally {
        form.removeAttribute("aria-busy");
        send.disabled = false;
    }
});
