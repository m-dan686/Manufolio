import { describe, it, expect, vi, beforeEach } from "vitest";
import { validateContactForm } from "../utils/validation";
import { submitContact, resetDuplicateGuard } from "../services/contactService";
import * as emailService from "../services/emailService";
import { resetDatabaseConnection } from "../database/db";
import { resetSeedCache } from "../database/seed";
import { getMessages } from "../services/messageService";

describe("Contact Validation & Submission Service", () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    resetDuplicateGuard();
    resetSeedCache();
    await resetDatabaseConnection();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase("manufolioDB");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it("validates required and formatted contact form fields", () => {
    const emptyErrors = validateContactForm({});
    expect(emptyErrors.name).toBeDefined();
    expect(emptyErrors.email).toBeDefined();
    expect(emptyErrors.subject).toBeDefined();
    expect(emptyErrors.message).toBeDefined();

    const badPhoneErrors = validateContactForm({
      name: "Manu",
      email: "manu@example.com",
      subject: "Hello",
      phone: "12345",
      message: "This is a valid test message."
    });
    expect(badPhoneErrors.phone).toBeDefined();

    const validErrors = validateContactForm({
      name: "Manu Anandan",
      email: "manu@example.com",
      subject: "Project Inquiry",
      phone: "9342770249",
      message: "Hello, let us collaborate on an AI project."
    });
    expect(Object.keys(validErrors)).toHaveLength(0);
  });

  it("sends email via EmailJS when configured and stores message in IndexedDB", async () => {
    vi.spyOn(emailService, "isEmailJSConfigured").mockReturnValue(true);
    vi.spyOn(emailService, "sendContactEmail").mockResolvedValue({
      success: true,
      status: "SENT"
    });

    const result = await submitContact({
      name: "Visitor One",
      email: "visitor@example.com",
      subject: "Collaboration",
      phone: "9876543210",
      message: "Testing EmailJS and IndexedDB persistence together."
    });

    expect(result.success).toBe(true);
    expect(result.emailSent).toBe(true);
    expect(result.savedLocally).toBe(true);

    const saved = await getMessages();
    expect(saved.totalElements).toBe(1);
    expect(saved.content[0].email).toBe("visitor@example.com");
  });

  it("prevents accidental duplicate submissions", async () => {
    vi.spyOn(emailService, "isEmailJSConfigured").mockReturnValue(false);

    const payload = {
      name: "Duplicate User",
      email: "dup@example.com",
      subject: "Test",
      message: "Prevent duplicate click submissions cleanly."
    };

    const first = await submitContact(payload);
    expect(first.success).toBe(true);
    expect(first.emailSent).toBe(false);

    const second = await submitContact(payload);
    expect(second.success).toBe(false);
    expect(second.duplicate).toBe(true);
  });

  it("does not report email success when EmailJS fails", async () => {
    vi.spyOn(emailService, "isEmailJSConfigured").mockReturnValue(true);
    vi.spyOn(emailService, "sendContactEmail").mockResolvedValue({
      success: false,
      status: "EMAIL_SEND_FAILED",
      error: "Network error"
    });

    const result = await submitContact({
      name: "Network Fail User",
      email: "fail@example.com",
      subject: "Error Test",
      message: "Ensuring failed email never fakes a success toast."
    });

    expect(result.success).toBe(false);
    expect(result.emailSent).toBe(false);
    expect(result.savedLocally).toBe(true);
    expect(result.error).toContain("Network error");
  });
});
