import {
    calculateQuizResult,
    saveQuizResult,
    getMyQuizResults,
    getLatestQuizResult
} from "../services/quiz.service.js";

import { supabase } from "../supabase.js";

const KEYS = [
    "environment",
    "education",
    "health",
    "animals",
    "humanitarian"
];

const SAMPLE = {
    environment: 8,
    education: 5,
    health: 3,
    animals: 2,
    humanitarian: 2
};

/* ==========================================
   TEST HELPERS
   ========================================== */

function rejects(callback) {

    try {

        callback();

        return false;

    } catch {

        return true;

    }
}

/* ==========================================
   AUTOMATED QUIZ TESTING
   ========================================== */

export async function runQuizTests({
    write = false
} = {}) {

    const results = [];

    let createdId = null;

    let user = null;

    async function test(name, callback) {

        try {

            const passed = await callback();

            results.push({
                test: name,
                result: passed === true
                    ? "PASS"
                    : "FAIL"
            });

        } catch (error) {

            results.push({
                test: name,
                result: "FAIL",
                error: error.message
            });

        }
    }

    /* ==========================================
       CATEGORY RECOMMENDATIONS
       ========================================== */

    for (const key of KEYS) {

        await test(
            `Recommendation: ${key}`,
            () => {

                const scores = Object.fromEntries(

                    KEYS.map(category => [

                        category,

                        category === key ? 10 : 1

                    ])

                );

                return calculateQuizResult(scores)
                    .category_slug === key;

            }
        );
    }

    /* ==========================================
       TIE HANDLING
       ========================================== */

    await test("Tie handling", () =>

        calculateQuizResult({

            ...SAMPLE,

            environment: 10,

            education: 10

        }).category_slug === "environment"

    );

    /* ==========================================
       SCORE VALIDATION
       ========================================== */

    await test("Negative score rejected", () =>

        rejects(() => calculateQuizResult({

            ...SAMPLE,

            health: -1

        }))

    );

    await test("Score above 100 rejected", () =>

        rejects(() => calculateQuizResult({

            ...SAMPLE,

            health: 101

        }))

    );

    await test("Decimal score rejected", () =>

        rejects(() => calculateQuizResult({

            ...SAMPLE,

            health: 1.5

        }))

    );

    await test("All zero scores rejected", () =>

        rejects(() => calculateQuizResult(

            Object.fromEntries(

                KEYS.map(key => [key, 0])

            )

        ))

    );

    await test("Missing score rejected", () =>

        rejects(() => calculateQuizResult({

            environment: 10

        }))

    );

    /* ==========================================
       AUTHENTICATION
       ========================================== */

    await test("Verified signed-in user", async () => {

        const { data, error } =
            await supabase.auth.getUser();

        if (error) throw error;

        user = data?.user ?? null;

        return Boolean(user);
    });

    /* ==========================================
       QUIZ HISTORY
       ========================================== */

    await test("Read own quiz history", async () => {

        if (!user) {
            throw new Error("Login required.");
        }

        const records = await getMyQuizResults();

        return (

            Array.isArray(records) &&

            records.every(
                record => record.user_id === user.id
            )

        );

    });

    await test("Get latest quiz result", async () => {

        if (!user) {
            throw new Error("Login required.");
        }

        const latest = await getLatestQuizResult();

        return (

            latest === null ||

            latest.user_id === user.id

        );

    });

    /* ==========================================
       LIVE DATABASE WRITE TEST
       ========================================== */

    if (write) {

        let saved = null;

        await test(
            "Save quiz result via Supabase",

            async () => {

                if (!user) {
                    throw new Error("Login required.");
                }

                saved = await saveQuizResult(

                    calculateQuizResult(SAMPLE)

                );

                createdId = saved.id;

                return (

                    Boolean(saved.id && saved.created_at) &&

                    saved.user_id === user.id &&

                    saved.category_slug === "environment" &&

                    saved.quiz_version === 1 &&

                    KEYS.every(
                        key => saved.scores[key] === SAMPLE[key]
                    )

                );

            }
        );

        await test(
            "Saved quiz result can be retrieved",

            async () => {

                if (!createdId) {

                    throw new Error(
                        "No test record was created."
                    );

                }

                const history =
                    await getMyQuizResults(100);

                return history.some(
                    record => record.id === createdId
                );

            }
        );

    }

    /* ==========================================
       FINAL TEST REPORT
       ========================================== */

    const passed = results.filter(

        item => item.result === "PASS"

    ).length;

    const report = {

        total: results.length,

        passed,

        failed: results.length - passed,

        test_passed: passed === results.length,

        test_record_id: createdId

    };

    console.table(results);

    console.log("================================");

    console.log("VOLUNTREE QUIZ TEST REPORT");

    console.log("================================");

    console.log("Total:", report.total);

    console.log("Passed:", report.passed);

    console.log("Failed:", report.failed);

    console.log(
        "Success Rate:",
        (passed / results.length * 100).toFixed(2) + "%"
    );

    console.log(
        "FINAL STATUS:",
        report.test_passed
            ? "ALL TESTS PASSED"
            : "NEEDS FIXING"
    );

    if (createdId) {

        console.warn(
            "Test record created. Save this ID for cleanup:",
            createdId
        );

    }

    return report;
}