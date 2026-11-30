import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export async function getVolunteerById(id) {
    await requireAdmin();

    const { data, error } = await supabase
        .from("volunteer_opportunities")
        .select("*")
        .eq("id", id)
        .single();

    if (error) throw error;

    return data;
}

export async function createVolunteer(values) {
    await requireAdmin();

    const { data, error } = await supabase.rpc(
        "create_official_volunteer",
        {
            p_data: values
        }
    );

    if (error) throw error;

    return data;
}

export async function updateVolunteer(id, values) {
    await requireAdmin();

    const { data, error } = await supabase.rpc(
        "update_volunteer_opportunity",
        {
            p_opportunity_id: id,
            p_data: values
        }
    );

    if (error) throw error;

    return data;
}

export async function setVolunteerArchive(id, archive) {
    await requireAdmin();

    const { data, error } = await supabase.rpc(
        "set_volunteer_archive",
        {
            p_opportunity_id: id,
            p_archive: archive
        }
    );

    if (error) throw error;

    return data;
}