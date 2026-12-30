import { returnAfterLogin } from "./return-page.js";
import { availability } from "./availability.js";
import { t } from "./i18n.js";
// Both pages use the existing project client. A missing client enables a labeled local preview.
let client = null;
try {
    const module = await import("./supabase.js");
    client = module.supabase;
    if (!client?.from || !client?.auth) throw new Error("Expected a named supabase export.");
} catch (error) {
    console.info("VolunTree connection unavailable.", error.message);
}

export { client };

export const categories = [
    ["environment", t("Environment & Sustainability")],
    ["education", t("Education & Mentoring")],
    ["health", t("Health & Wellbeing")],
    ["animals", t("Animal Welfare")],
    ["humanitarian", t("Humanitarian Aid")]
].map(([slug, name_en]) => ({ id: slug, slug, name_en }));

export function scopeOf(value) {
    return value === "lokal" ? "local" : value;
}

// The directory has shipped with both age-column spellings.
let ageColumns = "min_age:minimum_age,max_age:maximum_age";
export async function withOpportunityAges(request) {
    const columns = ageColumns;
    let result = await request(columns);
    if (result.error?.code === "42703" && /\b(minimum_age|maximum_age|min_age|max_age)\b/i.test(result.error.message)) {
        const alternate = columns === "min_age,max_age"
            ? "min_age:minimum_age,max_age:maximum_age" : "min_age,max_age";
        result = await request(alternate);
        if (!result.error) ageColumns = alternate;
    }
    return result;
}

