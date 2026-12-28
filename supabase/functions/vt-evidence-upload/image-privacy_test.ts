import {

    ImageMagick,
    MagickColors,
    MagickFormat

} from "npm:@imagemagick/magick-wasm@0.0.47";

import {

    initializeProcessor,
    processEvidenceImage,
    inspectWebP

} from "./image-processor.ts";

function assert(
    condition: unknown,
    message: string
): asserts condition {

    if (!condition) {

        throw new Error(message);

    }

}

await initializeProcessor();

function jpeg() {

    return ImageMagick.read(

        MagickColors.Green,

        320,

        240,

        image => image.write(

            MagickFormat.Jpeg,

            bytes => new Uint8Array(bytes)

        )

    );

}

function addSegment(
    source: Uint8Array,
    marker: number,
    payload: Uint8Array
) {

    const segment = new Uint8Array(
        payload.length + 4
    );

    segment[0] = 255;

    segment[1] = marker;

    new DataView(
        segment.buffer
    ).setUint16(
        2,
        payload.length + 2
    );

    segment.set(payload, 4);

    const output = new Uint8Array(
        source.length + segment.length
    );

    output.set(
        source.subarray(0, 2)
    );

    output.set(segment, 2);

    output.set(

        source.subarray(2),

        segment.length + 2

    );

    return output;

}

function contains(
    source: Uint8Array,
    value: string
) {

    const target =
        new TextEncoder().encode(value);

    outer:
    for (
        let i = 0;
        i <= source.length - target.length;
        i++
    ) {

        for (
            let j = 0;
            j < target.length;
            j++
        ) {

            if (
                source[i + j] !== target[j]
            ) {

                continue outer;

            }

        }

        return true;

    }

    return false;

}

function exifPayload() {

    const description =
        new TextEncoder().encode(
            "VT_SYNTHETIC_PRIVATE_METADATA\u0000"
        );

    // Little-endian TIFF with ImageDescription.

    const tiff = new Uint8Array(
        26 + description.length
    );

    const view = new DataView(
        tiff.buffer
    );

    tiff[0] = 73;
    tiff[1] = 73;

    view.setUint16(2, 42, true);
    view.setUint32(4, 8, true);

    view.setUint16(8, 1, true);

    view.setUint16(10, 270, true);
    view.setUint16(12, 2, true);

    view.setUint32(
        14,
        description.length,
        true
    );

    view.setUint32(18, 26, true);

    view.setUint32(22, 0, true);

    tiff.set(description, 26);

    const payload = new Uint8Array(
        6 + tiff.length
    );

    payload.set(
        [69, 120, 105, 102, 0, 0]
    );

    payload.set(tiff, 6);

    return payload;

}

Deno.test(
    "24. EXIF fixture contains metadata",
    () => {

        const source = addSegment(

            jpeg(),

            225,

            exifPayload()

        );

        assert(

            contains(
                source,
                "VT_SYNTHETIC_PRIVATE_METADATA"
            ),

            "EXIF fixture missing"

        );

    }
);

Deno.test(
    "25. Actual EXIF payload removed",
    async () => {

        const source = addSegment(

            jpeg(),

            225,

            exifPayload()

        );

        const result =
            await processEvidenceImage(

                source,

                "image/jpeg"

            );

        assert(

            !contains(
                result.bytes,
                "VT_SYNTHETIC_PRIVATE_METADATA"
            ),

            "EXIF content leaked"

        );

        assert(

            !inspectWebP(result.bytes)
                .chunks.includes("EXIF"),

            "EXIF chunk remains"

        );

    }
);

Deno.test(
    "26. JPEG comment removed",
    async () => {

        const source = addSegment(

            jpeg(),

            254,

            new TextEncoder().encode(
                "VT_SYNTHETIC_PRIVATE_COMMENT"
            )

        );

        assert(

            contains(
                source,
                "VT_SYNTHETIC_PRIVATE_COMMENT"
            ),

            "Comment fixture missing"

        );

        const result =
            await processEvidenceImage(

                source,

                "image/jpeg"

            );

        assert(

            !contains(
                result.bytes,
                "VT_SYNTHETIC_PRIVATE_COMMENT"
            ),

            "JPEG comment leaked"

        );

    }
);

Deno.test(
    "27. Output container metadata-free",
    async () => {

        const result =
            await processEvidenceImage(

                addSegment(
                    jpeg(),
                    225,
                    exifPayload()
                ),

                "image/jpeg"

            );

        const inspection =
            inspectWebP(result.bytes);

        assert(

            !inspection.hasMetadataOrAnimation,

            "Forbidden output chunks"

        );

        assert(

            result.width === 320 &&

            result.height === 240,

            "Unexpected dimensions"

        );

    }
);
