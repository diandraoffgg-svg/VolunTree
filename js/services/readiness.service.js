import { supabase } from "../supabase.js";

// ==========================================
// READINESS RPC CONTRACTS
// ==========================================

const CONTRACTS = Object.freeze({

    journey: "vt_my_mission_journey",

    explorer: "vt_my_explorer_profile",

    age: "vt_my_age_status",

    opportunities: "vt_my_eligible_opportunities",

    opportunityAges: "vt_my_opportunity_ages",

    team: "vt_my_team_eligibility",

    community: "vt_my_circle_status"

});

function isObject(value) {
    return (
        value !== null &&
        typeof value === "object" &&
        !Array.isArray(value)
    );
}

function count(value) {

    return Number.isSafeInteger(value) &&
        value >= 0
        ? value
        : null;

}

function status(value) {

    return typeof value === "string" &&
        value.length <= 100
        ? value
        : null;

}

function flag(value) {

    return typeof value === "boolean"
        ? value
        : null;

}

// ==========================================
// SAFE PRESENTATION MODEL
// ==========================================

export function buildReadinessModel(data) {

    if (!isObject(data)) {
        throw new Error("INVALID_READINESS_DATA");
    }

    const journey = data.journey;

    const explorer = data.explorer;

    const team = data.team;

    if (
        !isObject(journey) ||
        !isObject(explorer) ||
        !isObject(team) ||
        !Array.isArray(data.opportunities) ||
        !Array.isArray(data.opportunityAges) ||
        typeof data.age !== "string" ||
        typeof data.community !== "string"
    ) {
        throw new Error(
            "INVALID_READINESS_CONTRACT"
        );
    }

    const total = count(journey.total);

    const completed = count(journey.completed);

    const inProgress = count(journey.in_progress);

    const notStarted = count(journey.not_started);

    const validProgress =

        total !== null &&

        completed !== null &&

        inProgress !== null &&

        notStarted !== null &&

        completed + inProgress + notStarted === total;

    if (!validProgress) {

        throw new Error(
            "INVALID_MISSION_PROGRESS"
        );

    }

    const eligibilityCounts = Object.create(null);

    for (const item of data.opportunityAges) {

        const key = status(item?.eligibility);

        if (key === null) continue;

        eligibilityCounts[key] =

            (eligibilityCounts[key] || 0) + 1;

    }

    return {

        learning: {

            total_missions: total,

            completed_missions: completed,

            in_progress_missions: inProgress,

            not_started_missions: notStarted,

            completion_percentage:

                total > 0
                    ? Math.round(
                        completed / total * 10000
                    ) / 100
                    : 0

        },

        passport: {

            total_points:
                count(explorer.summary?.total_points),

            earned_stamps:
                count(explorer.summary?.earned_stamps),

            total_stamps:
                count(explorer.summary?.total_stamps)

        },

        age: {

            status: status(data.age),

            profile_complete:
                flag(explorer.age?.profile_complete)

        },

        community: {

            membership_status:
                status(data.community),

            verified:
                flag(explorer.community?.verified),

            suspended:
                flag(explorer.community?.suspended),

            expired:
                flag(explorer.community?.expired)

        },

        team: {

            has_team: flag(team.has_team),

            eligible: flag(team.eligible),

            reason: status(team.reason),

            enforcement_enabled:
                flag(team.enforcement_enabled),

            can_join_after_activation:
                flag(team.can_join_after_activation),

            can_create_after_activation:
                flag(team.can_create_after_activation)

        },

        opportunities: {

            assessed_count:
                data.opportunityAges.length,

            eligible_count:
                data.opportunities.length,

            eligibility_counts:
                eligibilityCounts

        },

        // Learning progress must not override
        // actual participation requirements.

        participation_certified: false,

        automatic_eligibility_granted: false

    };

}

// ==========================================
// READ-ONLY AUTHENTICATED REQUEST
// ==========================================

export async function getMyVolunteerReadiness() {

    const auth = await supabase.auth.getUser();

    if (auth.error || !auth.data?.user) {

        throw new Error("LOGIN_REQUIRED");

    }

    const owner = auth.data.user.id;

    const data = Object.create(null);

    const entries = Object.entries(CONTRACTS);

    // Small batches to avoid excessive
    // simultaneous requests.

    for (
        let i = 0;
        i < entries.length;
        i += 3
    ) {

        const batch = entries.slice(i, i + 3);

        const results = await Promise.all(

            batch.map(async ([key, rpc]) => {

                const { data, error } = await supabase.rpc(
                    rpc,
                    {},
                    { get: true }
                );

                if (error) {

                    throw new Error(
                        `READINESS_RPC_FAILED:${rpc}`
                    );

                }

                return [key, data];

            })

        );

        const current = await supabase.auth.getUser();

        if (
            current.error ||
            current.data?.user?.id !== owner
        ) {

            throw new Error("SESSION_CHANGED");

        }

        for (const [key, value] of results) {
            data[key] = value;
        }

    }

    return buildReadinessModel(data);

}