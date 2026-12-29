import { aiModerationStatus } from "./ai-moderation-status.js";
import { moderationAnalytics } from "./moderation-analytics.js";
import { publicationStudio } from "./publication-studio.js?v=willow29";
import { reportedExperiences } from "./reported-experiences.js";
import { publishedExperiences } from "./published-experiences.js";

import { supabase } from "../../../js/supabase.js";
import { reviewCover } from "../../../js/services/opportunity-cover.js";
import { resolveExperienceImage } from "../../../js/services/image-storage.service.js";

import {
    getPendingReviews,
    reviewSubmission
} from "../services/moderation.js";

import {
    confirmAction
} from "../components/modal.js";

import {
    toast
} from "../components/toast.js";

import {
    validateReview,
    getFirstValidationError
} from "../utils/validators.js";

import {
    reportError
} from "../utils/errors.js";

import {
    createRecordDetails
} from "../components/inspector.js";

import {
    createElement,
    createButton,
    createIcon,
    refreshIcons,
    showLoading,
    showError
} from "../utils/dom.js";

import {
    formatNumber,
    formatLabel,
    formatDateTime
} from "../utils/formatters.js";

/* ==========================================
   REVIEW CONFIGURATION
   ========================================== */

const REVIEW_TYPES = {

    volunteers: {
        label: "Volunteer opportunities",
        icon: "hand-heart"
    },

    experiences: {
        label: "Experience posts",
        icon: "book-open"
    },

    drafts: {
        label: "Private Story Drafts",
        icon: "shield-check"
    }

};

/* ==========================================
   SUMMARY CARD
   ========================================== */

function createSummaryCard({
    label,
    value,
    icon
}) {

    const card = createElement(
        "article",
        "card review-summary-card"
    );

    const iconWrapper = createElement(
        "div",
        "review-summary-icon"
    );

    iconWrapper.append(
        createIcon(icon)
    );

    const content = createElement(
        "div",
        "review-summary-content"
    );

    content.append(
        createElement(
            "p",
            "review-summary-label",
            label
        ),

        createElement(
            "strong",
            "review-summary-value",
            formatNumber(value)
        )
    );

    card.append(
        iconWrapper,
        content
    );

    return card;
}

/* ==========================================
   EXPERIENCE IMAGE PREVIEW
   ========================================== */

function createExperienceImagePreview(post) {

    if (!post.image_path && !post.image_url) {

        return createElement(
            "p",
            "form-help",
            "No image attached to this experience."
        );

    }

    const figure = createElement(
        "figure",
        "review-image-preview"
    );

    figure.style.cssText = `
        margin: 0 0 16px;
        min-width: 0;
        max-width: 100%;
        display: grid;
        gap: 10px;
    `;

    const caption = createElement(
        "figcaption",
        "form-label",

        post.image_path
            ? "Uploaded experience image"
            : "External experience image"
    );

    const status = createElement(
        "p",
        "form-help",

        post.image_path
            ? "Loading private image..."
            : "This image is hosted externally. Select Load image preview to inspect it."
    );

    status.setAttribute(
        "role",
        "status"
    );

    const image =
        document.createElement("img");

    image.alt =
        "Image attached to the experience submission";

    image.referrerPolicy = "no-referrer";

    image.decoding = "async";

    image.hidden = true;

    image.style.cssText = `
        width: 100%;
        max-width: 100%;
        max-height: 420px;
        height: auto;
        object-fit: contain;
        border-radius: 12px;
    `;

    const button = createButton(
        "Load image preview",
        "btn btn-outline"
    );

    let loading = false;

    function finish(message, visible) {

        if (!figure.isConnected) return;

        loading = false;

        button.disabled = false;

        image.hidden = !visible;

        status.textContent = message;

    }

    async function load() {

        if (
            loading ||
            !figure.isConnected
        ) {
            return;
        }

        loading = true;

        button.disabled = true;

        image.hidden = true;

        image.removeAttribute("src");

        status.textContent =
            "Loading image preview...";

        try {

            const url =
                await resolveExperienceImage(post);

            if (!figure.isConnected) return;

            if (!url) {

                finish(
                    "Image URL is unavailable. Check the attachment before approving.",
                    false
                );

                return;

            }

            image.onload = () => finish(

                post.image_path
                    ? "Private image loaded. Inspect it before approving."
                    : "External image loaded. Inspect it before approving.",

                true

            );

            image.onerror = () => finish(

                "Unable to display image. Load the preview again before approving.",

                false

            );

            image.src = url;

        } catch {

            finish(
                "Unable to access image. Load the preview again before approving.",
                false
            );

        }

    }

    button.addEventListener(
        "click",
        load
    );

    figure.append(
        caption,
        status,
        image,
        button
    );

    /*
       Private storage images load automatically.
       External images require an explicit click.
    */

    if (post.image_path) {

        queueMicrotask(load);

    }

    return figure;

}

