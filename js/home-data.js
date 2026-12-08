import { client, connectNavigation, readOpportunities } from "./data.js";
import "./featured-volunteers.js";

const notice = document.querySelector("#home-status");
const storyStatus = document.querySelector("#home-story-status");
const more = document.querySelector("#more-home-stories");
connectNavigation(message => { notice.textContent = message; });

async function loadFeatured() {
    try {
        window.setFeaturedOpportunities(await readOpportunities());
    } catch {
        window.setFeaturedOpportunities([]);
        notice.textContent = "Volunteer opportunities could not be loaded. Refresh to try again.";
    }
}

let offset = 0;
const seen = new Set();
async function loadStories() {
    if (more.disabled) return;
    more.disabled = true;
    try {
        const { getExperiencePage } = await import("./experience.js");
        const page = await getExperiencePage({ offset, size: 6 });
        const stories = page.posts.filter(post => !seen.has(post.id)).map(post => ({
            ...post, author_name: post.story_author?.display_name, avatar_url: post.story_author?.avatar, role: post.volunteer_categories?.name_en
        }));
        if (offset === 0) window.setSharedExperiences(stories);
        else window.appendSharedExperiences(stories);
        stories.forEach(post => seen.add(post.id));
        offset += page.posts.length;
        storyStatus.textContent = "";
        more.textContent = "Load more stories";
        more.hidden = !page.more;
    } catch {
        storyStatus.textContent = "Community stories could not be loaded.";
        more.textContent = "Try again";
        more.hidden = false;
    } finally {
        more.disabled = false;
    }
}
more.addEventListener("click", loadStories);
if (client) {
    loadStories();
    loadFeatured();
}
