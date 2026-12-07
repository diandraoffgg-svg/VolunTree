import { client, connectNavigation, readCategories } from "../VolunTree/js/data.js";
import { showPhoto } from "./story-media.js";

const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const storyId = params.get("id");
const query = (params.get("q") || "").trim();
const category = params.get("category");
const type = params.get("type");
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
    const date = new Date(post.created_at);
    if (!Number.isNaN(date.getTime())) {
        const time = element("time", date.toLocaleDateString("en", { dateStyle: "medium" }));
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

function row(post) {
    const item = element("li");
    const article = element("article", "", "story-row");
    const photo = element("figure");
    showPhoto(photo, post.image_url);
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
    const paragraphs = post.content.trim().split(/\n\s*\n/);
    article.replaceChildren(meta(post), element("p", paragraphs.shift()));
    const figure = element("figure");
    figure.hidden = true;
    article.append(figure);
    showPhoto(figure, post.image_url);
    for (const paragraph of paragraphs) article.append(element("p", paragraph));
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
byId("retry").addEventListener("click", load);

async function load() {
    byId("retry").hidden = true;
    try {
        const categories = await readCategories();
        links("category-links", "category", [["", "All categories"], ...categories.map(c => [c.slug, c.name_en])]);
        links("type-links", "type", [["", "All posts"], ["experience", "Experiences"], ["tips", "Tips"]]);
        if (!client) {
            announce("Connect VolunTree’s Supabase client to read community stories.");
            return;
        }
        const { getExperiences, getExperienceById } = await import("./experience.js");
        if (storyId) {
            const post = await getExperienceById(storyId);
            if (!post) return announce("This story is unavailable.");
            reader(post);
            announce("");
            return;
        }
        const posts = (await getExperiences()).filter(post =>
            (!type || type === post.post_type) &&
            (!category || category === post.volunteer_categories?.slug) &&
            [post.title, post.content, post.volunteer_categories?.name_en].join(" ").toLowerCase().includes(query.toLowerCase())
        );
        byId("stories").replaceChildren(...posts.map(row));
        announce(posts.length ? "" : (query || category || type) ? "No matching stories." : "No stories have been published yet.");
    } catch {
        announce("Stories could not be loaded.");
        byId("retry").hidden = false;
    }
}
load();
