import { supabase } from "../supabase.js";

// VT_TEAM_ACTIVITY_CENTER_V2

const page = location.pathname.split("/").pop();
const slug = new URLSearchParams(location.search).get("slug");

const supported =
    page === "teams.html" ||
    page === "passport.html" ||
    (page === "mission-detail.html" &&
        slug === "lead-together");

function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = String(text);
    if (className) node.className = className;
    return node;
}

function button(text, action, disabled = false) {
    const node = el("button", text, "vt-button");
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", action);
    return node;
}

async function rpc(name, args = {}) {
    const { data, error } =
        await supabase.rpc(name, args);

    if (error) throw error;
    return data;
}

function mount() {
    if (!supported) return;

    if (document.getElementById(
        "vt-team-activity-center"
    )) return;

    const root = el("section", "", "vt-card");
    root.id = "vt-team-activity-center";
    root.style.cssText =
        "max-width:1100px;margin:24px auto;padding:24px";

    const content = el("div");
    const status = el("p");

    status.setAttribute("role", "status");
    content.setAttribute("aria-live", "polite");

    let generation = 0;
    let owner = null;
    let busy = false;

    const refresh = button(
        "Load team activities",
        load
    );

    async function write(name, args) {
        if (busy || !owner) return;

        busy = true;
        const ticket = generation;
        const actor = owner;

        content.querySelectorAll(
            "button,select"
        ).forEach(node => {
            node.disabled = true;
        });

        try {
            const auth =
                await supabase.auth.getUser();

            if (
                auth.error ||
                auth.data?.user?.id !== actor ||
                ticket !== generation
            ) {
                throw new Error("SESSION_CHANGED");
            }

            const result = await rpc(name, args);

            if (result?.success !== true) {
                throw new Error("ACTION_UNCONFIRMED");
            }

            if (ticket === generation) {
                await load();
            }

        } catch (error) {
            if (ticket === generation) {
                status.textContent =
                    "Action could not be confirmed. Reload activities.";
            }

            console.error(
                "VT_TEAM_ACTIVITY_ACTION_ERROR",
                error
            );
        } finally {
            busy = false;
        }
    }

    async function load() {
        const ticket = ++generation;

        refresh.disabled = true;
        content.replaceChildren();
        status.textContent = "Loading...";

        try {
            const auth =
                await supabase.auth.getUser();

            if (
                auth.error ||
                !auth.data?.user
            ) {
                throw new Error("LOGIN_REQUIRED");
            }

            const actor = auth.data.user.id;
            owner = actor;

            const state = await rpc(
                "vt_team_activity_center"
            );

            const confirmed =
                await supabase.auth.getUser();

            if (ticket !== generation) return;

            if (
                confirmed.error ||
                confirmed.data?.user?.id !== actor ||
                state?.success !== true
            ) {
                throw new Error("INVALID_STATE");
            }

            content.replaceChildren();
            status.textContent = "";

            const badges = Array.isArray(state.badges)
                ? state.badges : [];

            const earned = badges.some(
                b => b.badge_code === "team-changemaker"
            );

            if (page === "mission-detail.html") {

                // VT_LEAD_TOGETHER_STATUS_V1

                const missionStatus =
                    await rpc("vt_my_lead_together");

                const sessionCheck =
                    await supabase.auth.getUser();

                if (ticket !== generation) return;

                if (
                    sessionCheck.error ||
                    sessionCheck.data?.user?.id !== actor ||
                    missionStatus?.success !== true
                ) {
                    throw new Error("INVALID_MISSION_STATUS");
                }

                // VT_LEAD_TOGETHER_EXPERIENCE_V1
// Presentation only. No changes to mission completion.

const missionComplete = missionStatus.completed === true;

const missionPanel = el(
    "article",
    "",
    "vt-card vt-lead-mission"
);

missionPanel.dataset.missionState =
    missionComplete ? "completed" : "pending";

const missionEyebrow = el(
    "p",
    "Collective Impact Mission",
    "vt-lead-mission-eyebrow"
);

const missionHeading = el(
    "h3",
    "Lead Together",
    "vt-lead-mission-title"
);

const missionIndicator = el(
    "span",
    missionComplete
        ? "Mission completed"
        : "Verification pending",
    "vt-lead-mission-status"
);

const missionMessage = el(
    "p",
    missionStatus.completed
        ? "Mission completed - verified team contribution."
        : "Mission pending verified team participation.",
    "vt-lead-mission-message"
);

const requirements = el(
    "section",
    "",
    "vt-lead-mission-requirements"
);

const requirementsHeading = el(
    "h4",
    "Mission requirements"
);

const requirementsNote = el(
    "p",
    "These requirements are informational, not a live progress tracker."
);

const requirementList = el("ol");

const requirementItems = [
    [
        "Team membership",
        "Appropriate team configuration."
    ],
    [
        "Activity eligibility",
        "Applicable age, supervision and safety requirements."
    ],
    [
        "Participation verification",
        "Independent confirmation of actual contribution."
    ],
    [
        "Achievement",
        "Team Changemaker Badge after verified participation."
    ]
];

for (const [label, description] of requirementItems) {

    const item = el("li");

    item.append(
        el("strong", label),
        el("p", description)
    );

    requirementList.append(item);
}

requirements.append(
    requirementsHeading,
    requirementsNote,
    requirementList
);

const rewardPanel = el(
    "section",
    "",
    "vt-lead-mission-reward"
);

rewardPanel.append(
    el("h4", "Mission reward"),
    el("strong", "Team Changemaker"),
    el(
        "p",
        "Reward: Team Changemaker Badge. No competitive team XP."
    )
);

const safetyPanel = el(
    "aside",
    "",
    "vt-lead-mission-safety"
);

safetyPanel.append(
    el("h4", "Safety comes first"),
    el(
        "p",
        "Team agreement alone does not confirm participation or complete this mission."
    ),
    el(
        "p",
        "Applicable eligibility, supervision and organizer verification requirements remain in effect."
    )
);

missionPanel.append(
    missionEyebrow,
    missionHeading,
    missionIndicator,
    missionMessage,
    requirements,
    rewardPanel,
    safetyPanel
);

content.append(missionPanel);
                content.append(
                    el(
                        "h3",
                        earned
                            ? "Lead Together - Verified"
                            : "Lead Together - Not yet verified"
                    ),
                    el(
                        "p",
                        "Completion requires verified team participation."
                    )
                );
            }

            // Badge history is independent of current
            // team membership.

            const badgePanel = el(
                "article", "", "vt-card"
            );

            badgePanel.append(
                el("h3", "Team Achievements"),
                el(
                    "p",
                    earned
                        ? "Team Changemaker earned"
                        : "Team Changemaker locked"
                )
            );

            for (const badge of badges) {
                if (
                    badge.badge_code !==
                    "team-changemaker"
                ) continue;

                badgePanel.append(
                    el(
                        "p",
                        "Verified contribution: " +
                        new Date(
                            badge.awarded_at
                        ).toLocaleDateString()
                    )
                );
            }

                // VT_PASSPORT_ACHIEVEMENT_V1
    // Presentation only. The existing RPC-derived
    // earned value remains the source of badge state.

    if (page === "passport.html") {

        badgePanel.classList.add(
            "vt-passport-achievement"
        );

        badgePanel.dataset.achievementState =
            earned ? "earned" : "locked";

        const visual = el(
            "div",
            "",
            "vt-passport-achievement-visual"
        );

        visual.setAttribute("aria-hidden", "true");

        const emblem = el(
            "span",
            "TC",
            "vt-passport-achievement-emblem"
        );

        visual.append(emblem);

        const title = el(
            "h4",
            "Team Changemaker",
            "vt-passport-achievement-title"
        );

        const category = el(
            "p",
            "Collective Impact Achievement",
            "vt-passport-achievement-category"
        );

        const indicator = el(
            "span",
            earned ? "Verified" : "Locked",
            "vt-passport-achievement-status"
        );

        const description = el(
            "p",
            earned
                ? "Your verified team contribution has earned this achievement."
                : "This achievement unlocks after your team participation has been independently verified.",
            "vt-passport-achievement-description"
        );

        const presentation = el(
            "div",
            "",
            "vt-passport-achievement-presentation"
        );

        presentation.append(
            visual,
            title,
            category,
            indicator,
            description
        );

        const heading = badgePanel.querySelector("h3");

        if (heading) {
            heading.after(presentation);
        } else {
            badgePanel.prepend(presentation);
        }

        badgePanel.append(
            el(
                "p",
                "Achievements reflect verified contributions, not competitive rankings.",
                "vt-passport-achievement-note"
            )
        );
    }

    content.append(badgePanel);

            if (page === "passport.html") return;

            if (!state.has_team) {
                content.append(
                    el("p", "Join a team first.")
                );
                return;
            }

            content.append(
                el(
                    "h3",
                    `Team members: ${state.member_count}/4`
                )
            );

            // Activity selection.

            const proposal = el(
                "article", "", "vt-card"
            );

            proposal.append(
                el("h3", "Volunteer Activities"),
                el(
                    "p",
                    "Explore activities matching your eligibility. Team participation requires independent safety and organizer confirmation."
                )
            );

            const select = el("select");

            select.setAttribute(
                "aria-label",
                "Select volunteer activity"
            );

            select.style.cssText =
                "width:100%;padding:10px;margin:12px 0";

            const placeholder = el(
                "option",
                "Select an eligible opportunity"
            );

            placeholder.value = "";
            select.append(placeholder);

            const eligible =
                state.eligibility?.eligible === true;

            const options = eligible
                ? await rpc("vt_team_activity_options")
                : [];

            if (ticket !== generation) return;

            for (const option of options || []) {
                const entry = el(
                    "option",
                    `${option.title} - ${option.organization_name || "Organizer"}`
                );

                entry.value = option.id;
                select.append(entry);
            }

            const propose = button(
                "Propose to my team",
                () => {
                    if (!select.value) return;

                    write(
                        "vt_propose_team_activity",
                        {
                            p_opportunity_id: select.value
                        }
                    );
                },
                state.live_proposals !== true ||
                state.member_count !== 4 ||
                !eligible
            );

            proposal.append(select, propose);

            if (!eligible) {
                proposal.append(
                    el(
                        "p",
                        "Verified eligibility is required."
                    )
                );
            }

            if (state.live_proposals !== true) {
                proposal.append(
                    el(
                        "p",
                        "Activity proposals are currently unavailable."
                    )
                );
            }

            content.append(proposal);

            // Agreement cards.

            for (const item of state.activities || []) {
                const card = el(
                    "article", "", "vt-card"
                );

                const count = Math.max(
                    0,
                    Math.min(4, Number(
                        item.agreed_count || 0
                    ))
                );

                const progress = el("progress");
                progress.max = 4;
                progress.value = count;
                progress.style.width = "100%";

                card.append(
                    el("h3", item.title),
                    el("p", `Status: ${item.status}`),
                    el("p", `Member agreements: ${count}/4`),
                    progress,
                    el(
                        "p",
                        `Your decision: ${item.my_decision || "pending"}`
                    )
                );

                const canAgree =
                    state.live_agreements === true &&
                    item.status === "agreement_open" &&
                    item.configuration_current === true &&
                    eligible;

                for (const [decision, label] of [
                    ["agreed", "Agree"],
                    ["declined", "Decline"],
                    ["withdrawn", "Withdraw"]
                ]) {
                    card.append(
                        button(
                            label,
                            () => write(
                                "vt_agree_team_activity",
                                {
                                    p_proposal_id: item.id,
                                    p_decision: decision
                                }
                            ),
                            !canAgree
                        )
                    );
                }

                if (item.can_cancel === true) {
                    card.append(
                        button(
                            "Cancel proposal",
                            () => {
                                if (!window.confirm(
                                    "Cancel this proposal?"
                                )) return;

                                write(
                                    "vt_cancel_team_activity",
                                    {
                                        p_proposal_id: item.id
                                    }
                                );
                            },
                            state.cancellation_available !== true
                        )
                    );
                }

                if (count === 4) {
                    card.append(
                        el(
                            "p",
                            "Interest agreement complete. Participation is not confirmed."
                        )
                    );
                }

                content.append(card);
            }

            if (!state.activities?.length) {
                content.append(
                    el("p", "No team proposals yet.")
                );
            }

        } catch (error) {
            if (ticket === generation) {
                content.replaceChildren();
                status.textContent =
                    "Team activities could not be loaded.";
            }

            console.error(
                "VT_TEAM_CENTER_ERROR",
                error
            );

        } finally {
            if (ticket === generation) {
                refresh.disabled = false;
            }
        }
    }

    supabase.auth.onAuthStateChange((event) => {
        if (
            event === "SIGNED_OUT" ||
            event === "SIGNED_IN"
        ) {
            generation++;
            owner = null;
            content.replaceChildren();
            status.textContent =
                "Load activities to refresh your session.";
            refresh.disabled = false;
        }
    });

    root.append(
        el("h2", "Team Volunteering"),
        refresh,
        status,
        content
    );

    const footer = document.querySelector("footer");

    if (footer) footer.before(root);
    else document.body.append(root);
}

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded", mount, { once: true }
    );
} else {
    mount();
}