import { setPhoto } from "./portraits.js";
import { createExperienceReport } from "./experience-report.js";
import { t, locale } from "./i18n.js";
import { categoryLabel, categories as defaultCategories, client, connectNavigation, readCategories } from "./data.js";

import { audience, say } from './circles.js';

let band;
const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const storyId = params.get("id");
const query = (params.get("q") || "").trim();
const category = params.get("category");
const type = params.get("type");
const topic = null;
const announce = message => { byId("feed-status").textContent = message; };
connectNavigation(announce);

function route(changes) {
    const next = new URLSearchParams(params);
    next.delete("id");
    for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
    }
    return "./community.html" + (next.size ? "?" + next : "");
}

function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
}

function meta(post) {

    const row = element("p", "", "story-meta");

    const author = post.story_author;
    const name = author?.display_name || say("VolunTree Community", "Komunitas VolunTree");
    const byline = element("span", "", "story-author");
    byline.textContent = name;

    const icon = element("span", "", "story-user-icon");
    icon.setAttribute("aria-hidden", "true");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    const outline = document.createElementNS(svg.namespaceURI, "path");
    outline.setAttribute("d", "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0");
    svg.append(outline);
    icon.append(svg);
    if (author?.avatar) setPhoto(icon, author.avatar);
    byline.prepend(icon);
    row.append(byline);

    const curated = element(
        "span",
        say("Curated material", "Materi terkurasi"),
        "vt-curated-material"
    );

    row.append(curated);

    const date = new Date(post.created_at);

    if (!Number.isNaN(date.getTime())) {

        const time = element(
            "time",
            date.toLocaleDateString(
                locale,
                { dateStyle: "medium" }
            )
        );

        time.dateTime = post.created_at;

        row.append(time);
    }

    const tag = post.volunteer_categories;

    if (tag) {

        const badge = element(
            "span",
            categoryLabel(tag),
            "story-tag"
        );

        badge.dataset.category = tag.slug;

        row.append(badge);
    }

    row.append(
        element(
            "span",
            post.post_type === "tips"
                ? "Tips"
                : t("Experience")
        )
    );

    return row;
}

function row(post) {
    const item = element("li");
    const article = element("article", "", "story-row");
    const header = element("header");
    const heading = element("h2");
    const title = element("a", post.title);
    title.href = route({ id: post.id });
    heading.append(title);
    const read = element("a", t("Read more"), "story-link");
    read.href = title.href;
    read.setAttribute("aria-label", t("Read more about ") + post.title);
    read.textContent = say('Read more', 'Baca selengkapnya');

    const actions = element("div", "", "story-actions");
    actions.append(read, createExperienceReport(post));
    header.append(meta(post), heading, element("p", post.content, "excerpt"), actions);
    article.append(header);
    item.append(article);
    return item;
}

function reader(post) {
    document.title = post.title + " | VolunTree";
    byId("page-heading").textContent = post.title;
    const article = byId("reader");
    article.hidden = false;
    const paragraphs = String(post.content || "").trim().split(/\n\s*\n/);
    article.replaceChildren(meta(post), element("p", paragraphs.shift()));
    for (const paragraph of paragraphs) article.append(element("p", paragraph));

    article.append(
        createExperienceReport(post)
    );

    // Discussions remain disabled pending backend safety validation.
    const slug = post.volunteer_categories?.slug;
    if (slug) {
        const related = element("a", t("Browse related opportunities"), "story-link");
        related.href = "./volunteers.html?" + new URLSearchParams({ category: slug });
        article.append(related);
    }
}

function links(id, key, choices) {
    const list = byId(id);
    list.replaceChildren();
    for (const [value, label] of choices) {
        const link = element("a", label);
        link.href = route({ [key]: value });
        if ((params.get(key) || "") === value) link.setAttribute("aria-current", "true");
        const item = element("li");
        item.append(link);
        list.append(item);
    }
}

byId("q").value = query;
document.querySelector(".story-search").addEventListener("submit", event => {
    event.preventDefault();
    location.href = route({ q: byId("q").value.trim() });
});
byId("back-to-stories").hidden = !storyId;
byId("back-to-stories").href = route({});
let more = byId("more-stories");
if (!more) {
    more = element("button", t("Load more stories"), "ink-button");
    more.id = "more-stories";
    more.type = "button";
    more.hidden = true;
    byId("stories").after(more);
}
let offset = 0;
let loading = false;
const seen = new Set();
more.addEventListener("click", load);
byId("retry").addEventListener("click", load);

function categoryLinks(rows) {
    links("category-links", "category", [["", t("All categories")], ...rows.map(c => [c.slug, categoryLabel(c)])]);
}
categoryLinks(defaultCategories);
links("type-links", "type", [["", t("All posts")], ["experience", t("Experiences")], ["tips", "Tips"]]);
if (client) readCategories().then(categoryLinks).catch(() => {
    // The project's five built-in category links remain available.
});

