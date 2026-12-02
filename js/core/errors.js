
const ERROR_MESSAGES = Object.freeze({

    AUTH_REQUIRED: {
        en: "Please sign in to continue.",
        id: "Silakan masuk untuk melanjutkan."
    },

    ACCESS_DENIED: {
        en: "You do not have permission.",
        id: "Kamu tidak memiliki izin."
    },

    DUPLICATE_RECORD: {
        en: "This record already exists.",
        id: "Data ini sudah tersedia."
    },

    INVALID_DATA: {
        en: "Please check the information provided.",
        id: "Silakan periksa kembali data yang dimasukkan."
    },

    NOT_FOUND: {
        en: "The requested data was not found.",
        id: "Data yang diminta tidak ditemukan."
    },

    NETWORK_ERROR: {
        en: "Please check your internet connection.",
        id: "Silakan periksa koneksi internetmu."
    },

    UNKNOWN_ERROR: {
        en: "Something went wrong. Please try again.",
        id: "Terjadi kesalahan. Silakan coba lagi."
    }

});


export class AppError extends Error {

    constructor(code, cause = null) {

        super(
            ERROR_MESSAGES[code]?.en ||
            ERROR_MESSAGES.UNKNOWN_ERROR.en
        );

        this.name = "AppError";
        this.code = code;
        this.cause = cause;

    }

}


export function normalizeError(error) {

    if (error instanceof AppError) {
        return error;
    }

    const message = String(
        error?.message || ""
    ).toLowerCase();

    if (
        error?.code === "PGRST301" ||
        message.includes("jwt expired") ||
        message.includes("authentication required")
    ) {
        return new AppError("AUTH_REQUIRED", error);
    }

    if (
        error?.code === "42501" ||
        message.includes("permission denied") ||
        message.includes("access denied") ||
        message.includes("row-level security")
    ) {
        return new AppError("ACCESS_DENIED", error);
    }

    if (error?.code === "23505") {
        return new AppError("DUPLICATE_RECORD", error);
    }

    if (
        ["23502", "23503", "23514", "22P02"]
            .includes(error?.code)
    ) {
        return new AppError("INVALID_DATA", error);
    }

    if (error?.code === "PGRST116") {
        return new AppError("NOT_FOUND", error);
    }

    if (
        message.includes("failed to fetch") ||
        message.includes("networkerror") ||
        message.includes("network error")
    ) {
        return new AppError("NETWORK_ERROR", error);
    }

    return new AppError("UNKNOWN_ERROR", error);

}


export function getErrorMessage(error, language = "en") {

    const normalized = normalizeError(error);

    const messages =
        ERROR_MESSAGES[normalized.code] ||
        ERROR_MESSAGES.UNKNOWN_ERROR;

    return messages[language] || messages.en;

}
