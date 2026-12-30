const copy29 = (en, id) => document.documentElement.lang === "id" ? id : en;
import { supabase } from "../../../js/supabase.js";

const host = document.getElementById("activities");
const status = document.getElementById("status");
const refresh = document.getElementById("refresh");

function label54(code) {
    const options = {
        pending_screening: ["Awaiting safety review", "Menunggu pemeriksaan keamanan"],
        agreement_open: ["Member decision stage", "Tahap keputusan anggota"],
        verified: ["Verified", "Terverifikasi"], rejected: ["Rejected", "Ditolak"],
        cancelled: ["Cancelled", "Dibatalkan"], invalidated: ["No longer valid", "Tidak berlaku lagi"],
        agreed: ["Agreed", "Setuju"], declined: ["Declined", "Menolak"], withdrawn: ["Withdrawn", "Ditarik"],
        pending: ["No decision yet", "Belum memutuskan"]
    };
    return Object.hasOwn(options, code) ? copy29(...options[code]) : String(code || "—");
}

let version = 0;
const guide54 = el("aside");
guide54.style.cssText = "border:1px solid currentColor;padding:16px 20px;border-radius:16px;margin:18px 0;line-height:1.55";
guide54.append(
    el("strong", copy29("Team review guide", "Panduan tinjauan tim")),
    el("p", copy29("Match the proposal ID with independent organizer evidence. Never approve your own team.", "Cocokkan ID usulan dengan bukti independen dari penyelenggara. Jangan menilai tim sendiri.")),
    el("p", copy29("Four agreements indicate consent only. The badge requires an independent review of the organizer, supervision, eligibility, guardian requirements and actual participation.", "Empat persetujuan hanya menunjukkan kesediaan anggota. Lencana memerlukan pemeriksaan independen atas penyelenggara, pendampingan, kelayakan, syarat wali, dan partisipasi nyata."))
);
refresh.before(guide54);

function el(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = String(text);
    return node;
}

