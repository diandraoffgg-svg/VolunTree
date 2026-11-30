import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export async function getCategories() {
    await requireAdmin();

    const { data, error } = await supabase
        .from("volunteer_categories")
        .select("*")
        .order("name_en");

    if (error) throw error;

    return data ?? [];
}

function prepareCategory(values) {
    const category = {
        slug: values.slug.trim(),
        name_en: values.name_en.trim(),
        name_id: values.name_id.trim(),
        description_en:
            values.description_en?.trim() || null,
        description_id:
            values.description_id?.trim() || null
    };

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(category.slug)) {
        throw new Error(
            "Use lowercase letters, numbers and hyphens for the slug."
        );
    }

    if (!category.name_en || !category.name_id) {
        throw new Error(
            "Both category names are required."
        );
    }

    return category;
}

export async function createCategory(values) {
    await requireAdmin();

    const { data, error } = await supabase
        .from("volunteer_categories")
        .insert(prepareCategory(values))
        .select()
        .single();

    if (error) throw error;

    return data;
}

export async function updateCategory(id, values) {
    await requireAdmin();

    const { data, error } = await supabase
        .from("volunteer_categories")
        .update(prepareCategory(values))
        .eq("id", id)
        .select()
        .single();

    if (error) throw error;

    return data;
}

export async function deleteCategory(id) {
    await requireAdmin();

    const { data, error } = await supabase
        .from("volunteer_categories")
        .delete()
        .eq("id", id)
        .select("id")
        .single();

    if (error) throw error;

    return data;
}