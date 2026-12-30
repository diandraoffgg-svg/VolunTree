import { isID53, ui53 } from "../habitat-id53.js";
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
        label: ui53("Volunteer opportunities"),
        icon: "hand-heart"
    },

    experiences: {
        label: ui53("Experience posts"),
        icon: "book-open"
    },

    drafts: {
        label: ui53("Private Story Drafts"),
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
            ui53("No image attached to this experience.")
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
            ? ui53("Uploaded experience image")
            : ui53("External experience image")
    );

    const status = createElement(
        "p",
        "form-help",

        post.image_path
            ? ui53("Loading private image...")
            : ui53("This image is hosted externally. Select Load image preview to inspect it.")
    );

    status.setAttribute(
        "role",
        "status"
    );

    const image =
        document.createElement("img");

    image.alt =
        ui53("Image attached to the experience submission");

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
        ui53("Load image preview"),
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
            ui53("Loading image preview...");

        try {

            const url =
                await resolveExperienceImage(post);

            if (!figure.isConnected) return;

            if (!url) {

                finish(
                    ui53("Image URL is unavailable. Check the attachment before approving."),
                    false
                );

                return;

            }

            image.onload = () => finish(

                post.image_path
                    ? ui53("Private image loaded. Inspect it before approving.")
                    : ui53("External image loaded. Inspect it before approving."),

                true

            );

            image.onerror = () => finish(

                ui53("Unable to display image. Load the preview again before approving."),

                false

            );

            image.src = url;

        } catch {

            finish(
                ui53("Unable to access image. Load the preview again before approving."),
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

// R53.2: display hints only. Decisions still go through the existing validation and RPC.
const t532 = (en, id) => isID53 ? id : en;
const types532 = Object.keys(REVIEW_TYPES);
function checkFields532(type, row) {
    const missing = [];
    const blank = value => typeof value !== "string" || !value.trim();
    if (blank(row.title)) missing.push(t532("title", "judul"));
    if (type === "volunteers") {
        if (blank(row.organization_name)) missing.push(t532("organization", "penyelenggara"));
        if ("description" in row && blank(row.description)) missing.push(t532("description", "deskripsi"));
    } else if (blank(row.content)) missing.push(t532("story text", "isi cerita"));
    return missing;
}

export async function renderReview(container, route) {
    const requested532 = route?.segments?.[0];
    let first532 = true;
    let lastDecision532 = null;

    const state = {

        volunteers: [],
        experiences: [],
        drafts: [],
        type: types532.includes(requested532) ? requested532 : "volunteers",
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
            ui53("Habitat / Review")
        ),

        createElement(
            "h1",
            "",
            ui53("Make every contribution count.")
        ),

        createElement(
            "p",
            "page-description",
            ui53("Review community submissions and maintain a trustworthy volunteering ecosystem.")
        )

    );

    const refreshButton = createButton(
        ui53("Refresh queue"),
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
        Object.assign(document.createElement("a"), { href: "#inbox", className: "btn btn-outline", textContent: "Inbox" }),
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

                label: ui53("Pending submissions"),

                value:
                    state.volunteers.length +
                    state.experiences.length +
                    state.drafts.length,

                icon: "clipboard-list"

            }),

            createSummaryCard({

                label: ui53("Volunteer opportunities"),

                value: state.volunteers.length,

                icon: "hand-heart"

            }),

            createSummaryCard({

                label: ui53("Experience posts"),

                value: state.experiences.length,

                icon: "book-open"

            })

        );

        summary.append(
            createSummaryCard({
                label: ui53("Private Story Drafts"),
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
            ui53("Review queues")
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
                (isID53 ? `${state[state.type].length} pengajuan menunggu tinjauan` : `${state[state.type].length} submission${state[state.type].length === 1 ? "" : "s"} awaiting review`)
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
                    ui53("You're all caught up.")
                ),

                createElement(
                    "p",
                    "",
                    ui53("There are no pending submissions in this queue.")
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
                        ui53("Untitled submission")

                    ),

                    createElement(

                        "span",

                        "review-item-description",

                        state.type === "volunteers"

                            ? record.organization_name ||
                            ui53("Volunteer opportunity")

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

                const hints = checkFields532(state.type, record);
                if (hints.length) {
                    const hint = createElement("small", "form-help",
                        t532("Check: ", "Periksa: ") + hints.join(", "));
                    hint.style.display = "block";
                    itemContent.append(hint);
                }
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

                    ui53("No submission selected")

                ),

                createElement(

                    "p",

                    "",

                    ui53("Select a pending submission to review its details.")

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
                ui53("Pending review")
            );

            status.dataset.status = "pending";

            previewHeader.append(

                status,

                createElement(

                    "h2",

                    "",

                    selected.title ||
                    ui53("Untitled submission")

                ),

                createElement(

                    "p",

                    "",

                    `${isID53 ? "Diajukan" : "Submitted"} ${formatDateTime(selected.created_at)}`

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
                    ui53("Private draft. Do not copy personal details, school names, locations, contact information or invitations into public content. Approval does not publish this draft.")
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
                caption.textContent = ui53("Checking for a cover photo…");
                try {
                    const file = await reviewCover(supabase, selected.id);
                    if (!file) {
                        caption.textContent = ui53("No uploaded cover photo.");
                        inspected = null;
                        return;
                    }
                    const image = new Image();
                    image.alt = ui53("Submitted opportunity cover");
                    image.style.cssText = "max-width:100%;max-height:320px;object-fit:contain";
                    image.referrerPolicy = "no-referrer";
                    image.src = file.url;
                    await image.decode();
                    cover.prepend(image);
                    caption.textContent = ui53("Review this photo before approving the opportunity.");
                    inspected = file.version;
                } catch {
                    caption.textContent = ui53("Could not check the cover. Refresh the queue before approving.");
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
                ui53("Review notes")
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
                ui53("Provide a reason or additional feedback...");

            reasonInput.disabled =
                state.busy;

            reasonInput.setAttribute(

                "aria-describedby",

                "review-reason-help"

            );

            const reasonHelp = createElement(

                "p",

                "form-help",

                ui53("A reason is required when rejecting a submission.")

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

                ui53("Approve submission"),

                "btn btn-primary",

                "check-circle"

            );

            const rejectButton = createButton(

                ui53("Reject submission"),

                "btn btn-danger",

                "x-circle"

            );

            if (state.type === "drafts") {
                approveButton.textContent =
                    ui53("Approve private draft");

                reasonInput.maxLength = 500;

                reasonHelp.textContent =
                    ui53("Rejection requires at least 10 characters. Approval does not publish the draft.");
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

                if (state.busy || state.loading || !preview.isConnected) return;

                const reason =
                    reasonInput.value.trim();

                if (
                    state.type === "drafts" &&
                    status === "rejected" &&
                    reason.length < 10
                ) {
                    actionStatus.textContent =
                        ui53("Provide at least 10 characters.");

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

                        ui53("Review incomplete"),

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

                                ? ui53("Approve this submission?")

                                : ui53("Reject this submission?"),

                            message: approved

                                ? (
                                    reviewType === "drafts"
                                        ? ui53("Confirm that you reviewed the draft for privacy and suitability. This does not publish it.")
                                        : ui53("This submission will be approved.")
                                )

                                : ui53("This submission will be rejected with the provided reason."),

                            confirmText: approved

                                ? ui53("Approve submission")

                                : ui53("Reject submission"),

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
                            actionStatus.textContent = ui53("Refresh the queue and check the latest cover before approving.");
                            return;
                        }
                    }
                    actionStatus.textContent =
                        ui53("Processing review...");

                    await reviewSubmission(

                        reviewType,

                        recordId,

                        status,

                        reason || null

                    );

                    const message = approved

                        ? ui53("Submission approved successfully.")

                        : ui53("Submission rejected successfully.");

                    toast.success(

                        approved

                            ? ui53("Submission approved")

                            : ui53("Submission rejected"),

                        ui53("The moderation status has been updated.")

                    );

                    if (!content.isConnected) return;

                    showNotification(

                        message,

                        "success"

                    );

                    lastDecision532 = { type: reviewType, id: recordId };
                    state.selectedId = null;

                    setBusy(false);

                    await loadReviews(
                        false,
                        true
                    );

                } catch (error) {

                    const message = reportError(

                        error,

                        ui53("Submission Review")

                    );

                    actionStatus.textContent =
                        message;

                    toast.error(

                        ui53("Unable to complete review"),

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

            const missing532 = checkFields532(state.type, selected);
            const tip532 = createElement("aside", "form-help");
            tip532.style.cssText = "padding:12px 16px;border:1px solid currentColor;border-radius:12px;margin:12px 0;line-height:1.55";
            const guidance532 = {
                volunteers: t532("Check the organizer, link, age requirements and cover.", "Periksa penyelenggara, tautan, syarat usia, dan sampul."),
                experiences: t532("Check privacy, images and community guidelines.", "Periksa privasi, foto, dan kepatuhan pada pedoman komunitas."),
                drafts: t532("Check privacy. Approving a draft does not publish it.", "Periksa privasi. Draf yang disetujui belum diterbitkan.")
            };
            tip532.append(createElement("strong", "", missing532.length
                ? t532("Missing or not shown: ", "Kosong atau tidak ditampilkan: ") + missing532.join(", ")
                : t532("Basic fields filled", "Kolom dasar terisi")),
                createElement("div", "", guidance532[state.type]));
            preview.append(previewHeader, tip532);

            if (state.type === "volunteers" && !selected.image_url) {
                preview.append(cover);
                inspectCover();
            }

            if (state.type === "volunteers" && selected.image_url) {
                // Avoid contacting an external image provider until the reviewer opts in.
                const load = document.createElement("button");
                load.type = "button";
                load.className = "btn";
                load.textContent = ui53("Preview external cover");
                caption.textContent = ui53("External image. Check the source before loading.");
                load.onclick = async () => {
                    load.disabled = true;
                    try {
                        const url = new URL(selected.image_url);
                        if (url.protocol !== "https:" || url.username || url.password) throw Error();
                        const img = new Image();
                        img.alt = ui53("Submitted opportunity cover");
                        img.referrerPolicy = "no-referrer";
                        img.style.cssText = "max-width:100%;max-height:320px;object-fit:contain";
                        img.src = url.href;
                        await img.decode();
                        load.replaceWith(img);
                        caption.textContent = url.hostname;
                    } catch {
                        caption.textContent = ui53("Cover unavailable. Verify the image link before approving.");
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

            ui53("Loading review queue...")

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

            // Only advance after a successful reload. Never auto-submit the next item.
            const previous532 = lastDecision532;
            lastDecision532 = null;
            if (previous532 && state[previous532.type].some(row => row.id === previous532.id)) {
                state[previous532.type] = state[previous532.type].filter(row => row.id !== previous532.id);
                showNotification(t532("This item is still listed after submission. Refresh to confirm its status before retrying.",
                    "Pengajuan masih tercantum setelah dikirim. Perbarui untuk memeriksa status sebelum mencoba lagi."), "error");
            }
            if ((first532 && !types532.includes(requested532) || previous532) && !state[state.type].length) {
                const next = types532.find(key => state[key].length);
                if (next) {
                    state.type = next;
                    state.selectedId = null;
                    if (previous532) notification.textContent += t532(" Next queue: ", " Antrean berikutnya: ") + REVIEW_TYPES[next].label;
                }
            }
            first532 = false;
            ensureSelection();

            renderWorkspace();

            if (notify) {

                toast.success(

                    ui53("Review queue refreshed"),

                    ui53("Pending submissions are up to date.")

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

                    ui53("Review Queue")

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
