import {
    createElement,
    createButton,
    refreshIcons
} from "../utils/dom.js";

import {
    openInspector
} from "./inspector.js";

import {
    getCategories,
    createCategory,
    updateCategory
} from "../services/categories.js";

import {
    createVolunteer,
    updateVolunteer
} from "../services/volunteers.js";

import { toast } from "./toast.js";

import {
    reportError
} from "../utils/errors.js";

import {
    validateVolunteer,
    validateCategory,
    getFirstValidationError
} from "../utils/validators.js";

/* ==========================================
   FORM FIELD
   ========================================== */

function createField(config, value) {
    const wrapper = createElement(
        "label",
        "editor-field"
    );

    const label = createElement(
        "span",
        "",
        config.label
    );

    let input;

    if (config.options) {
        input = document.createElement("select");

        config.options.forEach(item => {
            const option =
                document.createElement("option");

            option.value = item.value;
            option.textContent = item.label;

            input.append(option);
        });

    } else if (config.type === "textarea") {
        input = document.createElement("textarea");
        input.rows = 5;

    } else {
        input = document.createElement("input");
        input.type = config.type || "text";
    }

    input.name = config.key;
    input.className = "collection-input";
    input.required = Boolean(config.required);
    input.value = value ?? "";

    if (config.min !== undefined) {
        input.min = config.min;
    }

    if (config.step !== undefined) {
        input.step = config.step;
    }

    if (config.maxLength) {
        input.maxLength = config.maxLength;
    }

    if (config.readOnly) {
        input.readOnly = true;
    }

    wrapper.append(label, input);

    return wrapper;
}

function options(values) {
    return values.map(([value, label]) => ({
        value,
        label
    }));
}

/* ==========================================
   SHARED EDITOR
   ========================================== */

function renderEditor(
    inspector,
    fields,
    record,
    save,
    onSaved
) {
    const form = createElement(
        "form",
        "record-editor"
    );

    const status = createElement(
        "p",
        "status-message"
    );

    status.hidden = true;
    status.setAttribute("role", "status");

    fields.forEach(field => {
        form.append(
            createField(
                field,
                record?.[field.key]
            )
        );
    });

    const saveButton = createButton(
        "Save changes",
        "btn btn-primary",
        "save"
    );

    saveButton.type = "submit";

    form.append(status, saveButton);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        saveButton.disabled = true;
        status.hidden = true;

        const values = {};

        fields.forEach(field => {
            const input =
                form.elements.namedItem(field.key);

            const value = input.value.trim();

            values[field.key] =
                field.type === "number"
                    ? value === ""
                        ? null
                        : Number(value)
                    : value || null;
        });

        try {
            await save(values);
            toast.success(
            "Changes saved",
            "The record has been saved successfully."
        );

        } catch (error) {
            reportError(error, "Record Editor");
            console.error(error);
            

            status.className =
                "status-message status-error";

            status.textContent =
                error.message || "Unable to save record.";

            status.hidden = false;
            saveButton.disabled = false;

            return;
        }

        inspector.close();

        try {
            await onSaved?.();
        } catch (error) {
            console.error(error);
            alert("Record saved. Please refresh the collection.");
        }
    });

    inspector.body.replaceChildren(form);

    refreshIcons();
}

/* ==========================================
   VOLUNTEER EDITOR
   ========================================== */