// Only coalesce concurrent reads of the public approved directory. Never retain results.
const pendingPublic = new Map();
function duringRead(key, load) {
    if (!pendingPublic.has(key)) {
        const task = Promise.resolve().then(load).finally(() => pendingPublic.delete(key));
        pendingPublic.set(key, task);
    }
    return pendingPublic.get(key).then(rows => rows.map(row => ({ ...row })));
}
function boundedRead(build) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    return Promise.resolve().then(() => build().abortSignal(controller.signal)).finally(() => clearTimeout(timer));
}
export function readOpportunities({ featured = false } = {}) {
    return duringRead(featured ? "featured" : "directory", () => loadOpportunities({ featured }));
}
async function loadOpportunities({ featured = false } = {}) {
    if (!client) {
        const preview = ["localhost", "127.0.0.1"].includes(location.hostname)
            && new URLSearchParams(location.search).get("demo") === "1";
        if (!preview) throw new Error("Supabase connection unavailable");
        const { samples } = await import("./samples.js");
        const slugs = ["humanitarian", "environment", "education", "education", "environment", "animals"];
        return samples.map((item, index) => ({
            ...item, category_id: slugs[index], funding_type: "free", status: "approved"
        }));
    }
    const required = ["id", "title", "scope", "status"];
    const optional = ["registration_deadline", "end_date", "description", "location", "image_url", "start_date"];
    optional.push("category_id");
    if (!featured) optional.push("created_at", "funding_type", "organization_name", "country_code", "participation_mode");
    const records = [];
    // Stop fetching once the home carousel has three current entries per scope.
    let size = featured ? 24 : 250;
    const counts = { local: 0, global: 0 };
    for (let offset = 0; ;) {
        let result;
        // Retry only when Postgres identifies an unavailable optional column.
        // Keep approval, identity and scope mandatory on every request.
        for (; ;) {
            const request = ages => boundedRead(() => client.from("volunteer_opportunities")
                .select([...required, ...optional, ages].filter(Boolean).join(","))
                .eq("status", "approved").order("id").range(offset, offset + size - 1));
            result = featured ? await request("") : await withOpportunityAges(request);
            const missing = result.error?.code === "42703" &&
                result.error.message.match(/column (?:[\w"]+\.)*"?([\w]+)"? does not exist/i)?.[1];
            const index = optional.indexOf(missing);
            if (index < 0) break;
            optional.splice(index, 1);
        }
        const { data, error } = result;
        if (error) throw error;
        if (featured) {
            for (const row of data) {
                const scope = scopeOf(row.scope);
                if (counts[scope] < 3 && !availability(row).closed) {
                    records.push(row);
                    counts[scope]++;
                }
            }
            if (counts.local === 3 && counts.global === 3) return records;
        } else {
            records.push(...data);
        }
        if (data.length < size) return records;
        offset += size;
        size = 250;
    }
}

export function readCategories() {
    return duringRead("categories", loadCategories);
}
async function loadCategories() {
    if (!client) return categories;
    const { data, error } = await boundedRead(() => client.from("volunteer_categories")
        .select("id,slug,name_en,name_id").order("name_en"));
    if (error) throw error;
    return data;
}

export async function signIn() {
    if (!client) return;
    const { signInWithGoogle } = await import("./services/auth.service.js");
    return signInWithGoogle();
}

export function connectNavigation(report) {
    const sign = document.querySelector("[data-auth]");
    const register = document.querySelector("[data-register]");
    if (!client) {
        for (const button of [sign, register]) {
            if (!button) continue;
            button.disabled = true;
            button.title = t("Sign-in is available when Supabase is connected.");
        }
        return;
    }
    const account = document.querySelector("[data-account]");
    const avatar = account?.querySelector("a");
    let activeId;
    let revision = 0;

    function paint(name, source) {
        avatar.textContent = (name || t("Volunteer")).trim().split(/\s+/).slice(0, 2)
            .map(word => Array.from(word)[0]).join("").toUpperCase();
        if (!source) return;
        const image = new Image();
        image.alt = "";
        image.referrerPolicy = "no-referrer";
        image.onload = () => {
            if (image.dataset.version === String(revision)) avatar.replaceChildren(image);
        };
        image.dataset.version = String(revision);
        image.src = source;
    }

    client.auth.onAuthStateChange((_event, session) => {
        const user = session?.user;
        if (user && ["INITIAL_SESSION", "SIGNED_IN"].includes(_event)) returnAfterLogin();
        if (account) account.hidden = !user;
        for (const button of [sign, register]) {
            if (button) (button.closest("li") || button).hidden = Boolean(user);
        }
        if (activeId === user?.id) return;
        activeId = user?.id;
        const version = ++revision;
        if (!user || !avatar) return;
        const name = user.user_metadata?.full_name;
        const photo = user.user_metadata?.avatar_url;
        paint(name, photo);
        setTimeout(async () => {
            try {
                const [{ getMyProfile }, { getMyAvatar }] = await Promise.all([
                    import("./services/profile.service.js"),
                    import("./services/image-storage.service.js")
                ]);
                const [profile, portrait] = await Promise.allSettled([getMyProfile(), getMyAvatar(true)]);
                if (version === revision) {
                    ++revision;
                    paint(profile.status === "fulfilled" ? profile.value.display_name : name,
                        portrait.status === "fulfilled" ? portrait.value.url : photo);
                }
            } catch { /* Google identity is already visible. */ }
        }, 0);
    });
    window.addEventListener("profile-saved", ({ detail }) => {
        if (avatar && detail.userId === activeId) {
            ++revision;
            paint(detail.name, detail.avatar);
        }
    });
    for (const button of [sign, register]) {
        button?.addEventListener("click", () => signIn().catch(() => report(t("Google sign-in could not be started."))));
    }
}

export function categoryLabel(category) {
    return (document.documentElement.lang === 'id' && category?.name_id) || category?.name_en;
}

export function optionLabel(value) {
    const labels = {
        local: t('Local'), global: 'Global', free: t('Free'), fully_funded: t('Fully funded'),
        partially_funded: t('Partially funded'), offline: t('In person'), online: t('Online'), hybrid: t('Hybrid')
    };
    return labels[value] || value?.replaceAll('_', ' ') || '';
}
