import { showCover } from "./services/opportunity-cover.js";
import { availability, cutoff } from "./availability.js";
import { t, locale } from "./i18n.js";
import { categoryLabel, optionLabel, client, connectNavigation, readCategories, readOpportunities, withOpportunityAges, scopeOf } from "./data.js";

const byId = id => document.getElementById(id);
const message = text => { byId("message").textContent = text; };
connectNavigation(message);
const id = new URLSearchParams(location.search).get("id");
const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });

function dateLabel(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : dateFormat.format(date);
}


function organizerURL(value) {
    try {
        const url = new URL(value);
        if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch { /* Registrations may have no URL. */ }
    return "";
}

async function getOpportunity() {
    if (!id) return null;
    if (!client) {
        const item = (await readOpportunities()).find(row => row.id === id);
        if (!item) return null;
        const category = (await readCategories()).find(row => row.id === item.category_id);
        return { ...item, volunteer_categories: category };
    }
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return null;
    const { data, error } = await withOpportunityAges(ages => client.from("volunteer_opportunities")
        .select(`id,title,description,organization_name,location,country_code,scope,
            image_url,participation_mode,${ages},funding_type,
            cost_amount,currency_code,start_date,end_date,registration_deadline,
            registration_url,volunteer_categories(slug,name_en,name_id)`)
        .eq("id", id).eq("status", "approved").maybeSingle());
    if (error) throw error;
    return data;
}

function fact(label, value) {
    if (value == null || value === "") value = t("Not specified");
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.textContent = label;
    detail.textContent = value;
    byId("facts").append(term, detail);
}

function render(item) {
    document.title = item.title + " | VolunTree";
    byId("name").textContent = item.title;
    byId("category").textContent = categoryLabel(item.volunteer_categories) || t("Volunteer opportunity");
    byId("organizer").textContent = item.organization_name ? t("Organized by ") + item.organization_name : "";
    byId("description").textContent = item.description || t("The organizer hasn’t provided a description yet.");
    const photo = byId("photo");
    photo.addEventListener("error", () => { photo.src = "../assets/images/voluntree-responsive/7806137c87502f048a2e-960.webp"; }, { once: true });
    photo.src = item.image_url || "../assets/images/voluntree-responsive/7806137c87502f048a2e-960.webp";
    showCover(photo, item);

    byId("facts").replaceChildren();
    fact(t("Scope"), optionLabel(scopeOf(item.scope)));
    fact(t("Location"), [item.location, item.country_code].filter(Boolean).join(" · "));
    fact(t("Participation"), optionLabel(item.participation_mode));
    fact(t("Minimum age"), item.min_age);
    fact(t("Maximum age"), item.max_age);
    fact(t("Funding"), optionLabel(item.funding_type));
    if (item.cost_amount != null) {
        const amount = new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(item.cost_amount);
        fact(t("Cost"), [item.currency_code, amount].filter(Boolean).join(" "));
    } else if (item.funding_type !== "free") fact(t("Cost"), null);
    fact(t("Starts"), dateLabel(item.start_date));
    fact(t("Ends"), dateLabel(item.end_date));
    const status = availability(item);
    const deadline = item.registration_deadline;
    const time = cutoff(deadline);
    const timestamp = time === null ? null : deadline.length === 10
        ? dateLabel(deadline) + " (UTC)"
        : new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "long", timeZone: "UTC" }).format(time);
    fact(t("Apply by"), timestamp);
    fact(t("Registration"), t(status.label));
    const source = organizerURL(item.registration_url);
    if (source) fact(t("Organizer website"), new URL(source).hostname);
    const url = !status.closed && source;
    if (status.closed) byId("no-link").textContent = t(status.label);
    const note = document.createElement("p");
    note.textContent = t("Check dates, costs and privacy with the organizer before applying. If you’re under 18, involve a parent or guardian.");
    const description = byId("description");
    const links = document.createElement("nav");
    links.setAttribute("aria-label", t("Next steps"));
    description.after(note, links);
    note.style.marginBlock = "1.25rem";
    const slug = item.volunteer_categories?.slug;
    if (slug) {
        const link = document.createElement("a");
        link.textContent = t("Read related community stories");
        link.href = "./community.html?" + new URLSearchParams({ category: slug });
        links.append(link);
    }
    if (url) {
        const external = byId("external");
        external.href = url;
        external.setAttribute("aria-label", t("Visit ") + new URL(url).hostname + t(" (opens in a new tab)"));
        external.hidden = false;
    }
    if (client) {
        const contact = document.createElement("a");
        contact.href = "./contact.html?" + new URLSearchParams({ opportunity: item.id });
        contact.textContent = t("Contact us about this listing");
        if (links.childElementCount) links.append(document.createElement("br"));
        links.append(contact);
    }
    byId("no-link").hidden = Boolean(url);
    byId("opportunity").hidden = false;
}

async function load() {
    byId("retry").hidden = true;
    message(t("Loading opportunity…"));
    try {
        const item = await getOpportunity();
        if (!item) {
            message(t("This opportunity is unavailable. Browse the directory for current opportunities."));
            return;
        }
        render(item);
        message(client ? "" : t("Sample preview"));
    } catch {
        message(t("The opportunity could not be loaded."));
        byId("retry").hidden = false;
    }
}

byId("retry").addEventListener("click", load);
load();
