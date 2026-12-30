import { t } from "./i18n.js";
import { client, signIn } from "./data.js";
import { getMyProfile, updateMyProfile } from "./services/profile.service.js";
import { getMyAvatar, uploadAvatar } from "./services/image-storage.service.js";
import { getMyBio, updateMyBio } from "./services/profile-ui.service.js";
import { getCurrentUser, signOut, subscribeToSession } from "./services/auth.service.js";


const birth = document.getElementById("birthday");
birth.max = new Date().toISOString().slice(0, 10);
birth.defaultValue = birth.value;
const field = id => document.getElementById(id);
const form = field("profile-form");
const fields = field("fields");
const photo = field("photo");
const upload = field("upload");
const logout = field("logout");
const google = field("google");
const report = message => { field("profile-status").textContent = message; };
let accountId;
let generation = 0;
let savedAvatar = null;
let previewUrl = null;
let savedName = "";
let savedBio = "";
let bioAvailable = false;
let saving = false;
let avatarTimer;

function renderIdentity() {
    const name = field("name").value.trim() || t("Community profile");
    field("profile-name").textContent = name;
    field("profile-bio").textContent = field("bio").value.trim();
    const portrait = field("portrait");
    const initials = name.split(/\s+/u).slice(0, 2)
        .map(word => Array.from(word)[0]).join("").toLocaleUpperCase();
    portrait.textContent = initials;
    const source = previewUrl || savedAvatar;
    if (!source) return;
    const image = new Image();
    image.alt = "";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => {
        if (portrait.firstChild === image) portrait.textContent = initials;
    };
    image.src = source;
    portrait.replaceChildren(image);
}

function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
}

function publishProfile() {
    window.dispatchEvent(new CustomEvent("profile-saved", {
        detail: { userId: accountId, name: savedName, avatar: savedAvatar }
    }));
}

async function refreshAvatar(version, expected) {
    const avatar = await getMyAvatar(true);
    if (version !== generation) return;
    if (avatar.id !== accountId || (expected && (avatar.avatar_path !== expected || !avatar.url)))
        throw new Error("READBACK");
    savedAvatar = avatar.url;
    renderIdentity();
    publishProfile();
    clearTimeout(avatarTimer);
    if (avatar.avatar_path) {
        avatarTimer = setTimeout(() => {
            if (document.hidden) return;
            refreshAvatar(version).catch(() => { });
        }, 240000);
    }
}

document.addEventListener("visibilitychange", () => {
    if (!document.hidden && accountId && !saving) {
        refreshAvatar(generation).catch(() => { });
    }
});

upload.addEventListener("click", () => photo.click());
photo.addEventListener("change", () => {
    clearPreview();
    const file = photo.files[0];
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size === 0 || file.size > 2 * 1024 ** 2)) {
        photo.value = "";
        report(t("Choose a JPG, PNG or WebP file up to 2 MiB."));
    } else {
        if (file) previewUrl = URL.createObjectURL(file);
        report(file ? (document.documentElement.lang === "id" ? "Pratinjau saja. Tekan Simpan perubahan untuk mengunggah foto." : "Preview only. Press Save changes to upload.") : "");
    }
    renderIdentity();
});
field("name").addEventListener("input", renderIdentity);
field("bio").addEventListener("input", renderIdentity);

