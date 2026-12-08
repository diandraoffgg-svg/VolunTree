// Both pages use the existing project client. A missing client enables a labeled local preview.
let client = null;
try {
    const module = await import("./supabase.js");
    client = module.supabase;
    if (!client?.from || !client?.auth) throw new Error("Expected a named supabase export.");
} catch (error) {
    console.info("VolunTree is using preview data.", error.message);
}

export { client };

export const categories = [
    ["environment", "Environment & Sustainability"],
    ["education", "Education & Mentoring"],
    ["health", "Health & Wellbeing"],
    ["animals", "Animal Welfare"],
    ["humanitarian", "Humanitarian Aid"]
].map(([slug, name_en]) => ({ id: slug, slug, name_en }));

export function scopeOf(value) {
    return value === "lokal" ? "local" : value;
}

export async function readOpportunities() {
    const { samples } = await import("./samples.js");
    if (!client) {
        const slugs = ["humanitarian", "environment", "education", "education", "environment", "animals"];
        return samples.map((item, index) => ({
            ...item, category_id: slugs[index], funding_type: "free", status: "approved"
        }));
    }
    const records = [];
    const size = 250;
    for (let offset = 0; ; offset += size) {
        const { data, error } = await client.from("volunteer_opportunities")
            .select("id,title,description,scope,location,image_url,start_date,created_at,category_id,funding_type,min_age:minimum_age,max_age:maximum_age,organization_name,country_code,status")
            .eq("status", "approved").order("id").range(offset, offset + size - 1);
        if (error) throw error;
        records.push(...data);
        if (data.length < size) return records;
    }
}

export async function readCategories() {
    if (!client) return categories;
    const { data, error } = await client.from("volunteer_categories")
        .select("id,slug,name_en,name_id").order("name_en");
    if (error) throw error;
    return data;
}

export async function signIn() {
    if (!client) return;
    const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.href }
    });
    if (error) throw error;
}

export function connectNavigation(report) {
    const sign = document.querySelector("[data-auth]");
    const register = document.querySelector("[data-register]");
    if (!client) {
        for (const button of [sign, register]) {
            button.disabled = true;
            button.title = "Sign-in is available when Supabase is connected.";
        }
        return;
    }
    const account = document.querySelector("[data-account]");
    const avatar = account.querySelector("a");
    let activeId;
    let revision = 0;

    function paint(name, source) {
        avatar.textContent = (name || "Volunteer").trim().split(/\s+/).slice(0, 2)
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
        account.hidden = !user;
        sign.closest("li").hidden = register.closest("li").hidden = Boolean(user);
        if (activeId === user?.id) return;
        activeId = user?.id;
        const version = ++revision;
        if (!user) return;
        const name = user.user_metadata?.full_name;
        const photo = user.user_metadata?.avatar_url;
        paint(name, photo);
        setTimeout(async () => {
            try {
                const { data } = await client.from("profiles")
                    .select("display_name,avatar_url,community_portrait").eq("id", user.id).maybeSingle();
                if (version === revision && data) {
                    ++revision;
                    paint(data.display_name || name, data.community_portrait || data.avatar_url || photo);
                }
            } catch { /* Google identity is already visible. */ }
        }, 0);
    });
    window.addEventListener("profile-saved", ({ detail }) => {
        if (detail.userId === activeId) {
            ++revision;
            paint(detail.name, detail.avatar);
        }
    });
    for (const button of [sign, register]) {
        button.addEventListener("click", () => signIn().catch(() => report("Google sign-in could not be started.")));
    }
}
