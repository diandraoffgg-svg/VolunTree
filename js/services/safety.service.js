
import { supabase } from "../supabase.js";

import {
    getSafetyPolicy
} from "./safety-policy.service.js";

let sessionGeneration = 0;
let sessionOwner;

supabase.auth.onAuthStateChange((event, session) => {

    const owner = session?.user?.id ?? null;

    if (
        event === "SIGNED_OUT" ||
        owner !== sessionOwner
    ) {
        sessionGeneration++;
        sessionOwner = owner;
    }

});

function requireObject(value) {

    if (
        !value ||
        typeof value !== "object" ||
        Array.isArray(value)
    ) {
        throw new Error("INVALID_SAFETY_RESPONSE");
    }

}

function booleanOrNull(value) {

    return typeof value === "boolean"
        ? value
        : null;

}

function statusOrNull(value) {

    return typeof value === "string" &&
        value.length <= 100
            ? value
            : null;

}

export function buildSafetySnapshot({

    authenticated = false,
    age = null,
    circle = null,
    explorer = null,
    team = null

} = {}) {

    const signedIn = authenticated === true;

    const consistent =

        signedIn &&

        typeof age === "string" &&

        typeof circle === "string" &&

        explorer?.age?.status === age &&

        explorer?.community?.membership_status === circle &&

        team?.age_status === age &&

        team?.membership_status === circle;

    const ageComplete =

        consistent &&

        age === "complete_profile" &&

        explorer?.age?.profile_complete === true;

    const membershipVerified =

        consistent &&

        explorer?.community?.verified === true;

    const policy = getSafetyPolicy({

        authenticated: signedIn,

        membershipStatus:
            consistent ? circle : null,

        ageProfileComplete: ageComplete,

        membershipVerified,

        membershipExpired:
            explorer?.community?.expired,

        membershipSuspended:
            explorer?.community?.suspended,

        // Intentionally disabled until a
        // user-accessible flag is confirmed.

        discussionsEnabled: false,

        teamEligibility:
            consistent ? team : null

    });

    return {

        authenticated: signedIn,

        consistent,

        age: {

            status:
                signedIn
                    ? statusOrNull(age)
                    : null,

            profile_complete: ageComplete

        },

        community: {

            status:
                signedIn
                    ? statusOrNull(circle)
                    : null,

            verified:
                policy.verified_membership,

            circle:
                policy.circle,

            discussions_enabled: false

        },

        team: {

            has_team:
                signedIn
                    ? booleanOrNull(team?.has_team)
                    : null,

            eligible:
                consistent
                    ? booleanOrNull(team?.eligible)
                    : null,

            enforcement_enabled:
                signedIn
                    ? booleanOrNull(
                        team?.enforcement_enabled
                    )
                    : null,

            can_join_after_activation:

                policy.verified_membership &&
                team?.eligible === true &&
                team?.can_join_after_activation === true,

            can_create_after_activation:

                policy.verified_membership &&
                team?.eligible === true &&
                team?.can_create_after_activation === true

        },

        policy,

        automatic_permission_granted: false

    };

}

async function readRPC(name) {

    const { data, error } =
        await supabase.rpc(
            name,
            {},
            { get: true }
        );

    if (error) {

        throw new Error(
            "SAFETY_READ_FAILED"
        );

    }

    return data;

}

export async function getMySafetySnapshot() {

    const { data: session, error: sessionError } =
        await supabase.auth.getSession();

    if (sessionError) {

        throw new Error(
            "SAFETY_SESSION_UNAVAILABLE"
        );

    }

    if (!session.session) {

        return buildSafetySnapshot();

    }

    const { data: auth, error: authError } =
        await supabase.auth.getUser();

    if (authError || !auth?.user) {

        throw new Error(
            "SAFETY_AUTH_REQUIRED"
        );

    }

    const owner = auth.user.id;

    const ticket = sessionGeneration;

    async function verifyOwner() {

        const { data, error } =
            await supabase.auth.getUser();

        if (

            error ||

            data?.user?.id !== owner ||

            ticket !== sessionGeneration

        ) {

            throw new Error(
                "SAFETY_SESSION_CHANGED"
            );

        }

    }

    await verifyOwner();

    const [age, circle] =
        await Promise.all([

            readRPC("vt_my_age_status"),

            readRPC("vt_my_circle_status")

        ]);

    await verifyOwner();

    const [explorer, team] =
        await Promise.all([

            readRPC("vt_my_explorer_profile"),

            readRPC("vt_my_team_eligibility")

        ]);

    await verifyOwner();

    requireObject(explorer);
    requireObject(team);

    if (
        typeof age !== "string" ||
        typeof circle !== "string"
    ) {

        throw new Error(
            "INVALID_SAFETY_STATUS"
        );

    }

    return buildSafetySnapshot({

        authenticated: true,
        age,
        circle,
        explorer,
        team

    });

}

/* Automatic classification is presentation only.
   It never grants verified membership. */

export async function getMyAgeClassification() {

    const unknown = () => ({
        age_group: "unknown",
        profile_complete: false,
        assurance: "none"
    });

    const { data: auth, error: authError } =
        await supabase.auth.getUser();

    if (authError || !auth?.user) {
        return unknown();
    }

    const owner = auth.user.id;
    const ticket = sessionGeneration;

    const { data, error } = await supabase.rpc(
        "vt_my_age_classification",
        {},
        { get: true }
    );

    const { data: latest, error: latestError } =
        await supabase.auth.getUser();

    if (
        error ||
        latestError ||
        latest?.user?.id !== owner ||
        ticket !== sessionGeneration
    ) {
        return unknown();
    }

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        return unknown();
    }

    if (
        !["restricted", "youth", "adult"]
            .includes(data.age_group) ||
        data.profile_complete !== true ||
        data.assurance !== "self_reported"
    ) {
        return unknown();
    }

    return Object.freeze({
        age_group: data.age_group,
        profile_complete: true,
        assurance: "self_reported"
    });
}