async function openProfile(user) {
    const nextId = user?.id ?? null;
    if (accountId === nextId) return;
    accountId = nextId;
    const version = ++generation;
    clearTimeout(avatarTimer);
    upload.disabled = fields.disabled = true;
    field("bio").disabled = true;
    form.reset();
    photo.value = "";
    savedAvatar = null;
    savedName = savedBio = "";
    bioAvailable = false;
    clearPreview();
    renderIdentity();
    google.hidden = Boolean(user);
    logout.hidden = !user;
    if (!user) return report(t("Sign in to create or edit your profile."));
    const identity = user.identities?.find(item => item.provider === "google");
    field("email").value = identity?.identity_data?.email || user.email || "";
    field("name").value = user.user_metadata?.full_name || user.user_metadata?.name || "";
    savedAvatar = user.user_metadata?.avatar_url || null;
    renderIdentity();
    report(t("Loading your profile…"));
    const [profileResult, bioResult, avatarResult] = await Promise.allSettled([
        getMyProfile(), getMyBio(), getMyAvatar(true)
    ]);
    if (version !== generation) return;
    if (profileResult.status === "rejected") {
        report(t("Profile details could not be loaded. Refresh to retry."));
        return;
    }
    savedName = profileResult.value.display_name ?? "";
    field("name").value = savedName || field("name").value;
    const notes = [];
    if (bioResult.status === "fulfilled") {
        bioAvailable = bioResult.value.available;
        savedBio = bioResult.value.value;
        field("bio").value = savedBio;
        if (!bioAvailable) notes.push(t("Bio is unavailable in the current database."));
    } else {
        notes.push(t("Bio could not be loaded. Refresh to retry."));
    }
    field("bio").disabled = !bioAvailable;
    if (avatarResult.status === "fulfilled") {
        savedAvatar = avatarResult.value.url;
        if (avatarResult.value.avatar_path) {
            avatarTimer = setTimeout(() => refreshAvatar(version).catch(() => { }), 240000);
        }
    } else {
        notes.push(t("Your saved photo could not be loaded. Refresh to retry."));
    }
    renderIdentity();
    upload.disabled = fields.disabled = false;
    publishProfile();
    report(notes.join(" "));
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (fields.disabled || !accountId || saving || !form.reportValidity()) return;
    const name = field("name").value.trim();
    if (name.length < 2 || name.length > 80) {
        field("name").focus();
        return report(t("Use 2–80 characters for your display name."));
    }
    const bio = field("bio").value.trim();
    const file = photo.files[0];
    const version = generation;
    const completed = [];
    let step = "PROFILE";
    saving = true;
    upload.disabled = fields.disabled = logout.disabled = true;
    report(t("Saving your profile…"));
    try {
        if (name !== savedName) {
            const profile = await updateMyProfile({ display_name: name });
            if (version !== generation) return;
            savedName = profile.display_name;
            field("name").value = savedName;
            completed.push(t("Display name saved."));
            publishProfile();
        }
        if (bioAvailable && bio !== savedBio) {
            const updatedBio = await updateMyBio(bio);
            if (version !== generation) return;
            savedBio = updatedBio;
            field("bio").value = savedBio;
            completed.push(t("Bio saved."));
        }
        if (file) {
            step = "UPLOAD";
            const avatar = await uploadAvatar(file);
            if (version !== generation) return;
            step = "READBACK";
            if (!avatar.avatar_path) throw new Error("READBACK");
            // The upload has committed. Clear selection before resolving its temporary URL.
            photo.value = "";
            clearPreview();
            await refreshAvatar(version, avatar.avatar_path);
            completed.push(t("Photo saved."));
            if (version !== generation) return;
            if (avatar.cleanupPending) completed.push(t("Previous photo cleanup is pending."));
        }
        renderIdentity();
        step = "SETUP";
        const { error } = await client.rpc("vt_setup", { p_date: birth.value });
        if (error) throw error;
        if (version !== generation) return;
        let back; try {
            back = sessionStorage.getItem("vt.setupReturn");
            sessionStorage.removeItem("vt.setupReturn");
        } catch { back = null; }
        const destination = new URL(back || "./passport.html", location.href);
        const safe = destination.origin === location.origin &&
            /^\w[\w-]*\.html$/.test(destination.pathname.split("/").pop()) &&
            new URL(".", destination).pathname === new URL(".", location.href).pathname;
        if (safe && back) location.replace(destination.href);
        else { history.replaceState(null, "", "./passport.html"); location.reload(); }
    } catch (err) {
        if (version === generation) {
            if (err?.uploadedPath) step = "LINK";
            const fault = err?.cause || err;
            const code = String(fault?.statusCode || fault?.status || fault?.code || "");
            const tag = "[VT41 " + step + (/^[A-Z0-9]{2,10}$/.test(code) ? " " + code : "") + "]";
            const msg = {
                PROFILE: ["Profil gagal disimpan.", "Profile save failed."],
                UPLOAD: ["Unggahan belum terkonfirmasi.", "Upload unconfirmed."],
                LINK: ["Foto terkirim, tetapi tautan profil belum terkonfirmasi.", "Upload sent, profile link unconfirmed."],
                READBACK: ["Foto belum dapat dibaca kembali. Muat ulang sebelum mencoba lagi.", "Photo unavailable. Refresh before retrying."],
                SETUP: ["Penyimpanan data akun belum terkonfirmasi.", "Account update unconfirmed."]
            };
            report([...completed, tag, msg[step][document.documentElement.lang === "id" ? 0 : 1]].join(" "));
        }
    } finally {
        saving = false;
        if (version === generation) upload.disabled = fields.disabled = logout.disabled = false;
    }
});

logout.addEventListener("click", async () => {
    logout.disabled = true;
    try {
        await signOut();
        location.replace("./index.html");
    } catch {
        report(t("Sign-out could not be completed. Please try again."));
        logout.disabled = false;
    }
});

google.addEventListener("click", async () => {
    google.disabled = true;
    try {
        await signIn();
    } catch {
        report(t("Google sign-in could not be started. Please try again."));
        google.disabled = false;
    }
});


if (client) {
    let authRevision = 0;
    subscribeToSession(({ user }) => {
        ++authRevision;
        setTimeout(() => openProfile(user), 0);
    });
    const initialRevision = authRevision;
    getCurrentUser().then(user => {
        if (initialRevision === authRevision) return openProfile(user);
    }).catch(() => report(t("Your session could not be loaded. Refresh to retry.")));
} else {
    report(t("Account settings are available when VolunTree is connected to Supabase."));
}

window.addEventListener('before-language-change', event => {
    const changed = birth.value !== birth.defaultValue || field('name').value.trim() !== savedName ||
        (bioAvailable && field('bio').value.trim() !== savedBio) || photo.files.length;
    if (accountId && changed && !confirm(t('Switch languages and discard unsaved profile changes?'))) {
        event.preventDefault();
    }
});
