import {
    getPendingReviews,
    reviewSubmission
} from "../services/moderation.js";

import {
    createElement,
    createButton,
    createIcon,
    showLoading,
    showError,
    refreshIcons
} from "../utils/dom.js";

import {
    formatDateTime
} from "../utils/formatters.js";

import {
    createRecordDetails
} from "../components/inspector.js";

export async function renderReview(container) {
    const header = createElement(
        "header",
        "page-header dashboard-header"
    );

    const heading = createElement("section");

    heading.append(
        createElement(
            "p",
            "breadcrumb",
            "Habitat / Review"
        ),

        createElement(
            "h1",
            "page-title",
            "Make every contribution count."
        ),

        createElement(
            "p",
            "page-description",
            "Review and moderate community contributions."
        )
    );

    const refreshButton = createButton(
        "Refresh",
        "btn btn-outline",
        "refresh-cw"
    );

    header.append(heading, refreshButton);

    const content = createElement(
        "section",
        "review-content"
    );

    const notification = createElement(
        "p",
        "status-message status-success"
    );

    notification.hidden = true;
    notification.setAttribute("role", "status");

    container.replaceChildren(
        header,
        notification,
        content
    );

    const state = {
        volunteers: [],
        experiences: [],
        type: "volunteers",
        selectedId: null,
        busy: false
    };

    let requestId = 0;

    function createQueueButton(
        type,
        label,
        icon
    ) {
        const button = createElement(
            "button",
            "card review-queue-button"
        );

        button.type = "button";
        button.disabled = state.busy;

        button.classList.toggle(
            "is-active",
            state.type === type
        );

        button.setAttribute(
            "aria-pressed",
            String(state.type === type)
        );

        button.append(
            createIcon(icon),

            createElement(
                "strong",
                "",
                state[type].length
            ),

            createElement(
                "span",
                "",
                label
            )
        );

        button.addEventListener("click", () => {
            state.type = type;
            state.selectedId = null;

            renderQueue();
        });

        return button;
    }

    function renderQueue() {
        const summary = createElement(
            "section",
            "review-summary"
        );

        summary.append(
            createQueueButton(
                "volunteers",
                "Volunteer submissions",
                "hand-heart"
            ),

            createQueueButton(
                "experiences",
                "Experience posts",
                "book-open"
            )
        );

        const records = state[state.type];

        const workspace = createElement(
            "section",
            "review-workspace"
        );

        const list = createElement(
            "section",
            "card review-list"
        );

        const preview = createElement(
            "section",
            "card review-preview"
        );

        list.append(
            createElement(
                "h2",
                "",
                "Pending queue"
            ),

            createElement(
                "p",
                "collection-count",
                `${records.length} loaded submissions`
            )
        );

        if (!records.length) {
            const empty = createElement(
                "section",
                "empty-state"
            );

            empty.append(
                createIcon("check-circle"),

                createElement(
                    "h2",
                    "",
                    "You're all caught up."
                ),

                createElement(
                    "p",
                    "",
                    "No pending submissions in this queue."
                )
            );

            content.replaceChildren(
                summary,
                empty
            );

            refreshIcons();

            return;
        }

        const selected =
            records.find(
                record =>
                    record.id === state.selectedId
            ) || records[0];

        state.selectedId = selected.id;

        records.forEach(record => {
            const button = createElement(
                "button",
                "review-list-item"
            );

            button.type = "button";
            button.disabled = state.busy;

            button.classList.toggle(
                "is-active",
                record.id === selected.id
            );

            button.setAttribute(
                "aria-pressed",
                String(record.id === selected.id)
            );

            button.append(
                createElement(
                    "strong",
                    "",
                    record.title
                ),

                createElement(
                    "small",
                    "",
                    formatDateTime(record.created_at)
                )
            );

            button.addEventListener("click", () => {
                state.selectedId = record.id;

                renderQueue();
            });

            list.append(button);
        });

        preview.append(
            createElement(
                "p",
                "dashboard-eyebrow",
                "COMMUNITY SUBMISSION"
            ),

            createElement(
                "h2",
                "",
                selected.title
            ),

            createElement(
                "p",
                "review-pending-label",
                "Pending review"
            ),

            createRecordDetails(selected)
        );

        const reasonLabel = createElement(
            "label",
            "editor-field"
        );

        const reason = document.createElement(
            "textarea"
        );

        reason.rows = 4;
        reason.className = "collection-input";
        reason.placeholder = "Write your review notes...";

        reasonLabel.append(
            createElement(
                "span",
                "",
                "Moderation reason (required for rejection)"
            ),

            reason
        );

        const errorMessage = createElement(
            "p",
            "status-message status-error"
        );

        errorMessage.hidden = true;
        errorMessage.setAttribute("role", "alert");

        const actions = createElement(
            "section",
            "review-actions"
        );

        const approve = createButton(
            "Approve",
            "btn btn-primary",
            "check-circle"
        );

        const reject = createButton(
            "Reject",
            "btn btn-danger",
            "x-circle"
        );

        async function submitReview(status) {
            if (state.busy) return;

            const notes = reason.value.trim();

            errorMessage.hidden = true;

            if (
                status === "rejected" &&
                !notes
            ) {
                errorMessage.textContent =
                    "Please provide a rejection reason.";

                errorMessage.hidden = false;
                reason.focus();

                return;
            }

            const confirmed = window.confirm(
                status === "approved"
                    ? "Approve this submission and make it eligible for public display?"
                    : "Reject this submission?"
            );

            if (!confirmed) return;

            state.busy = true;

            content.querySelectorAll("button")
                .forEach(button => {
                    button.disabled = true;
                });

            refreshButton.disabled = true;
            reason.disabled = true;

            try {
                await reviewSubmission(
                    state.type,
                    selected.id,
                    status,
                    notes
                );

            } catch (error) {
                console.error(error);

                state.busy = false;

                if (!content.isConnected) return;

                errorMessage.textContent =
                    error.message ||
                    "Unable to complete moderation.";

                errorMessage.hidden = false;

                content.querySelectorAll("button")
                    .forEach(button => {
                        button.disabled = false;
                    });

                refreshButton.disabled = false;
                reason.disabled = false;

                return;
            }

            state.busy = false;

            if (!content.isConnected) return;

            notification.textContent =
                `Submission ${status} successfully.`;

            notification.hidden = false;

            state.selectedId = null;

            await loadQueue();
        }

        approve.addEventListener(
            "click",
            () => submitReview("approved")
        );

        reject.addEventListener(
            "click",
            () => submitReview("rejected")
        );

        actions.append(reject, approve);

        preview.append(
            reasonLabel,
            errorMessage,
            actions
        );

        workspace.append(list, preview);

        content.replaceChildren(
            summary,
            workspace
        );

        refreshIcons();
    }

    async function loadQueue() {
        if (state.busy) return;

        const currentRequest = ++requestId;

        refreshButton.disabled = true;

        showLoading(
            content,
            "Loading pending contributions..."
        );

        try {
            const result = await getPendingReviews();

            if (
                !content.isConnected ||
                currentRequest !== requestId
            ) return;

            state.volunteers = result.volunteers;
            state.experiences = result.experiences;

            renderQueue();

        } catch (error) {
            console.error(error);

            if (
                !content.isConnected ||
                currentRequest !== requestId
            ) return;

            showError(
                content,
                "Unable to load the review queue.",
                loadQueue
            );

        } finally {
            if (currentRequest === requestId) {
                refreshButton.disabled = false;
            }
        }
    }

    refreshButton.addEventListener("click", () => {
        notification.hidden = true;

        loadQueue();
    });

    refreshIcons();

    await loadQueue();
}