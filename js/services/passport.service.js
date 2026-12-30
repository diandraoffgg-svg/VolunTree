import { supabase } from "../supabase.js";

/* ==========================================
   AUTHENTICATION
   ========================================== */

async function requireUser() {

    const { data, error } =

        await supabase.auth.getUser();

    if (error || !data?.user) {

        throw new Error(
            "Authentication required."
        );

    }

    return data.user;

}


/* ==========================================
   SAFE EXTERNAL AVATAR URL
   ========================================== */

function safeAvatarUrl(value) {

    if (!value) return null;

    try {

        const url = new URL(value);

        return url.protocol === "https:"
            ? url.href
            : null;

    } catch {

        return null;

    }

}


/* ==========================================
   RESOLVE PASSPORT AVATAR
   ========================================== */

async function resolveAvatar(profile) {

    if (profile.avatar_path) {

        const { data, error } =

            await supabase.storage

                .from("avatars")

                .createSignedUrl(

                    profile.avatar_path,

                    900

                );

        if (!error && data?.signedUrl) {

            return data.signedUrl;

        }

    }

    return safeAvatarUrl(
        profile.avatar_url
    );

}


/* ==========================================
   GET DIGITAL PASSPORT
   ========================================== */

export async function getMyPassport() {

    const viewer = await requireUser();

    const { data, error } = await supabase.rpc(

        "get_my_passport"

    );

    if (error) throw error;

    if (!data?.profile || !data?.summary) {

        throw new Error(
            "Invalid passport data."
        );

    }


    // VT41: Profile and Passport must refer to the same signed-in user.
    let avatarUrl = null;
    try {
        const { getMyAvatar } = await import("./image-storage.service.js");
        const own = await getMyAvatar(true);
        if (own.id !== viewer.id) throw new Error("Account changed");
        avatarUrl = own.url;
        if (avatarUrl?.startsWith("blob:")) {
            const show = () => {
                const hero = document.querySelector(".vt-hero.vt-profile .vt-avatar");
                if (!hero) return;
                observer.disconnect();
                const img = new Image();
                img.className = "vt-avatar";
                img.alt = "";
                img.src = avatarUrl;
                hero.replaceWith(img);
            };
            const observer = new MutationObserver(show);
            observer.observe(document.body, { childList: true, subtree: true });
            setTimeout(() => observer.disconnect(), 10000);
        }
    } catch {
        if ((await requireUser()).id !== viewer.id) throw new Error("Account changed");
        try { avatarUrl = await resolveAvatar(data.profile); } catch { /* initials */ }
    }


    return {

        ...data,

        profile: {

            ...data.profile,

            avatar_display_url: avatarUrl

        },

        categories: data.categories ?? [],

        stamps: data.stamps ?? [],

        history: data.history ?? [],

        team: data.team ?? null

    };

}


/* ==========================================
   PASSPORT SUMMARY
   ========================================== */

export async function getPassportSummary() {

    const passport = await getMyPassport();

    return passport.summary;

}


/* ==========================================
   GET STAMPS
   ========================================== */

export async function getMyStamps() {

    const passport = await getMyPassport();

    return passport.stamps;

}


/* ==========================================
   UNLOCKED STAMPS
   ========================================== */

export async function getUnlockedStamps() {

    const stamps = await getMyStamps();

    return stamps.filter(

        stamp => stamp.unlocked === true

    );

}


/* ==========================================
   LOCKED STAMPS
   ========================================== */

export async function getLockedStamps() {

    const stamps = await getMyStamps();

    return stamps.filter(

        stamp => stamp.unlocked === false

    );

}


/* ==========================================
   CATEGORY PROGRESS
   ========================================== */

export async function getCategoryProgress() {

    const passport = await getMyPassport();

    return passport.categories;

}


/* ==========================================
   MISSION HISTORY
   ========================================== */

export async function getMissionHistory() {

    const passport = await getMyPassport();

    return passport.history;

}


/* ==========================================
   POINT HISTORY
   ========================================== */

export async function getPointHistory() {

    const history = await getMissionHistory();

    return history.map(item => ({

        mission_id: item.mission_id,

        mission_slug: item.mission_slug,

        title_en: item.title_en,

        title_id: item.title_id,

        points: item.points_awarded,

        completed_at: item.completed_at

    }));

}