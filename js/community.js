import {
    categories as defaultCategories,
    client,
    connectNavigation,
    readCategories
} from "./data.js";
import { showPhoto } from "./story-media.js";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

const storyId = params.get("id");
const query = (params.get("q") || "").trim();
const category = params.get("category");
const type = params.get("type");

const announce = message => {
    byId("feed-status").textContent = message;
};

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
    const date = new Date(post.created_at);

    if (!Number.isNaN(date.getTime())) {
        const time = element(
            "time",
            date.toLocaleDateString("en", { dateStyle: "medium" })
        );
        time.dateTime = post.created_at;
        row.append(time);
    }

    const tag = post.volunteer_categories;

    if (tag) {
        const badge = element("span", tag.name_en, "story-tag");
        badge.dataset.category = tag.slug;
        row.append(badge);
    }

    row.append(element("span", post.post_type === "tips" ? "Tips" : "Experience"));
    return row;
}

// Load private photos shortly before their cards enter the viewport.
const photoObserver = typeof IntersectionObserver === "function"
    ? new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;

            photoObserver.unobserve(entry.target);
            showPhoto(entry.target, entry.target.dataset.photo);
        }
    }, { rootMargin: "320px" })
    : null;

function row(post) {
    const item = element("li");
    const article = element("article", "", "story-row");
    const photo = element("figure");

    if (post.image_url) {
        photo.dataset.photo = post.image_url;

        if (photoObserver) photoObserver.observe(photo);
        else showPhoto(photo, post.image_url);
    }

    const header = element("header");
    const heading = element("h2");
    const title = element("a", post.title);

    title.href = route({ id: post.id });
    heading.append(title);

    const read = element("a", "Read more →", "story-link");
    read.href = title.href;
    read.setAttribute("aria-label", "Read more about " + post.title);

    header.append(heading, meta(post), element("p", post.content, "excerpt"), read);
    article.append(photo, header);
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

    const figure = element("figure");
    figure.hidden = true;
    article.append(figure);
    showPhoto(figure, post.image_url);

    for (const paragraph of paragraphs) {
        article.append(element("p", paragraph));
    }
}

function links(id, key, choices) {
    const list = byId(id);
    list.replaceChildren();

    for (const [value, label] of choices) {
        const link = element("a", label);
        link.href = route({ [key]: value });

        if ((params.get(key) || "") === value) {
            link.setAttribute("aria-current", "true");
        }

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
    more = element("button", "Load more stories", "ink-button");
    more.id = "more-stories";
    more.type = "button";
    more.hidden = true;
    byId("stories").after(more);
}

let offset = 0;
let loading = false;
let legacyPosts = null;
const seen = new Set();

more.addEventListener("click", load);
byId("retry").addEventListener("click", load);

function categoryLinks(rows) {
    links("category-links", "category", [
        ["", "All categories"],
        ...rows.map(category => [category.slug, category.name_en])
    ]);
}

categoryLinks(defaultCategories);

links("type-links", "type", [
    ["", "All posts"],
    ["experience", "Experiences"],
    ["tips", "Tips"]
]);

if (client) {
    readCategories().then(categoryLinks).catch(() => {
        // The built-in category links are already visible.
    });
}

async function readPage(api, size) {
    if (typeof api.getExperiencePage === "function") {
        return api.getExperiencePage({ offset, size, category, type });
    }

    // The original experience.js returns the full approved list in one call.
    // Keep that result so clicking Load more does not repeat the request.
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
            announce("Connect VolunTree’s Supabase client to read community stories.");
            return;
        }

        const api = await import("./experience.js");

        if (storyId) {
            const post = await api.getExperienceById(storyId);

            if (!post) {
                announce("This story is unavailable.");
                return;
            }

            reader(post);
            announce("");
            return;
        }

        const needle = query.toLowerCase();
        let hasMore;
        let added;

        do {
            const page = await readPage(api, query ? 48 : 12);

            const matches = page.posts.filter(post =>
                !seen.has(post.id) &&
                [post.title, post.content, post.volunteer_categories?.name_en]
                    .join(" ")
                    .toLowerCase()
                    .includes(needle)
            );

            byId("stories").append(...matches.map(row));

            for (const post of matches) {
                seen.add(post.id);
            }

            offset += page.posts.length;
            hasMore = page.more;
            added = matches.length;
        } while (!added && hasMore);

        more.hidden = !hasMore;

        if (seen.size) announce("");
        else if (query || category || type) announce("No matching stories.");
        else announce("No stories have been published yet.");
    } catch (error) {
        console.error("VolunTree community load failed", error);
        announce("Stories could not be loaded. Please try again.");
        more.hidden = true;
        byId("retry").hidden = false;
    } finally {
        more.disabled = false;
        loading = false;
    }
}

load();