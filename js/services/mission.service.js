import { supabase } from "../supabase.js";

/* ==========================================
   MISSION DATA SERVICE
   ========================================== */

const MISSION_FIELDS = `
    *,
    mission_categories (
        slug,
        name_en,
        name_id,
        icon_name
    ),
    mission_volunteer_categories (
        volunteer_category_id,
        volunteer_categories (
            id,
            slug,
            name_en,
            name_id
        )
    )
`;


/* ==========================================
   AUTHENTICATION
   ========================================== */

async function requireUser() {

    const { data, error } =

        await supabase.auth.getUser();

    if (error || !data?.user) {

        throw new Error(
            "Authentication required."
        );

    }

    return data.user;

}


/* ==========================================
   GET MISSION CATEGORIES
   ========================================== */

export async function getMissionCategories() {

    const { data, error } = await supabase

        .from("mission_categories")

        .select("*")

        .order("sort_order", {
            ascending: true
        });

    if (error) throw error;

    return data ?? [];

}


/* ==========================================
   GET ALL PUBLISHED MISSIONS
   ========================================== */

export async function getMissions({

    category = null,

    difficulty = null

} = {}) {

    let query = supabase

        .from("missions")

        .select(MISSION_FIELDS)

        .eq("status", "published")

        .order("sort_order", {
            ascending: true
        });


    if (category) {

        query = query.eq(
            "category_slug",
            category
        );

    }


    if (difficulty) {

        query = query.eq(
            "difficulty",
            difficulty
        );

    }


    const { data, error } = await query;

    if (error) throw error;

    return data ?? [];

}


/* ==========================================
   GET MISSION BY ID
   ========================================== */

export async function getMissionById(id) {

    const { data, error } = await supabase

        .from("missions")

        .select(MISSION_FIELDS)

        .eq("id", id)

        .eq("status", "published")

        .maybeSingle();

    if (error) throw error;

    if (!data) {

        throw new Error(
            "Mission not found."
        );

    }

    return data;

}


/* ==========================================
   GET MISSION BY SLUG
   ========================================== */

export async function getMissionBySlug(slug) {

    const { data, error } = await supabase

        .from("missions")

        .select(MISSION_FIELDS)

        .eq("slug", slug)

        .eq("status", "published")

        .maybeSingle();

    if (error) throw error;

    if (!data) {

        throw new Error(
            "Mission not found."
        );

    }

    return data;

}


/* ==========================================
   GET RECOMMENDED MISSIONS
   ========================================== */

export async function getRecommendedMissions(
    categorySlug
) {

    const missions = await getMissions();

    return missions.filter(mission =>

        mission.mission_volunteer_categories

            ?.some(relation =>

                relation.volunteer_categories

                    ?.slug === categorySlug

            )

    );

}


/* ==========================================
   START MISSION
   ========================================== */

export async function startMission(missionId) {

    await requireUser();

    const { data, error } = await supabase.rpc(

        "start_mission",

        {
            p_mission_id: missionId
        }

    );

    if (error) throw error;
    const saved = await getMyMissionProgress(missionId);
    const record = Array.isArray(data) ? data[0] : data;
    if (!saved?.id || saved.id !== record?.id || saved.mission_id !== missionId ||
        !["in_progress", "completed"].includes(saved.status)) {
        throw new Error("MISSION_WRITE_UNCONFIRMED");
    }
    return saved;

}


/* ==========================================
   COMPLETE MISSION
   ========================================== */

export async function completeMission({

    missionId,

    reflection,

    completedSteps

}) {

    await requireUser();


    if (
        typeof reflection !== "string" ||
        reflection.trim().length < 30 ||
        reflection.trim().length > 2000
    ) {

        throw new Error(
            "Reflection must contain 30 to 2000 characters."
        );

    }


    if (

        !Array.isArray(completedSteps) ||

        completedSteps.length === 0 ||

        !completedSteps.every(
            step => step === true
        )

    ) {

        throw new Error(
            "Complete all mission steps first."
        );

    }


    const { data, error } = await supabase.rpc(

        "complete_mission",

        {

            p_mission_id: missionId,

            p_reflection: reflection.trim(),

            p_completed_steps: completedSteps

        }

    );

    if (error) throw error;

    return data;

}


/* ==========================================
   SUBMISSION ALIAS
   ========================================== */

export async function submitMission(payload) {

    return completeMission(payload);

}


/* ==========================================
   MY MISSIONS
   ========================================== */

export async function getMyMissions() {

    const user = await requireUser();


    const { data, error } = await supabase

        .from("mission_submissions")

        .select(`
            *,
            missions (
                id,
                slug,
                title_en,
                title_id,
                category_slug,
                difficulty,
                estimated_minutes,
                points,
                image_url
            )
        `)

        .eq("user_id", user.id)

        .order("started_at", {
            ascending: false
        });

    if (error) throw error;

    return data ?? [];

}


/* ==========================================
   MY SINGLE MISSION PROGRESS
   ========================================== */

export async function getMyMissionProgress(
    missionId
) {

    const user = await requireUser();


    const { data, error } = await supabase

        .from("mission_submissions")

        .select("*")

        .eq("user_id", user.id)

        .eq("mission_id", missionId)

        .maybeSingle();

    if (error) throw error;

    return data ?? null;

}