async function load() {
    const ticket = ++version;

    refresh.disabled = true;
    host.replaceChildren();
    status.textContent = copy29("Loading...", "Memuat...");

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
            `${data.length} ${copy29("activity records", "catatan kegiatan")}`;

        for (const item of data) {
            const card = el("article");

            card.append(
                el("h2", item.title),
                el("p", item.organization_name || ""),
                el("p", `Status: ${label54(item.status)}`),
                el(
                    "p",
                    `${copy29("Agreements", "Persetujuan")}: ${item.agreed_count}/4`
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
                        ? copy29("Configuration current", "Konfigurasi sesuai")
                        : copy29("Configuration changed", "Konfigurasi berubah")
                ),
                el(
                    "p",
                    item.participation_verified
                        ? copy29("Participation verified", "Partisipasi terverifikasi")
                        : copy29("Participation not verified", "Partisipasi belum terverifikasi")
                )
            );

            const requirements = [
                copy29("Organizer independently confirmed", "Penyelenggara dikonfirmasi secara independen"),
                copy29("Appropriate supervision confirmed", "Pendampingan yang sesuai sudah dikonfirmasi"),
                copy29("All member eligibility revalidated", "Kelayakan semua anggota sudah diperiksa ulang"),
                copy29("Guardian requirements satisfied where applicable", "Persyaratan wali dipenuhi jika berlaku"),
                copy29("Actual participation independently verified", "Partisipasi nyata diverifikasi secara independen")
            ];

            const details54 = el("details");
            const list54 = el("ul");
            for (const requirement of requirements) list54.append(el("li", requirement));
            details54.append(el("summary", copy29("Verification criteria", "Kriteria verifikasi")), list54);
            card.append(details54);
            card.append(el("p", item.participation_review_available === true
                ? copy29("An independent review record exists. Check the participation status above.", "Catatan pemeriksaan tersedia. Periksa status partisipasi di atas.")
                : copy29("No participation review is on record yet.", "Belum ada catatan pemeriksaan partisipasi.")));

            const ref = el("p", "ID · " + item.id);
            ref.style.overflowWrap = "anywhere";
            const info = el("a", copy29("Review organizer and activity", "Periksa penyelenggara dan kegiatan"));
            info.href = "../html/opportunity.html?id=" + encodeURIComponent(item.opportunity_id);
            card.append(ref, info);
            if (["pending_screening", "agreement_open"].includes(item.status)) {
                const screening = item.status === "pending_screening";
                const group = el("fieldset");
                group.style.cssText = "margin-top:1rem;min-width:0;border:1px solid #b4c8bd;border-radius:12px";
                group.append(el("legend", screening ? copy29("Safety review", "Tinjau keamanan") : copy29("Participation review", "Tinjau partisipasi")));
                const checks = requirements.slice(0, screening ? 4 : 5).map(text => {
                    const label = el("label");
                    label.style.cssText = "display:block;margin:10px 0";
                    const input = el("input");
                    input.type = "checkbox";
                    label.append(input, " ", text);
                    group.append(label);
                    return input;
                });
                const reason = el("textarea");
                reason.placeholder = copy29("Review note, 10–500 characters. No personal data.", "Catatan 10–500 karakter. Jangan tulis data pribadi.");
                reason.setAttribute("aria-label", reason.placeholder);
                reason.maxLength = 500;
                reason.style.cssText = "display:block;box-sizing:border-box;width:100%;margin:12px 0";
                const msg = el("p");
                msg.setAttribute("role", "status");
                group.append(reason, msg);
                const decide = (action, label) => {
                    const b = el("button", label);
                    b.type = "button";
                    b.onclick = async () => {
                        if (ticket !== version || group.disabled) return;
                        const note = reason.value.trim();
                        if (note.length < 10 || (action !== "reject" && !checks.every(c => c.checked))) {
                            msg.textContent = copy29("Add a review note and confirm the applicable checks before approval.", "Isi catatan dan konfirmasi semua pemeriksaan sebelum menyetujui.");
                            return;
                        }
                        if (!confirm(label + " — " + item.title + "?")) return;
                        group.disabled = true;
                        try {
                            const auth = await supabase.auth.getUser();
                            if (auth.error || auth.data?.user?.id !== actor || ticket !== version) throw Error();
                            const res = await supabase.rpc("vt_review_team55", {
                                p_id: item.id, p_action: action, p_note: note,
                                p_checks: checks.map(c => c.checked)
                            });
                            if (res.error || !res.data?.success) throw Error();
                            if (ticket === version) await load();
                        } catch {
                            msg.textContent = copy29("Unconfirmed. Reload and check eligibility, dates, reviewer independence and agreements.", "Belum terkonfirmasi. Muat ulang dan periksa kelayakan, tanggal, independensi admin dan persetujuan.");
                            group.disabled = false;
                        }
                    };
                    group.append(b);
                };
                if (item.configuration_current && (screening || Number(item.agreed_count) === 4)) {
                    if (screening) decide("screen", copy29("Open member decisions", "Buka persetujuan anggota"));
                    else decide("verify", copy29("Verify participation and award badge", "Verifikasi partisipasi dan berikan lencana"));
                }
                decide("reject", copy29("Reject proposal", "Tolak usulan"));
                card.append(group);
            }
            host.append(card);
        }

        if (!data.length) {
            host.append(el("p", copy29("No activity records yet.", "Belum ada catatan kegiatan.")));
        }

    } catch (error) {
        if (ticket === version) {
            host.replaceChildren();
            status.textContent =
                copy29("Activity records unavailable. Admin access required.", "Catatan tidak tersedia. Diperlukan akses admin.");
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
        status.textContent = copy29("Reload activities.", "Muat ulang kegiatan.");
        refresh.disabled = false;
    }
});

refresh.addEventListener("click", load);