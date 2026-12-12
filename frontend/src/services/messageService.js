import { STORE_NAMES } from "../database/schema";
import {
  getAllRecords,
  getRecordByKey,
  putRecord,
  addRecord,
  deleteRecord,
  bulkPutRecords
} from "../database/db";
import { ensureDatabaseSeeded } from "../database/seed";

/**
 * Normalizes a message record so both `isRead` and `read` stay synchronized.
 */
function normalizeMessage(msg) {
  const isRead = Boolean(msg.isRead ?? msg.read ?? false);
  const createdAt = msg.createdAt || msg.sentAt || new Date().toISOString();
  return {
    ...msg,
    isRead,
    read: isRead,
    createdAt,
    sentAt: createdAt
  };
}

export async function createMessage(payload) {
  await ensureDatabaseSeeded();
  const now = new Date().toISOString();
  const record = {
    name: String(payload.name || "").trim(),
    email: String(payload.email || "").trim(),
    subject: String(payload.subject || "General Inquiry").trim(),
    phone: String(payload.phone || "").trim(),
    message: String(payload.message || "").trim(),
    createdAt: now,
    sentAt: now,
    isRead: false,
    read: false,
    deliveryStatus: payload.deliveryStatus || "LOCAL_SAVED"
  };
  const id = await addRecord(STORE_NAMES.MESSAGES, record);
  return normalizeMessage({ ...record, id });
}

export async function getAllMessagesRaw() {
  await ensureDatabaseSeeded();
  const records = await getAllRecords(STORE_NAMES.MESSAGES);
  return (records || []).map(normalizeMessage);
}

/**
 * Computes dashboard analytics directly from IndexedDB message records.
 */
export async function getDashboardStats() {
  const messages = await getAllMessagesRaw();
  const now = new Date();

  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let unreadMessages = 0;
  let todayMessages = 0;
  let thisWeekMessages = 0;
  let thisMonthMessages = 0;

  for (const msg of messages) {
    if (!msg.isRead) unreadMessages += 1;
    const ts = new Date(msg.createdAt).getTime();
    if (!Number.isNaN(ts)) {
      if (ts >= startOfDay) todayMessages += 1;
      if (ts >= startOfWeek) thisWeekMessages += 1;
      if (ts >= startOfMonth) thisMonthMessages += 1;
    }
  }

  // Last 7 days trend
  const dailyTrend = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i + 1);
    const count = messages.filter((m) => {
      const ts = new Date(m.createdAt).getTime();
      return ts >= dayStart.getTime() && ts < dayEnd.getTime();
    }).length;
    dailyTrend.push({
      label: dayStart.toLocaleDateString(undefined, { weekday: "short" }),
      date: dayStart.toISOString().slice(0, 10),
      count
    });
  }

  const recentMessages = [...messages]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  return {
    totalMessages: messages.length,
    unreadMessages,
    readMessages: messages.length - unreadMessages,
    todayMessages,
    thisWeekMessages,
    thisMonthMessages,
    dailyTrend,
    recentMessages
  };
}

/**
 * Fetches paginated, filtered, searchable, sortable contact messages from IndexedDB.
 *
 * @param {{ page?: number, size?: number, sort?: string, search?: string, filter?: "all"|"unread"|"read" }} params
 */
export async function getMessages({
  page = 0,
  size = 10,
  sort = "sentAt,desc",
  search = "",
  filter = "all"
} = {}) {
  let list = await getAllMessagesRaw();

  if (filter === "unread") {
    list = list.filter((m) => !m.isRead);
  } else if (filter === "read") {
    list = list.filter((m) => m.isRead);
  }

  const query = String(search || "").trim().toLowerCase();
  if (query) {
    list = list.filter((m) =>
      [m.name, m.email, m.subject, m.message, m.phone]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(query))
    );
  }

  const [sortField = "sentAt", sortDir = "desc"] = String(sort).split(",");
  const multiplier = sortDir === "asc" ? 1 : -1;

  list.sort((a, b) => {
    if (sortField === "name" || sortField === "email") {
      return String(a[sortField] || "").localeCompare(String(b[sortField] || "")) * multiplier;
    }
    const timeA = new Date(a.createdAt || a.sentAt || 0).getTime();
    const timeB = new Date(b.createdAt || b.sentAt || 0).getTime();
    return (timeA - timeB) * multiplier;
  });

  const safeSize = Math.max(1, Number(size) || 10);
  const totalElements = list.length;
  const totalPages = Math.ceil(totalElements / safeSize);
  const safePage = Math.max(0, Math.min(Number(page) || 0, Math.max(0, totalPages - 1)));
  const start = safePage * safeSize;
  const content = list.slice(start, start + safeSize);

  return {
    content,
    totalElements,
    totalPages,
    page: safePage,
    size: safeSize
  };
}

export async function markAsRead(id) {
  await ensureDatabaseSeeded();
  const existing = await getRecordByKey(STORE_NAMES.MESSAGES, id);
  if (!existing) throw new Error(`Message ${id} not found.`);
  const updated = normalizeMessage({ ...existing, isRead: true, read: true });
  await putRecord(STORE_NAMES.MESSAGES, updated);
  return updated;
}

export async function markAsUnread(id) {
  await ensureDatabaseSeeded();
  const existing = await getRecordByKey(STORE_NAMES.MESSAGES, id);
  if (!existing) throw new Error(`Message ${id} not found.`);
  const updated = normalizeMessage({ ...existing, isRead: false, read: false });
  await putRecord(STORE_NAMES.MESSAGES, updated);
  return updated;
}

export async function markAllAsRead() {
  const messages = await getAllMessagesRaw();
  const unread = messages.filter((m) => !m.isRead);
  if (unread.length === 0) return 0;
  const updated = unread.map((m) => normalizeMessage({ ...m, isRead: true, read: true }));
  await bulkPutRecords(STORE_NAMES.MESSAGES, updated, false);
  return updated.length;
}

export async function deleteMessage(id) {
  await ensureDatabaseSeeded();
  await deleteRecord(STORE_NAMES.MESSAGES, id);
}
