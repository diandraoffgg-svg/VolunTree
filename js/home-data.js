import { t } from "./i18n.js";
import { categoryLabel, client, connectNavigation, readCategories, readOpportunities } from "./data.js";
import "./featured-volunteers.js?v=perf2";

const notice = document.querySelector("#home-status");
const storyStatus = document.querySelector("#home-story-status");
const more = document.querySelector("#more-home-stories");
function report(message) {
    if (notice) notice.textContent = message;
}
connectNavigation(report);

async function loadFeatured() {
    if (typeof window.setFeaturedOpportunities !== "function") {
        report(t("The featured carousel controls could not be found."));
        return;
    }
    try {
        // Category labels are optional. A failed lookup keeps the original scope badge.
        const [items, categories] = await Promise.all([
            readOpportunities({ featured: true }),
            readCategories().catch(() => [])
        ]);
        const labels = new Map(categories.map(c => [c.id, categoryLabel(c)]));
        window.setFeaturedOpportunities(items, !client, labels);
        report(client ? "" : t("Sample preview · Supabase is not connected."));
    } catch (error) {
        console.error("VolunTree featured opportunities", error);
        report(t("Could not load featured opportunities") + (error.code ? " (" + error.code + ")" : "") + ". ");
        if (notice) {
            const retry = document.createElement("button");
            retry.type = "button";
            retry.textContent = t("Try again");
            retry.onclick = () => { retry.disabled = true; loadFeatured(); };
            notice.append(retry);
        }
    }
}

let offset = 0;
const seen = new Set();
async function loadStories() {
    if (more.disabled) return;
    more.disabled = true;
    try {
        const { getExperiencePage } = await import("./experience.js?v=willow29");
        const page = await getExperiencePage({ offset, size: 6 });
        const stories = page.posts.filter(post => !seen.has(post.id)).map(post => ({
            ...post, author_name: post.story_author?.display_name, avatar_url: post.story_author?.avatar, role: categoryLabel(post.volunteer_categories)
        }));
        if (offset === 0) window.setSharedExperiences(stories);
        else window.appendSharedExperiences(stories);
        stories.forEach(post => seen.add(post.id));
        offset += page.posts.length;
        storyStatus.textContent = "";
        more.textContent = t("Load more stories");
        more.hidden = !page.more;
    } catch {
        if (!offset) document.getElementById("experience-track").replaceChildren();
        storyStatus.textContent = t("Community stories could not be loaded.");
        more.textContent = t("Try again");
        more.hidden = false;
    } finally {
        more.disabled = false;
    }
}
loadFeatured();
if (!client && storyStatus) {
    document.getElementById("experience-track").replaceChildren();
    storyStatus.textContent = t("Community stories could not be loaded.");
}
if (more && storyStatus && client) {
    more.addEventListener("click", loadStories);
    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            loadStories();
        }, { rootMargin: navigator.connection?.saveData || /^(slow-2g|2g|3g)$/.test(navigator.connection?.effectiveType) ? "80px" : "500px" });
        observer.observe(document.getElementById("experience-track"));
    } else {
        loadStories();
    }
}
