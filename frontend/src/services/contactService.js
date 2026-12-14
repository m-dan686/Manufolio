import { validateContactForm } from "../utils/validation";
import { sendContactEmail, isEmailJSConfigured } from "./emailService";
import { createContactRecord } from "./cms/messageService";

const DUPLICATE_WINDOW_MS = 8000;
let lastSubmissionSignature = "";
let lastSubmissionTimestamp = 0;

export function resetDuplicateGuard() {
  lastSubmissionSignature = "";
  lastSubmissionTimestamp = 0;
}

/**
 * Validates, prevents accidental duplicate submissions, sends email via EmailJS,
 * and persists the contact message locally in IndexedDB.
 *
 * @param {{ name: string, email: string, subject?: string, phone?: string, message: string }} formData
 */
export async function submitContact(formData) {
  const errors = validateContactForm(formData);
  if (Object.keys(errors).length > 0) {
    return {
      success: false,
      validationErrors: errors,
      error: "Please fix the highlighted fields before submitting."
    };
  }

  const payload = {
    name: formData.name.trim(),
    email: formData.email.trim(),
    subject: (formData.subject || "General Inquiry").trim(),
    phone: (formData.phone || "").trim(),
    message: formData.message.trim()
  };

  const signature = `${payload.email.toLowerCase()}::${payload.subject.toLowerCase()}::${payload.message}`;
  const now = Date.now();
  if (signature === lastSubmissionSignature && now - lastSubmissionTimestamp < DUPLICATE_WINDOW_MS) {
    return {
      success: false,
      duplicate: true,
      error: "Duplicate submission detected. Please wait a few seconds before sending again."
    };
  }

  lastSubmissionSignature = signature;
  lastSubmissionTimestamp = now;

  let emailResult = { success: false, status: "UNCONFIGURED" };
  if (isEmailJSConfigured()) {
    emailResult = await sendContactEmail(payload);
  }

  let savedMessage = null;
  let storageError = null;

  try {
    savedMessage = await createContactRecord({
      ...payload,
      deliveryStatus: emailResult.status
    });
  } catch (err) {
    console.error("[CONTACT] Failed to save message record:", err);
    storageError = err;
  }

  if (emailResult.success) {
    return {
      success: true,
      emailSent: true,
      savedLocally: Boolean(savedMessage),
      status: "SENT",
      messageRecord: savedMessage
    };
  }

  if (emailResult.status === "UNCONFIGURED") {
    if (savedMessage) {
      return {
        success: true,
        emailSent: false,
        savedLocally: true,
        status: "LOCAL_ONLY",
        warning:
          "EmailJS is not configured in environment variables. Your message was saved locally in this browser's IndexedDB only.",
        messageRecord: savedMessage
      };
    }
    return {
      success: false,
      emailSent: false,
      savedLocally: false,
      status: "FAILED",
      error: storageError?.message || "EmailJS is unconfigured and local storage is unavailable."
    };
  }

  // EmailJS was configured, but sending failed
  return {
    success: false,
    emailSent: false,
    savedLocally: Boolean(savedMessage),
    status: "EMAIL_SEND_FAILED",
    error: savedMessage
      ? `${emailResult.error} (Saved a local copy in this browser, but email notification could not be delivered.)`
      : emailResult.error || "Unable to send your message right now. Please try again.",
    messageRecord: savedMessage
  };
}
