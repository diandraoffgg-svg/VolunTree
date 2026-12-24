import { t, locale } from "./i18n.js";
import { categoryLabel, categories as defaultCategories, client, connectNavigation, readCategories } from "./data.js";
import { showPhoto } from "./story-media.js";

import { audience, discussion, invite, say, topics, gate, blockedMembers } from './circles.js';

let band;
const byId = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const storyId = params.get("id");
const query = (params.get("q") || "").trim();
const category = params.get("category");
const type = params.get("type");
const topic = Object.hasOwn(topics,params.get('topic')) ? params.get('topic') : null;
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
    const byline = element("span", "", "story-author");
    if (author?.avatar) {
        const portrait = element("img");
        portrait.alt = "";
        portrait.referrerPolicy = "no-referrer";
        portrait.addEventListener("error", () => portrait.remove(), { once: true });
        portrait.src = author.avatar;
        byline.append(portrait);
    }
    byline.append(author?.display_name || t("Community member"));
    row.append(byline);
    const date = new Date(post.created_at);
    if (!Number.isNaN(date.getTime())) {
        const time = element("time", date.toLocaleDateString(locale, { dateStyle: "medium" }));
        time.dateTime = post.created_at;
        row.append(time);
    }
    const tag = post.volunteer_categories;
    if (tag) {
        const badge = element("span", categoryLabel(tag), "story-tag");
        badge.dataset.category = tag.slug;
        row.append(badge);
    }
    row.append(element("span", post.post_type === "tips" ? "Tips" : t("Experience")));
    for (const key of post.circle_tags || []) {
        if (Object.hasOwn(topics,key)) {
            const tag = element('a',topics[key],'circle-tag');
            tag.href = route({topic:key});
            row.append(tag);
        }
    }
    return row;
}

// Signing a private photo needs a network request. Start it as the row approaches.
const photoObserver = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        photoObserver.unobserve(entry.target);
        showPhoto(entry.target, entry.target.dataset.photo);
    }
}, { rootMargin: "320px" }) : null;

function row(post) {
    const item = element("li");
    const article = element("article", "", "story-row");
    const photo = element("figure");
    if (post.image_url) {
        photo.dataset.photo = post.image_url;
        if (photoObserver) photoObserver.observe(photo);
        else showPhoto(photo, post.image_url);
    }
    if (!post.image_url) {
        photo.classList.add('circle-initial');
        photo.setAttribute('aria-hidden','true');
        photo.textContent = (post.story_author?.display_name || post.title || 'V').trim().slice(0,1).toUpperCase();
    }
    const header = element("header");
    const heading = element("h2");
    const title = element("a", post.title);
    title.href = route({ id: post.id });
    heading.append(title);
    const read = element("a", t("Read more →"), "story-link");
    read.href = title.href;
    read.setAttribute("aria-label", t("Read more about ") + post.title);
    read.textContent = say('Read & discuss →','Baca dan diskusi →');
    if (post.circle_invite) header.append(element('small',say('Team invite included','Ada kode tim'),'circle-flag'));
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
    for (const paragraph of paragraphs) article.append(element("p", paragraph));
    if (post.circle_invite) article.append(invite(post.circle_invite));
    if (band !== 'classic') discussion(post,band);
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
        const api = await import("./experience.js");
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
    const hub = byId('circle-hub');
    hub.hidden = false;
    byId('page-heading').textContent = say('Volunteer community','Komunitas relawan');
    const intro = element('p',say('Meet volunteers across borders. Share a challenge, ask for advice or find your next teammate.',
        'Kenalan dengan relawan lintas negara. Ceritakan tantanganmu, minta saran, atau cari teman satu tim.'));
    const compose = element('a',say('Start a conversation','Mulai obrolan'),'ink-button');
    compose.href = './share-experience.html';
    const team = element('a',say('Create or join a team →','Buat atau gabung tim →'),'story-link');
    team.href = './teams.html';
    if (band === 'classic') {
        intro.textContent = say('Read volunteering stories and tips from the community.', 'Baca cerita dan tips dari sesama relawan.');
        compose.textContent = say('Share your story','Bagikan ceritamu');
        const actions = element('footer');
        actions.append(compose,team);
        hub.replaceChildren(intro,actions);
        return;
    }
    const nav = element('nav','','circle-topics');
    nav.setAttribute('aria-label',say('Conversation topics','Topik diskusi'));
    for (const [key,text] of [['',say('All topics','Semua topik')],...Object.entries(topics)]) {
        const chip = element('a',text);
        chip.href = route({topic:key,blocked:null});
        if (key === (topic || '')) chip.setAttribute('aria-current','true');
        nav.append(chip);
    }
    const note = element('aside','','circle-note');
    if (gate(note,band)) document.querySelector('.community-rail').append(blockedMembers());
    const actions = element('footer');
    actions.append(compose,team);
    hub.append(intro,actions,note,nav);
    if (params.get('blocked') === '1') {
        hub.prepend(element('strong',say('Member blocked in Community.','Anggota diblokir di Komunitas.')));
        const url = new URL(location.href);
        url.searchParams.delete('blocked');
        params.delete('blocked');
        history.replaceState(null,'',url);
    }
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