/* ==========================================
   REVIEW VIEW
   ========================================== */

export async function renderReview(container) {

    const state = {

        volunteers: [],
        experiences: [],
        drafts: [],
        type: "volunteers",
        selectedId: null,
        busy: false,
        loading: false

    };

    let requestId = 0;

    container.replaceChildren();

    /* ======================================
       PAGE HEADER
       ====================================== */

    const header = createElement(
        "header",
        "page-header"
    );

    const headerText = createElement(
        "div",
        "page-header-text"
    );

    headerText.append(

        createElement(
            "p",
            "page-breadcrumb",
            "Habitat / Review"
        ),

        createElement(
            "h1",
            "",
            "Make every contribution count."
        ),

        createElement(
            "p",
            "page-description",
            "Review community submissions and maintain a trustworthy volunteering ecosystem."
        )

    );

    const refreshButton = createButton(
        "Refresh queue",
        "btn btn-outline",
        "refresh-cw"
    );

    refreshButton.addEventListener(
        "click",
        () => loadReviews(true)
    );

    header.append(
        headerText,
        refreshButton
    );

    /* ======================================
       PAGE CONTENT
       ====================================== */

    const content = createElement(
        "div",
        "review-content"
    );

    const notification = createElement(
        "p",
        "review-notification"
    );

    notification.setAttribute(
        "role",
        "status"
    );

    notification.hidden = true;

    const tools = createElement("div", "page-header-actions");
    tools.append(
        Object.assign(document.createElement("a"), {href:"#inbox",className:"btn btn-outline",textContent:"Inbox"}),
        refreshButton
    );
    header.append(tools);
    container.append(
        header, notification, content,
        publishedExperiences(), reportedExperiences(), publicationStudio(),
        moderationAnalytics(), aiModerationStatus()
    );

    function showNotification(
        message,
        type = "success"
    ) {

        notification.hidden = false;

        notification.textContent = message;

        notification.dataset.type = type;

    }

    function clearNotification() {

        notification.hidden = true;

        notification.textContent = "";

    }

    /* ======================================
       SELECTED RECORD
       ====================================== */

    function getSelectedRecord() {

        return state[state.type].find(

            record =>
                record.id === state.selectedId

        ) ?? null;

    }

    function ensureSelection() {

        const records = state[state.type];

        if (
            !records.some(
                record =>
                    record.id === state.selectedId
            )
        ) {

            state.selectedId =
                records[0]?.id ?? null;

        }

    }

    /* ======================================
       RENDER WORKSPACE
       ====================================== */

    function renderWorkspace() {

        if (!content.isConnected) return;

        ensureSelection();

        content.replaceChildren();

        /* SUMMARY */

        const summary = createElement(
            "section",
            "review-summary"
        );

        summary.append(

            createSummaryCard({

                label: "Pending submissions",

                value:
                    state.volunteers.length +
                    state.experiences.length +
                    state.drafts.length,

                icon: "clipboard-list"

            }),

            createSummaryCard({

                label: "Volunteer opportunities",

                value: state.volunteers.length,

                icon: "hand-heart"

            }),

            createSummaryCard({

                label: "Experience posts",

                value: state.experiences.length,

                icon: "book-open"

            })

        );

        summary.append(
            createSummaryCard({
                label: "Private Story Drafts",
                value: state.drafts.length,
                icon: "shield-check"
            })
        );

        /* QUEUE SWITCH */

        const queueSwitch = createElement(
            "nav",
            "review-queue-switch"
        );

        queueSwitch.setAttribute(
            "aria-label",
            "Review queues"
        );

        Object.entries(REVIEW_TYPES).forEach(

            ([type, config]) => {

                const button = createButton(

                    `${config.label} (${state[type].length})`,

                    state.type === type

                        ? "btn btn-primary"

                        : "btn btn-outline",

                    config.icon

                );

                button.disabled = state.busy;

                button.setAttribute(

                    "aria-pressed",

                    String(state.type === type)

                );

                button.addEventListener(

                    "click",

                    () => {

                        if (state.busy) return;

                        state.type = type;

                        state.selectedId = null;

                        renderWorkspace();

                    }

                );

                queueSwitch.append(button);

            }

        );

        /* REVIEW GRID */

        const grid = createElement(
            "div",
            "review-grid"
        );

        const queuePanel = createElement(
            "section",
            "card review-queue"
        );

        const queueHeader = createElement(
            "header",
            "review-queue-header"
        );

        queueHeader.append(

            createElement(
                "h2",
                "",
                "Pending queue"
            ),

            createElement(
                "p",
                "",
                `${state[state.type].length} submission${state[state.type].length === 1 ? "" : "s"} awaiting review`
            )

        );

        queuePanel.append(queueHeader);

        const queueList = createElement(
            "div",
            "review-list"
        );

        const records = state[state.type];

        if (!records.length) {

            const empty = createElement(
                "div",
                "empty-state"
            );

            empty.append(

                createIcon("check-circle"),

                createElement(
                    "h3",
                    "",
                    "You're all caught up."
                ),

                createElement(
                    "p",
                    "",
                    "There are no pending submissions in this queue."
                )

            );

            queueList.append(empty);

        } else {

            records.forEach(record => {

                const button = createElement(

                    "button",

                    record.id === state.selectedId

                        ? "review-list-item active"

                        : "review-list-item"

                );

                button.type = "button";

                button.disabled = state.busy;

                button.setAttribute(

                    "aria-pressed",

                    String(
                        record.id === state.selectedId
                    )

                );

                const icon = createElement(
                    "span",
                    "review-item-icon"
                );

                icon.append(

                    createIcon(
                        REVIEW_TYPES[state.type].icon
                    )

                );

                const itemContent = createElement(
                    "span",
                    "review-item-content"
                );

                itemContent.append(

                    createElement(

                        "strong",

                        "review-item-title",

                        record.title ||
                            "Untitled submission"

                    ),

                    createElement(

                        "span",

                        "review-item-description",

                        state.type === "volunteers"

                            ? record.organization_name ||
                                "Volunteer opportunity"

                            : formatLabel(
                                record.post_type ||
                                "experience"
                            )

                    ),

                    createElement(

                        "span",

                        "review-item-date",

                        formatDateTime(
                            record.created_at
                        )

                    )

                );

                button.append(

                    icon,

                    itemContent,

                    createIcon("chevron-right")

                );

                button.addEventListener(

                    "click",

                    () => {

                        if (state.busy) return;

                        state.selectedId = record.id;

                        renderWorkspace();

                    }

                );

                queueList.append(button);

            });

        }

        queuePanel.append(queueList);

        /* ==================================
           RECORD PREVIEW
           ================================== */

        const preview = createElement(
            "section",
            "card review-preview"
        );

        const selected = getSelectedRecord();

        if (!selected) {

            const empty = createElement(
                "div",
                "empty-state"
            );

            empty.append(

                createIcon("clipboard-check"),

                createElement(

                    "h3",

                    "",

                    "No submission selected"

                ),

                createElement(

                    "p",

                    "",

                    "Select a pending submission to review its details."

                )

            );

            preview.append(empty);

        } else {

            const previewHeader = createElement(
                "header",
                "review-preview-header"
            );

            const status = createElement(
                "span",
                "status-badge",
                "Pending review"
            );

            status.dataset.status = "pending";

            previewHeader.append(

                status,

                createElement(

                    "h2",

                    "",

                    selected.title ||
                        "Untitled submission"

                ),

                createElement(

                    "p",

                    "",

                    `Submitted ${formatDateTime(selected.created_at)}`

                )

            );

            const details = createElement(
                "div",
                "review-preview-details"
            );

            if (state.type === "drafts") {
                const notice = createElement(
                    "p",
                    "form-help",
                    "Private draft. Do not copy personal details, school names, locations, contact information or invitations into public content. Approval does not publish this draft."
                );

                const body = document.createElement("p");

                body.textContent = selected.content ?? "";
                body.style.whiteSpace = "pre-wrap";
                body.style.overflowWrap = "anywhere";

                details.append(notice, body);
            } else {
                details.append(
                    createRecordDetails(selected)
                );
            }

            // Keep pending covers private and require inspection before approval.
            const cover = createElement("figure", "review-image-preview");
            const caption = createElement("figcaption", "form-help");
            caption.setAttribute("role", "status");
            cover.append(caption);
            let inspected;
            async function inspectCover() {
                inspected = undefined;
                caption.textContent = "Checking for a cover photo…";
                try {
                    const file = await reviewCover(supabase, selected.id);
                    if (!file) {
                        caption.textContent = "No uploaded cover photo.";
                        inspected = null;
                        return;
                    }
                    const image = new Image();
                    image.alt = "Submitted opportunity cover";
                    image.style.cssText = "max-width:100%;max-height:320px;object-fit:contain";
                    image.referrerPolicy = "no-referrer";
                    image.src = file.url;
                    await image.decode();
                    cover.prepend(image);
                    caption.textContent = "Review this photo before approving the opportunity.";
                    inspected = file.version;
                } catch {
                    caption.textContent = "Could not check the cover. Refresh the queue before approving.";
                }
            }

            /* REVIEW FORM */

            const reviewForm = createElement(
                "section",
                "review-form"
            );

            const reasonLabel = createElement(
                "label",
                "form-label",
                "Review notes"
            );

            reasonLabel.htmlFor =
                "review-reason";

            const reasonInput = createElement(
                "textarea",
                "form-textarea"
            );

            reasonInput.id = "review-reason";

            reasonInput.rows = 4;

            reasonInput.placeholder =
                "Provide a reason or additional feedback...";

            reasonInput.disabled =
                state.busy;

            reasonInput.setAttribute(

                "aria-describedby",

                "review-reason-help"

            );

            const reasonHelp = createElement(

                "p",

                "form-help",

                "A reason is required when rejecting a submission."

            );

            reasonHelp.id = "review-reason-help";

            const actionStatus = createElement(
                "p",
                "review-action-status"
            );

            actionStatus.setAttribute(
                "role",
                "status"
            );

            const actions = createElement(
                "div",
                "review-actions"
            );

            const approveButton = createButton(

                "Approve submission",

                "btn btn-primary",

                "check-circle"

            );

            const rejectButton = createButton(

                "Reject submission",

                "btn btn-danger",

                "x-circle"

            );

            if (state.type === "drafts") {
                approveButton.textContent =
                    "Approve private draft";

                reasonInput.maxLength = 500;

                reasonHelp.textContent =
                    "Rejection requires at least 10 characters. Approval does not publish the draft.";
            }

            approveButton.disabled =
                state.busy;

            rejectButton.disabled =
                state.busy;

            /* ==================================
               BUSY STATE
               ================================== */

            function setBusy(value) {

                state.busy = value;

                approveButton.disabled =
                    value;

                rejectButton.disabled =
                    value;

                reasonInput.disabled =
                    value;

                refreshButton.disabled =
                    value;

                queueSwitch.querySelectorAll(
                    "button"
                ).forEach(button => {

                    button.disabled = value;

                });

                queueList.querySelectorAll(
                    "button"
                ).forEach(button => {

                    button.disabled = value;

                });

            }

            /* ==================================
               MODERATION ACTION
               ================================== */

            async function handleReview(status) {

                if (state.busy) return;

                const reason =
                    reasonInput.value.trim();

                if (
                    state.type === "drafts" &&
                    status === "rejected" &&
                    reason.length < 10
                ) {
                    actionStatus.textContent =
                        "Provide at least 10 characters.";

                    reasonInput.focus();
                    return;
                }

                const validation = validateReview(

                    status,

                    reason

                );

                if (!validation.valid) {

                    const message =
                        getFirstValidationError(
                            validation
                        );

                    actionStatus.textContent =
                        message;

                    reasonInput.setAttribute(

                        "aria-invalid",

                        "true"

                    );

                    reasonInput.focus();

                    toast.warning(

                        "Review incomplete",

                        message

                    );

                    return;

                }

                reasonInput.removeAttribute(
                    "aria-invalid"
                );

                const recordId = selected.id;

                /*
                   Must use "volunteers" or
                   "experiences" to match moderation.js.
                */

                const reviewType = state.type;

                setBusy(true);

                try {

                    const approved =
                        status === "approved";

                    const confirmed =
                        await confirmAction({

                            title: approved

                                ? "Approve this submission?"

                                : "Reject this submission?",

                            message: approved

                                ? (
                                    reviewType === "drafts"
                                        ? "Confirm that you reviewed the draft for privacy and suitability. This does not publish it."
                                        : "This submission will be approved."
                                )

                                : "This submission will be rejected with the provided reason.",

                            confirmText: approved

                                ? "Approve submission"

                                : "Reject submission",

                            danger: !approved,

                            icon: approved

                                ? "check-circle"

                                : "x-circle"

                        });

                    if (

                        !confirmed ||

                        !preview.isConnected

                    ) {

                        return;

                    }

                    if (approved && reviewType === "volunteers" && !selected.image_url) {
                        const latest = await reviewCover(supabase, recordId);
                        if (inspected === undefined || (latest?.version ?? null) !== inspected) {
                            actionStatus.textContent = "Refresh the queue and check the latest cover before approving.";
                            return;
                        }
                    }
                    actionStatus.textContent =
                        "Processing review...";

                    await reviewSubmission(

                        reviewType,

                        recordId,

                        status,

                        reason || null

                    );

                    const message = approved

                        ? "Submission approved successfully."

                        : "Submission rejected successfully.";

                    toast.success(

                        approved

                            ? "Submission approved"

                            : "Submission rejected",

                        "The moderation status has been updated."

                    );

                    if (!content.isConnected) return;

                    showNotification(

                        message,

                        "success"

                    );

                    state.selectedId = null;

                    setBusy(false);

                    await loadReviews(
                        false,
                        true
                    );

                } catch (error) {

                    const message = reportError(

                        error,

                        "Submission Review"

                    );

                    actionStatus.textContent =
                        message;

                    toast.error(

                        "Unable to complete review",

                        message

                    );

                } finally {

                    setBusy(false);

                }

            }

            reasonInput.addEventListener(

                "input",

                () => {

                    reasonInput.removeAttribute(
                        "aria-invalid"
                    );

                    actionStatus.textContent = "";

                }

            );

            approveButton.addEventListener(

                "click",

                () => handleReview("approved")

            );

            rejectButton.addEventListener(

                "click",

                () => handleReview("rejected")

            );

            actions.append(

                rejectButton,

                approveButton

            );

            reviewForm.append(

                reasonLabel,

                reasonInput,

                reasonHelp,

                actionStatus,

                actions

            );

            preview.append(previewHeader);

            if (state.type === "volunteers" && !selected.image_url) {
                preview.append(cover);
                inspectCover();
            }

            if (state.type === "volunteers" && selected.image_url) {
                // Avoid contacting an external image provider until the reviewer opts in.
                const load = document.createElement("button");
                load.type = "button";
                load.className = "btn";
                load.textContent = "Preview external cover";
                caption.textContent = "External image. Check the source before loading.";
                load.onclick = async () => {
                    load.disabled = true;
                    try {
                        const url = new URL(selected.image_url);
                        if (url.protocol !== "https:" || url.username || url.password) throw Error();
                        const img = new Image();
                        img.alt = "Submitted opportunity cover";
                        img.referrerPolicy = "no-referrer";
                        img.style.cssText = "max-width:100%;max-height:320px;object-fit:contain";
                        img.src = url.href;
                        await img.decode();
                        load.replaceWith(img);
                        caption.textContent = url.hostname;
                    } catch {
                        caption.textContent = "Cover unavailable. Verify the image link before approving.";
                        load.disabled = false;
                    }
                };
                cover.append(load);
                preview.append(cover);
            }

            /* EXPERIENCE IMAGE INTEGRATION */

            if (state.type === "experiences") {

                preview.append(

                    createExperienceImagePreview(
                        selected
                    )

                );

            }

            preview.append(

                details,

                reviewForm

            );

        }

        grid.append(

            queuePanel,

            preview

        );

        content.append(

            summary,

            queueSwitch,

            grid

        );

        refreshIcons();

    }

    /* ======================================
       LOAD PENDING REVIEWS
       ====================================== */

    async function loadReviews(

        notify = false,

        preserveNotification = false

    ) {

        if (

            state.busy ||

            !content.isConnected

        ) {

            return;

        }

        const currentRequest = ++requestId;

        state.loading = true;

        refreshButton.disabled = true;

        if (!preserveNotification) {

            clearNotification();

        }

        showLoading(

            content,

            "Loading review queue..."

        );

        try {

            const data =
                await getPendingReviews();

            if (

                currentRequest !== requestId ||

                !content.isConnected

            ) {

                return;

            }

            state.volunteers =
                data.volunteers ?? [];

            state.experiences =
                data.experiences ?? [];

            state.drafts =
                data.drafts ?? [];

            ensureSelection();

            renderWorkspace();

            if (notify) {

                toast.success(

                    "Review queue refreshed",

                    "Pending submissions are up to date."

                );

            }

        } catch (error) {

            if (

                currentRequest !== requestId ||

                !content.isConnected

            ) {

                return;

            }

            showError(

                content,

                reportError(

                    error,

                    "Review Queue"

                ),

                () => loadReviews()

            );

        } finally {

            if (

                currentRequest === requestId &&

                content.isConnected

            ) {

                state.loading = false;

                refreshButton.disabled =
                    state.busy;

            }

        }

    }

    refreshIcons();

    await loadReviews();

}
