// VT_NATIVE_TEAM_VERIFICATION_V1

import { supabase } from "../../../js/supabase.js";

import {
    requireExplorerAdmin
} from "../services/explorer.js";

export function createTeamVerificationPanel(ui, current) {

    const { el, button } = ui;

    const root = el(
        "section",
        "",
        "vt-panel vt-team-verification"
    );

    root.id = "vt-team-verification-center";
    root.dataset.status = "idle";

    const heading = el("h3", "Team Verification");

    const description = el(
        "p",
        "Review supervised volunteering and verified team contributions."
    );

    const mode = el(
        "p",
        "Read-only review. Verification and badge awards remain locked.",
        "vt-team-review-notice"
    );

    const summary = el(
        "div",
        "",
        "vt-team-review-summary"
    );

    const recordCount = el(
        "strong",
        "Not loaded"
    );

    summary.append(
        el("span", "Activity records"),
        recordCount
    );

    const status = el(
        "p",
        "Load activities to review available records.",
        "vt-team-review-status"
    );

    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const host = el(
        "section",
        "",
        "vt-team-review-records"
    );

    host.setAttribute(
        "aria-label",
        "Team activity records"
    );

    let requestVersion = 0;

    const refresh = button(
        "Load activities",
        load
    );

    refresh.classList.add(
        "vt-team-review-refresh"
    );

    function renderRecord(item) {

        const card = el(
            "article",
            "",
            "vt-team-review-record"
        );

        const title = el(
            "h4",
            item.title || "Team activity"
        );

        const organization = el(
            "p",
            item.organization_name || ""
        );

        const activityStatus = el(
            "p",
            `Status: ${item.status ?? "Unknown"}`
        );

        const agreements = el(
            "p",
            `Agreements: ${item.agreed_count ?? "Unknown"}/4`
        );

        card.append(
            title,
            organization,
            activityStatus,
            agreements
        );

        const count = item.agreed_count;

        if (
            Number.isInteger(count) &&
            count >= 0 &&
            count <= 4
        ) {

            const progress = el("progress");

            progress.max = 4;
            progress.value = count;

            progress.setAttribute(
                "aria-label",
                "Recorded team agreements"
            );

            card.append(progress);
        }

        card.append(
            el(
                "p",
                item.configuration_current === true
                    ? "Configuration current"
                    : item.configuration_current === false
                        ? "Configuration changed"
                        : "Configuration status unavailable"
            ),
            el(
                "p",
                item.participation_verified === true
                    ? "Participation verified"
                    : item.participation_verified === false
                        ? "Participation not verified"
                        : "Participation status unavailable"
            )
        );

        const checklist = el(
            "fieldset",
            "",
            "vt-team-review-checklist"
        );

        checklist.disabled = true;

        checklist.append(
            el("legend", "Verification requirements"),
            el(
                "p",
                "Requirements only. Unchecked boxes do not indicate a failed review."
            )
        );

        const requirements = [
            "Organizer independently confirmed",
            "Appropriate supervision confirmed",
            "All member eligibility revalidated",
            "Guardian requirements satisfied where applicable",
            "Actual participation independently verified"
        ];

        for (const requirement of requirements) {

            const label = el("label");
            const input = el("input");

            input.type = "checkbox";
            input.disabled = true;

            label.append(
                input,
                el("span", requirement)
            );

            checklist.append(label);
        }

        const verify = el(
            "button",
            "Verify contribution"
        );

        verify.type = "button";
        verify.disabled = true;

        card.append(
            checklist,
            el(
                "p",
                "Read-only review. Badge awards remain locked."
            ),
            verify
        );

        return card;
    }

    async function load() {

        if (!current() || !root.isConnected) {
            return;
        }

        const ticket = ++requestVersion;

        const valid = () => (
            ticket === requestVersion &&
            root.isConnected &&
            current()
        );

        refresh.disabled = true;
        root.dataset.status = "loading";
        root.setAttribute("aria-busy", "true");

        recordCount.textContent = "Loading";
        status.textContent = "Loading activities...";

        host.replaceChildren();

        try {

            const initial =
                await requireExplorerAdmin();

            if (!valid()) return;

            const { data, error } =
                await supabase.rpc(
                    "vt_team_activity_review_center"
                );

            if (!valid()) return;

            if (error) {
                throw new Error("REVIEW_RPC_FAILED");
            }

            const confirmed =
                await requireExplorerAdmin();

            if (!valid()) return;

            if (
                initial.userId !== confirmed.userId ||
                initial.generation !== confirmed.generation
            ) {
                throw new Error("SESSION_CHANGED");
            }

            if (!Array.isArray(data)) {
                throw new Error("INVALID_REVIEW_RESPONSE");
            }

            const output =
                document.createDocumentFragment();

            for (const item of data) {
                output.append(renderRecord(item));
            }

            if (data.length === 0) {

                const empty = el(
                    "div",
                    "",
                    "vt-team-review-empty"
                );

                empty.append(
                    el(
                        "strong",
                        "No activity records yet."
                    ),
                    el(
                        "p",
                        "Team activity records will appear here when available."
                    )
                );

                output.append(empty);
            }

            if (!valid()) return;

            host.replaceChildren(output);

            recordCount.textContent =
                String(data.length);

            status.textContent =
                `${data.length} activity records`;

            root.dataset.status = "ready";

        } catch {

            if (!valid()) return;

            host.replaceChildren();

            recordCount.textContent =
                "Unavailable";

            status.textContent =
                "Activity records unavailable. Confirm administrator access and retry.";

            root.dataset.status = "error";

            console.warn(
                "VT_NATIVE_TEAM_VERIFICATION_LOAD_FAILED"
            );

        } finally {

            if (valid()) {

                refresh.disabled = false;

                root.setAttribute(
                    "aria-busy",
                    "false"
                );
            }
        }
    }

    root.append(
        heading,
        description,
        mode,
        summary,
        refresh,
        status,
        host
    );

    return root;
}