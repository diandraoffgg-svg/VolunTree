import { t, locale } from "./i18n.js";
import { categoryLabel, optionLabel, client, connectNavigation, readCategories, readOpportunities, scopeOf, signIn } from "./data.js";

const byId = id => document.getElementById(id);
const list = byId("results");
const dialog = byId("filters");
const form = byId("filter-form");
const search = byId("query");
const sort = byId("sort");
const retry = byId("recover");
const status = byId("status");
const template = byId("card-template");
const fallback = "../assets/images/illustrations/angelica-hasbon-Kyy4lnV2Kk4-unsplash.jpg";
const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
const collator = new Intl.Collator(locale, { sensitivity: "base" });

let records = [];
const cards = new WeakMap();
const searchText = new WeakMap();
let visibleItems = [];
let categories = new Map();
let filters = new URLSearchParams(location.search);
let failed = false;
let categoryError = null;
let ready = false;
let user = null;
let bookmarksReady = false;
let saved = new Set();
const pending = new Set();

function announce(message) {
    status.textContent = message;
}
connectNavigation(announce);

function eligibility(item) {
    const { min_age: min, max_age: max } = item;
    if (min >= 18) return "adult";
    if ((min != null || max != null) && (min ?? 0) <= 17 && (max ?? Infinity) >= 13) return "teen";
    return "";
}

function addTag(list, label, className) {
    if (!label) return;
    const tag = document.createElement("li");
    tag.textContent = label;
    tag.className = className;
    list.append(tag);
}

function updateBookmark(button, item) {
    const active = saved.has(item.id);
    const label = active ? t("Remove bookmark for") : t("Bookmark");
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", label + " " + item.title);
    button.disabled = !client || pending.has(item.id) || Boolean(user && !bookmarksReady);
    button.title = client ? label + " " + item.title : t("Bookmarks require a connected account");
}

function createCard(item) {
    const card = template.content.firstElementChild.cloneNode(true);
    const find = selector => card.querySelector(selector);
    const image = find("img");
    image.addEventListener("error", () => { image.src = fallback; }, { once: true });
    image.src = item.image_url || fallback;
    const link = document.createElement("a");
    link.href = "./opportunity.html?" + new URLSearchParams({ id: item.id });
    link.textContent = item.title;
    find("h2").append(link);
    find(".description").textContent = item.description;
    find(".location").textContent = item.location || item.country_code || t("Location to be announced");

    const date = new Date(item.start_date || NaN);
    find(".date").textContent = Number.isNaN(date.getTime()) ? t("Date to be announced") : dateFormat.format(date);

    const age = find(".age-label");
    const group = eligibility(item);
    const bounds = [
        item.min_age != null ? t("Minimum age ") + item.min_age : "",
        item.max_age != null ? t("Maximum age ") + item.max_age : ""
    ].filter(Boolean).join(", ");
    age.textContent = group === "teen" ? t("Teenager friendly") : group === "adult" ? t("Adult only") : bounds;
    age.hidden = !age.textContent;
    age.title = bounds;

    const tags = find(".tags");
    const category = categories.get(item.category_id);
    const scope = scopeOf(item.scope);
    addTag(tags, categoryLabel(category), category?.slug);
    addTag(tags, optionLabel(item.funding_type), "funding");
    addTag(tags, optionLabel(scope), scope);

    const button = find(".bookmark");
    button.dataset.id = item.id;
    updateBookmark(button, item);
    button.addEventListener("click", () => toggleBookmark(item));
    return card;
}

function matches(item, query) {
    const category = categories.get(item.category_id);
    const fields = {
        category: category?.slug,
        scope: scopeOf(item.scope),
        funding: item.funding_type,
        age: eligibility(item),
        participation: item.participation_mode
    };
    const searchable = searchText.get(item);
    return searchable.includes(query) && Object.entries(fields).every(([key, value]) => {
        return !filters.has(key) || filters.getAll(key).includes(value);
    });
}

function compare(a, b) {
    const titleOrder = collator.compare(a.title, b.title);
    switch (sort.value) {
        case "za": return -titleOrder;
        case "date": return (a.start_date || "9999").localeCompare(b.start_date || "9999") || titleOrder;
        case "new": return (b.created_at || "").localeCompare(a.created_at || "") || titleOrder;
        default: return titleOrder;
    }
}

