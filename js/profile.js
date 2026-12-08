import { client, connectNavigation, signIn } from "./data.js";

const field = id => document.getElementById(id);
const form = field("profile-form");
const fields = field("fields");
const photo = field("photo");
const upload = field("upload");
const logout = field("logout");
upload.addEventListener("click", () => photo.click());
const google = field("google");
const report = message => { field("profile-status").textContent = message; };
let accountId;
let generation = 0;
let savedAvatar = null;
let previewUrl = null;

function renderIdentity() {
    const name = field("name").value.trim() || "Community profile";
    field("profile-name").textContent = name;
    field("profile-bio").textContent = field("bio").value.trim();
    const portrait = field("portrait");
    portrait.textContent = name.split(/\s+/u).slice(0, 2)
        .map(word => Array.from(word)[0]).join("").toLocaleUpperCase();
    const source = previewUrl || savedAvatar;
    if (source) {
        const image = new Image();
        image.alt = "";
        image.referrerPolicy = "no-referrer";
        image.onerror = () => {
            if (portrait.firstChild === image) portrait.textContent = name.slice(0, 1).toUpperCase();
        };
        image.src = source;
        portrait.replaceChildren(image);
    }
}

function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
}

photo.addEventListener("change", () => {
    clearPreview();
    const file = photo.files[0];
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 ** 2)) {
        photo.value = "";
        report("Choose a JPG, PNG or WebP file up to 5 MB.");
    } else {
        if (file) previewUrl = URL.createObjectURL(file);
        report("");
    }
    renderIdentity();
});
field("name").addEventListener("input", renderIdentity);
field("bio").addEventListener("input", renderIdentity);

async function squareThumbnail(file) {
    const bitmap = await createImageBitmap(file);
    try {
        const size = Math.min(bitmap.width, bitmap.height);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 192;
        const context = canvas.getContext("2d");
        context.fillStyle = "#e8efde";
        context.fillRect(0, 0, 192, 192);
        context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2,
            size, size, 0, 0, 192, 192);
        return canvas.toDataURL("image/jpeg", 0.78);
    } finally {
        bitmap.close();
    }
}

async function openProfile(user) {
    const nextId = user?.id ?? null;
    if (accountId === nextId) return;
    accountId = nextId;
    const current = ++generation;
    upload.disabled = fields.disabled = true;
    form.reset();
    photo.value = "";
    savedAvatar = null;
    clearPreview();
    renderIdentity();
    google.hidden = Boolean(user);
    logout.hidden = !user;
    if (!user) return report("Sign in to create or edit your profile.");
    const googleIdentity = user.identities?.find(identity => identity.provider === "google");
    field("email").value = googleIdentity?.identity_data?.email || user.email || "";
    field("name").value = user.user_metadata?.full_name || user.user_metadata?.name || "";
    savedAvatar = user.user_metadata?.avatar_url || null;
    renderIdentity();
    report("Loading your profile…");
    try {
        const { data, error } = await client.from("profiles")
            .select("display_name,bio,community_portrait,avatar_url").eq("id", user.id).maybeSingle();
        if (current !== generation) return;
        if (error) throw error;
        field("name").value = data?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || "";

        field("bio").value = data?.bio || "";
        savedAvatar = data?.community_portrait || data?.avatar_url || savedAvatar;
        renderIdentity();
        upload.disabled = fields.disabled = false;
        report("");
    } catch {
        if (current === generation) report("Profile details could not be loaded. Check the connection and profile migration, then refresh.");
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (fields.disabled || !accountId) return;
    const current = generation;
    const displayName = field("name").value.trim();
    if (!displayName) {
        field("name").focus();
        return report("Enter a display name.");
    }
    upload.disabled = fields.disabled = true;
    report("Saving your profile…");
    try {
        const file = photo.files[0];
        const thumbnail = file ? await squareThumbnail(file) : null;
        if (current !== generation) return;
        const { error } = await client.rpc("save_voluntree_profile", {
            member_name: displayName,
            member_bio: field("bio").value.trim(),
            new_portrait: thumbnail
        });
        if (current !== generation) return;
        if (error) throw error;
        savedAvatar = thumbnail || savedAvatar;
        window.dispatchEvent(new CustomEvent("profile-saved", {
            detail: { userId: accountId, name: displayName, avatar: savedAvatar }
        }));
        clearPreview();
        photo.value = "";
        renderIdentity();
        report("Profile saved.");
    } catch {
        if (current === generation) report("Your profile could not be saved. Check your connection and selected photo, then try again.");
    } finally {
        if (current === generation) upload.disabled = fields.disabled = false;
    }
});

logout.addEventListener("click", async () => {
    logout.disabled = true;
    try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
        location.replace("./index.html");
    } catch {
        report("Sign-out could not be completed. Please try again.");
        logout.disabled = false;
    }
});

connectNavigation(report);
if (client) {
    client.auth.onAuthStateChange((_event, session) => {
        // Start the profile query after the auth callback releases its lock.
        setTimeout(() => openProfile(session?.user), 0);
    });
    google.addEventListener("click", () => signIn().catch(() => report("Google sign-in could not be started.")));
} else {
    report("Account settings are available when VolunTree is connected to Supabase.");
}
