import { ui53 } from "../habitat-id53.js";
import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export function publicationStudio() {

    const panel = document.createElement("section");

    panel.className = "card";

    panel.style.cssText =
        "padding:24px;margin:20px 0;";

    function element(tag, text = "") {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    }

    function button(text, className = "btn btn-outline") {
        const node = element("button", text);
        node.type = "button";
        node.className = className;
        return node;
    }

    function field(labelText, tag, maxLength) {

        const label = element("label", labelText);
        const control = document.createElement(tag);

        control.maxLength = maxLength;

        control.style.cssText = `
            display:block;
            width:100%;
            box-sizing:border-box;
            margin:8px 0 16px;
            padding:12px;
            border-radius:10px;
            border:1px solid currentColor;
            background:transparent;
            color:inherit;
            font:inherit;
        `;

        label.append(control);

        return { label, control };
    }

    const heading = element(
        "h2",
        ui53("Publication Studio")
    );

    const description = element(
        "p",
        ui53("Keep the edited text anonymous. A contributor who opts in may show their profile photo alongside it.")
    );

    const summary = element("p");

    const status = element("p");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const refresh = button(ui53("Load approved drafts"));

    const list = document.createElement("div");

    list.style.cssText =
        "display:grid;gap:18px;margin-top:20px;";

    const previous = button("Previous");
    const next = button("Next");

    const pagination = document.createElement("div");

    pagination.style.cssText =
        "display:flex;gap:12px;margin-top:16px;";

    pagination.append(previous, next);
    pagination.hidden = true;

    panel.append(
        heading,
        description,
        summary,
        refresh,
        status,
        list,
        pagination
    );

    let busy = false;
    let offset = 0;
    let hasMore = false;

    const pageSize = 20;

    const checklist = [
        ui53("The material is anonymous and contains no personal identities."),
        ui53("No school names, specific locations, contact details or links."),
        ui53("No photos, invitations or requests to contact another user."),
        ui53("The material is educational and appropriate for all age groups."),
        ui53("The curated content has been reviewed against community guidelines.")
    ];

    function lock(value) {

        busy = value;

        refresh.disabled = value;
        previous.disabled = value || offset === 0;
        next.disabled = value || !hasMore;

        list.querySelectorAll(
            "button,input,textarea"
        ).forEach(control => {
            control.disabled = value;
        });
    }

    function createDraft(draft) {

        const card = document.createElement("article");

        card.style.cssText = `
            padding:20px;
            border:1px solid rgba(120,120,120,.35);
            border-radius:16px;
            display:grid;
            gap:12px;
        `;

        const draftTitle = element(
            "h3",
            draft.title || ui53("Untitled draft")
        );

        const draftState = element(
            "p",
            "Approved private draft | " +
            (draft.post_type || "experience")
        );

        const original = document.createElement("details");

        const originalSummary = element(
            "summary",
            ui53("View private source material")
        );

        const originalContent = element(
            "p",
            draft.content || ""
        );

        originalContent.style.cssText =
            "white-space:pre-wrap;overflow-wrap:anywhere;";

        original.append(
            originalSummary,
            originalContent
        );

        const instruction = element(
            "p",
            ui53("Write a new anonymous educational version. Do not publish the original personal narrative.")
        );

        const title = field(
            ui53("Publication title"),
            "input",
            120
        );

        title.control.type = "text";

        title.control.placeholder =
            ui53("Enter an anonymous educational title");

        const content = field(
            ui53("Curated educational content"),
            "textarea",
            2000
        );

        content.control.rows = 6;

        content.control.placeholder =
            ui53("Write the reviewed educational material...");

        const counter = element(
            "p",
            "0 / 2000 characters"
        );

        const checks = document.createElement("fieldset");

        checks.style.cssText = `
            border:1px solid rgba(120,120,120,.35);
            padding:16px;
            border-radius:12px;
        `;

        const legend = element(
            "legend",
            ui53("Privacy and safety checklist")
        );

        checks.append(legend);

        const confirmations = checklist.map(text => {

            const label = document.createElement("label");

            label.style.cssText =
                "display:flex;gap:10px;margin:10px 0;";

            const input = document.createElement("input");

            input.type = "checkbox";

            label.append(
                input,
                element("span", text)
            );

            checks.append(label);

            return input;
        });

        const preview = document.createElement("section");

        preview.style.cssText = `
            padding:18px;
            border:1px solid rgba(120,120,120,.35);
            border-radius:12px;
        `;

        const previewLabel = element(
            "p",
            "Public preview | VolunTree Community"
        );

        const previewTitle = element(
            "h3",
            ui53("Publication title")
        );

        const previewContent = element(
            "p",
            ui53("Curated material will appear here.")
        );

        previewContent.style.cssText =
            "white-space:pre-wrap;overflow-wrap:anywhere;";

        preview.append(
            previewLabel,
            previewTitle,
            previewContent
        );

        const message = element("p");

        message.setAttribute("role", "status");

        const publish = button(
            ui53("Publish to Community"),
            "btn btn-primary"
        );

        function valid() {

            const finalTitle =
                title.control.value.trim();

            const finalContent =
                content.control.value.trim();

            return (
                finalTitle.length >= 5 &&
                finalTitle.length <= 120 &&
                finalContent.length >= 30 &&
                finalContent.length <= 2000 &&
                confirmations.every(input => input.checked)
            );
        }

        function updatePreview() {

            counter.textContent =
                content.control.value.length +
                " / 2000 characters";

            previewTitle.textContent =
                title.control.value.trim() ||
                ui53("Publication title");

            previewContent.textContent =
                content.control.value.trim() ||
                ui53("Curated material will appear here.");

            publish.disabled = busy || !valid();
        }

        function invalidateConfirmation() {

            confirmations.forEach(input => {
                input.checked = false;
            });

            updatePreview();
        }

        title.control.addEventListener(
            "input",
            invalidateConfirmation
        );

        content.control.addEventListener(
            "input",
            invalidateConfirmation
        );

        confirmations.forEach(input => {

            input.addEventListener(
                "change",
                updatePreview
            );

        });

        publish.addEventListener("click", async () => {

            if (busy || !card.isConnected || !valid()) {
                return;
            }

            if (!window.confirm(
                ui53("Publish this reviewed text? A photo will appear only if the contributor opted in.")
            )) {
                return;
            }

            const finalTitle =
                title.control.value.trim();

            const finalContent =
                content.control.value.trim();

            lock(true);

            message.textContent =
                ui53("Publishing reviewed material...");

            let success = false;

            try {

                await requireAdmin();

                const args = {
                            p_draft_id: draft.id,
                            p_title: finalTitle,
                            p_content: finalContent,
                            p_privacy_confirmed: true
                        };
                let {data,error} = await supabase.rpc("vt_admin_publish_story_draft_29",args);
                // Only a missing endpoint is safe to retry. Preserve older installations.
                if (error?.code === "PGRST202") {
                    ({data,error} = await supabase.rpc("vt_admin_publish_story_draft",args));
                }

                if (error) throw error;

                if (
                    data?.success !== true ||
                    data?.draft_id !== draft.id ||
                    typeof data?.post_id !== "string" ||
                    typeof data?.duplicate !== "boolean"
                ) {
                    throw new Error("INVALID_RESPONSE");
                }

                if (
                    data.duplicate &&
                    data.published !== true
                ) {

                    throw new Error(
                        "PUBLICATION_ALREADY_WITHDRAWN"
                    );

                }

                if (
                    data.published !== true ||
                    data.status !== "approved"
                ) {
                    throw new Error("PUBLICATION_NOT_CONFIRMED");
                }

                success = true;

            } catch (error) {

                const code = String(
                    error?.message ?? ""
                );

                if (code.includes("ADMIN_REQUIRED")) {

                    message.textContent =
                        ui53("Administrator access is required.");

                } else if (
                    code.includes("SELF_PUBLICATION_NOT_ALLOWED")
                ) {

                    message.textContent =
                        ui53("A different administrator must publish this material.");

                } else if (
                    code.includes("DRAFT_NOT_APPROVED")
                ) {

                    message.textContent =
                        ui53("The draft must be approved before publication.");

                } else if (
                    code.includes("CONTENT_POLICY_VIOLATION")
                ) {

                    message.textContent =
                        ui53("The curated material did not pass content screening.");

                } else if (
                    code.includes("PUBLICATION_ALREADY_WITHDRAWN")
                ) {

                    message.textContent =
                        ui53("This material was previously withdrawn and cannot be republished here.");

                } else {

                    message.textContent =
                        ui53("Publication could not be confirmed. Check the request response.");

                }

            } finally {

                lock(false);

                list.querySelectorAll(
                    ".publication-submit"
                ).forEach(control => {

                    control.dispatchEvent(
                        new Event("vt-refresh-validation")
                    );

                });

            }

            if (success && panel.isConnected) {

                offset = 0;

                await load(
                    ui53("Publication confirmed successfully.")
                );

            }

        });

        publish.classList.add("publication-submit");

        publish.addEventListener(
            "vt-refresh-validation",
            updatePreview
        );

        card.append(
            draftTitle,
            draftState,
            original,
            instruction,
            title.label,
            content.label,
            counter,
            checks,
            preview,
            message,
            publish
        );

        updatePreview();

        return card;
    }

    async function load(successMessage = "") {

        if (busy || !panel.isConnected) return;

        lock(true);

        list.replaceChildren();
        pagination.hidden = true;

        status.textContent =
            ui53("Loading approved drafts...");

        try {

            await requireAdmin();

            const { data, error } =
                await supabase.rpc(
                    "vt_admin_story_publication_queue",
                    {
                        p_limit: pageSize,
                        p_offset: offset
                    }
                );

            if (error) throw error;

            if (
                !data ||
                !Array.isArray(data.items) ||
                typeof data.total !== "number" ||
                typeof data.has_more !== "boolean"
            ) {
                throw new Error("INVALID_RESPONSE");
            }

            if (!panel.isConnected) return;

            hasMore = data.has_more;

            summary.textContent =
                "Ready for curation: " + data.total;

            status.textContent =
                successMessage || ui53("Publication queue loaded.");

            if (!data.items.length) {

                list.append(
                    element(
                        "p",
                        ui53("No approved drafts are ready for publication.")
                    )
                );

            } else {

                data.items.forEach(draft => {

                    list.append(createDraft(draft));

                });

            }

            pagination.hidden = !(
                offset > 0 || hasMore
            );

        } catch {

            hasMore = false;

            list.replaceChildren();
            summary.textContent = "";

            status.textContent =
                ui53("Unable to load publication queue.");

        } finally {

            lock(false);

            list.querySelectorAll(
                ".publication-submit"
            ).forEach(control => {

                control.dispatchEvent(
                    new Event("vt-refresh-validation")
                );

            });

        }
    }

    refresh.addEventListener("click", () => {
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
