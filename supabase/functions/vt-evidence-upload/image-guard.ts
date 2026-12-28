export const MAX_DIMENSION = 4096;

export const MAX_PIXELS = 4000000;

const MAX_BYTES = 2097152;

type Dimensions = {
    width: number;
    height: number;
};

function invalid(): never {
    throw new Error("INVALID_IMAGE_HEADER");
}

function ascii(
    bytes: Uint8Array,
    offset: number,
    size: number
) {
    return String.fromCharCode(
        ...bytes.subarray(offset, offset + size)
    );
}

function checked(
    width: number,
    height: number
): Dimensions {

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width <= 0 ||
        height <= 0
    ) {
        return invalid();
    }

    if (
        width > MAX_DIMENSION ||
        height > MAX_DIMENSION ||
        width * height > MAX_PIXELS
    ) {
        throw new Error(
            "IMAGE_DIMENSIONS_TOO_LARGE"
        );
    }

    return { width, height };
}

function inspectPNG(
    bytes: Uint8Array,
    view: DataView
): Dimensions {

    if (
        bytes.length < 33 ||
        bytes[0] !== 137 ||
        ascii(bytes, 1, 3) !== "PNG" ||
        bytes[4] !== 13 ||
        bytes[5] !== 10 ||
        bytes[6] !== 26 ||
        bytes[7] !== 10 ||
        view.getUint32(8) !== 13 ||
        ascii(bytes, 12, 4) !== "IHDR"
    ) {
        return invalid();
    }

    const dimensions = checked(
        view.getUint32(16),
        view.getUint32(20)
    );

    let offset = 8;
    let headerCount = 0;
    let hasData = false;
    let chunks = 0;

    while (offset + 12 <= bytes.length) {

        if (++chunks > 4096) {
            return invalid();
        }

        const size = view.getUint32(offset);

        const name = ascii(
            bytes,
            offset + 4,
            4
        );

        const end = offset + 12 + size;

        if (end > bytes.length) {
            return invalid();
        }

        if (name === "IHDR") {

            headerCount++;

            if (headerCount !== 1 ||
                offset !== 8) {
                return invalid();
            }
        }

        if (
            name === "acTL" ||
            name === "fcTL" ||
            name === "fdAT"
        ) {
            throw new Error(
                "ANIMATED_IMAGE_NOT_ALLOWED"
            );
        }

        // Reject compressed ancillary metadata.
        if (
            name === "zTXt" ||
            name === "iCCP" ||
            name === "iTXt"
        ) {
            throw new Error(
                "COMPLEX_METADATA_NOT_ALLOWED"
            );
        }

        if (name === "IDAT") {
            hasData = true;
        }

        if (name === "IEND") {

            if (
                size !== 0 ||
                !hasData ||
                end !== bytes.length
            ) {
                return invalid();
            }

            return dimensions;
        }

        offset = end;
    }

    return invalid();
}

function inspectJPEG(
    bytes: Uint8Array,
    view: DataView
): Dimensions {

    if (
        bytes.length < 4 ||
        bytes[0] !== 255 ||
        bytes[1] !== 216
    ) {
        return invalid();
    }

    let offset = 2;

    let dimensions: Dimensions | undefined;

    let segments = 0;

    while (offset < bytes.length) {

        if (++segments > 1024) {
            return invalid();
        }

        if (bytes[offset++] !== 255) {
            return invalid();
        }

        while (
            offset < bytes.length &&
            bytes[offset] === 255
        ) {
            offset++;
        }

        if (offset >= bytes.length) {
            return invalid();
        }

        const marker = bytes[offset++];

        if (
            marker === 0 ||
            marker === 216 ||
            marker === 217 ||
            marker === 1 ||
            (marker >= 208 && marker <= 215)
        ) {
            return invalid();
        }

        if (offset + 2 > bytes.length) {
            return invalid();
        }

        const length = view.getUint16(offset);

        if (
            length < 2 ||
            offset + length > bytes.length
        ) {
            return invalid();
        }

        const isSOF =
            marker >= 192 &&
            marker <= 207 &&
            ![196, 200, 204].includes(marker);

        if (isSOF) {

            if (
                ![192, 194].includes(marker) ||
                length < 8 ||
                dimensions
            ) {
                return invalid();
            }

            if (bytes[offset + 2] !== 8) {
                return invalid();
            }

            dimensions = checked(
                view.getUint16(offset + 5),
                view.getUint16(offset + 3)
            );
        }

        if (marker === 218) {

            if (!dimensions) {
                return invalid();
            }

            return dimensions;
        }

        offset += length;
    }

    return invalid();
}

