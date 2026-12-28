import { supabase } from "../supabase.js";

// VT_LIVE_ASSESSMENT_V1

const UUID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateId(id) {
    if (typeof id !== "string" || !UUID.test(id)) {
        throw new Error("INVALID_MISSION_ID");
    }

    return id;
}

async function getOwner() {
    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data?.user?.id) {
        throw new Error("LOGIN_REQUIRED");
    }

    return data.user.id;
}

async function callRPC(name, params, owner) {

    if (await getOwner() !== owner) {
        throw new Error("SESSION_CHANGED");
    }

    const { data, error } =
        await supabase.rpc(name, params);

    if (await getOwner() !== owner) {
        throw new Error("SESSION_CHANGED");
    }

    if (error) {
        throw new Error(
            error.message || "ASSESSMENT_REQUEST_FAILED"
        );
    }

    if (data?.success !== true) {
        throw new Error("INVALID_ASSESSMENT_RESPONSE");
    }

    return data;
}

function validOptions(options) {

    return Array.isArray(options) &&
        options.length === 4 &&
        options.every(
            value =>
                typeof value === "string" &&
                value.trim().length > 0
        );
}

function validSession(data) {

    return Number.isInteger(data.attempts_remaining) &&
        data.attempts_remaining >= 0 &&
        data.attempts_remaining <= 3 &&
        typeof data.cooldown_active === "boolean" &&
        Number.isInteger(data.cooldown_seconds) &&
        data.cooldown_seconds >= 0 &&
        (
            !data.cooldown_active ||
            (
                data.attempts_remaining === 0 &&
                typeof data.cooldown_until === "string" &&
                Number.isFinite(
                    Date.parse(data.cooldown_until)
                )
            )
        );
}

export async function getMissionAssessment(missionId) {

    const id = validateId(missionId);

    const owner = await getOwner();

    const data = await callRPC(
        "vt_get_mission_assessment",
        { p_mission_id: id },
        owner
    );

    if (
        data.mission_id !== id ||
        typeof data.preview_only !== "boolean" ||
        data.xp_enabled !== !data.preview_only ||
        typeof data.can_submit !== "boolean" ||
        typeof data.mission_started !== "boolean" ||
        typeof data.mission_completed !== "boolean" ||
        typeof data.verified_award !== "boolean" ||
        typeof data.daily_limit_reached !== "boolean" ||
        !Number.isInteger(data.possible_points) ||
        data.possible_points <= 0 ||
        !Number.isInteger(data.existing_points) ||
        data.existing_points < 0 ||
        data.assessment_version !== 1 ||
        data.total_questions !== 5 ||
        data.passing_score !== 80 ||
        !Array.isArray(data.questions) ||
        data.questions.length !== 5 ||
        !validSession(data)
    ) {
        throw new Error(
            "INVALID_ASSESSMENT_CONFIGURATION"
        );
    }

    const codes = new Set();

    for (const question of data.questions) {

        if (
            typeof question.question_code !== "string" ||
            !/^[A-Z0-9]{1,20}$/.test(
                question.question_code
            ) ||
            codes.has(question.question_code) ||
            typeof question.question_en !== "string" ||
            typeof question.question_id !== "string" ||
            !validOptions(question.options_en) ||
            !validOptions(question.options_id) ||
            Object.hasOwn(question, "correct_option")
        ) {
            throw new Error(
                "INVALID_ASSESSMENT_QUESTION"
            );
        }

        codes.add(question.question_code);
    }

    return {
        ...data,
        ownerId: owner
    };
}

export async function submitMissionAssessment(
    assessment,
    answers
) {

    if (
        assessment?.can_submit !== true ||
        assessment.assessment_version !== 1
    ) {
        throw new Error("ASSESSMENT_NOT_SUBMITTABLE");
    }

    const id = validateId(
        assessment.mission_id
    );

    const owner = await getOwner();

    if (assessment.ownerId !== owner) {
        throw new Error("SESSION_CHANGED");
    }

    const clean = {};

    for (const question of assessment.questions) {

        const answer =
            answers?.[question.question_code];

        if (
            !Number.isInteger(answer) ||
            answer < 1 ||
            answer > 4
        ) {
            throw new Error(
                "ASSESSMENT_ANSWERS_INCOMPLETE"
            );
        }

        clean[question.question_code] = answer;
    }

    const name = assessment.preview_only

        ? "vt_submit_mission_assessment"

        : "vt_complete_mission_assessment";

    const result = await callRPC(
        name,
        {
            p_mission_id: id,
            p_assessment_version: 1,
            p_answers: clean
        },
        owner
    );

    if (
        result.mission_id !== id ||
        result.preview_only !== assessment.preview_only
    ) {
        throw new Error("INVALID_ASSESSMENT_RESULT");
    }

    if (result.already_completed === true) {

        if (
            result.preview_only !== false ||
            result.mission_completed !== true ||
            result.points_awarded !== 0
        ) {
            throw new Error("INVALID_COMPLETION_RESPONSE");
        }

        return result;
    }

    if (
        result.total_questions !== 5 ||
        result.passing_score !== 80 ||
        !Number.isInteger(result.correct_answers) ||
        result.correct_answers < 0 ||
        result.correct_answers > 5 ||
        result.score !== result.correct_answers * 20 ||
        result.passed !== (result.score >= 80) ||
        !validSession(result)
    ) {
        throw new Error("INVALID_ASSESSMENT_RESULT");
    }

    const completed =
        !assessment.preview_only && result.passed;

    const expectedXP =
        completed ? assessment.possible_points : 0;

    if (
        result.mission_completed !== completed ||
        result.points_awarded !== expectedXP
    ) {
        throw new Error("INVALID_ASSESSMENT_AWARD");
    }

    return result;
}
