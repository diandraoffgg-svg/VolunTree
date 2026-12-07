import { client, connectNavigation, readOpportunities } from "./data.js";
import "./featured-volunteers.js";

const notice = document.querySelector("#home-status");
connectNavigation(message => { notice.textContent = message; });

if (client) {
    try {
        window.setFeaturedOpportunities(await readOpportunities());
    } catch {
        window.setFeaturedOpportunities([]);
        notice.textContent = "Volunteer opportunities could not be loaded. Refresh to try again.";
    }
}

if (client) {
    try {
        const { getExperiences } = await import("./experience.js");
        const posts = await getExperiences();
        window.setSharedExperiences(posts.map(post => ({
            ...post, role: post.volunteer_categories?.name_en
        })));
    } catch {
        window.setSharedExperiences([]);
        notice.textContent += " Community stories could not be loaded.";
    }
}