function inspectWebP(
    bytes: Uint8Array,
    view: DataView
): Dimensions {

    if (
        bytes.length < 20 ||
        ascii(bytes, 0, 4) !== "RIFF" ||
        ascii(bytes, 8, 4) !== "WEBP" ||
        view.getUint32(4, true) + 8 !==
            bytes.length
    ) {
        return invalid();
    }

    let offset = 12;

    let canvas: Dimensions | undefined;

    let frame: Dimensions | undefined;

    let chunks = 0;

    while (offset + 8 <= bytes.length) {

        if (++chunks > 128) {
            return invalid();
        }

        const name = ascii(bytes, offset, 4);

        const size = view.getUint32(
            offset + 4,
            true
        );

        const start = offset + 8;

        const end = start + size + (size % 2);

        if (end > bytes.length) {
            return invalid();
        }

        if (
            name === "ANIM" ||
            name === "ANMF"
        ) {
            throw new Error(
                "ANIMATED_IMAGE_NOT_ALLOWED"
            );
        }

        if (name === "VP8X") {

            if (
                canvas ||
                offset !== 12 ||
                size !== 10
            ) {
                return invalid();
            }

            if (bytes[start] & 2) {

                throw new Error(
                    "ANIMATED_IMAGE_NOT_ALLOWED"
                );
            }

            const width =
                1 +
                bytes[start + 4] +
                bytes[start + 5] * 256 +
                bytes[start + 6] * 65536;

            const height =
                1 +
                bytes[start + 7] +
                bytes[start + 8] * 256 +
                bytes[start + 9] * 65536;

            canvas = checked(width, height);
        }

        if (name === "VP8 ") {

            if (
                frame ||
                size < 10 ||
                (bytes[start] & 1) !== 0 ||
                bytes[start + 3] !== 157 ||
                bytes[start + 4] !== 1 ||
                bytes[start + 5] !== 42
            ) {
                return invalid();
            }

            frame = checked(

                view.getUint16(
                    start + 6, true
                ) & 16383,

                view.getUint16(
                    start + 8, true
                ) & 16383

            );
        }

        if (name === "VP8L") {

            if (
                frame ||
                size < 5 ||
                bytes[start] !== 47
            ) {
                return invalid();
            }

            const packed = view.getUint32(
                start + 1,
                true
            );

            if (packed >>> 29) {
                return invalid();
            }

            frame = checked(

                (packed & 16383) + 1,

                ((packed >>> 14) & 16383) + 1

            );
        }

        offset = end;
    }

    if (offset !== bytes.length || !frame) {
        return invalid();
    }

    if (
        canvas &&
        (
            canvas.width !== frame.width ||
            canvas.height !== frame.height
        )
    ) {
        return invalid();
    }

    return frame;
}

export function inspectImageHeader(
    bytes: Uint8Array,
    mimeType: string
): Dimensions {

    if (
        !(bytes instanceof Uint8Array) ||
        bytes.length === 0 ||
        bytes.length > MAX_BYTES
    ) {
        throw new Error("INVALID_IMAGE_SIZE");
    }

    const view = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength
    );

    switch (mimeType) {

        case "image/png":
            return inspectPNG(bytes, view);

        case "image/jpeg":
            return inspectJPEG(bytes, view);

        case "image/webp":
            return inspectWebP(bytes, view);

        default:
            throw new Error(
                "UNSUPPORTED_IMAGE_FORMAT"
            );
    }
}
