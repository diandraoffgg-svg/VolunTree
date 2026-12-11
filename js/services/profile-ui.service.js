import { supabase } from "../supabase.js";
import { requireUser } from "../core/session.js";

// Bio is optional in the existing schema. Keep its failure separate from identity.
export async function getMyBio() {
    const user = await requireUser();
    const { data, error } = await supabase.from("profiles")
        .select("bio").eq("id", user.id).single();
    if (error?.code === "42703" || error?.code === "PGRST204") {
        return { available: false, value: "" };
    }
    if (error) throw error;
    return { available: true, value: data.bio ?? "" };
}

export async function updateMyBio(value) {
    const user = await requireUser();
    if (typeof value !== "string" || value.trim().length > 320) {
        throw new Error("Bio must contain at most 320 characters.");
    }
    const { data, error } = await supabase.from("profiles")
        .update({ bio: value.trim() }).eq("id", user.id).select("bio").single();
    if (error) throw error;
    return data.bio ?? "";
}
