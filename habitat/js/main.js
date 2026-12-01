import {
    checkAdminAccess,
    getAdminProfile,
    signOut,
    redirectToLogin,
    onAuthStateChange
} from "./auth.js";

import {
    registerRoute,
    initializeRouter,
    destroyRouter
} from "./router.js";

import {
    setState,
    resetState
} from "./state.js";

import {
    updateNavigation
} from "./components/navigation.js";

import {
    renderWorkspace as renderWorkspaceDashboard
} from "./views/workspace.js";

import {
    renderCollections
} from "./views/collections.js";

import {
    renderReview
} from "./views/review.js";

import {
    renderInsights
} from "./views/insights.js";

import {
    renderSystem
} from "./views/system.js";

import {
    closeInspector
} from "./components/inspector.js";

/* ==========================================
   DOM REFERENCES
   ========================================== */

const appShell =
    document.getElementById("app-shell");

const appLoading =
    document.getElementById("app-loading");

const loadingMessage =
    document.getElementById("app-loading-message");

const spinner =
    document.getElementById("app-spinner");

const returnLogin =
    document.getElementById("return-login");

const mainContent =
    document.getElementById("main-content");

const logoutButton =
    document.getElementById("logout-btn");

let authSubscription = null;

/* ==========================================
   TEMPORARY WORKSPACE CONFIGURATION
   ========================================== */

const workspacePages = {
    workspace: {
        name: "Workspace",
        title: "Your ecosystem, at a glance.",
        description:
            "Welcome to your data management workspace.",
        icon: "layout-dashboard",
        message:
            "Your workspace dashboard will be available here."
    },

    collections: {
        name: "Collections",
        title: "Explore your collections.",
        description:
            "Manage the data behind your ecosystem.",
        icon: "layers",
        message:
            "Your database collections will be available here."
    },

    review: {
        name: "Review",
        title: "Make every contribution count.",
        description:
            "Review and moderate community contributions.",
        icon: "clipboard-check",
        message:
            "Your moderation workspace will be available here."
    },

    insights: {
        name: "Insights",
        title: "Understand your impact.",
        description:
            "Discover meaningful insights from your data.",
        icon: "chart-no-axes-combined",
        message:
            "Your analytics dashboard will be available here."
    },

    system: {
        name: "System",
        title: "Keep your ecosystem healthy.",
        description:
            "Monitor database health and system activity.",
        icon: "server",
        message:
            "Your system monitoring tools will be available here."
    }
};

/* ==========================================
   ICONS
   ========================================== */

function refreshIcons() {
    window.lucide?.createIcons();
}

/* ==========================================
   RENDER TEMPORARY WORKSPACE
   ========================================== */

function renderWorkspace(route) {
    const page = workspacePages[route.page];

    if (!page) return;

    updateNavigation(route.page);

    document.title =
        `${page.name} | VolunTree Habitat`;

    const header = document.createElement("header");
    header.className = "page-header";

    const breadcrumb = document.createElement("p");
    breadcrumb.className = "breadcrumb";
    breadcrumb.textContent = `Habitat / ${page.name}`;

    const title = document.createElement("h1");
    title.className = "page-title";
    title.textContent = page.title;

    const description = document.createElement("p");
    description.className = "page-description";
    description.textContent = page.description;

    header.append(
        breadcrumb,
        title,
        description
    );

    const card = document.createElement("section");
    card.className = "card empty-state";

    const icon = document.createElement("i");
    icon.setAttribute("data-lucide", page.icon);
    icon.setAttribute("aria-hidden", "true");

    const heading = document.createElement("h2");
    heading.textContent = page.name;

    const message = document.createElement("p");
    message.textContent = page.message;

    card.append(icon, heading, message);

    mainContent.replaceChildren(header, card);

    refreshIcons();
}

/* ==========================================
   ADMINISTRATOR PROFILE
   ========================================== */

