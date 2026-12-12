import emailjs from "@emailjs/browser";

/**
 * Browser-side EmailJS integration for contact form notifications.
 * Uses only public browser configuration keys from Vite environment variables.
 */
export function isEmailJSConfigured() {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
  return Boolean(serviceId && templateId && publicKey);
}

/**
 * Sends contact notification email via EmailJS.
 * Never reports success unless EmailJS confirms delivery.
 *
 * @param {{ name: string, email: string, subject?: string, message: string, phone?: string }} contactData
 * @returns {Promise<{ success: boolean, status: "SENT" | "UNCONFIGURED" | "EMAIL_SEND_FAILED", error?: string, response?: unknown }>}
 */
export async function sendContactEmail(contactData) {
  const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
  const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
  const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

  if (!serviceId || !templateId || !publicKey) {
    console.warn(
      "[EMAILJS] Notification skipped: VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID, or VITE_EMAILJS_PUBLIC_KEY is missing."
    );
    return {
      success: false,
      status: "UNCONFIGURED",
      error: "EmailJS is not configured. Please set VITE_EMAILJS_* environment variables."
    };
  }

  const cleanEmail = contactData.email ? contactData.email.trim() : "";
  const templateParams = {
    from_name: contactData.name ? contactData.name.trim() : "",
    from_email: cleanEmail,
    reply_to: cleanEmail,
    subject: contactData.subject ? contactData.subject.trim() : "General Inquiry",
    phone: contactData.phone ? contactData.phone.trim() : "Not provided",
    message: contactData.message ? contactData.message.trim() : "",
    submitted_at: new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })
  };

  try {
    const response = await emailjs.send(serviceId, templateId, templateParams, publicKey);
    return {
      success: true,
      status: "SENT",
      response
    };
  } catch (error) {
    console.error("[EMAILJS] Failed to send contact notification email:", error);
    return {
      success: false,
      status: "EMAIL_SEND_FAILED",
      error: error?.text || error?.message || "Unable to send email via EmailJS right now."
    };
  }
}
