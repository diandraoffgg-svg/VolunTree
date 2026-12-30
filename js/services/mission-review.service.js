import { supabase } from "../supabase.js";

function validateMissionId(value) {

    if (
        typeof value !== "string" ||

        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(value)
    ) {

        throw new Error("INVALID_MISSION_ID");

    }

    return value;
}

export async function getMyMissionReview(missionId) {

    const id = validateMissionId(missionId);

    const auth = await supabase.auth.getUser();

    if (auth.error || !auth.data?.user) {

        throw new Error("LOGIN_REQUIRED");

    }

    const ownerId = auth.data.user.id;

    const { data, error } = await supabase.rpc(

        "vt_my_mission_review",

        {
            p_mission_id: id
        },

        { get: true }

    );

    if (error) {

        throw new Error(
            error.code || "MISSION_REVIEW_UNAVAILABLE"
        );

    }

    const current = await supabase.auth.getUser();

    if (
        current.error ||
        current.data?.user?.id !== ownerId
    ) {

        throw new Error("SESSION_CHANGED");

    }

    if (
        !data ||
        typeof data.review_status !== "string"
    ) {

        throw new Error("INVALID_REVIEW_RESPONSE");

    }

    return data;
}

export function getReviewPresentation(data) {

    const status = data?.review_status;

    const completed =
        data?.submission_status === "completed";

    const states = {

        not_started: {
            label: "Not started",
            message: "Start this mission first."
        },

        not_submitted: {
            label: "In progress",
            message: "No review request has been submitted."
        },

        pending: {
            label: "Pending review",
            message: "Waiting for an independent reviewer."
        },

        revision_required: {
            label: "Revision required",
            message: "Review the feedback before resubmitting."
        },

        approved: {
            label: "Approved",
            message: "Your mission review has been approved."
        },

        rejected: {
            label: "Rejected",
            message: "The submitted review was not approved."
        },

        cancelled: {
            label: "Cancelled",
            message: "The previous review was cancelled."
        }

    };

    const presentation = states[status] || {
        label: "Unavailable",
        message: "Review status could not be determined."
    };

    return {

        ...presentation,

        review_status: status ?? "unknown",

        review_enabled:
            data?.review_enabled === true,

        completed,

        awarded_points:

            completed &&
                Number.isInteger(data?.points_awarded)

                ? data.points_awarded

                : 0,

        can_submit_review: false,

        live_submission_available: false

    };
}
// ==========================================
// REVIEW INPUT VALIDATION
// ==========================================

export function validateReviewSubmission(payload) {

    if (!payload || typeof payload !== "object") {
        throw new Error("INVALID_REVIEW_PAYLOAD");
    }

    const missionId = validateMissionId(
        payload.missionId
    );

    const reflection =
        typeof payload.reflection === "string"
            ? payload.reflection.trim()
            : "";

    const evidenceSummary =
        typeof payload.evidenceSummary === "string"
            ? payload.evidenceSummary.trim()
            : "";

    if (
        Array.from(reflection).length < 30 ||
        Array.from(reflection).length > 2000
    ) {
        throw new Error("INVALID_REFLECTION");
    }

    if (
        Array.from(evidenceSummary).length < 30 ||
        Array.from(evidenceSummary).length > 2000
    ) {
        throw new Error("INVALID_EVIDENCE_SUMMARY");
    }

    const steps = payload.completedSteps;

    if (
        !Array.isArray(steps) ||
        steps.length < 1 ||
        steps.length > 20 ||
        Array.from(steps).some(
            value => value !== true
        )
    ) {
        throw new Error("INVALID_MISSION_CHECKLIST");
    }

    return {
        missionId,
        reflection,
        evidenceSummary,
        completedSteps: [...steps]
    };
}

// ==========================================
// STUDENT SUBMISSION PREPARATION
// ==========================================

export async function submitMissionReview(payload) {

    const clean = validateReviewSubmission(payload);

    const auth = await supabase.auth.getUser();

    if (auth.error || !auth.data?.user) {
        throw new Error("LOGIN_REQUIRED");
    }

    const ownerId = auth.data.user.id;

    const currentReview = await getMyMissionReview(
        clean.missionId
    );

    // Backend feature flag must explicitly allow review.

    if (currentReview.review_enabled !== true) {
        throw new Error("MISSION_REVIEW_DISABLED");
    }

    if (currentReview.has_submission !== true) {
        throw new Error("START_MISSION_FIRST");
    }

    if (
        currentReview.submission_status === "completed"
    ) {
        throw new Error("MISSION_ALREADY_COMPLETED");
    }

    const allowedStates = [
        "not_submitted",
        "revision_required",
        "cancelled"
    ];

    if (!allowedStates.includes(
        currentReview.review_status
    )) {
        throw new Error("REVIEW_STATE_NOT_SUBMITTABLE");
    }

    const currentAuth = await supabase.auth.getUser();

    if (
        currentAuth.error ||
        currentAuth.data?.user?.id !== ownerId
    ) {
        throw new Error("SESSION_CHANGED");
    }

    const { data, error } = await supabase.rpc(
        "vt_submit_mission_review",
        {
            p_mission_id: clean.missionId,

            p_reflection: clean.reflection,

            p_evidence_summary:
                clean.evidenceSummary,

            p_completed_steps:
                clean.completedSteps
        }
    );

    if (error) {
        throw new Error(
            error.message || "REVIEW_SUBMISSION_FAILED"
        );
    }

    const finalAuth = await supabase.auth.getUser();

    if (
        finalAuth.error ||
        finalAuth.data?.user?.id !== ownerId
    ) {
        throw new Error("SESSION_CHANGED");
    }

    if (
        data?.success !== true ||
        data.review_status !== "pending" ||
        data.submission_status !== "in_progress" ||
        data.points_awarded !== 0
    ) {
        throw new Error("INVALID_SUBMISSION_RESPONSE");
    }

    return data;
}