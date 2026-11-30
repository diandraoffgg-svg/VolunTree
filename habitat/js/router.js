import { APP_CONFIG } from "./config.js";
import { setState } from "./state.js";

const routeHandlers = new Map();

let routerStarted = false;

/* ==========================================
   REGISTER ROUTE
   ========================================== */

export function registerRoute(name, handler) {
    if (!APP_CONFIG.routes.includes(name)) {
        throw new Error(`Invalid route: ${name}`);
    }

    routeHandlers.set(name, handler);
}

/* ==========================================
   GET CURRENT ROUTE
   ========================================== */

export function getCurrentRoute() {
    const hash = window.location.hash
        .replace(/^#/, "")
        .trim();

    const [page, ...segments] = hash.split("/");

    const route = APP_CONFIG.routes.includes(page)
        ? page
        : APP_CONFIG.defaultRoute;

    return {
        page: route,
        segments
    };
}

/* ==========================================
   NAVIGATE
   ========================================== */

export function navigate(route) {
    const page = route.split("/")[0];

    if (!APP_CONFIG.routes.includes(page)) {
        throw new Error(`Invalid route: ${route}`);
    }

    window.location.hash = route;
}

/* ==========================================
   RENDER ROUTE
   ========================================== */

export async function renderRoute() {
    const route = getCurrentRoute();

    const handler = routeHandlers.get(route.page);

    if (!handler) return;

    setState({
        currentRoute: route.page
    });

    await handler(route);
}

/* ==========================================
   INITIALIZE ROUTER
   ========================================== */

export function initializeRouter() {
    if (routerStarted) return;

    routerStarted = true;

    window.addEventListener(
        "hashchange",
        renderRoute
    );

    if (!window.location.hash) {
        history.replaceState(
            null,
            "",
            `#${APP_CONFIG.defaultRoute}`
        );
    }

    return renderRoute();
}

/* ==========================================
   DESTROY ROUTER
   ========================================== */

export function destroyRouter() {
    window.removeEventListener(
        "hashchange",
        renderRoute
    );

    routerStarted = false;
}