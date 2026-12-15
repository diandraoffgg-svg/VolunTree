
import { rememberPage } from "../return-page.js";
import { supabase } from "../supabase.js";

import { APP_CONFIG } from "../core/config.js";

import { normalizeError } from "../core/errors.js";

export {
    getSession,
    getCurrentUser,
    isAuthenticated,
    requireUser,
    isAdministrator,
    subscribeToSession
} from "../core/session.js";


export async function signInWithGoogle() {
    rememberPage();

    const { data, error } =
        await supabase.auth.signInWithOAuth({

            provider:
                APP_CONFIG.authentication.provider,

            options: {

                redirectTo:
                    APP_CONFIG.routes.home,

                queryParams: {
                    prompt: "select_account"
                }

            }

        });

    if (error) {
        throw normalizeError(error);
    }

    return data;

}


export async function signOut() {

    const { error } =
        await supabase.auth.signOut({
            scope: "local"
        });

    if (error) {
        throw normalizeError(error);
    }

    return true;

}