let legacyPosts = null;
async function readPage(api, size) {
    if (typeof api.getExperiencePage === "function") {
        return api.getExperiencePage({ offset, size, category, type, topic, band });
    }
    if (legacyPosts === null) {
        const posts = await api.getExperiences();
        legacyPosts = posts.filter(post =>
            (!type || post.post_type === type) &&
            (!category || post.volunteer_categories?.slug === category)
        );
    }
    return {
        posts: legacyPosts.slice(offset, offset + size),
        more: offset + size < legacyPosts.length
    };
}

async function load() {
    if (loading) return;
    loading = true;
    more.disabled = true;
    byId("retry").hidden = true;
    try {
        if (!client) {
            announce(t("Connect VolunTree’s Supabase client to read community stories."));
            return;
        }
        if (!band) {
            band = await audience();
            if (!storyId) showHub();
        }
        const api = await import("./experience.js?v=willow29");
        if (storyId) {
            const post = await api.getExperienceById(storyId, band);
            if (!post) return announce(t("This story is unavailable."));
            reader(post);
            announce("");
            return;
        }
        const needle = query.toLowerCase();
        // Search in bounded batches and paint the first matches immediately.
        let hasMore;
        let added;
        do {
            const page = await readPage(api, query ? 48 : 12);
            const matches = page.posts.filter(post => !seen.has(post.id) &&
                [post.title, post.content, categoryLabel(post.volunteer_categories)]
                    .join(" ").toLowerCase().includes(needle));
            byId("stories").append(...matches.map(row));
            matches.forEach(post => seen.add(post.id));
            offset += page.posts.length;
            hasMore = page.more;
            added = matches.length;
        } while (!added && hasMore);
        more.hidden = !hasMore;
        announce(seen.size ? "" : (query || category || type || topic) ? t("No matching stories.") : t("No stories have been published yet."));
    } catch (error) {
        console.error("VolunTree community load failed", error);
        announce(t("Stories could not be loaded. Please try again."));
        more.hidden = true;
        byId("retry").hidden = false;
    } finally {
        more.disabled = false;
        loading = false;
    }
}
function showHub() {
    // VT_MASTER_E1_COMMUNITY_V1

    const hub = byId("circle-hub");
    if (!hub) return;

    hub.hidden = false;

    byId("page-heading").textContent = say(
        "Volunteer community",
        "Komunitas relawan"
    );

    const states = {
        youth: {
            title: say(
                "Youth Circle",
                "Komunitas Remaja"
            ),
            status: say(
                "Verified membership",
                "Keanggotaan terverifikasi"
            )
        },
        adult: {
            title: say(
                "Adult Circle",
                "Komunitas Dewasa"
            ),
            status: say(
                "Verified membership",
                "Keanggotaan terverifikasi"
            )
        },
        guest: {
            title: say(
                "Community access",
                "Akses komunitas"
            ),
            status: say(
                "Sign in required for membership checks",
                "Masuk untuk memeriksa keanggotaan"
            )
        },
        unverified: {
            title: say(
                "Community access",
                "Akses komunitas"
            ),
            status: say(
                "Membership not confirmed",
                "Keanggotaan belum dikonfirmasi"
            )
        }
    };

    const known = Object.prototype.hasOwnProperty.call(
        states, band
    );

    const state = known ? band : "unverified";
    const copy = states[state];

    const panel = element(
        "section", "", "vt-e-community"
    );

    panel.dataset.membership = state;

    const heading = element(
        "div", "", "vt-e-community-heading"
    );

    const identity = element("div");

    identity.append(
        element("h2", copy.title),
        element(
            "p", copy.status,
            "vt-e-membership-status"
        )
    );

    heading.append(identity);

    const intro = element("p", say(
        "Explore curated volunteering stories, practical tips and meaningful opportunities.",
        "Jelajahi cerita relawan terkurasi, tips praktis, dan kegiatan yang bermakna."
    ));

    const notice = element(
        "section", "", "vt-e-community-notice"
    );

    notice.append(
        element("h3", say(
            "Community safety",
            "Keamanan komunitas"
        )),
        element("p", say(
            "Discussions and invitations are currently unavailable. Keep personal contact details private.",
            "Diskusi dan undangan saat ini belum tersedia. Jaga kerahasiaan informasi kontak pribadi."
        ))
    );

    const actions = element(
        "div", "", "vt-e-community-actions"
    );

    const browse = element(
        "a",
        say(
            "Explore volunteering",
            "Jelajahi kegiatan relawan"
        ),
        "ink-button"
    );

    browse.href = "./volunteers.html";

    const access = element(
        "a",
        say(
            "Check story submission access",
            "Periksa akses pengiriman cerita"
        ),
        "vt-e-secondary"
    );

    access.href = "./share-experience.html";

    actions.append(browse, access);

    panel.append(
        heading,
        intro,
        notice,
        actions
    );

    hub.replaceChildren(panel);
}
load();

// Clear private content when the active account changes, including in another tab.
let currentAccount;
client?.auth.onAuthStateChange((event, session) => {
    const account = session?.user?.id ?? null;
    if (currentAccount !== undefined && currentAccount !== account) {
        byId('content').replaceChildren();
        location.reload();
    }
    currentAccount = account;
});
window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
});
