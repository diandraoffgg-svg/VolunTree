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
    let user = null;
    client.auth.onAuthStateChange((_event, session) => {
        user = session?.user;
        sign.textContent = user ? "Sign out" : "Sign in";
        register.hidden = Boolean(user);
    });
    async function authenticate() {
        try {
            if (!user) await signIn();
            else {
                const { error } = await client.auth.signOut();
                if (error) throw error;
            }
        } catch {
            report("Sign-in or sign-out could not be completed. Please try again.");
        }
    }
    sign.addEventListener("click", authenticate);
    register.addEventListener("click", authenticate);
}
