const copy29=(en,id)=>document.documentElement.lang==="id"?id:en;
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
    status.textContent = copy29("Loading...","Memuat...");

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
            `${data.length} ${copy29("activity records","catatan kegiatan")}`;

        for (const item of data) {
            const card = el("article");

            card.append(
                el("h2", item.title),
                el("p", item.organization_name || ""),
                el("p", `Status: ${item.status}`),
                el(
                    "p",
                    `${copy29("Agreements","Persetujuan")}: ${item.agreed_count}/4`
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
                        ? copy29("Configuration current","Konfigurasi sesuai")
                        : copy29("Configuration changed","Konfigurasi berubah")
                ),
                el(
                    "p",
                    item.participation_verified
                        ? copy29("Participation verified","Partisipasi terverifikasi")
                        : copy29("Participation not verified","Partisipasi belum terverifikasi")
                )
            );

            const requirements = [
                copy29("Organizer independently confirmed","Penyelenggara dikonfirmasi secara independen"),
                copy29("Appropriate supervision confirmed","Pendampingan yang sesuai sudah dikonfirmasi"),
                copy29("All member eligibility revalidated","Kelayakan semua anggota sudah diperiksa ulang"),
                copy29("Guardian requirements satisfied where applicable","Persyaratan wali dipenuhi jika berlaku"),
                copy29("Actual participation independently verified","Partisipasi nyata diverifikasi secara independen")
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
                copy29("Verify contribution","Verifikasi kontribusi")
            );

            verify.type = "button";
            verify.disabled = true;

            card.append(
                el(
                    "p",
                    copy29("Read-only review. Badge awards remain locked.","Hanya dapat ditinjau. Pemberian lencana masih terkunci.")
                ),
                verify
            );

            host.append(card);
        }

        if (!data.length) {
            host.append(el("p", copy29("No activity records yet.","Belum ada catatan kegiatan.")));
        }

    } catch (error) {
        if (ticket === version) {
            host.replaceChildren();
            status.textContent =
                copy29("Activity records unavailable. Admin access required.","Catatan tidak tersedia. Diperlukan akses admin.");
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
        status.textContent = copy29("Reload activities.","Muat ulang kegiatan.");
        refresh.disabled = false;
    }
});

refresh.addEventListener("click", load);