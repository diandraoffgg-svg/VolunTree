import { ui53 } from "./habitat-id53.js";


import "./locale29.js?v=final40";
import {
    openWorkspace,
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
} from "./views/workspace.js?v=final40";









import {
    closeInspector
} from "./components/inspector.js";

import {
    initializeCommandPalette,
    destroyCommandPalette,
    closeCommandPalette
} from "./components/command-palette.js";

import {
    initializeAccessibility,
    destroyAccessibility,
    handleRouteAccessibility
} from "./utils/accessibility.js";

import {
    toast,
    clearToasts
} from "./components/toast.js";

import {
    closeConfirmation
} from "./components/modal.js";

import {
    reportError
} from "./utils/errors.js";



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
            ui53("Welcome to your data management workspace."),
        icon: "layout-dashboard",
        message:
            ui53("Your workspace dashboard will be available here.")
    },

    collections: {
        name: "Collections",
        title: ui53("Explore your collections."),
        description:
            ui53("Manage the data behind your ecosystem."),
        icon: "layers",
        message:
            ui53("Your database collections will be available here.")
    },

    review: {
        name: "Review",
        title: ui53("Make every contribution count."),
        description:
            "Review and moderate community contributions.",
        icon: "clipboard-check",
        message:
            ui53("Your moderation workspace will be available here.")
    },

    insights: {
        name: "Insights",
        title: ui53("Understand your impact."),
        description:
            ui53("Discover meaningful insights from your data."),
        icon: "chart-no-axes-combined",
        message:
            ui53("Your analytics dashboard will be available here.")
    },

    system: {
        name: "System",
        title: ui53("Keep your ecosystem healthy."),
        description:
            ui53("Monitor database health and system activity."),
        icon: "server",
        message:
            ui53("Your system monitoring tools will be available here.")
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



let routeRequestId = 0;
function setupRoutes() {

    // VT_LITE_01
    routeRequestId++;
    function lazyView(load, name) {
        return async (...args) => {
            const id = routeRequestId;
            const current = () => id === routeRequestId && !appShell.hidden;
            const status = document.createElement('p');
            status.setAttribute('role', 'status');
            const indo = document.documentElement.lang.startsWith('id');
            status.textContent = indo ? 'Memuat halaman…' : 'Loading page…';
            mainContent.replaceChildren(status);
            let view;
            try {
                let timer;
                try {
                    const deadline = new Promise((_, reject) => {
                        timer = setTimeout(() => reject(Error("Module timeout")), 20000);
                    });
                    view = (await Promise.race([load(), deadline]))[name];
                } finally { clearTimeout(timer); }
                if (typeof view !== 'function') throw Error(name);
            } catch {
                if (!current()) return;
                status.textContent = indo ? 'Halaman gagal dimuat. ' : 'Page failed to load. ';
                const retry = document.createElement('button');
                retry.textContent = indo ? 'Coba lagi' : 'Retry';
                retry.onclick = () => location.reload();
                status.append(retry);
                return;
            }
            if (current()) return view(...args);
        };
    }
    const renderInbox = lazyView(() => import("./views/inbox.js?v=final40"), "renderInbox");
    const renderCollections = lazyView(() => import("./views/collections.js"), "renderCollections");
    const renderReview = lazyView(() => import("./views/review.js?v=willow29"), "renderReview");
    const renderInsights = lazyView(() => import("./views/insights.js"), "renderInsights");
    const renderSystem = lazyView(() => import("./views/system.js"), "renderSystem");
    const renderExplorer = lazyView(() => import("./views/explorer.js?v=final40"), "renderExplorer");

    const routes = [
        { key: "inbox", title: "Inbox", render: renderInbox },
        {
            key: "workspace",
            title: "Workspace",
            render: renderWorkspaceDashboard
        },
        {
            key: "collections",
            title: "Collections",
            render: renderCollections
        },
        {
            key: "review",
            title: "Review",
            render: renderReview
        },
        {
            key: "insights",
            title: "Insights",
            render: renderInsights
        },
        {
            key: "system",
            title: "System",
            render: renderSystem
        }
    ];

    routes.forEach(config => {
        registerRoute(
            config.key,
            async route => {
                const current = ++routeRequestId;

                closeCommandPalette();
                closeInspector();

                updateNavigation(config.key);

                document.title =
                    `${config.title} | VolunTree Habitat`;

                await config.render(
                    mainContent,
                    route
                );

                if (
                    current !== routeRequestId ||
                    mainContent.getClientRects().length === 0
                ) {
                    return;
                }

                if (!document.querySelector("dialog[open]")) {
                    handleRouteAccessibility({
                        focus:
                            document.activeElement === document.body ||
                            document.activeElement === mainContent
                    });
                }
            }
        );
    });

    // ==========================================
    // EXPLORER ROUTE INTEGRATION
    // ==========================================

    registerRoute(
        "explorer",
        async route => {
            const current = ++routeRequestId;

            closeCommandPalette();
            closeInspector();

            updateNavigation("explorer");

            document.title =
                "Explorer | VolunTree Habitat";

            await renderExplorer(route.segments[0]);
            if (current === routeRequestId && location.hash === "#explorer/missions") {
                requestAnimationFrame(() => {
                    if (current === routeRequestId) document.getElementById("vt-mission-review-center")?.scrollIntoView({ block: "start" });
                });
            }

            if (
                current !== routeRequestId ||
                mainContent.getClientRects().length === 0
            ) {
                return;
            }

            if (!document.querySelector("dialog[open]")) {
                handleRouteAccessibility({
                    focus:
                        document.activeElement === document.body ||
                        document.activeElement === mainContent
                });
            }
        }
    );
}
/* ==========================================
   CLEAR PROTECTED CONTENT
   ========================================== */

function clearApplication() {

    closeConfirmation();
    clearToasts();

    destroyCommandPalette();
    destroyAccessibility();

    closeInspector();

    appShell.hidden = true;

    mainContent.replaceChildren();

    routeRequestId++;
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
    if (!document.getElementById("vt-reload")) {
        const button = document.createElement("button");
        button.id = "vt-reload";
        button.textContent = document.documentElement.lang.startsWith("id") ? "Coba lagi" : "Retry";
        button.onclick = () => location.reload();
        loadingMessage.after(button);
    }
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

        alert(ui53("Unable to sign out. Please try again."));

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
        const access = await openWorkspace();

        if (!access) {
            redirectToLogin();
            return;
        }

        loadingMessage.textContent =
            ui53("Loading administrator profile...");

        const profile = access.profile;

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

        initializeAccessibility();

        initializeCommandPalette();

        await initializeRouter();

        refreshIcons();

    } catch (error) {
        console.error(error);

        showApplicationError(
            ui53("Unable to initialize Habitat. Please sign in again.")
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