/* ==========================================
   VOLUNTREE SAFETY POLICY
   Frontend presentation only
   ========================================== */

const VALID_CIRCLES = new Set([
    "youth",
    "adult"
]);

export function getSafetyPolicy({

    authenticated = false,

    membershipStatus = null,

    ageProfileComplete = false,

    membershipVerified = false,

    membershipExpired = true,

    membershipSuspended = true,

    discussionsEnabled = false,

    teamEligibility = null

} = {}) {

    const validCircle =
        VALID_CIRCLES.has(membershipStatus);

    const verifiedMembership =

        authenticated === true &&

        ageProfileComplete === true &&

        membershipVerified === true &&

        membershipExpired === false &&

        membershipSuspended === false &&

        validCircle;

    const circle = verifiedMembership

        ? membershipStatus

        : null;

    const discussionAvailable =

        verifiedMembership &&

        discussionsEnabled === true;

    // Do not authorize team actions here.
    // Existing team services and backend rules
    // remain responsible for actual permissions.

    const teamEligibilityConfirmed =

        authenticated === true &&

        teamEligibility?.eligible === true;

    return Object.freeze({

        authenticated:
            authenticated === true,

        verified_membership:
            verifiedMembership,

        circle,

        can_preview_youth_circle:
            circle === "youth",

        can_preview_adult_circle:
            circle === "adult",

        can_show_discussion_controls:
            discussionAvailable,

        requires_membership_review:

            authenticated === true &&
            !verifiedMembership,

        cross_circle_interaction_granted:
            false,

        automatic_team_permission_granted:
            false,

        team_eligibility_confirmed:
            teamEligibilityConfirmed,

        team_enforcement_enabled:

            teamEligibility?.enforcement_enabled
                === true,

        eligible_after_team_activation:

            verifiedMembership &&
            teamEligibilityConfirmed &&

            (
                teamEligibility
                    ?.can_join_after_activation === true ||

                teamEligibility
                    ?.can_create_after_activation === true
            ),

        mission_progress_overrides_safety:
            false,

        server_authorization_required:
            true

    });

}

export function getCommunityAudiencePolicy({

    viewerPolicy = null,

    audienceBand = null

} = {}) {

    if (
        !viewerPolicy ||
        viewerPolicy.authenticated !== true ||
        viewerPolicy.verified_membership !== true
    ) {

        return {
            show_interaction_controls: false,
            reason: "VERIFICATION_REQUIRED"
        };

    }

    if (
        !VALID_CIRCLES.has(audienceBand)
    ) {

        return {
            show_interaction_controls: false,
            reason: "AUDIENCE_NOT_CONFIRMED"
        };

    }

    if (
        viewerPolicy.circle !== audienceBand
    ) {

        return {
            show_interaction_controls: false,
            reason: "AUDIENCE_MISMATCH"
        };

    }

    if (
        viewerPolicy
            .can_show_discussion_controls !== true
    ) {

        return {
            show_interaction_controls: false,
            reason: "DISCUSSIONS_UNAVAILABLE"
        };

    }

    return {

        show_interaction_controls: true,

        reason: "SERVER_VALIDATION_REQUIRED"

    };

}