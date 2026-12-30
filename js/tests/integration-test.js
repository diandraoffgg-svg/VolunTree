
import { supabase } from "../supabase.js";

import { APP_CONFIG } from "../core/config.js";

import {
    AppError,
    normalizeError,
    getErrorMessage
} from "../core/errors.js";

import {
    getSession,
    getCurrentUser,
    isAuthenticated,
    requireUser,
    isAdministrator,
    subscribeToSession,
    signInWithGoogle,
    signOut
} from "../services/auth.service.js";

import {
    getMyProfile,
    updateMyProfile
} from "../services/profile.service.js";

export async function runFoundationTests() {

    const results = [];

    async function test(name, callback) {

        const start = performance.now();

        try {

            const passed = await callback();

            results.push({
                test: name,
                duration_ms: Math.round(
                    performance.now() - start
                ),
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

    await test("Shared Supabase client", () => {

        return Boolean(
            supabase.auth &&
            typeof supabase.from === "function"
        );

    });

    await test("Application configuration", () => {

        return APP_CONFIG.name === "VolunTree" &&
            APP_CONFIG.authentication.provider === "google";

    });

    await test("Bilingual configuration", () => {

        return APP_CONFIG.supportedLanguages.includes("en") &&
            APP_CONFIG.supportedLanguages.includes("id");

    });

    await test("Home route configuration", () => {

        return new URL(
            APP_CONFIG.routes.home
        ).pathname.endsWith("/index.html");

    });

    await test("English error messages", () => {

        return getErrorMessage(
            new AppError("AUTH_REQUIRED"),
            "en"
        ) === "Please sign in to continue.";

    });

    await test("Indonesian error messages", () => {

        return getErrorMessage(
            new AppError("AUTH_REQUIRED"),
            "id"
        ) === "Silakan masuk untuk melanjutkan.";

    });

    await test("Permission error mapping", () => {

        return normalizeError({
            code: "42501"
        }).code === "ACCESS_DENIED";

    });

    await test("Network error mapping", () => {

        return normalizeError({
            message: "Failed to fetch"
        }).code === "NETWORK_ERROR";

    });

    await test("Active session", async () => {

        return Boolean(await getSession());

    });

    await test("Verified current user", async () => {

        const user = await getCurrentUser();

        return Boolean(user?.id);

    });

    await test("Authentication state", async () => {

        return await isAuthenticated();

    });

    await test("Require authenticated user", async () => {

        const user = await requireUser();

        return Boolean(user?.id);

    });

    await test("Administrator role check", async () => {

        const admin = await isAdministrator();

        return typeof admin === "boolean";

    });

    await test("Read own profile", async () => {

        const user = await requireUser();

        const profile = await getMyProfile();

        return profile.id === user.id;

    });

    await test("Valid profile role", async () => {

        const profile = await getMyProfile();

        return ["user", "admin"].includes(profile.role);

    });

    await test("Reject role modification", async () => {

        try {

            await updateMyProfile({
                role: "admin"
            });

            return false;

        } catch (error) {

            return error.code === "INVALID_DATA";

        }

    });

    await test("Reject invalid display name", async () => {

        try {

            await updateMyProfile({
                display_name: ""
            });

            return false;

        } catch (error) {

            return error.code === "INVALID_DATA";

        }

    });

    await test("Reject invalid avatar URL", async () => {

        try {

            await updateMyProfile({
                avatar_url: "javascript:alert(1)"
            });

            return false;

        } catch (error) {

            return error.code === "INVALID_DATA";

        }

    });

    await test("Session subscription", () => {

        const unsubscribe =
            subscribeToSession(() => { });

        if (typeof unsubscribe !== "function") {
            return false;
        }

        unsubscribe();

        return true;

    });

    await test("Authentication service exports", () => {

        return typeof signInWithGoogle === "function" &&
            typeof signOut === "function";

    });

    const passed = results.filter(
        item => item.result === "PASS"
    ).length;

    const report = {

        total: results.length,

        passed,

        failed: results.length - passed,

        successRate: Number(
            (passed / results.length * 100).toFixed(2)
        ),

        results

    };

    console.table(results);

    console.log("==============================");
    console.log("VOLUNTREE FOUNDATION REPORT");
    console.log("==============================");
    console.log("Total:", report.total);
    console.log("Passed:", report.passed);
    console.log("Failed:", report.failed);
    console.log("Success Rate:", report.successRate + "%");

    console.log(
        "FOUNDATION RESULT:",
        `${report.passed}/${report.total}`
    );

    return report;

}