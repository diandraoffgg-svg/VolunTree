// ==========================================
// VOLUNTREE MISSION COMPLETION POLICY
// ==========================================

export function getCompletionPolicy(
    mission,
    review = null
) {

    const type = mission?.completion_type;

    const teamMission =
        mission?.is_team_mission === true;

    const result = {

        completion_type: type ?? "unknown",

        is_team_mission: teamMission,

        allow_reflection: false,

        allow_review: false,

        review_enabled: false,

        requires_evidence: false,

        reward_requires_approval: false,

        reason: "UNSUPPORTED_COMPLETION_METHOD"

    };

    // Preserve the original mission workflow.

    if (type === "reflection") {

        return {

            ...result,

            allow_reflection: true,

            reason: "REFLECTION_AVAILABLE"

        };

    }

    // Interactive missions are not implemented yet.

    if (type === "interactive") {

        return {

            ...result,

            reason: "INTERACTIVE_NOT_IMPLEMENTED"

        };

    }

    if (type !== "review") {

        return result;

    }

    const policy = {

        ...result,

        requires_evidence: true,

        reward_requires_approval: true,

        review_enabled:
            review?.review_enabled === true

    };

    // Team reviews are not supported yet.

    if (teamMission) {

        return {

            ...policy,

            reason: "TEAM_REVIEW_NOT_SUPPORTED"

        };

    }

    if (!policy.review_enabled) {

        return {

            ...policy,

            reason: "MISSION_REVIEW_DISABLED"

        };

    }

    if (
        review?.submission_status === "completed"
    ) {

        return {

            ...policy,

            reason: "MISSION_ALREADY_COMPLETED"

        };

    }

    if (
        review?.has_submission !== true ||
        review?.submission_status !== "in_progress"
    ) {

        return {

            ...policy,

            reason: "START_MISSION_FIRST"

        };

    }

    if (review?.review_status === "pending") {

        return {

            ...policy,

            reason: "REVIEW_PENDING"

        };

    }

    if (review?.review_status === "approved") {

        return {

            ...policy,

            reason: "REVIEW_ALREADY_APPROVED"

        };

    }

    if (review?.review_status === "rejected") {

        return {

            ...policy,

            reason: "REVIEW_REJECTED_FINAL"

        };

    }

    const allowed = [

        "not_submitted",

        "revision_required",

        "cancelled"

    ];

    if (
        !allowed.includes(
            review?.review_status
        )
    ) {

        return {

            ...policy,

            reason: "UNKNOWN_REVIEW_STATUS"

        };

    }

    return {

        ...policy,

        allow_review: true,

        reason: "REVIEW_SUBMISSION_AVAILABLE"

    };

}