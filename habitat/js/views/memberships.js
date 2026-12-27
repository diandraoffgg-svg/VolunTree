import {
    getAccessRequests,
    getMembershipDirectory,
    getMembershipHistory,
    getRecoveryCandidates,
    createRecoverySimulation
} from "../services/memberships.js";

export function createMembershipView(ui) {

    const {
        el, button, table, panel,
        metrics, notice, dateLabel
    } = ui;

    const root = el("section");
    root.id = "vt-membership-view";

    const navigation = el("div", "", "vt-toolbar");
    const content = el("section");

    const simulation = createRecoverySimulation();

    let page = "directory";
    let version = 0;

    let search = "";
    let filter = "";
    let offset = 0;
    let historyOffset = 0;
    let requestOffset = 0;
    let requestFilter = null;

    const tabs = [
        ["directory", "Directory"],
        ["requests", "Access Requests"],
        ["recovery", "Recovery candidates"],
        ["history", "Audit history"],
        ["simulation", "Simulation"]
    ];

    for (const [id, title] of tabs) {

        const control = button(title, () => load(id));

        control.dataset.membershipPage = id;

        navigation.append(control);
    }

    root.append(navigation, content);

    function pagination(data, current, change) {

        const bar = el("div", "", "vt-toolbar");

        const previous = button(
            "Previous",
            () => change(Math.max(0, current - 20))
        );

        const next = button(
            "Next",
            () => change(current + 20)
        );

        previous.disabled = current === 0;
        next.disabled = data.has_more !== true;

        bar.append(
            previous,
            el("span", `${data.total ?? 0} records`),
            next
        );

        return bar;
    }

    function buildSimulation() {

        const state = simulation.getState();

        const box = panel("Synthetic recovery simulation", [

            notice(
                "Fictional account only. No actual membership changes."
            ),

            metrics([
                ["Membership", state.status],
                ["Verification", "Expired"],
                ["Community access", "Blocked"],
                ["Database writes", 0]
            ])
        ]);

        if (state.status === "suspended") {

            const reason = el("textarea");
            reason.maxLength = 480;
            reason.placeholder = "Fictional administrative reason";

            reason.setAttribute(
                "aria-label", "Simulation reason"
            );

            const reviewed = el("input");
            reviewed.type = "checkbox";

            const label = el("label");

            label.append(
                reviewed,
                document.createTextNode(
                    " Suspension review completed (simulation)"
                )
            );

            const feedback = el("p");

            const confirm = button("Simulate recovery", () => {

                try {

                    simulation.recover(
                        reason.value,
                        reviewed.checked
                    );

                    load("simulation");

                } catch (error) {

                    feedback.textContent = error.message;
                }

            });

            function update() {

                const length = reason.value.trim().length;

                confirm.disabled = !(
                    reviewed.checked &&
                    length >= 10 &&
                    length <= 480
                );

                feedback.textContent =
                    `${length}/480 characters`;
            }

            reason.addEventListener("input", update);
            reviewed.addEventListener("change", update);

            update();

            box.append(reason, label, feedback, confirm);

        } else {

            box.append(
                notice(
                    "Suspension removed in simulation. " +
                    "Membership remains expired. " +
                    "Independent reverification required."
                )
            );
        }

        box.append(
            button("Reset simulation", () => {
                simulation.reset();
                load("simulation");
            })
        );

        box.append(
            table(
                ["Action", "Previous", "Current", "Access restored"],
                state.history.map(item => [
                    item.action,
                    item.previous_status,
                    item.new_status,
                    item.access_restored
                ])
            )
        );

        return [box];
    }

    async function load(nextPage = page) {

        page = nextPage;

        const ticket = ++version;

        content.dataset.status = "loading";

        content.replaceChildren(
            notice("Loading membership module...")
        );

        navigation.querySelectorAll("button")
            .forEach(node => {

                const active =
                    node.dataset.membershipPage === page;

                node.classList.toggle("active", active);

                node.setAttribute(
                    "aria-pressed", String(active)
                );
            });

        try {

            let output = [];

            if (page === "directory") {

                const data = await getMembershipDirectory({
                    p_search: search || undefined,
                    p_status: filter || undefined,
                    p_offset: offset
                });

                const controls = el("div", "", "vt-toolbar");

                const input = el("input");
                input.type = "search";
                input.value = search;
                input.placeholder = "Search member";

                input.setAttribute(
                    "aria-label", "Search membership"
                );

                const select = el("select");

                select.setAttribute(
                    "aria-label", "Membership status"
                );

                const options = [
                    ["", "All statuses"],
                    ["unverified", "Unverified"],
                    ["youth", "Youth"],
                    ["adult", "Adult"],
                    ["suspended", "Suspended"],
                    ["expired", "Expired"],
                    ["review_required", "Review required"],
                    ["incomplete_profile", "Incomplete profile"],
                    ["ready_for_review", "Ready for review"]
                ];

                for (const [value, label] of options) {

                    const option = el("option", label);
                    option.value = value;
                    select.append(option);
                }

                select.value = filter;

                function apply() {

                    search = input.value.trim();
                    filter = select.value;
                    offset = 0;

                    load("directory");
                }

                select.addEventListener("change", apply);

                input.addEventListener("keydown", event => {
                    if (event.key === "Enter") apply();
                });

                controls.append(
                    input,
                    select,
                    button("Search", apply)
                );

                output = [

                    controls,

                    metrics([
                        ["Accounts", data.total],
                        ["Unverified", data.summary?.unverified],
                        ["Ready for review",
                            data.summary?.ready_for_review],
                        ["Recovery required",
                            data.summary?.suspended_and_expired]
                    ]),

                    panel("Membership directory", [

                        table(
                            ["Member", "Status", "Age profile", "Expiry"],

                            data.items.map(item => [
                                item.display_name,
                                item.membership_status,
                                item.valid_age_profile
                                    ? "Available" : "Incomplete",
                                dateLabel(item.expires_at)
                            ])
                        ),

                        pagination(data, offset, value => {
                            offset = value;
                            load("directory");
                        })
                    ])
                ];

            } else if (page === "requests") {

                const data = await getAccessRequests({
                    p_offset: requestOffset,
                    p_status: requestFilter
                });

                const controls = el("div", "", "vt-toolbar");
                const select = el("select");

                select.setAttribute(
                    "aria-label", "Access request status"
                );

                const options = [
                    ["", "All statuses"],
                    ["pending", "Pending"],
                    ["under_review", "Under review"],
                    ["closed", "Closed"]
                ];

                for (const [value, label] of options) {
                    const option = el("option", label);
                    option.value = value;
                    select.append(option);
                }

                select.value = requestFilter ?? "";

                select.addEventListener("change", () => {
                    requestFilter = select.value || null;
                    requestOffset = 0;
                    load("requests");
                });

                controls.append(
                    select,
                    button("Refresh", () => load("requests"))
                );

                output = [

                    notice(
                        "Requests do not grant community access. " +
                        "Independent verification is required. " +
                        "Do not collect identity documents here."
                    ),

                    controls,

                    metrics([
                        ["Pending", data.summary.pending],
                        ["Under review", data.summary.under_review],
                        ["Closed", data.summary.closed]
                    ]),

                    panel("Community access requests", [

                        data.items.length
                            ? table(
                                ["Member", "Status", "Age profile", "Submitted"],
                                data.items.map(item => [
                                    item.display_name ?? "Unknown",
                                    item.status,
                                    item.age_profile_available
                                        ? "Available" : "Incomplete",
                                    dateLabel(item.created_at)
                                ])
                            )
                            : notice("No access requests found."),

                        pagination(data, requestOffset, value => {
                            requestOffset = value;
                            load("requests");
                        })
                    ])
                ];

            } else if (page === "recovery") {

                const data = await getRecoveryCandidates();

                output = [

                    notice(
                        "Live recovery is disabled. " +
                        "Recovery never renews verification automatically."
                    ),

                    metrics([
                        ["Scanned", data.scanned],
                        ["Candidates", data.total],
                        ["Complete scan", data.scan_complete]
                    ]),

                    panel("Recovery candidates", [

                        table(
                            ["Member", "Status", "Expiry"],

                            data.items.map(item => [
                                item.display_name,
                                item.membership_status,
                                dateLabel(item.expires_at)
                            ])
                        ),

                        button(
                            "Open simulation",
                            () => load("simulation")
                        )
                    ])
                ];

            } else if (page === "history") {

                const data = await getMembershipHistory({
                    p_offset: historyOffset
                });

                output = [

                    metrics([
                        ["Audit actions", data.total],
                        ["Verified", data.summary?.verified],
                        ["Renewed", data.summary?.renewed],
                        ["Restored", data.summary?.restored]
                    ]),

                    panel("Membership audit history", [

                        table(
                            ["Member", "Action", "Date"],

                            data.items.map(item => [
                                item.member_name,
                                item.action,
                                dateLabel(item.created_at)
                            ])
                        ),

                        pagination(
                            data, historyOffset, value => {
                                historyOffset = value;
                                load("history");
                            }
                        )
                    ])
                ];

            } else if (page === "simulation") {

                output = buildSimulation();
            }

            if (ticket !== version || !root.isConnected) {
                return;
            }

            content.replaceChildren(...output);
            content.dataset.status = "ready";

        } catch (error) {

            if (ticket !== version || !root.isConnected) {
                return;
            }

            content.replaceChildren(
                notice(`Membership error: ${error.message}`)
            );

            content.dataset.status = "error";
        }
    }

    return {
        element: root,
        start: () => load("directory")
    };
}
