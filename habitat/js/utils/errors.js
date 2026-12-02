
/* ==========================================
   VOLUNTREE HABITAT
   CENTRALIZED ERROR HANDLING
   ========================================== */

const ERROR_MESSAGES = Object.freeze({

    "42501":
        "You do not have permission to perform this action.",

    "23505":
        "A record with these details already exists.",

    "23503":
        "This record is connected to other records and cannot be modified or deleted.",

    "23502":
        "Please complete all required fields.",

    "23514":
        "The submitted data does not meet the required conditions.",

    "22P02":
        "The submitted data contains an invalid value.",

    "22001":
        "One or more fields exceed the allowed length.",

    "PGRST116":
        "The requested record could not be found.",

    "PGRST301":
        "Your session has expired. Please sign in again.",

    "PGRST202":
        "The requested database function is unavailable."
});

/* ==========================================
   ERROR MESSAGE MAPPING
   ========================================== */

export function getErrorMessage(error) {

    if (!error) {
        return "An unexpected error occurred.";
    }

    const code = String(error.code ?? "");

    const message = typeof error === "string"
        ? error
        : String(error.message ?? "");

    const normalized = message.toLowerCase();

    if (Object.hasOwn(ERROR_MESSAGES, code)) {
        return ERROR_MESSAGES[code];
    }

    if (
        normalized.includes("failed to fetch") ||
        normalized.includes("networkerror") ||
        normalized.includes("network error") ||
        normalized.includes("load failed")
    ) {
        return "Unable to connect. Please check your internet connection and try again.";
    }

    if (
        normalized.includes("access denied") ||
        normalized.includes("permission denied") ||
        normalized.includes("admin only") ||
        normalized.includes("row-level security")
    ) {
        return "You do not have permission to perform this action.";
    }

    if (
        normalized.includes("authentication required") ||
        normalized.includes("jwt expired") ||
        normalized.includes("session expired")
    ) {
        return "Your session is unavailable or has expired. Please sign in again.";
    }

    if (
        normalized.includes("timeout") ||
        normalized.includes("timed out")
    ) {
        return "The request took too long. Please try again.";
    }

    if (
        normalized.includes("duplicate key") ||
        normalized.includes("already exists")
    ) {
        return "A record with these details already exists.";
    }

    if (normalized.includes("protected category")) {
        return "Protected core categories cannot be deleted or have their slug changed.";
    }

    return "Unable to complete the request. Please try again.";
}

/* ==========================================
   ERROR REPORTING
   ========================================== */

export function reportError(
    error,
    context = "Habitat"
) {

    console.error(
        `[Habitat: ${context}]`,
        error
    );

    return getErrorMessage(error);
}
