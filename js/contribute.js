import { t } from "./i18n.js";
import { categoryLabel, client, signIn } from "./data.js";
import { cleanValues, confirmSubmission, failureMessage, prepareForm } from "./form-ui.js";

const form = document.querySelector("#contribution");
const announce = prepareForm(form);
const person = form.querySelector("#person");
const opportunity = form.querySelector("#opportunity");
const advance = form.querySelector("#advance");
const back = form.querySelector("#back");
const registration = form.querySelector("#registration");
const field = name => form.elements.namedItem(name);
const draftKey = "voluntree.contribution.oauth-draft";
let request = crypto.randomUUID();
let categoriesLoaded = false;
let personal = {};
let editingEvent = false;

function showStep(second, focus = true) {
    editingEvent = second;
    person.hidden = person.disabled = second;
    opportunity.hidden = opportunity.disabled = !second;
    back.hidden = !second;
    advance.textContent = second ? t("Submit") : t("Next Page");
    if (focus) (second ? field("title") : field("email")).focus();
}

function toggleField(name, visible) {
    const input = field(name);
    input.closest("label").hidden = !visible;
    input.disabled = !visible;
    input.required = visible;
}

function updateRegistration() {
    toggleField("country_code", field("participation_mode").value !== "online");
    const hasCost = field("funding_type").value === "partially_funded";
    toggleField("cost_amount", hasCost);
    toggleField("currency_code", hasCost);
}

async function loadCategories() {
    if (categoriesLoaded) return;
    const { data, error } = await client.from("volunteer_categories")
        .select("id,name_en,name_id").order("name_en");
    if (error) throw error;
    if (!data.length) throw new Error("missing categories");
    const select = field("category_id");
    for (const row of data) select.add(new Option(categoryLabel(row), row.id));
    categoriesLoaded = true;
}

function saveForSignIn() {
    sessionStorage.setItem(draftKey, JSON.stringify({
        request, personal, event: editingEvent ? cleanValues(form) : {},
        second: editingEvent
    }));
}

async function restoreAfterSignIn() {
    const raw = sessionStorage.getItem(draftKey);
    if (!raw) return;
    const draft = JSON.parse(raw);
    personal = draft.personal;
    request = draft.request;
    for (const [name, value] of Object.entries(personal)) field(name).value = value;
    if (draft.second) {
        await loadCategories();
        showStep(true, false);
        for (const [name, value] of Object.entries(draft.event)) field(name).value = value;
        updateRegistration();
    }
    sessionStorage.removeItem(draftKey);
}

form.addEventListener("invalid", event => {
    if (registration.contains(event.target)) registration.open = true;
}, true);
form.addEventListener("change", updateRegistration);
back.addEventListener("click", () => { announce(""); showStep(false); });

// Preserve the current tab's entries if the visitor uses a header sign-in button.
for (const button of document.querySelectorAll("[data-auth], [data-register]")) {
    button.addEventListener("click", () => {
        if (button.textContent.trim() === t("Sign out")) return;
        if (!editingEvent) personal = cleanValues(form);
        saveForSignIn();
    }, { capture: true });
}

form.addEventListener("submit", async () => {
    if (advance.disabled) return;
    if (!client) return announce(t("The submission service is unavailable. Please try again later."));
    advance.disabled = back.disabled = true;
    try {
        if (!editingEvent) {
            personal = cleanValues(form);
            announce(t("Loading volunteer categories…"));
            await loadCategories();
            showStep(true);
            announce("");
            return;
        }

        const { data, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        if (!data.session) {
            saveForSignIn();
            announce(t("Opening Google sign-in. You can review and submit when you return."));
            await signIn();
            return;
        }

        const event = cleanValues(form);
        event.minimum_age = Number(event.minimum_age);
        event.start_date ||= null;
        event.cost_amount = event.cost_amount ? Number(event.cost_amount) : 0;
        event.country_code = event.country_code?.toUpperCase() || null;
        event.currency_code = event.currency_code?.toUpperCase() || null;
        announce(t("Submitting for review…"));
        const { error } = await client.rpc("submit_voluntree_form", {
            p_request: request, p_person: personal, p_event: event
        });
        if (error) throw error;
        sessionStorage.removeItem(draftKey);
        confirmSubmission(form, t("Submitted for review"),
            t("Thank you. Your opportunity will appear in the directory after approval."),
            "./volunteers.html", t("Browse opportunities"));
    } catch (error) {
        announce(editingEvent ? failureMessage(error) : t("Categories could not be loaded. Select Next Page to retry."));
    } finally {
        advance.disabled = back.disabled = false;
    }
});

if (client) {
    advance.disabled = true;
    try {
        await restoreAfterSignIn();
    } catch {
        announce(t("Your draft could not be restored completely. Check your entries before continuing."));
    } finally {
        advance.disabled = false;
    }
}
