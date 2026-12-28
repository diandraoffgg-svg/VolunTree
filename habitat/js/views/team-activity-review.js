import { supabase } from "../../../js/supabase.js";

const host = document.getElementById("activities");
const status = document.getElementById("status");
const refresh = document.getElementById("refresh");

let version = 0;

function el(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = String(text);
    return node;
}

async function load() {
    const ticket = ++version;

    refresh.disabled = true;
    host.replaceChildren();
    status.textContent = "Loading...";

    try {
        const auth = await supabase.auth.getUser();

        if (auth.error || !auth.data?.user) {
            throw new Error("LOGIN_REQUIRED");
        }

        const actor = auth.data.user.id;

        const { data, error } = await supabase.rpc(
            "vt_team_activity_review_center"
        );

        const confirmed = await supabase.auth.getUser();

        if (ticket !== version) return;

        if (
            error ||
            confirmed.error ||
            confirmed.data?.user?.id !== actor ||
            !Array.isArray(data)
        ) {
            throw new Error("ADMIN_ACCESS_REQUIRED");
        }

        status.textContent =
            `${data.length} activity records`;

        for (const item of data) {
            const card = el("article");

            card.append(
                el("h2", item.title),
                el("p", item.organization_name || ""),
                el("p", `Status: ${item.status}`),
                el(
                    "p",
                    `Agreements: ${item.agreed_count}/4`
                )
            );

            const progress = el("progress");
            progress.max = 4;
            progress.value = item.agreed_count;

            card.append(progress);

            card.append(
                el(
                    "p",
                    item.configuration_current
                        ? "Configuration current"
                        : "Configuration changed"
                ),
                el(
                    "p",
                    item.participation_verified
                        ? "Participation verified"
                        : "Participation not verified"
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
                label.style.display = "block";

                const input = el("input");
                input.type = "checkbox";
                input.disabled = true;

                label.append(
                    input,
                    el("span", requirement)
                );

                card.append(label);
            }

            const verify = el(
                "button",
                "Verify contribution"
            );

            verify.type = "button";
            verify.disabled = true;

            card.append(
                el(
                    "p",
                    "Read-only review. Badge awards remain locked."
                ),
                verify
            );

            host.append(card);
        }

        if (!data.length) {
            host.append(el("p", "No activity records yet."));
        }

    } catch (error) {
        if (ticket === version) {
            host.replaceChildren();
            status.textContent =
                "Activity records unavailable. Admin access required.";
        }

        console.error(
            "VT_TEAM_ADMIN_ERROR",
            error
        );

    } finally {
        if (ticket === version) {
            refresh.disabled = false;
        }
    }
}

supabase.auth.onAuthStateChange((event) => {
    if (
        event === "SIGNED_OUT" ||
        event === "SIGNED_IN"
    ) {
        version++;
        host.replaceChildren();
        status.textContent = "Reload activities.";
        refresh.disabled = false;
    }
});

refresh.addEventListener("click", load);