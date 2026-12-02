
import { supabase } from "../supabase.js";

import {
    AppError,
    normalizeError
} from "./errors.js";


export async function getSession() {

    const { data, error } =
        await supabase.auth.getSession();

    if (error) {
        throw normalizeError(error);
    }

    return data.session ?? null;

}


export async function getCurrentUser() {

    const session = await getSession();

    if (!session) {
        return null;
    }

    const { data, error } =
        await supabase.auth.getUser();

    if (error) {
        throw normalizeError(error);
    }

    return data.user ?? null;

}


export async function isAuthenticated() {

    const user = await getCurrentUser();

    return Boolean(user);

}


export async function requireUser() {

    const user = await getCurrentUser();

    if (!user) {
        throw new AppError("AUTH_REQUIRED");
    }

    return user;

}


export async function isAdministrator() {

    const user = await getCurrentUser();

    if (!user) {
        return false;
    }

    const { data, error } =
        await supabase.rpc("is_admin");

    if (error) {
        throw normalizeError(error);
    }

    return data === true;

}


export function subscribeToSession(callback) {

    if (typeof callback !== "function") {
        throw new TypeError(
            "Session callback must be a function."
        );
    }

    const { data } =
        supabase.auth.onAuthStateChange(
            (event, session) => {

                callback({
                    event,
                    session,
                    user: session?.user ?? null
                });

            }
        );

    return () => {
        data.subscription.unsubscribe();
    };

}
