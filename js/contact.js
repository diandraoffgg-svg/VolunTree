import { t } from "./i18n.js";
import { client } from "./data.js";
import { cleanValues, confirmSubmission, bounded, requestId, failureMessage, prepareForm } from "./form-ui.js";

const form = document.querySelector("#contact");
const announce = prepareForm(form);
const send = form.querySelector('[type="submit"]');
const request = requestId();

// An editable reference lets visitors flag listing problems through the existing inbox.
const listing = new URLSearchParams(location.search).get("opportunity");
const messageBox = form.elements.namedItem("message");
if (/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(listing) && !messageBox.value) {
    messageBox.value = t("Opportunity reference") + " " + listing + "\n\n";
    messageBox.placeholder = t("Describe the issue without sharing sensitive information.");
    announce(t("Describe the issue without sharing sensitive information."));
}

form.addEventListener("submit", async () => {
    if (send.disabled) return;
    if (!client) return announce(t("The contact service is unavailable. Please try again later."));
    const { name, email, phone, message } = cleanValues(form);
    if (!name || !email || !message || message === t("Opportunity reference") + " " + listing) {
        return announce(t("Please enter your name, email and a message."));
    }
    send.disabled = true;
    announce(t("Sending…"));
    try {
        const { error } = await bounded(client.rpc("send_voluntree_message", {
            p_request: request, p_name: name, p_email: email,
            p_phone: phone || null, p_message: message
        }));
        if (error) throw error;
        confirmSubmission(form, t("Message received"), (document.documentElement.lang==="id" ? "Terima kasih! Masukanmu sudah dikirim secara pribadi kepada tim VolunTree." : "Thank you! Your feedback was sent privately to the VolunTree team."),
            "./index.html", t("Back to home"));
    } catch (error) {
        announce(failureMessage(error));
    } finally {
        send.disabled = false;
    }
});
