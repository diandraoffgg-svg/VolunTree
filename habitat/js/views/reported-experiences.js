import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export function reportedExperiences() {

    const panel = document.createElement("section");

    panel.className = "card";

    panel.style.cssText =
        "padding:24px;margin:20px 0;";

    function element(tag, text = "") {
        const item = document.createElement(tag);
        item.textContent = text;
        return item;
    }

    function button(text, className) {
        const item = element("button", text);
        item.type = "button";
        item.className = className;
        return item;
    }

    const heading = element(
        "h2",
        "Reported Experiences"
    );

    const description = element(
        "p",
        "Review community reports and remove harmful published experiences."
    );

    const summary = element("p");

    const filter = document.createElement("select");

    filter.setAttribute(
        "aria-label",
        "Report status"
    );

    filter.style.cssText =
        "padding:10px;margin-right:12px;";

    filter.append(
        new Option("Pending reports", "pending"),
        new Option("Resolved reports", "resolved"),
        new Option("Dismissed reports", "dismissed")
    );

    const refresh = button(
        "Load reports",
        "btn btn-outline"
    );

    const status = element("p");

    status.setAttribute("role", "status");

    const list = document.createElement("div");

    list.style.cssText =
        "display:grid;gap:16px;margin-top:20px;";

    const previous = button(
        "Previous",
        "btn btn-outline"
    );

    const next = button(
        "Next",
        "btn btn-outline"
    );

    const pagination = document.createElement("div");

    pagination.style.cssText =
        "display:flex;gap:12px;margin-top:16px;";

    pagination.append(previous, next);
    pagination.hidden = true;

    panel.append(
        heading,
        description,
        summary,
        filter,
        refresh,
        status,
        list,
        pagination
    );

    let busy = false;
    let offset = 0;
    let hasMore = false;

    const pageSize = 20;

    function lock(value) {

        busy = value;

        refresh.disabled = value;
        filter.disabled = value;

        previous.disabled =
            value || offset === 0;

        next.disabled =
            value || !hasMore;

        list.querySelectorAll(
            "button, textarea"
        ).forEach(control => {
            control.disabled = value;
        });
    }

    function createReport(report) {

        const card = document.createElement("article");

        card.style.cssText = `
            padding:20px;
            border:1px solid rgba(120,120,120,.35);
            border-radius:16px;
            display:grid;
            gap:12px;
        `;

        const title = element(
            "h3",
            report.post_title || "Untitled experience"
        );

        const reason = element(
            "strong",
            "Report reason: " + report.reason
        );

        const state = element(
            "p",
            "Report: " + report.status +
            " | Post: " + report.post_status
        );

        const reportDetails = element(
            "p",
            report.details || "No additional details."
        );

        const storyHeading = element(
            "strong",
            "Reported story"
        );

        const story = element(
            "p",
            report.post_content || ""
        );

        story.style.cssText =
            "white-space:pre-wrap;overflow-wrap:anywhere;";

        card.append(
            title,
            state,
            reason,
            reportDetails,
            storyHeading,
            story
        );

        if (report.status !== "pending") {

            card.append(
                element(
                    "p",
                    report.review_notes ||
                    "Report already reviewed."
                )
            );

            return card;
        }

        const notes = document.createElement("textarea");

        notes.rows = 3;
        notes.maxLength = 500;

        notes.placeholder =
            "Explain your moderation decision...";

        notes.setAttribute(
            "aria-label",
            "Moderation notes"
        );

        notes.style.cssText = `
            width:100%;
            box-sizing:border-box;
            padding:12px;
            border:1px solid currentColor;
            border-radius:12px;
            color:inherit;
            background:transparent;
            font:inherit;
        `;

        const dismiss = button(
            "Dismiss report",
            "btn btn-outline"
        );

        const remove = button(
            "Remove experience",
            "btn btn-danger"
        );

        const message = element("p");

        message.setAttribute("role", "status");

        async function review(action) {

            if (busy || !card.isConnected) return;

            const text = notes.value.trim();

            if (
                text.length < 10 ||
                text.length > 500
            ) {
                message.textContent =
                    "Enter a reason between 10 and 500 characters.";

                notes.focus();
                return;
            }

            const confirmed = window.confirm(
                action === "remove"
                    ? "Remove the reported experience?"
                    : "Dismiss this report?"
            );

            if (!confirmed) return;

            lock(true);

            message.textContent =
                "Processing moderation decision...";

            let success = false;

            try {

                await requireAdmin();

                const { data, error } =
                    await supabase.rpc(
                        "vt_admin_review_experience_report",
                        {
                            p_report_id: report.id,
                            p_action: action,
                            p_notes: text
                        }
                    );

                if (error) throw error;

                const expectedStatus =
                    action === "remove"
                        ? "resolved"
                        : "dismissed";

                if (
                    data?.success !== true ||
                    data?.status !== expectedStatus ||
                    data?.removed_from_feed !==
                        (action === "remove")
                ) {
                    throw new Error("INVALID_RESPONSE");
                }

                success = true;

            } catch (error) {

                const code = String(
                    error?.message ?? ""
                );

                if (code.includes("ADMIN_REQUIRED")) {

                    message.textContent =
                        "Administrator access is required.";

                } else if (
                    code.includes("CONFLICT_OF_INTEREST")
                ) {

                    message.textContent =
                        "A different administrator must review this report.";

                } else if (
                    code.includes("REPORT_ALREADY_REVIEWED")
                ) {

                    message.textContent =
                        "This report has already been reviewed. Refresh the queue.";

                } else if (
                    code.includes("POST_NOT_PUBLISHED")
                ) {

                    message.textContent =
                        "The story is no longer published.";

                } else {

                    message.textContent =
                        "Review failed. Check the request response.";

                }

            } finally {

                lock(false);

            }

            if (success && panel.isConnected) {

                offset = 0;
                await load("Report reviewed successfully.");

            }

        }

        dismiss.addEventListener(
            "click",
            () => review("dismiss")
        );

        remove.addEventListener(
            "click",
            () => review("remove")
        );

        card.append(
            notes,
            message,
            dismiss,
            remove
        );

        return card;
    }

    async function load(successMessage = "") {

        if (busy || !panel.isConnected) return;

        lock(true);

        list.replaceChildren();
        pagination.hidden = true;

        status.textContent =
            "Loading reports...";

        try {

            await requireAdmin();

            const { data, error } =
                await supabase.rpc(
                    "vt_admin_experience_reports",
                    {
                        p_limit: pageSize,
                        p_offset: offset,
                        p_status: filter.value
                    }
                );

            if (error) throw error;

            if (
                !data ||
                !Array.isArray(data.items) ||
                typeof data.has_more !== "boolean" ||
                !data.summary
            ) {
                throw new Error("INVALID_RESPONSE");
            }

            if (!panel.isConnected) return;

            hasMore = data.has_more;

            summary.textContent =
                "Pending: " + data.summary.pending +
                " | Resolved: " + data.summary.resolved +
                " | Dismissed: " + data.summary.dismissed;

            status.textContent =
                successMessage || "Reports loaded.";

            if (!data.items.length) {

                list.append(
                    element(
                        "p",
                        "No reports in this queue."
                    )
                );

            } else {

                data.items.forEach(report => {
                    list.append(createReport(report));
                });

            }

            pagination.hidden = !(
                offset > 0 || hasMore
            );

        } catch {

            hasMore = false;

            summary.textContent = "";

            status.textContent =
                "Unable to load reports.";

        } finally {

            lock(false);

        }
    }

    refresh.addEventListener("click", () => {
        offset = 0;
        load();
    });

    filter.addEventListener("change", () => {
        offset = 0;
        load();
    });

    previous.addEventListener("click", () => {
        if (busy || offset === 0) return;
        offset -= pageSize;
        load();
    });

    next.addEventListener("click", () => {
        if (busy || !hasMore) return;
        offset += pageSize;
        load();
    });

    return panel;

}
