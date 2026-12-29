import { supabase } from "../../js/supabase.js";

const LOGIN_URL = new URL(
    "../login.html",
    import.meta.url
);

const WORKSPACE_URL = new URL(
    "../index.html",
    import.meta.url
);

/* ==========================================
   GET CURRENT SESSION
   ========================================== */

export async function getSession() {
    const { data, error } =
        await supabase.auth.getSession();

    if (error) throw error;

    return data.session;
}

/* ==========================================
   CHECK ADMINISTRATOR ACCESS
   ========================================== */

export async function checkAdminAccess() {
    const session = await getSession();

    if (!session) {
        return {
            isAuthenticated: false,
            isAdmin: false,
            user: null
        };
    }

    const { data, error } =
        await supabase.rpc("is_admin");

    if (error) throw error;

    return {
        isAuthenticated: true,
        isAdmin: data === true,
        user: session.user
    };
}

/* ==========================================
   REQUIRE ADMINISTRATOR
   ========================================== */

export async function requireAdmin() {
    const access = await checkAdminAccess();

    if (!access.isAuthenticated) {
        throw new Error(
            "Authentication required."
        );
    }

    if (!access.isAdmin) {
        throw new Error(
            "Access denied: admin only."
        );
    }

    return access.user;
}

/* ==========================================
   GOOGLE AUTHENTICATION
   ========================================== */

export async function signInWithGoogle() {
    const { data, error } =
        await supabase.auth.signInWithOAuth({
            provider: "google",

            options: {
                redirectTo: LOGIN_URL.href,

                queryParams: {
                    prompt: "select_account"
                }
            }
        });

    if (error) throw error;

    return data;
}

/* ==========================================
   SIGN OUT
   ========================================== */

export async function signOut() {
    const { error } =
        await supabase.auth.signOut({
            scope: "local"
        });

    if (error) throw error;
}

/* ==========================================
   NAVIGATION HELPERS
   ========================================== */

export function redirectToLogin() {
    window.location.replace(LOGIN_URL.href);
}

export function redirectToWorkspace() {
    window.location.replace(WORKSPACE_URL.href);
}

/* ==========================================
   AUTH STATE LISTENER
   ========================================== */

export function onAuthStateChange(callback) {
    const { data } =
        supabase.auth.onAuthStateChange(
            (event, session) => {
                callback(event, session);
            }
        );

    return data.subscription;
}

/* ==========================================
   ADMINISTRATOR PROFILE
   ========================================== */

export async function getAdminProfile() {
    return profileFor(await requireAdmin());
}

// Single access check for this startup only. Never accept an access object from callers.
export async function openWorkspace() {
    const access = await checkAdminAccess();
    if (!access.isAuthenticated || !access.isAdmin) return null;
    const profile = await profileFor(access.user);
    const current = await getSession();
    if (!current || current.user.id !== access.user.id || profile.id !== current.user.id) {
        throw Error("Session changed. Reload to continue.");
    }
    return { user: current.user, profile };
}

async function profileFor(user) {

    const { data, error } = await supabase
        .from("profiles")
        .select(`
            id,
            display_name,
            avatar_url,
            role,
            created_at
        `)
        .eq("id", user.id)
        .single();

    if (error) throw error;

    return data;
}