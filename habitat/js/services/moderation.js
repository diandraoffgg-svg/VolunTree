import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export async function getPrivateStoryDrafts() {
    await requireAdmin();

    const records = [];
    let offset = 0;

    while (offset < 1000) {
        const { data, error } = await supabase.rpc(
            "vt_admin_story_drafts",
            {
                p_limit: 100,
                p_offset: offset,
                p_status: "pending"
            }
        );

        if (error) throw error;

        if (
            !data ||
            !Array.isArray(data.items) ||
            typeof data.has_more !== "boolean"
        ) {
            throw new Error("Invalid draft queue response.");
        }

        records.push(...data.items);

        if (!data.has_more) return records;

        if (!data.items.length) {
            throw new Error("Invalid draft pagination.");
        }

        offset += data.items.length;
    }

    throw new Error("Draft queue exceeds the review limit.");
}

export async function getPendingReviews() {
    await requireAdmin();

    const [volunteers, experiences, drafts] =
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
                }),

            getPrivateStoryDrafts()
        ]);

    if (volunteers.error) throw volunteers.error;
    if (experiences.error) throw experiences.error;

    return {
        volunteers: volunteers.data ?? [],
        experiences: experiences.data ?? [],
        drafts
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

    } else if (type === "drafts") {
        if (
            status === "rejected" &&
            (!notes || notes.length < 10)
        ) {
            throw new Error(
                "Provide a rejection reason of at least 10 characters."
            );
        }

        response = await supabase.rpc(
            "vt_admin_review_story_draft",
            {
                p_draft_id: id,
                p_status: status,
                p_reason: notes
            }
        );

        if (response.error) throw response.error;

        if (
            response.data?.success !== true ||
            response.data?.published !== false ||
            response.data?.status !== status
        ) {
            throw new Error("Invalid draft review response.");
        }

    } else {
        throw new Error("Invalid submission type.");
    }

    if (response.error) throw response.error;

    return response.data;
}
