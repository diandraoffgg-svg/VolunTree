import { showCover } from "./services/opportunity-cover.js";
import { availability } from "./availability.js";
import { t } from "./i18n.js";
import { optionLabel, client, connectNavigation, signIn, scopeOf } from "./data.js";

const list = document.getElementById("saved");
const status = document.getElementById("message");
const action = document.getElementById("action");
let version = 0;
let account;
const announce = message => { status.textContent = message; };
connectNavigation(announce);

function offer(label, handler) {
    action.textContent = label;
    action.hidden = false;
    action.onclick = async () => {
        action.disabled = true;
        try { await handler(); }
        catch { announce(t("This action could not be completed. Please try again.")); }
        finally { action.disabled = false; }
    };
}

function countSaved() {
    const count = list.childElementCount;
    announce(count ? count + (count === 1 ? t(" saved opportunity") : t(" saved opportunities"))
        : t("No bookmarks yet. Use the bookmark icon on a directory card to save it here."));
}

function card(item, owner, revision) {
    const row = document.createElement("li");
    const article = document.createElement("article");
    article.className = "saved-card";
    const link = document.createElement("a");
    link.href = "./opportunity.html?" + new URLSearchParams({ id: item.id });
    link.textContent = item.title;
    const heading = document.createElement("h2");
    heading.append(link);
    const photo = document.createElement("img");
    photo.alt = "";
    photo.loading = "lazy";
    const fallback = "../assets/images/voluntree-responsive/7806137c87502f048a2e-960.webp";
    photo.addEventListener("error", () => { photo.src = fallback; }, { once: true });
    photo.src = item.image_url || fallback;
    showCover(photo, item);
    const meta = document.createElement("p");
    const scope = scopeOf(item.scope);
    meta.textContent = [optionLabel(scope), item.location, t(availability(item).label)].filter(Boolean).join(" · ");
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = t("Remove bookmark");
    remove.setAttribute("aria-label", t("Remove bookmark for ") + item.title);
    remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
            const { error } = await client.from("bookmarks").delete()
                .eq("user_id", owner).eq("opportunity_id", item.id);
            if (error) throw error;
            if (revision !== version) return;
            const focusTarget = row.nextElementSibling || row.previousElementSibling;
            row.remove();
            countSaved();
            (focusTarget?.querySelector("a") || document.querySelector(".saved-heading a")).focus();
        } catch {
            if (revision === version) announce(t("The bookmark could not be removed. Please try again."));
        } finally { remove.disabled = false; }
    });
    article.append(photo, heading, meta, remove);
    row.append(article);
    return row;
}

async function load(owner) {
    const revision = ++version;
    list.replaceChildren();
    action.hidden = true;
    if (!owner) {
        announce(t("Sign in to see the opportunities you’ve saved."));
        offer(t("Sign in with Google"), signIn);
        return;
    }
    announce(t("Loading bookmarks…"));
    try {
        const cards = document.createDocumentFragment();
        const size = 200;
        for (let offset = 0; ; offset += size) {
            const fetchPage = columns => client.from("bookmarks")
                .select(`opportunity:volunteer_opportunities!inner(id,title,image_url,scope,location,status${columns})`)
                .eq("user_id", owner).eq("opportunity.status", "approved")
                .order("created_at", { ascending: false }).order("opportunity_id")
                .range(offset, offset + size - 1);
            let result = await fetchPage(",registration_deadline,end_date");
            if (result.error?.code === "42703") result = await fetchPage("");
            const { data, error } = result;
            if (revision !== version) return;
            if (error) throw error;
            for (const { opportunity } of data) cards.append(card(opportunity, owner, revision));
            if (data.length < size) break;
        }
        list.replaceChildren(cards);
        countSaved();
    } catch {
        if (revision !== version) return;
        announce(t("Your bookmarks could not be loaded."));
        offer(t("Try again"), () => load(owner));
    }
}

if (client) {
    client.auth.onAuthStateChange((_event, session) => {
        const id = session?.user?.id ?? null;
        if (id === account) return;
        account = id;
        // Clear the previous account's cards before starting another request.
        ++version;
        list.replaceChildren();
        action.hidden = true;
        setTimeout(() => { if (account === id) load(id); }, 0);
    });
    window.addEventListener("pageshow", event => {
        if (event.persisted && account !== undefined) load(account);
    });
} else {
    announce(t("Connect the project’s Supabase client to view saved opportunities."));
}
