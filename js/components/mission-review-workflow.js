import { supabase } from "../supabase.js";
import { startMission } from "../services/mission.service.js";
import { getMyMissionReview, submitMissionReview, validateReviewSubmission } from "../services/mission-review.service.js";
import { getCompletionPolicy } from "../services/completion-policy.service.js";
import { renderMissionReviewStatus } from "./mission-review-status.js";

// Server policies and authenticated ownership are authoritative.
const LIVE_REVIEW_WRITES = true;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES = [["original_work", "Original work", "Karya asli"], ["learning_material", "Learning material", "Materi belajar"], ["activity_result", "Activity result", "Hasil kegiatan"], ["action_plan", "Action plan", "Rencana aksi"]];
const MIME = ["image/jpeg", "image/png", "image/webp"];
const size = s => Array.from(s.trim()).length;
function el(tag, text = "", cls = "") {
    const n = document.createElement(tag);
    n.textContent = text;
    if (cls) n.className = cls;
    return n;
}

export async function mountReviewMission({ mission, steps, language, ownerId, anchor, login }) {
    const t = (en, id) => language === "id" ? id : en;
    const root = el("section", "", "vt-card vt-review-workflow");
    const body = el("div");
    const message = el("p", "", "vt-notice");
    message.setAttribute("role", "status");
    const refresh = button(t("Refresh status", "Perbarui status"), () => run(load));
    root.append(el("h2", t("Mission verification", "Verifikasi misi")), message, body, refresh);
    anchor.before(root);
    if (!ownerId) {
        refresh.hidden = true;
        body.append(el("p", t("Sign in to view your verification status.", "Masuk untuk melihat status verifikasi.")), button(t("Sign in", "Masuk"), login));
        return;
    }
    let busy = false, disposed = false, review = null, uncertainUpload = null;
    const uploadKey = "vt:pending-evidence:" + ownerId + ":" + mission.id;
    function rememberUpload(value) {
        uncertainUpload = value;
        try {
            if (value) sessionStorage.setItem(uploadKey, JSON.stringify([review.request_id, value]));
            else sessionStorage.removeItem(uploadKey);
        } catch { }
    }
    const alive = () => !disposed && root.isConnected;
    const listener = supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" || session?.user?.id !== ownerId) {
            rememberUpload(null);
            disposed = true;
            body.replaceChildren();
            refresh.disabled = true;
            message.textContent = t("Session changed. Reload this page.", "Sesi berubah. Muat ulang halaman.");
        }
    });
    const observer = new MutationObserver(() => {
        if (!root.isConnected || disposed) {
            disposed = true;
            observer.disconnect();
            listener.data.subscription.unsubscribe();
        }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    async function actor() {
        const a = await supabase.auth.getUser();
        if (!alive() || a.error || a.data?.user?.id !== ownerId) throw Error("SESSION_CHANGED");
    }
    async function rpc(name, args) {
        await actor();
        const { data, error } = await supabase.rpc(name, args);
        await actor();
        if (error) throw Error("RPC_" + (/^[A-Z0-9_]{3,60}$/.test(error.message || "") ? error.message : error.code || "FAILED"));
        return data;
    }
    async function invoke(body, headers = {}) {
        await actor();
        const { data, error } = await supabase.functions.invoke("vt-evidence-upload", { body, headers });
        await actor();
        if (error) {
            const r = error.context;
            let code = r?.status ? "HTTP_" + r.status : "NETWORK_OR_CORS";
            try {
                const result = await r.clone().json();
                if (/^[A-Z0-9_]{3,60}$/.test(result.error || "")) code += "_" + result.error;
            } catch { }
            throw Error("R39_" + code);
        }
        return data;
    }
    function button(label, callback) {
        const b = el("button", label, "vt-button");
        b.type = "button";
        b.onclick = callback;
        return b;
    }
    function field(label, input, parent) {
        const l = el("label", label);
        input.style.display = "block";
        input.style.width = "100%";
        l.append(input); parent.append(l);
        return input;
    }
    function text(label, parent, min, max) {
        const box = el("textarea"); box.rows = 3; box.required = true; box.minLength = min; box.maxLength = max;
        return field(label, box, parent);
    }
    function writable() { return LIVE_REVIEW_WRITES && review?.review_enabled === true; }
    async function run(action) {
        if (busy || !alive()) return;
        busy = true;
        refresh.disabled = true;
        body.inert = true;
        message.textContent = t("Processing...", "Memproses...");
        try {
            const result = await action();
            if (alive()) message.textContent = typeof result === "string" ? result : "";
        } catch (e) {
            if (alive()) { body.querySelectorAll("fieldset").forEach(f => { f.disabled = true; }); }
            if (alive()) {
                const code = /^[A-Z0-9_]{3,90}$/.test(e?.message || "") ? e.message : "UNCONFIRMED";
                const advice = uncertainUpload ? t("Check the previous upload before retrying.", "Periksa unggahan sebelumnya sebelum mengulang.") :
                    t("Refresh status before retrying.", "Perbarui status sebelum mencoba lagi.");
                message.textContent = advice + " [" + code + "]";
            }
            console.warn("Mission review operation:", e?.message || "FAILED");
        } finally {
            busy = false;
            if (alive()) { body.inert = false; refresh.disabled = false; }
        }
    }
    async function load() {
        await actor();
        review = await getMyMissionReview(mission.id);
        await actor();
        if (review.mission_id !== mission.id) throw Error("REVIEW_MISSION_MISMATCH");
        body.replaceChildren(renderMissionReviewStatus(review, language));
        if (!writable()) body.append(el("p", t("Preparation mode: submissions and uploads are locked.", "Mode persiapan: pengajuan dan upload masih terkunci."), "vt-notice"));
        if (review.review_status === "not_started" && review.has_submission === false) {
            const start = button(t("Start mission", "Mulai misi"), () => run(async () => {
                if (!writable()) return;
                await actor(); await startMission(mission.id); await load();
            }));
            start.disabled = !writable(); body.append(start);
        } else if (review.review_status === "pending" && UUID.test(review.request_id || "")) {
            try {
                const [id, upload] = JSON.parse(sessionStorage.getItem(uploadKey) || "[]");
                if (id === review.request_id && UUID.test(upload || "")) uncertainUpload = upload;
            } catch { }
            body.append(el("p", t("1. Request received. 2. Check your private evidence below. 3. A reviewer decides the result.", "1. Pengajuan diterima. 2. Periksa bukti privat di bawah. 3. Peninjau menentukan hasil."), "vt-notice"));
            try { await renderEvidence(review.request_id) }
            catch (e) {
                const code = /^[A-Z0-9_]{3,90}$/.test(e?.message || "") ? e.message : "UNAVAILABLE";
                body.append(el("p", t("Request saved. Evidence list unavailable.", "Pengajuan tersimpan. Daftar bukti belum bisa dibaca.") + " [" + code + "]", "vt-notice"));
            }
        } else if (review.has_submission === true && review.submission_status === "in_progress" && ["not_submitted", "revision_required", "cancelled"].includes(review.review_status)) {
            renderForm();
        } else if (review.submission_status === "completed") {
            const a = el("a", t("View Passport", "Lihat Paspor"), "vt-button"); a.href = "./passport.html"; body.append(a);
        }
    }
    function renderForm() {
        const form = el("form");
        const fields = el("fieldset");
        fields.append(el("legend", t("Completed activities", "Aktivitas yang selesai")));
        const checks = steps.map(step => {
            const label = el("label", "", "vt-step");
            const input = el("input"); input.type = "checkbox";
            label.append(input, el("span", String(step))); fields.append(label); return input;
        });
        const reflection = text(t("Reflection (30-2000 characters)", "Refleksi (30-2000 karakter)"), fields, 30, 2000);
        const evidenceSummary = text(t("Describe your original work (30-2000 characters)", "Jelaskan karya asli (30-2000 karakter)"), fields, 30, 2000);
        fields.append(el("p", t("Do not include names, school identifiers, contact details, health data or locations.", "Jangan sertakan nama, identitas sekolah, kontak, data kesehatan atau lokasi."), "vt-notice"));
        const submit = el("button", t("Submit for review", "Ajukan verifikasi"), "vt-button"); submit.type = "submit"; fields.append(submit);
        fields.disabled = !writable() || !getCompletionPolicy(mission, review).allow_review;
        form.append(fields);
        form.onsubmit = e => {
            e.preventDefault();
            if (!writable() || fields.disabled) return;
            let payload;
            try { payload = validateReviewSubmission({ missionId: mission.id, reflection: reflection.value, evidenceSummary: evidenceSummary.value, completedSteps: checks.map(c => c.checked) }); }
            catch { message.textContent = t("Complete the checklist and both text fields.", "Lengkapi checklist dan kedua kolom teks."); return; }
            if (!confirm(t("Submit for moderator review? No XP is awarded yet.", "Ajukan ke moderator? XP belum diberikan."))) return;
            void run(async () => { await actor(); await submitMissionReview(payload); await load(); });
        };
        body.append(form);
    }
    async function prepareImage(file) {
        if (!file || file.size < 1 || file.size > 2097152 || !MIME.includes(file.type)) throw Error("INVALID_IMAGE");
        const url = URL.createObjectURL(file);
        try {
            const picture = new Image();
            picture.src = url;
            await picture.decode();
            const w = picture.naturalWidth, h = picture.naturalHeight;
            if (!w || !h) throw Error("IMAGE_DECODE");
            if (w * h <= 4000000 && Math.max(w, h) <= 4096) return file;
            const scale = 1600 / Math.max(w, h);
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(w * scale));
            canvas.height = Math.max(1, Math.round(h * scale));
            canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
            const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
            if (!blob || !blob.size || blob.size > 2097152 || !MIME.includes(blob.type)) throw Error("IMAGE_SIZE");
            return blob;
        } finally { URL.revokeObjectURL(url) }
    }
    async function renderEvidence(requestId) {
        const result = await rpc("vt_mission_evidence_list", { p_request_id: requestId });
        if (result?.success !== true || result.request_id !== requestId || result.private_storage !== true || result.public_access !== false || !Array.isArray(result.items) || result.items.length > 3) throw Error("INVALID_EVIDENCE_LIST");
        body.append(el("h3", t("Private evidence", "Bukti privat")));
        const list = el("ul");
        const counter = el("p", t("Files registered: ", "Bukti terdaftar: ") + result.items.length + "/3");
        counter.role = "status"; body.append(counter);
        for (const record of result.items) {
            if (!UUID.test(record.id || "") || !["pending", "accepted", "rejected"].includes(record.review_status)) throw Error("INVALID_EVIDENCE_RECORD");
            const type = TYPES.find(v => v[0] === record.evidence_type);
            const label = type ? t(type[1], type[2]) : t("Evidence", "Bukti");
            const states = { pending: t("Pending", "Menunggu"), accepted: t("Accepted", "Diterima"), rejected: t("Rejected", "Ditolak") };
            list.append(el("li", `${label}: ${states[record.review_status]}`));
        }
        body.append(list, el("p", t("Use only original educational work with no faces, identity documents, private details or identifiable locations. JPEG, PNG or WebP, max 2 MiB.", "Gunakan hanya karya edukasi asli tanpa wajah, dokumen identitas, informasi pribadi atau lokasi yang dapat dikenali. JPEG, PNG atau WebP, maks. 2 MiB."), "vt-notice"));
        if (result.items.length >= 3) { rememberUpload(null); return }
        if (uncertainUpload) {
            const check = button(t("Check previous upload", "Periksa upload sebelumnya"), () => run(async () => {
                const state = await invoke({ mode: "check_upload_status", upload_id: uncertainUpload });
                if (state?.success !== true || state.upload_id !== uncertainUpload) throw Error("UPLOAD_STATUS_UNAVAILABLE");
                if (["registered", "expired", "cancelled"].includes(state.state)) { rememberUpload(null); await load(); return; }
                if (state.state === "awaiting_upload") return t("No file confirmed. Check again after the reservation expires (15 minutes from creation).", "File belum terkonfirmasi. Periksa lagi setelah reservasi berakhir (15 menit sejak dibuat).");
                // Never overwrite or automatically retry an ambiguous upload.
                if (writable() && state.state === "registration_required" && state.recovery_available === true) {
                    const recovered = await invoke({ mode: "recover_upload", upload_id: uncertainUpload });
                    if (recovered?.registered !== true || recovered.points_awarded !== 0) throw Error("RECOVERY_UNCONFIRMED");
                    rememberUpload(null); await load(); return;
                }
                throw Error("UPLOAD_PENDING_OR_INTEGRITY_REVIEW");
            }));
            body.append(check); return;
        }
        const form = el("form"); const fields = el("fieldset");
        const select = el("select"); for (const [value, en, id] of TYPES) select.add(new Option(t(en, id), value));
        field(t("Evidence type", "Jenis bukti"), select, fields);
        const description = text(t("Description (10-500 characters)", "Deskripsi (10-500 karakter)"), fields, 10, 500);
        const file = el("input"); file.type = "file"; file.accept = MIME.join(","); file.required = true; field(t("Original work image", "Gambar karya asli"), file, fields);
        const privacy = el("input"); privacy.type = "checkbox"; privacy.required = true;
        const privacyLabel = el("label"); privacyLabel.append(privacy, el("span", t(" I checked that the image contains no private information.", " Saya sudah memastikan gambar tidak memuat informasi pribadi."))); fields.append(privacyLabel);
        const submit = el("button", t("Upload private evidence", "Unggah bukti privat"), "vt-button"); submit.type = "submit"; fields.append(submit);
        fields.disabled = !writable(); form.append(fields); body.append(form);
        form.onsubmit = e => {
            e.preventDefault();
            if (!writable() || fields.disabled || !privacy.checked) return;
            const selected = file.files?.[0];
            if (!selected || !MIME.includes(selected.type) || selected.size < 1 || selected.size > 2097152 || size(description.value) < 10 || size(description.value) > 500 || !TYPES.some(v => v[0] === select.value)) { message.textContent = t("Invalid file or description.", "File atau deskripsi tidak valid."); return; }
            void run(async () => {
                const image = await prepareImage(selected);
                if (!alive() || !privacy.checked || file.files[0] !== selected) throw Error("FORM_CHANGED");
                const reserve = await rpc("vt_reserve_mission_evidence", { p_request_id: requestId, p_evidence_type: select.value, p_description: description.value.trim() });
                if (reserve?.success !== true || reserve.request_id !== requestId || !UUID.test(reserve.upload_id || "") || reserve.registered !== false || reserve.points_awarded !== 0) throw Error("INVALID_RESERVATION");
                rememberUpload(reserve.upload_id);
                try {
                    const result = await invoke(image, { "Content-Type": image.type, "x-evidence-mode": "upload", "x-upload-id": uncertainUpload });
                    if (result?.success !== true || result.upload_id !== uncertainUpload || !UUID.test(result.evidence_id || "") || result.points_awarded !== 0) throw Error("UPLOAD_UNCONFIRMED");
                    const confirmed = await rpc("vt_mission_evidence_list", { p_request_id: requestId });
                    if (confirmed?.success !== true || confirmed.request_id !== requestId || !confirmed.items?.some(x => x.id === result.evidence_id)) throw Error("REGISTRATION_UNCONFIRMED");
                    rememberUpload(null);
                    file.value = "";
                    await load();
                    return t("Image registered. Wait for the moderator.", "Gambar terdaftar. Tunggu pemeriksaan moderator.");
                } catch (e) {
                    file.value = "";
                    if (uncertainUpload && alive()) try { await load() } catch { }
                    throw e;
                }
            });
        };
    }
    await run(load);
}
