
import {
    supabase
} from "../js/supabase.js";

import {
    requireAdmin
} from "../habitat/js/auth.js";

import {
    getAllAnalytics
} from "../habitat/js/analytics.js";

import {
    getCollectionRecords
} from "../habitat/js/services/collections.js";

import {
    getPendingReviews
} from "../habitat/js/services/moderation.js";

import {
    searchGlobal
} from "../habitat/js/services/search.js";

import {
    getActivityPage
} from "../habitat/js/services/system.js";

import {
    openCommandPalette,
    closeCommandPalette
} from "../habitat/js/components/command-palette.js";

import {
    toast,
    dismissToast
} from "../habitat/js/components/toast.js";

import {
    confirmAction,
    closeConfirmation
} from "../habitat/js/components/modal.js";

import {
    createSkeleton
} from "../habitat/js/components/skeleton.js";

import {
    getErrorMessage
} from "../habitat/js/utils/errors.js";

import {
    isValidURL,
    isValidSlug,
    validateCategory,
    validateVolunteer,
    validateReview
} from "../habitat/js/utils/validators.js";

/* ==========================================
   FINAL AUTOMATED TEST SUITE
   ========================================== */

export async function runFinalTests() {

    const results = [];

    async function test(
        group,
        name,
        callback
    ) {

        const started = performance.now();

        try {

            const passed = await callback();

            results.push({
                group,
                test: name,
                result: passed === true
                    ? "PASS"
                    : "FAIL",
                duration_ms: Math.round(
                    performance.now() - started
                )
            });

        } catch (error) {

            results.push({
                group,
                test: name,
                result: "FAIL",
                error: error.message,
                duration_ms: Math.round(
                    performance.now() - started
                )
            });
        }
    }

    /* ======================================
       AUTHENTICATION
       ====================================== */

    await test(
        "Authentication",
        "Administrator access",
        async () => {

            await requireAdmin();

            return true;
        }
    );

    await test(
        "Authentication",
        "Active session",
        async () => {

            const { data, error } =
                await supabase.auth.getSession();

            return !error &&
                Boolean(data.session);
        }
    );

    await test(
        "Authentication",
        "Administrator RPC",
        async () => {

            const { data, error } =
                await supabase.rpc("is_admin");

            return !error && data === true;
        }
    );

    /* ======================================
       COLLECTIONS
       ====================================== */

    const collections = [
        "volunteers",
        "experiences",
        "categories",
        "users",
        "bookmarks",
        "moderation",
        "activity"
    ];

    for (const collection of collections) {

        await test(
            "Collections",
            `Load ${collection}`,
            async () => {

                const data =
                    await getCollectionRecords(
                        collection
                    );

                return Array.isArray(
                    data.records
                );
            }
        );
    }

    /* ======================================
       MODERATION
       ====================================== */

    await test(
        "Moderation",
        "Pending review queues",
        async () => {

            const data =
                await getPendingReviews();

            return Array.isArray(
                data.volunteers
            ) && Array.isArray(
                data.experiences
            );
        }
    );

    /* ======================================
       ANALYTICS
       ====================================== */

    let analytics = null;

    await test(
        "Analytics",
        "Load all analytics RPCs",
        async () => {

            analytics =
                await getAllAnalytics(30);

            return Boolean(analytics);
        }
    );

    await test(
        "Analytics",
        "Dashboard overview",
        () => Boolean(analytics?.overview)
    );

    await test(
        "Analytics",
        "Volunteer analytics",
        () => Boolean(analytics?.volunteers)
    );

    await test(
        "Analytics",
        "Community analytics",
        () => Boolean(analytics?.community)
    );

    await test(
        "Analytics",
        "Engagement analytics",
        () => Boolean(analytics?.engagement)
    );

    await test(
        "Analytics",
        "Moderation analytics",
        () => Boolean(analytics?.moderation)
    );

    await test(
        "Analytics",
        "Time series contains 30 days",
        () =>
            analytics?.timeSeries?.series?.length === 30
    );

    await test(
        "Analytics",
        "Database structural health",
        () =>
            analytics?.databaseHealth?.checks
                ?.structural_checks_passed === true
    );

    await test(
        "Analytics",
        "RLS coverage is 100%",
        () => Number(
            analytics?.databaseHealth?.security
                ?.rls_coverage_rate
        ) === 100
    );

    await test(
        "Analytics",
        "Volunteer totals are consistent",
        () => {

            const data =
                analytics?.overview?.volunteers;

            if (!data) return false;

            return Number(data.total) ===
                Number(data.approved) +
                Number(data.pending) +
                Number(data.rejected);
        }
    );

    /* ======================================
       GLOBAL SEARCH
       ====================================== */

    await test(
        "Search",
        "English category search",
        async () => {

            const data =
                await searchGlobal("Environment");

            return data.failedCollections.length === 0 &&
                data.records.some(
                    record =>
                        record.collection === "categories"
                );
        }
    );

    await test(
        "Search",
        "Indonesian category search",
        async () => {

            const data =
                await searchGlobal("Lingkungan");

            return data.failedCollections.length === 0 &&
                data.records.some(
                    record =>
                        record.collection === "categories"
                );
        }
    );

    await test(
        "Search",
        "Empty query",
        async () => {

            const data = await searchGlobal("");

            return data.records.length === 0;
        }
    );

    await test(
        "Search",
        "No matching records",
        async () => {

            const data = await searchGlobal(
                "habitatnonexistentrecord927451"
            );

            return data.records.length === 0 &&
                data.failedCollections.length === 0;
        }
    );

    /* ======================================
       SYSTEM
       ====================================== */

    await test(
        "System",
        "Activity pagination",
        async () => {

            const data = await getActivityPage({
                page: 1,
                pageSize: 10
            });

            return Array.isArray(data.records) &&
                data.records.length <= 10 &&
                typeof data.hasNext === "boolean";
        }
    );

    /* ======================================
       FORM VALIDATION
       ====================================== */

    await test(
        "Validation",
        "Valid HTTP URL",
        () => isValidURL("https://example.com")
    );

    await test(
        "Validation",
        "Unsafe URL rejected",
        () => !isValidURL("javascript:alert(1)")
    );

    await test(
        "Validation",
        "Valid slug",
        () => isValidSlug("habitat-test")
    );

    await test(
        "Validation",
        "Invalid slug rejected",
        () => !isValidSlug("Invalid Slug")
    );

    await test(
        "Validation",
        "Valid category",
        () => validateCategory({
            slug: "test-category",
            name_en: "Test",
            name_id: "Uji"
        }).valid
    );

    await test(
        "Validation",
        "Invalid category rejected",
        () => !validateCategory({
            slug: "",
            name_en: "",
            name_id: ""
        }).valid
    );

    const volunteerFixture = {
        title: "Test opportunity",
        description: "Test description",
        organization_name: "Test organization",
        category_id: "test-category-id",
        location: "Indonesia",
        country_code: "ID",
        currency_code: "IDR",
        scope: "lokal",
        participation_mode: "offline",
        minimum_age: 13,
        maximum_age: 25,
        funding_type: "free",
        cost_amount: 0,
        registration_url: "https://example.com"
    };

    await test(
        "Validation",
        "Valid volunteer fields",
        () => validateVolunteer(
            volunteerFixture
        ).valid
    );

    await test(
        "Validation",
        "Invalid age range rejected",
        () => !validateVolunteer({
            ...volunteerFixture,
            maximum_age: 10
        }).valid
    );

    await test(
        "Validation",
        "Invalid partial funding rejected",
        () => !validateVolunteer({
            ...volunteerFixture,
            funding_type: "partially_funded",
            cost_amount: 0
        }).valid
    );

    await test(
        "Validation",
        "Approval validation",
        () => validateReview(
            "approved",
            ""
        ).valid
    );

    await test(
        "Validation",
        "Rejection requires reason",
        () => !validateReview(
            "rejected",
            ""
        ).valid
    );

    /* ======================================
       ERROR HANDLING
       ====================================== */

    await test(
        "Error handling",
        "Permission error mapping",
        () => getErrorMessage({
            code: "42501"
        }).includes("permission")
    );

    await test(
        "Error handling",
        "Duplicate record mapping",
        () => getErrorMessage({
            code: "23505"
        }).includes("already exists")
    );

    await test(
        "Error handling",
        "Network error mapping",
        () => getErrorMessage(
            new Error("Failed to fetch")
        ).includes("internet connection")
    );

    /* ======================================
       UI COMPONENTS
       ====================================== */

    await test(
        "UI",
        "Command palette opens",
        () => {

            openCommandPalette();

            return Boolean(
                document.querySelector(
                    ".command-palette[open]"
                )
            );
        }
    );

    await test(
        "UI",
        "Command palette closes",
        () => {

            closeCommandPalette();

            return !document.querySelector(
                ".command-palette[open]"
            );
        }
    );

    await test(
        "UI",
        "Toast notification renders",
        () => {

            const id = toast.success(
                "Test notification",
                "Automated UI test"
            );

            const element =
                document.querySelector(
                    `[data-toast-id="${id}"]`
                );

            const passed = Boolean(element);

            dismissToast(id);

            return passed;
        }
    );

    async function testConfirmation(
        expected,
        selector
    ) {

        const pending = confirmAction({
            title: "Automated test",
            message: "No database changes will occur."
        });

        const dialog = document.querySelector(
            ".confirmation-modal[open]"
        );

        const button =
            dialog?.querySelector(selector);

        if (!dialog || !button) {

            closeConfirmation();

            await pending;

            return false;
        }

        try {

            button.click();

            const result = await pending;

            return result === expected;

        } finally {

            closeConfirmation();
        }
    }

    await test(
        "UI",
        "Confirmation modal cancel",
        () => testConfirmation(
            false,
            ".confirmation-footer button:first-child"
        )
    );

    await test(
        "UI",
        "Confirmation modal confirm",
        () => testConfirmation(
            true,
            ".confirmation-footer button:last-child"
        )
    );

    await test(
        "UI",
        "Dashboard skeleton",
        () => {

            const element = createSkeleton({
                type: "dashboard"
            });

            return element.querySelectorAll(
                ".skeleton-card"
            ).length === 6;
        }
    );

    await test(
        "UI",
        "Table skeleton",
        () => {

            const element = createSkeleton({
                type: "table"
            });

            return element.querySelectorAll(
                ".skeleton-table-row"
            ).length === 7;
        }
    );

    await test(
        "UI",
        "No horizontal overflow",
        () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth
    );

    await test(
        "UI",
        "Accessibility announcer",
        () => Boolean(
            document.getElementById(
                "habitat-announcer"
            )
        )
    );

    /* ======================================
       FINAL REPORT
       ====================================== */

    const passed = results.filter(
        item => item.result === "PASS"
    ).length;

    const failed = results.length - passed;

    const report = {
        total: results.length,
        passed,
        failed,

        successRate: (
            passed / results.length * 100
        ).toFixed(2) + "%",

        status: failed === 0
            ? "ALL TESTS PASSED"
            : "NEEDS FIXING",

        results
    };

    console.table(results);

    console.log(
        "===================================="
    );

    console.log(
        "VOLUNTREE HABITAT FINAL TEST REPORT"
    );

    console.log(
        "===================================="
    );

    console.log("Total:", report.total);

    console.log("Passed:", report.passed);

    console.log("Failed:", report.failed);

    console.log(
        "Success rate:",
        report.successRate
    );

    console.log("Status:", report.status);

    if (failed > 0) {

        console.table(
            results.filter(
                item => item.result === "FAIL"
            )
        );
    }

    return report;
}