import { ui53 } from "../habitat-id53.js";
import { supabase } from "../../../js/supabase.js";
import { requireAdmin } from "../auth.js";

export function publishedExperiences() {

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
        ui53("Published Experiences")
    );

    const description = element(
        "p",
        ui53("Remove published stories that violate community guidelines.")
    );

    const refresh = button(
        ui53("Load published experiences"),
        "btn btn-outline"
    );

    const status = element("p");

    status.setAttribute("role", "status");

    const list = document.createElement("div");

    list.style.cssText =
        "display:grid;gap:16px;margin-top:20px;";

    let busy = false;
    let offset = 0;

    const pageSize = 20;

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

    pagination.hidden = true;

    pagination.append(previous, next);

    panel.append(
        heading,
        description,
        refresh,
        status,
        list,
        pagination
    );

    function lock(value) {

        busy = value;
        refresh.disabled = value;

        list.querySelectorAll(
            "button, textarea"
        ).forEach(control => {
            control.disabled = value;
        });

        if (value) {
            previous.disabled = true;
            next.disabled = true;
        }
    }

    function createStory(post) {

        const card = document.createElement("article");

        card.style.cssText = `
            padding:20px;
            border:1px solid rgba(120,120,120,.3);
            border-radius:16px;
            display:grid;
            gap:12px;
        `;

        const title = element(
            "h3",
            post.title || ui53("Untitled experience")
        );

        const type = element(
            "p",
            `${post.post_type || "experience"} - Published`
        );

        const body = element(
            "p",
            post.content || ""
        );

        body.style.cssText =
            "white-space:pre-wrap;overflow-wrap:anywhere;";

        const reasonLabel = element(
            "label",
            ui53("Removal reason")
        );

        const reason = document.createElement("textarea");

        reason.rows = 3;
        reason.maxLength = 500;

        reason.placeholder =
            ui53("Explain the community guideline violation...");

        reason.setAttribute(
            "aria-label",
            ui53("Removal reason")
        );

        reason.style.cssText = `
            width:100%;
            box-sizing:border-box;
            padding:12px;
            border:1px solid currentColor;
            border-radius:12px;
            color:inherit;
            background:transparent;
            font:inherit;
        `;

        const remove = button(
            ui53("Remove experience"),
            "btn btn-danger"
        );

        const message = element("p");

        message.setAttribute("role", "status");

        remove.addEventListener("click", async () => {

            if (busy) return;

            const notes = reason.value.trim();

            if (
                notes.length < 10 ||
                notes.length > 500
            ) {
                message.textContent =
                    "Enter a reason between 10 and 500 characters.";

                reason.focus();
                return;
            }

            if (!window.confirm(
                ui53("Remove this experience from the public feed?")
            )) {
                return;
            }

            lock(true);

            message.textContent =
                ui53("Removing experience...");

            let removed = false;

            try {

                await requireAdmin();

                const { data, error } =
                    await supabase.rpc(
                        "vt_admin_remove_experience",
                        {
                            p_post_id: post.id,
                            p_reason: notes
                        }
                    );

                if (error) throw error;

                if (
                    data?.success !== true ||
                    data?.removed_from_feed !== true ||
                    data?.status !== "rejected"
                ) {
                    throw new Error("INVALID_RESPONSE");
                }

                removed = true;

            } catch (error) {

                const code = String(
                    error?.message ?? ""
                );

                if (code.includes("ADMIN_REQUIRED")) {
                    message.textContent =
                        ui53("Administrator access is required.");

                } else if (
                    code.includes("POST_NOT_PUBLISHED")
                ) {
                    message.textContent =
                        ui53("This story is no longer published. Refresh the list.");

                } else if (
                    code.includes("SELF_REVIEW_NOT_ALLOWED")
                ) {
                    message.textContent =
                        ui53("A different administrator must review your own story.");

                } else if (
                    code.includes("POST_NOT_FOUND")
                ) {
                    message.textContent =
                        ui53("Experience not found.");

                } else {
                    message.textContent =
                        ui53("Removal could not be confirmed. Check the request response.");
                }

            } finally {
                lock(false);
                previous.disabled = offset === 0;
                next.disabled = !hasMore;
            }

            if (removed) {
                await load(true);
            }
        });

        card.append(
            title,
            type,
            body,
            reasonLabel,
            reason,
            message,
            remove
        );

        return card;
    }

    let hasMore = false;

    async function load(afterRemoval = false) {

        if (busy || !panel.isConnected) return;

        lock(true);

        list.replaceChildren();

        status.textContent =
            ui53("Loading published experiences...");

        pagination.hidden = true;

        try {

            await requireAdmin();

            const { data, error } = await supabase
                .from("experience_posts")
                .select("id,title,content,post_type,created_at")
                .eq("status", "approved")
                .order("created_at", {
                    ascending: false
                })
                .order("id", {
                    ascending: true
                })
                .range(offset, offset + pageSize);

            if (error) throw error;

            if (!panel.isConnected) return;

            const records = data ?? [];

            hasMore = records.length > pageSize;

            if (!records.length && offset > 0) {
                offset = Math.max(0, offset - pageSize);
                lock(false);
                await load(afterRemoval);
                return;
            }

            status.textContent = afterRemoval
                ? ui53("Experience removed successfully.")
                : ui53("Published experiences loaded.");

            if (!records.length) {

                list.append(
                    element(
                        "p",
                        ui53("No published experiences available.")
                    )
                );

            } else {

                records.slice(
                    0,
                    pageSize
                ).forEach(post => {
                    list.append(createStory(post));
                });
            }

            pagination.hidden = !(
                offset > 0 || hasMore
            );

        } catch {

            status.textContent =
                ui53("Unable to load published experiences.");

        } finally {

            lock(false);

            previous.disabled = offset === 0;
            next.disabled = !hasMore;
        }
    }

    refresh.addEventListener("click", () => {
        if (busy) return;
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
