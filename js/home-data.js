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
