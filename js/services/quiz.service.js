import { supabase } from "../supabase.js";

const CATEGORIES = Object.freeze([
    "environment",
    "education",
    "health",
    "animals",
    "humanitarian"
]);

const FIELDS = [
    "id",
    "user_id",
    ...CATEGORIES.map(category => `score_${category}`),
    "category_slug",
    "quiz_version",
    "created_at"
].join(",");

/* ==========================================
   SCORE VALIDATION
   ========================================== */

function validateScores(scores) {

    if (
        !scores ||
        typeof scores !== "object" ||
        Array.isArray(scores)
    ) {
        throw new Error("Quiz scores are required.");
    }

    const keys = Object.keys(scores);

    if (
        keys.length !== CATEGORIES.length ||
        CATEGORIES.some(
            category => !Object.hasOwn(scores, category)
        )
    ) {
        throw new Error(
            "Exactly five category scores are required."
        );
    }

    const normalized = {};

    for (const category of CATEGORIES) {

        const score = scores[category];

        if (
            !Number.isInteger(score) ||
            score < 0 ||
            score > 100
        ) {
            throw new Error(`Invalid score: ${category}.`);
        }

        normalized[category] = score;
    }

    if (
        CATEGORIES.every(
            category => normalized[category] === 0
        )
    ) {
        throw new Error(
            "At least one score must be positive."
        );
    }

    return normalized;
}

/* ==========================================
   AUTHENTICATION
   ========================================== */

async function requireUser() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error) throw error;

    if (!data?.user) {
        throw new Error("Authentication required.");
    }

    return data.user;
}

/* ==========================================
   NORMALIZE DATABASE RECORD
   ========================================== */

function normalizeRecord(record) {

    return {
        id: record.id,

        user_id: record.user_id,

        category_slug: record.category_slug,

        scores: Object.fromEntries(
            CATEGORIES.map(category => [
                category,
                record[`score_${category}`]
            ])
        ),

        quiz_version: record.quiz_version,

        created_at: record.created_at
    };
}

/* ==========================================
   CALCULATE QUIZ RESULT
   ========================================== */

export function calculateQuizResult(scores) {

    const validScores = validateScores(scores);

    let winner = CATEGORIES[0];

    for (const category of CATEGORIES.slice(1)) {

        if (validScores[category] > validScores[winner]) {
            winner = category;
        }
    }

    return {
        category_slug: winner,
        scores: validScores
    };
}

/* ==========================================
   SAVE QUIZ RESULT
   ========================================== */

export async function saveQuizResult(result) {

    const { scores } = calculateQuizResult(
        result?.scores
    );

    await requireUser();

    const payload = Object.fromEntries(
        CATEGORIES.map(category => [
            `score_${category}`,
            scores[category]
        ])
    );

    const { data, error } = await supabase

        .from("quiz_results")

        .insert(payload)

        .select(FIELDS)

        .single();

    if (error) throw error;

    return normalizeRecord(data);
}

/* ==========================================
   QUIZ HISTORY
   ========================================== */

export async function getMyQuizResults(limit = 20) {

    if (
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
    ) {
        throw new Error(
            "Quiz history limit must be between 1 and 100."
        );
    }

    const user = await requireUser();

    const { data, error } = await supabase

        .from("quiz_results")

        .select(FIELDS)

        .eq("user_id", user.id)

        .order("created_at", {
            ascending: false
        })

        .order("id", {
            ascending: false
        })

        .limit(limit);

    if (error) throw error;

    return (data ?? []).map(normalizeRecord);
}

/* ==========================================
   LATEST QUIZ RESULT
   ========================================== */

export async function getLatestQuizResult() {

    const [latest] = await getMyQuizResults(1);

    return latest ?? null;
}