function renderProfile(profile) {
    const name =
        document.getElementById("admin-name");

    const avatar =
        document.getElementById("admin-avatar");

    const initials =
        document.getElementById("admin-initials");

    const displayName =
        profile.display_name || "Administrator";

    name.textContent = displayName;

    initials.textContent = displayName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0))
        .join("")
        .toUpperCase();

    avatar.hidden = true;
    initials.hidden = false;

    if (!profile.avatar_url) return;

    try {
        const url = new URL(profile.avatar_url);

        if (url.protocol !== "https:") return;

        avatar.onload = () => {
            avatar.hidden = false;
            initials.hidden = true;
        };

        avatar.onerror = () => {
            avatar.hidden = true;
            initials.hidden = false;
        };

        avatar.src = url.href;

    } catch {
        // Use initials when avatar URL is invalid.
    }
}

/* ==========================================
   REGISTER APPLICATION ROUTES
   ========================================== */


function setupRoutes() {

    /* WORKSPACE */

    registerRoute(
        "workspace",
        async () => {

            closeInspector();

            updateNavigation("workspace");

            document.title =
                "Workspace | VolunTree Habitat";

            await renderWorkspaceDashboard(
                mainContent
            );
        }
    );

    /* COLLECTIONS */

    registerRoute(
        "collections",
        async route => {

            closeInspector();

            updateNavigation("collections");

            document.title =
                "Collections | VolunTree Habitat";

            await renderCollections(
                mainContent,
                route
            );
        }
    );

    /* REVIEW */

    registerRoute(
        "review",
        async () => {

            closeInspector();

            updateNavigation("review");

            document.title =
                "Review | VolunTree Habitat";

            await renderReview(
                mainContent
            );
        }
    );

    /* INSIGHTS */

    registerRoute(
        "insights",
        async () => {

            closeInspector();

            updateNavigation("insights");

            document.title =
                "Insights | VolunTree Habitat";

            await renderInsights(
                mainContent
            );
        }
    );

    /* SYSTEM */

    registerRoute(
        "system",
        async () => {

            closeInspector();

            updateNavigation("system");

            document.title =
                "System | VolunTree Habitat";

            await renderSystem(
                mainContent
            );
        }
    );
}
/* ==========================================
   CLEAR PROTECTED CONTENT
   ========================================== */

function clearApplication() {
    closeInspector();

    appShell.hidden = true;

    mainContent.replaceChildren();

    destroyRouter();

    resetState();
}

/* ==========================================
   ERROR HANDLING
   ========================================== */

function showApplicationError(message) {
    clearApplication();

    appLoading.hidden = false;
    spinner.hidden = true;
    loadingMessage.textContent = message;
    returnLogin.hidden = false;
}

/* ==========================================
   AUTHENTICATION MONITORING
   ========================================== */

function monitorAuthentication() {
    authSubscription = onAuthStateChange(
        (event, session) => {

            if (event === "SIGNED_OUT" || !session) {
                clearApplication();
                redirectToLogin();
            }
        }
    );
}

/* ==========================================
   LOGOUT
   ========================================== */

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    try {
        await signOut();

        clearApplication();
        redirectToLogin();

    } catch (error) {
        console.error(error);

        alert("Unable to sign out. Please try again.");

        logoutButton.disabled = false;
    }
});

/* ==========================================
   ACCESSIBILITY
   ========================================== */

document.getElementById("skip-to-content")
    .addEventListener("click", event => {
        event.preventDefault();
        mainContent.focus();
    });

/* ==========================================
   INITIALIZE APPLICATION
   ========================================== */

async function initializeApplication() {
    try {
        const access = await checkAdminAccess();

        if (!access.isAuthenticated || !access.isAdmin) {
            redirectToLogin();
            return;
        }

        loadingMessage.textContent =
            "Loading administrator profile...";

        const profile = await getAdminProfile();

        setState({
            user: access.user,
            profile,
            initialized: true
        });

        renderProfile(profile);

        setupRoutes();

    monitorAuthentication();

    appLoading.hidden = true;
    appShell.hidden = false;

    await initializeRouter();

    refreshIcons();

    } catch (error) {
        console.error(error);

        showApplicationError(
            "Unable to initialize Habitat. Please sign in again."
        );
    }
}

window.addEventListener("load", refreshIcons);

window.addEventListener("pagehide", event => {
    if (!event.persisted) {
        authSubscription?.unsubscribe();
    }
});

initializeApplication();