function render() {
    if (!ready) return;
    const query = search.value.trim().toLowerCase();
    const results = records.filter(item => matches(item, query)).sort(compare);
    if (results.length !== visibleItems.length || results.some((item, index) => item !== visibleItems[index])) {
        const fragment = document.createDocumentFragment();
        for (const item of results) {
            let card = cards.get(item);
            if (!card) {
                card = createCard(item);
                cards.set(item, card);
            } else {
                updateBookmark(card.querySelector(".bookmark"), item);
            }
            fragment.append(card);
        }
        list.replaceChildren(fragment);
        visibleItems = results;
    }
    list.scrollLeft = 0;
    byId("open-filter").querySelector("span").textContent = filters.size ? "Filter (" + filters.size + ")" : "Filter";
    retry.hidden = results.length > 0 || (!query && !filters.size);
    retry.textContent = t("Clear search and filters");
    const count = results.length + (results.length === 1 ? t(" opportunity") : t(" opportunities"));
    const message = results.length ? count : t("No matching opportunities.");
    if (categoryError) {
        failed = true;
        retry.hidden = false;
        retry.textContent = t("Retry categories");
        announce(message + t(" Category labels could not be loaded."));
    } else {
        announce(client ? message : t("Sample preview · ") + message);
    }
}

function refreshBookmarks() {
    const items = new Map(records.map(item => [String(item.id), item]));
    for (const button of list.querySelectorAll(".bookmark")) {
        updateBookmark(button, items.get(button.dataset.id));
    }
}

async function toggleBookmark(item) {
    if (!client) return;
    const account = user?.id;
    try {
        if (!account) {
            await signIn();
            return;
        }
        pending.add(item.id);
        refreshBookmarks();
        const exists = saved.has(item.id);
        const table = client.from("bookmarks");
        const { error } = exists
            ? await table.delete().eq("user_id", account).eq("opportunity_id", item.id)
            : await table.insert({ user_id: account, opportunity_id: item.id });
        if (error && (exists || error.code !== "23505")) throw error;
        if (account !== user?.id) return;
        if (exists) saved.delete(item.id);
        else saved.add(item.id);
        announce(exists ? t("Bookmark removed.") : t("Opportunity saved."));
    } catch {
        announce(t("The bookmark action could not be completed. Please try again."));
    } finally {
        pending.delete(item.id);
        refreshBookmarks();
    }
}

let revision = 0;
async function loadBookmarks(account, version) {
    const { data, error } = await client.from("bookmarks").select("opportunity_id").eq("user_id", account);
    if (version !== revision) return;
    if (error) {
        announce(t("Saved bookmarks could not be loaded. Refresh to try again."));
        return;
    }
    saved = new Set(data.map(row => row.opportunity_id));
    bookmarksReady = true;
    refreshBookmarks();
}

client?.auth.onAuthStateChange((_event, session) => {
    const nextUser = session?.user ?? null;
    if (nextUser?.id === user?.id) return;
    user = nextUser;
    saved.clear();
    bookmarksReady = false;
    const version = ++revision;
    refreshBookmarks();
    if (nextUser) setTimeout(() => loadBookmarks(nextUser.id, version), 0);
});

function buildCategoryOptions(rows) {
    const options = rows.map(row => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.name = "category";
        input.value = row.slug;
        label.append(input, document.createTextNode(categoryLabel(row)));
        item.append(label);
        return item;
    });
    byId("category-options").replaceChildren(...options);
}

byId("search-form").addEventListener("submit", event => event.preventDefault());
let searchFrame = 0;
search.addEventListener("input", () => {
    if (searchFrame) return;
    searchFrame = requestAnimationFrame(() => {
        searchFrame = 0;
        render();
    });
});
sort.addEventListener("change", render);
byId("open-filter").addEventListener("click", () => {
    for (const input of form.querySelectorAll("input")) {
        input.checked = filters.getAll(input.name).includes(input.value);
    }
    dialog.showModal();
});
byId("close-filter").addEventListener("click", () => dialog.close());
form.addEventListener("submit", event => {
    event.preventDefault();
    filters = new URLSearchParams(new FormData(form));
    history.replaceState(null, "", location.pathname + (filters.size ? "?" + filters : ""));
    dialog.close();
    render();
});
retry.addEventListener("click", () => {
    if (failed) return load();
    filters = new URLSearchParams();
    history.replaceState(null, "", location.pathname);
    search.value = "";
    render();
    search.focus();
});

async function load() {
    failed = false;
    ready = false;
    retry.hidden = true;
    announce(t("Loading opportunities…"));
    let stage = t("read opportunities");
    categoryError = null;
    try {
        const [rows, items] = await Promise.all([
            readCategories().catch(error => {
                categoryError = error;
                console.warn("VolunTree category lookup", error);
                return [];
            }),
            readOpportunities()
        ]);
        stage = t("display opportunities");
        categories = new Map(rows.map(row => [row.id, row]));
        records = items;
        for (const item of items) {
            const category = categories.get(item.category_id);
            searchText.set(item, [item.title, item.description, item.organization_name, item.location,
                item.country_code, category?.name_en, category?.name_id].join(" ").toLowerCase());
        }
        buildCategoryOptions(rows);
        ready = true;
        render();
    } catch (error) {
        failed = true;
        ready = false;
        console.error("VolunTree could not " + stage, error);
        const code = error?.code ? " (" + error.code + ")" : "";
        announce(t("Could not ") + stage + code + t(". Please try again."));
        retry.hidden = false;
        retry.textContent = t("Try again");
    }
}
load();
