import { client, connectNavigation, signIn } from "./data.js";

const field = id => document.getElementById(id);
const form = field("profile-form");
const fields = field("fields");
const photo = field("photo");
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
    fields.disabled = true;
    form.reset();
    savedAvatar = null;
    clearPreview();
    renderIdentity();
    google.hidden = Boolean(user);
    if (!user) return report("Sign in to create or edit your profile.");
    report("Loading your profile…");
    try {
        const { data, error } = await client.from("community_profiles")
            .select("display_name,bio,avatar").eq("user_id", user.id).maybeSingle();
        if (current !== generation) return;
        if (error) throw error;
        field("name").value = data?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || "";
        field("email").value = user.email || "";
        field("bio").value = data?.bio || "";
        savedAvatar = data?.avatar || null;
        renderIdentity();
        fields.disabled = false;
        report("");
    } catch {
        if (current === generation) report("Your profile could not be loaded. Refresh to try again.");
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
    fields.disabled = true;
    report("Saving your profile…");
    try {
        const file = photo.files[0];
        const avatar = file ? await squareThumbnail(file) : savedAvatar;
        if (current !== generation) return;
        const { error } = await client.from("community_profiles").upsert({
            user_id: accountId,
            display_name: displayName,
            bio: field("bio").value.trim(),
            avatar
        }, { onConflict: "user_id" });
        if (current !== generation) return;
        if (error) throw error;
        savedAvatar = avatar;
        clearPreview();
        photo.value = "";
        renderIdentity();
        report("Profile saved.");
    } catch {
        if (current === generation) report("Your profile could not be saved. Check your connection and selected photo, then try again.");
    } finally {
        if (current === generation) fields.disabled = false;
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
