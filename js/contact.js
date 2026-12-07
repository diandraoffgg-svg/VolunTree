import { client } from "../VolunTree/js/data.js";
import { cleanValues, confirmSubmission, failureMessage, prepareForm } from "./form-ui.js";

const form = document.querySelector("#contact");
const announce = prepareForm(form);
const send = form.querySelector('[type="submit"]');
const request = crypto.randomUUID();

form.addEventListener("submit", async () => {
    if (send.disabled) return;
    if (!client) return announce("The contact service is unavailable. Please try again later.");
    const { name, email, phone, message } = cleanValues(form);
    send.disabled = true;
    announce("Sending…");
    try {
        const { error } = await client.rpc("send_voluntree_message", {
            p_request: request, p_name: name, p_email: email,
            p_phone: phone || null, p_message: message
        });
        if (error) throw error;
        confirmSubmission(form, "Message received", "Thank you for contacting VolunTree.",
            "./index.html", "Back to home");
    } catch (error) {
        announce(failureMessage(error));
    } finally {
        send.disabled = false;
    }
});
