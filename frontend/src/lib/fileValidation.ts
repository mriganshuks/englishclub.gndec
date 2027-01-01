const ALLOWED_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
}

async function readMagicBytes(file: Blob, count = 12): Promise<Uint8Array> {
  const slice = file.slice(0, count);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

function matchesImageSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // GIF: "GIF87a" or "GIF89a"
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return true;
  }
  // WEBP: "RIFF" .... "WEBP"
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

function matchesPdfSignature(bytes: Uint8Array): boolean {
  // "%PDF-"
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

/**
 * Validates an uploaded image file by extension, MIME type, size, and binary magic bytes.
 * Blocks disguised executables, PHP/HTML scripts, and SVG script payloads.
 */
export async function validateImageFile(
  file: File | Blob,
  { maxBytes = MAX_IMAGE_BYTES, allowGif = false }: { maxBytes?: number; allowGif?: boolean } = {}
): Promise<FileValidationResult> {
  if (!file) return { valid: false, error: "No file selected." };

  if (file.size <= 0) {
    return { valid: false, error: "Selected image file is empty." };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `Image must be smaller than ${maxMb} MB.` };
  }

  const mime = (file.type || "").toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(mime) || (!allowGif && mime === "image/gif")) {
    return {
      valid: false,
      error: allowGif
        ? "Only PNG, JPG, WEBP, and GIF images are allowed."
        : "Only PNG, JPG, and WEBP images are allowed.",
    };
  }

  let ext = mime.split("/")[1] || "png";
  if (ext === "jpeg") ext = "jpg";

  if ("name" in file && typeof file.name === "string" && file.name.includes(".")) {
    const rawExt = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
    if (!ALLOWED_IMAGE_EXTENSIONS.has(rawExt) || (!allowGif && rawExt === "gif")) {
      return { valid: false, error: "Unsupported image file extension." };
    }
    ext = rawExt;
  }

  try {
    const magic = await readMagicBytes(file, 12);
    if (!matchesImageSignature(magic)) {
      return {
        valid: false,
        error: "File content does not match a valid image signature.",
      };
    }
  } catch {
    return { valid: false, error: "Could not verify image file header." };
  }

  return { valid: true, extension: ext };
}

/**
 * Validates an uploaded PDF file by extension, MIME type, size, and `%PDF-` magic header.
 */
export async function validatePdfFile(
  file: File,
  { maxBytes = MAX_PDF_BYTES }: { maxBytes?: number } = {}
): Promise<FileValidationResult> {
  if (!file) return { valid: false, error: "No PDF selected." };

  if (file.size <= 0) {
    return { valid: false, error: "Selected PDF file is empty." };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `PDF file must be smaller than ${maxMb} MB.` };
  }

  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  if (file.type !== "application/pdf" || ext !== "pdf") {
    return { valid: false, error: "Please select a valid .pdf document." };
  }

  try {
    const magic = await readMagicBytes(file, 8);
    if (!matchesPdfSignature(magic)) {
      return { valid: false, error: "File content does not match a valid PDF header." };
    }
  } catch {
    return { valid: false, error: "Could not verify PDF file header." };
  }

  return { valid: true, extension: "pdf" };
}
