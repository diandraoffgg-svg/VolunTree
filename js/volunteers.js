import { showCover } from "./services/opportunity-cover.js";
import { availability } from "./availability.js";
import { t, locale } from "./i18n.js";
import { categoryLabel, optionLabel, client, connectNavigation, readCategories, readOpportunities, scopeOf, signIn } from "./data.js";

// R53.5: describe organizer requirements without inferring personal eligibility.
function ageInfo55(item) {
    const id = locale.startsWith("id");
    const parse = x => x == null || String(x).trim() === "" ? null :
        /^\d+$/.test(String(x).trim()) && Number.isSafeInteger(Number(x)) ? Number(x) : NaN;
    const lo = parse(item.min_age ?? item.minimum_age);
    const hi = parse(item.max_age ?? item.maximum_age);
    const unknown = Number.isNaN(lo) || Number.isNaN(hi) ||
        (lo == null && hi == null) || (lo != null && hi != null && lo > hi);
    if (unknown) return { unknown: true, label: id ? "Cek syarat usia" : "Check age limits" };
    const label = lo == null ? (id ? "Maks. " : "Max. ") + hi :
        hi == null ? "Min. " + lo :
            (id ? "Usia " : "Ages ") + (lo === hi ? String(lo) : lo + "–" + hi);
    return { lo, hi, label, unknown: false };
}

const byId = id => document.getElementById(id);
const list = byId("results");
const dialog = byId("filters");
const form = byId("filter-form");
const search = byId("query");
const sort = byId("sort");
const retry = byId("recover");
const status = byId("status");
const template = byId("card-template");
const fallback = "../assets/images/stories/planting.webp";
const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
const collator = new Intl.Collator(locale, { sensitivity: "base" });

let records = [];
const cards = new WeakMap();
const searchText = new WeakMap();
let visibleItems = [];
let categories = new Map();
let filters = new URLSearchParams();
let page = 1;
const pageSize = 12;
let timer;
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
const teen55 = form.querySelector('input[name="age"][value="teen"]');
if (teen55) {
    const hint = document.createElement("small");
    hint.id = "age-filter-hint55";
    hint.style.cssText = "display:block;line-height:1.55;margin-top:8px;max-width:42ch";
    hint.textContent = locale.startsWith("id")
        ? "Filter remaja mencakup kegiatan untuk sebagian atau seluruh usia 13–17 tahun. Periksa batas usia setiap kegiatan."
        : "This filter includes activities for some or all ages 13–17. Check the exact limits on each listing.";
    teen55.closest("fieldset")?.append(hint);
    teen55.setAttribute("aria-describedby", hint.id);
}

function eligibility(item) {
    const { lo: min, hi: max, unknown } = ageInfo55(item);
    if (unknown) return "";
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
    image.loading = "lazy";
    image.decoding = "async";
    image.src = item.image_url || fallback;
    showCover(image, item);
    const link = document.createElement("a");
    link.href = "./opportunity.html?" + new URLSearchParams({ id: item.id });
    link.textContent = item.title;
    find("h2").append(link);
    find(".description").textContent = item.description;
    find(".location").textContent = item.location || item.country_code || t("Location to be announced");

    const date = new Date(item.start_date || NaN);
    find(".date").textContent = Number.isNaN(date.getTime()) ? t("Date to be announced") : dateFormat.format(date);

    const age = find(".age-label");
    const info55 = ageInfo55(item);
    age.hidden = false;
    age.textContent = info55.label;
    age.title = info55.unknown
        ? (locale.startsWith("id") ? "Konfirmasi batas usia kepada penyelenggara." : "Confirm age limits with the organizer.")
        : info55.label + (locale.startsWith("id") ? " tahun" : " years");
    age.style.cssText += ";max-width:calc(100% - 16px);box-sizing:border-box;white-space:normal;overflow-wrap:anywhere";

    const tags = find(".tags");
    const category = categories.get(item.category_id);
    const scope = scopeOf(item.scope);
    addTag(tags, categoryLabel(category), category?.slug);
    addTag(tags, optionLabel(item.funding_type), "funding");
    addTag(tags, optionLabel(scope), scope);
    addTag(tags, t(availability(item).label), "availability");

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
    const all = records.filter(item => matches(item, query)).sort(compare);
    const pages = Math.max(1, Math.ceil(all.length / pageSize));
    page = Math.min(page, pages);
    const results = all.slice((page - 1) * pageSize, page * pageSize);
    byId("pages").hidden = pages < 2;
    byId("previous-results").disabled = page === 1;
    byId("next-results").disabled = page === pages;
    byId("page-number").textContent = page + " / " + pages;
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
    retry.hidden = !query && !filters.size && sort.value === "az";
    retry.textContent = t("Clear search and filters");
    const count = all.length + (all.length === 1 ? t(" opportunity") : t(" opportunities"));
    const message = results.length ? count : query || filters.size
        ? t("No matching opportunities. Try fewer filters or a shorter search.")
        : t("No opportunities have been published yet.");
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

// Accept only filter options actually offered by the current directory.
function restore() {
    clearTimeout(timer);
    const params = new URLSearchParams(location.search);
    filters = new URLSearchParams();
    for (const input of form.querySelectorAll("input[type=checkbox]")) {
        if (params.getAll(input.name).includes(input.value)) filters.append(input.name, input.value);
    }
    search.value = (params.get("q") || "").slice(0, 180);
    sort.value = [...sort.options].some(option => option.value === params.get("sort")) ? params.get("sort") : "az";
    const requested = Number(params.get("page"));
    page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
}

function navigate(target = 1, replace = false) {
    clearTimeout(timer);
    page = target;
    render();
    const params = new URLSearchParams(filters);
    if (search.value.trim()) params.set("q", search.value.trim());
    if (sort.value !== "az") params.set("sort", sort.value);
    if (page > 1) params.set("page", page);
    if (!client && new URLSearchParams(location.search).get("demo") === "1") params.set("demo", "1");
    const url = location.pathname + (params.size ? "?" + params : "");
    if (url !== location.pathname + location.search) history[replace ? "replaceState" : "pushState"](null, "", url);
}

window.addEventListener("popstate", () => {
    restore();
    render();
});
search.maxLength = 180;
byId("search-form").addEventListener("submit", event => {
    event.preventDefault();
    navigate();
});
search.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => navigate(1, true), 180);
});
sort.addEventListener("change", () => navigate());
for (const [name, step] of [["previous-results", -1], ["next-results", 1]]) {
    byId(name).addEventListener("click", () => {
        navigate(page + step);
        list.focus({ preventScroll: true });
        list.scrollIntoView({ block: "start" });
    });
}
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
    dialog.close();
    navigate();
});
retry.addEventListener("click", () => {
    if (failed) return load();
    filters = new URLSearchParams();
    search.value = "";
    sort.value = "az";
    navigate();
    search.focus();
});

async function load() {
    failed = false;
    ready = false;
    retry.hidden = true;
    search.disabled = sort.disabled = byId("open-filter").disabled = true;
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
        restore();
        search.disabled = sort.disabled = byId("open-filter").disabled = false;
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
