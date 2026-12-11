import { supabase } from "../supabase.js";
import { requireUser } from "../core/session.js";

function missingBioColumn(error) {
    return ["42703", "PGRST204"].includes(error?.code) &&
        /\bbio\b/i.test(error.message || "");
}

async function readBio(user) {
    const { data, error } = await supabase.from("profiles")
        .select("bio").eq("id", user.id).single();

    if (missingBioColumn(error)) {
        const value = user.user_metadata?.bio;
        return {
            available: true,
            source: "metadata",
            value: typeof value === "string" ? value : ""
        };
    }
    if (error) throw error;
    return { available: true, source: "profile", value: data.bio ?? "" };
}

export async function getMyBio() {
    return readBio(await requireUser());
}

export async function updateMyBio(value) {
    if (typeof value !== "string" || value.trim().length > 320) {
        throw new Error("Bio must contain at most 320 characters.");
    }
    const user = await requireUser();
    const current = await readBio(user);
    const bio = value.trim();

    if (current.source === "metadata") {
        const { data, error } = await supabase.auth.updateUser({ data: { bio } });
        if (error) throw error;
        if (data.user?.id !== user.id || data.user.user_metadata?.bio !== bio) {
            throw new Error("Your bio update could not be confirmed. Refresh before retrying.");
        }
        return bio;
    }

    const { data, error } = await supabase.from("profiles")
        .update({ bio }).eq("id", user.id).select("bio").single();
    if (error) throw error;
    return data.bio ?? "";
}
