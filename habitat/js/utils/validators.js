
/* ==========================================
   HABITAT FORM VALIDATORS
   ========================================== */

export function isRequired(value) {
    return value !== null &&
        value !== undefined &&
        String(value).trim().length > 0;
}

export function isValidURL(value) {
    if (!isRequired(value)) return false;

    try {
        const url = new URL(value);

        return (
            ["http:", "https:"].includes(url.protocol) &&
            Boolean(url.hostname) &&
            !/\s/.test(value)
        );

    } catch {
        return false;
    }
}

export function isValidSlug(value) {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(
        String(value ?? "")
    );
}

export function isValidCountryCode(value) {
    return /^[A-Z]{2}$/.test(
        String(value ?? "")
    );
}

export function isValidCurrencyCode(value) {
    return /^[A-Z]{3}$/.test(
        String(value ?? "")
    );
}

export function isNonNegativeNumber(value) {
    if (!isRequired(value)) return false;

    const number = Number(value);

    return Number.isFinite(number) &&
        number >= 0;
}

export function isNonNegativeInteger(value) {
    return isNonNegativeNumber(value) &&
        Number.isInteger(Number(value));
}

export function validateVolunteer(values) {
    const errors = {};

    const required = [
        "title",
        "description",
        "organization_name",
        "category_id",
        "location",
        "scope",
        "participation_mode",
        "minimum_age",
        "funding_type",
        "registration_url"
    ];

    required.forEach(field => {
        if (!isRequired(values[field])) {
            errors[field] = "This field is required.";
        }
    });

    if (
        !["lokal", "global"].includes(values.scope)
    ) {
        errors.scope = "Select a valid scope.";
    }

    if (
        !["online", "offline", "hybrid"]
            .includes(values.participation_mode)
    ) {
        errors.participation_mode =
            "Select a valid participation mode.";
    }

    if (
        values.participation_mode !== "online" ||
        isRequired(values.country_code)
    ) {
        if (!isValidCountryCode(values.country_code)) {
            errors.country_code =
                "Enter a two-letter country code.";
        }
    }

    if (!isNonNegativeInteger(values.minimum_age)) {
        errors.minimum_age =
            "Minimum age must be a non-negative integer.";
    }

    if (isRequired(values.maximum_age)) {
        if (
            !isNonNegativeInteger(values.maximum_age) ||
            Number(values.maximum_age) <
                Number(values.minimum_age)
        ) {
            errors.maximum_age =
                "Maximum age must not be below minimum age.";
        }
    }

    if (!isValidURL(values.registration_url)) {
        errors.registration_url =
            "Enter a valid HTTP or HTTPS URL.";
    }

    if (
        isRequired(values.image_url) &&
        !isValidURL(values.image_url)
    ) {
        errors.image_url = "Enter a valid image URL.";
    }

    if (
        !["free", "fully_funded", "partially_funded"]
            .includes(values.funding_type)
    ) {
        errors.funding_type =
            "Select a valid funding type.";
    }

    if (values.funding_type === "partially_funded") {
        if (
            !isNonNegativeNumber(values.cost_amount) ||
            Number(values.cost_amount) <= 0
        ) {
            errors.cost_amount =
                "Partially funded opportunities require a positive cost.";
        }

        if (!isValidCurrencyCode(values.currency_code)) {
            errors.currency_code =
                "Enter a three-letter currency code.";
        }
    }

    if (
        ["free", "fully_funded"]
            .includes(values.funding_type) &&
        Number(values.cost_amount ?? 0) !== 0
    ) {
        errors.cost_amount =
            "Free and fully funded opportunities must have zero cost.";
    }

    if (
        values.start_date &&
        values.end_date &&
        values.end_date < values.start_date
    ) {
        errors.end_date =
            "End date must not be before start date.";
    }

    if (
        values.registration_deadline &&
        values.end_date &&
        values.registration_deadline > values.end_date
    ) {
        errors.registration_deadline =
            "Registration deadline must not be after the end date.";
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors
    };
}

export function validateCategory(values) {
    const errors = {};

    if (!isValidSlug(values.slug)) {
        errors.slug =
            "Use lowercase letters, numbers and hyphens.";
    }

    if (!isRequired(values.name_en)) {
        errors.name_en = "English name is required.";
    }

    if (!isRequired(values.name_id)) {
        errors.name_id = "Indonesian name is required.";
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors
    };
}

export function validateReview(status, reason) {
    const errors = {};

    if (!["approved", "rejected"].includes(status)) {
        errors.status = "Invalid review status.";
    }

    if (
        status === "rejected" &&
        !isRequired(reason)
    ) {
        errors.reason = "A rejection reason is required.";
    }

    return {
        valid: Object.keys(errors).length === 0,
        errors
    };
}

export function getFirstValidationError(result) {
    return Object.values(result.errors ?? {})[0] ??
        "Please check your input.";
}
