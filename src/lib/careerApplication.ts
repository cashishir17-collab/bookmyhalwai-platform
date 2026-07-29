export const MAX_RESUME_SIZE_BYTES = 2 * 1024 * 1024;

export const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;

export const ALLOWED_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
]);

export type ResumeValidationInput = {
  name: string;
  size: number;
  type: string;
};

export function validateResume(file: ResumeValidationInput) {
  const normalizedName = file.name.trim().toLowerCase();
  const hasAllowedExtension = ALLOWED_RESUME_EXTENSIONS.some((extension) =>
    normalizedName.endsWith(extension),
  );
  const hasAllowedMimeType =
    !file.type || ALLOWED_RESUME_MIME_TYPES.has(file.type.toLowerCase());

  if (!hasAllowedExtension || !hasAllowedMimeType) {
    return "Please upload your résumé as a PDF, DOC, or DOCX file.";
  }

  if (file.size <= 0) {
    return "The selected résumé is empty. Please choose another file.";
  }

  if (file.size >= MAX_RESUME_SIZE_BYTES) {
    return "Your résumé must be less than 2 MB.";
  }

  return null;
}

export function formatApplicationReference(date: Date, suffix: string) {
  const datePart = date.toISOString().slice(0, 10).replaceAll("-", "");
  const safeSuffix = suffix.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
  return `BMH-CAR-${datePart}-${safeSuffix.padEnd(6, "0")}`;
}

export function sanitizeResumeFileName(fileName: string) {
  const normalized = fileName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+/, "")
    .slice(0, 120);

  return normalized || "resume.pdf";
}