export async function openVolunteerEditor(
    record = null,
    onSaved
) {
    const inspector = openInspector({
        title: record
            ? "Edit opportunity"
            : "Create opportunity",

        subtitle: "VOLUNTEER MANAGEMENT"
    });

    inspector.body.textContent =
        "Loading editor...";

    try {
        const categories = await getCategories();

        if (!inspector.dialog.open) return;

        const fields = [
            {
                key: "title",
                label: "Opportunity title",
                required: true
            },
            {
                key: "description",
                label: "Description",
                type: "textarea",
                required: true
            },
            {
                key: "organization_name",
                label: "Organization",
                required: true
            },
            {
                key: "category_id",
                label: "Category",
                required: true,
                options: [
                    {
                        value: "",
                        label: "Select category"
                    },
                    ...categories.map(category => ({
                        value: category.id,
                        label: category.name_en
                    }))
                ]
            },
            {
                key: "scope",
                label: "Scope",
                required: true,
                options: options([
                    ["lokal", "Local"],
                    ["global", "Global"]
                ])
            },
            {
                key: "participation_mode",
                label: "Participation",
                required: true,
                options: options([
                    ["online", "Online"],
                    ["offline", "Offline"],
                    ["hybrid", "Hybrid"]
                ])
            },
            {
                key: "location",
                label: "Location",
                required: true
            },
            {
                key: "country_code",
                label: "Country code (e.g. ID)",
                maxLength: 2
            },
            {
                key: "minimum_age",
                label: "Minimum age",
                type: "number",
                min: 0,
                step: 1,
                required: true
            },
            {
                key: "maximum_age",
                label: "Maximum age (optional)",
                type: "number",
                min: 0,
                step: 1
            },
            {
                key: "funding_type",
                label: "Funding",
                required: true,
                options: options([
                    ["free", "Free"],
                    ["fully_funded", "Fully funded"],
                    ["partially_funded", "Partially funded"]
                ])
            },
            {
                key: "cost_amount",
                label: "Participation cost",
                type: "number",
                min: 0,
                step: "any"
            },
            {
                key: "currency_code",
                label: "Currency (e.g. IDR)",
                maxLength: 3
            },
            {
                key: "start_date",
                label: "Start date",
                type: "date"
            },
            {
                key: "end_date",
                label: "End date",
                type: "date"
            },
            {
                key: "registration_deadline",
                label: "Registration deadline",
                type: "date"
            },
            {
                key: "registration_url",
                label: "Registration URL",
                type: "url",
                required: true
            },
            {
                key: "image_url",
                label: "Image URL",
                type: "url"
            }
        ];

        const initialValues = record || {
            scope: "lokal",
            participation_mode: "offline",
            country_code: "ID",
            minimum_age: 13,
            funding_type: "free",
            cost_amount: 0,
            currency_code: "IDR"
        };

        renderEditor(
            inspector,
            fields,
            initialValues,

            async values => {
                values.country_code =
                    values.country_code?.toUpperCase()
                    || null;

                values.currency_code =
                    values.currency_code?.toUpperCase()
                    || null;

                if (
                    values.funding_type === "free" ||
                    values.funding_type === "fully_funded"
                ) {
                    values.cost_amount = 0;
                }

                if (record) {
                    return updateVolunteer(
                        record.id,
                        values
                        
                    );
                }

                return createVolunteer(values);
                const validation = validateVolunteer(values);

                if (!validation.valid) {
                    throw new Error(
                        getFirstValidationError(validation)
                    );
                }
            },

            onSaved
        );

    } catch (error) {
        console.error(error);

        inspector.body.textContent =
            "Unable to load the volunteer editor.";
    }
}

/* ==========================================
   CATEGORY EDITOR
   ========================================== */

export function openCategoryEditor(
    record = null,
    onSaved
) {
    const inspector = openInspector({
        title: record
            ? "Edit category"
            : "Create category",

        subtitle: "CATEGORY MANAGEMENT"
    });

    const fields = [
        {
            key: "slug",
            label: "Category slug",
            required: true,
            readOnly: Boolean(record?.is_protected)
        },
        {
            key: "name_en",
            label: "English name",
            required: true
        },
        {
            key: "name_id",
            label: "Indonesian name",
            required: true
        },
        {
            key: "description_en",
            label: "English description",
            type: "textarea"
        },
        {
            key: "description_id",
            label: "Indonesian description",
            type: "textarea"
        }
    ];

    renderEditor(
        inspector,
        fields,
        record,

        async values => {
            if (record) {
                return updateCategory(
                    record.id,
                    values
                );
            }

            return createCategory(values);
            const validation = validateCategory(values);

            if (!validation.valid) {
                throw new Error(
                    getFirstValidationError(validation)
                );
            }
        },

        onSaved
    );
}