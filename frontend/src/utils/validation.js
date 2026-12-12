export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_REGEX = /^[6-9]\d{9}$/;

/**
 * Validates the public contact form payload.
 * @param {{ name?: string, email?: string, subject?: string, phone?: string, message?: string }} formData
 * @returns {Record<string, string>}
 */
export function validateContactForm(formData = {}) {
  const errors = {};
  const name = (formData.name || "").trim();
  const email = (formData.email || "").trim();
  const subject = (formData.subject || "").trim();
  const phone = (formData.phone || "").trim();
  const message = (formData.message || "").trim();

  if (!name) {
    errors.name = "Name is required.";
  } else if (name.length < 2) {
    errors.name = "Name must be at least 2 characters.";
  }

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!subject) {
    errors.subject = "Subject is required.";
  } else if (subject.length < 2) {
    errors.subject = "Subject must be at least 2 characters.";
  }

  if (phone && !PHONE_REGEX.test(phone)) {
    errors.phone = "Enter a valid 10-digit Indian mobile number.";
  }

  if (!message) {
    errors.message = "Message is required.";
  } else if (message.length < 10) {
    errors.message = "Message must be at least 10 characters.";
  }

  return errors;
}

/**
 * Validates a project record before saving to IndexedDB.
 * @param {object} project
 * @returns {Record<string, string>}
 */
export function validateProject(project = {}) {
  const errors = {};
  if (!String(project.title || "").trim()) {
    errors.title = "Project title is required.";
  }
  if (!String(project.description || "").trim()) {
    errors.description = "Project description is required.";
  }
  return errors;
}

/**
 * Validates a certificate record before saving to IndexedDB.
 * @param {object} cert
 * @returns {Record<string, string>}
 */
export function validateCertificate(cert = {}) {
  const errors = {};
  if (!String(cert.title || "").trim()) {
    errors.title = "Certificate title is required.";
  }
  if (!String(cert.image || "").trim() && !String(cert.pdf || "").trim()) {
    errors.file = "Provide a certificate image or PDF.";
  }
  return errors;
}

/**
 * Validates a downloadable resource record before saving to IndexedDB.
 * @param {object} resource
 * @returns {Record<string, string>}
 */
export function validateDownloadResource(resource = {}) {
  const errors = {};
  if (!String(resource.title || "").trim()) {
    errors.title = "Resource title is required.";
  }
  if (!String(resource.name || "").trim()) {
    errors.name = "File name is required.";
  }
  if (!String(resource.filePath || "").trim() && !String(resource.fileId || "").trim()) {
    errors.filePath = "Provide a file path or upload a file.";
  }
  return errors;
}

/**
 * Validates uploaded files for size and allowed MIME types.
 * @param {File} file
 * @param {{ maxBytes?: number, allowedTypes?: string[] }} options
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateUploadedFile(file, options = {}) {
  const { maxBytes = 10 * 1024 * 1024, allowedTypes = [] } = options;
  if (!file) {
    return { valid: false, error: "No file selected." };
  }
  if (file.size > maxBytes) {
    return { valid: false, error: `File exceeds ${(maxBytes / (1024 * 1024)).toFixed(0)} MB limit.` };
  }
  if (allowedTypes.length > 0) {
    const matches = allowedTypes.some((type) =>
      type.endsWith("/*")
        ? file.type.startsWith(type.replace("/*", "/"))
        : file.type === type || file.name.toLowerCase().endsWith(type)
    );
    if (!matches) {
      return { valid: false, error: "Unsupported file format." };
    }
  }
  return { valid: true };
}

/**
 * Validates an imported backup JSON structure.
 * @param {unknown} payload
 * @returns {{ valid: boolean, error?: string }}
 */
export function validateBackupPayload(payload) {
  if (!payload || typeof payload !== "object") {
    return { valid: false, error: "Backup file is not a valid JSON object." };
  }
  if (!payload.stores || typeof payload.stores !== "object") {
    return { valid: false, error: "Backup file is missing 'stores' data." };
  }
  const requiredStores = ["messages", "projects", "certificates", "downloads", "settings"];
  for (const store of requiredStores) {
    if (payload.stores[store] !== undefined && !Array.isArray(payload.stores[store])) {
      return { valid: false, error: `Invalid backup format for '${store}'.` };
    }
  }
  return { valid: true };
}
