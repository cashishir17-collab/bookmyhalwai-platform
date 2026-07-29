import assert from "node:assert/strict";
import test from "node:test";
import {
  formatApplicationReference,
  MAX_RESUME_SIZE_BYTES,
  sanitizeResumeFileName,
  validateResume,
} from "../src/lib/careerApplication.ts";

test("accepts supported résumé types below the two-megabyte ceiling", () => {
  assert.equal(
    validateResume({
      name: "candidate-resume.pdf",
      size: MAX_RESUME_SIZE_BYTES - 1,
      type: "application/pdf",
    }),
    null,
  );
  assert.equal(
    validateResume({
      name: "candidate.docx",
      size: 512_000,
      type:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    null,
  );
});

test("rejects files at or above two megabytes", () => {
  assert.equal(
    validateResume({
      name: "candidate.pdf",
      size: MAX_RESUME_SIZE_BYTES,
      type: "application/pdf",
    }),
    "Your résumé must be less than 2 MB.",
  );
});

test("rejects unsupported and empty résumé files", () => {
  assert.equal(
    validateResume({
      name: "candidate.png",
      size: 1000,
      type: "image/png",
    }),
    "Please upload your résumé as a PDF, DOC, or DOCX file.",
  );
  assert.equal(
    validateResume({
      name: "candidate.doc",
      size: 0,
      type: "application/msword",
    }),
    "The selected résumé is empty. Please choose another file.",
  );
});

test("formats a traceable application reference", () => {
  assert.equal(
    formatApplicationReference(
      new Date("2026-07-29T10:30:00.000Z"),
      "a1-b2c3",
    ),
    "BMH-CAR-20260729-A1B2C3",
  );
});

test("sanitizes résumé names for a private storage path", () => {
  assert.equal(
    sanitizeResumeFileName("Shishir Singhal – Résumé (Final).pdf"),
    "Shishir-Singhal-Resume-Final-.pdf",
  );
  assert.equal(sanitizeResumeFileName("..."), "resume.pdf");
});
