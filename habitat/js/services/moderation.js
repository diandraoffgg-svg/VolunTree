import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export async function getPendingReviews() {
    await requireAdmin();

    const [volunteers, experiences] =
        await Promise.all([
            supabase
                .from("volunteer_opportunities")
                .select("*")
                .eq("status", "pending")
                .is("archived_at", null)
                .order("created_at", {
                    ascending: true
                }),

            supabase
                .from("experience_posts")
                .select("*")
                .eq("status", "pending")
                .order("created_at", {
                    ascending: true
                })
        ]);

    if (volunteers.error) throw volunteers.error;
    if (experiences.error) throw experiences.error;

    return {
        volunteers: volunteers.data ?? [],
        experiences: experiences.data ?? []
    };
}

export async function reviewSubmission(
    type,
    id,
    status,
    reason = null
) {
    await requireAdmin();

    if (!["approved", "rejected"].includes(status)) {
        throw new Error("Invalid moderation status.");
    }

    const notes = reason?.trim() || null;

    if (status === "rejected" && !notes) {
        throw new Error(
            "A rejection reason is required."
        );
    }

    let response;

    if (type === "volunteers") {
        response = await supabase.rpc(
            "review_volunteer_opportunity",
            {
                p_opportunity_id: id,
                p_new_status: status,
                p_reason: notes
            }
        );

    } else if (type === "experiences") {
        response = await supabase.rpc(
            "review_experience_post",
            {
                p_post_id: id,
                p_new_status: status,
                p_reason: notes
            }
        );

    } else {
        throw new Error("Invalid submission type.");
    }

    if (response.error) throw response.error;

    return response.data;
}