import { getSupabaseClient, isSupabaseConfigured } from "./cmsClient";
import * as localMsgService from "../messageService";

function mapDbToMessage(row) {
  const isRead = Boolean(row.read_status);
  return {
    id: row.id,
    name: row.sender_name,
    email: row.sender_email,
    subject: row.subject || "General Inquiry",
    phone: row.phone || "",
    message: row.message || "",
    createdAt: row.received_at,
    sentAt: row.received_at,
    isRead,
    read: isRead,
    source: row.source || "portfolio_form",
    externalMessageId: row.external_message_id || "",
    gmailThreadId: row.gmail_thread_id || "",
    rawHeaders: row.raw_headers || {},
    deliveryStatus: row.delivery_status || "SAVED"
  };
}

export async function createContactRecord(payload) {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("contact_messages")
      .insert({
        sender_name: String(payload.name || "").trim(),
        sender_email: String(payload.email || "").trim(),
        subject: String(payload.subject || "General Inquiry").trim(),
        phone: String(payload.phone || "").trim(),
        message: String(payload.message || "").trim(),
        source: "portfolio_form",
        delivery_status: payload.deliveryStatus || "SAVED"
      })
      .select()
      .single();

    if (!error && data) {
      return mapDbToMessage(data);
    }
    console.warn("[CMS] Supabase contact insert failed, storing local copy:", error?.message);
  }

  return localMsgService.createMessage(payload);
}

export async function fetchAllCmsMessages() {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("contact_messages")
      .select("*")
      .order("received_at", { ascending: false });
    if (error) throw new Error(error.message || "Failed to load contact messages.");
    return (data || []).map(mapDbToMessage);
  }

  return localMsgService.getAllMessagesRaw();
}

export async function getCmsMessages({
  page = 0,
  size = 10,
  sort = "sentAt,desc",
  search = "",
  filter = "all",
  sourceFilter = "all",
  dateFrom = ""
} = {}) {
  if (!isSupabaseConfigured()) {
    let list = await localMsgService.getAllMessagesRaw();
    if (sourceFilter !== "all") {
      list = list.filter((m) => (m.source || "portfolio_form") === sourceFilter);
    }
    if (dateFrom) {
      const fromTs = new Date(dateFrom).getTime();
      if (!Number.isNaN(fromTs)) {
        list = list.filter((m) => new Date(m.createdAt).getTime() >= fromTs);
      }
    }
    if (filter === "unread") list = list.filter((m) => !m.isRead);
    if (filter === "read") list = list.filter((m) => m.isRead);

    const query = String(search || "").trim().toLowerCase();
    if (query) {
      list = list.filter((m) =>
        [m.name, m.email, m.subject, m.message, m.phone]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(query))
      );
    }

    const [sortField = "sentAt", sortDir = "desc"] = String(sort).split(",");
    const mult = sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (sortField === "name" || sortField === "email") {
        return String(a[sortField] || "").localeCompare(String(b[sortField] || "")) * mult;
      }
      return (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()) * mult;
    });

    const totalElements = list.length;
    const totalPages = Math.max(1, Math.ceil(totalElements / size));
    const content = list.slice(page * size, page * size + size);
    return { content, totalElements, totalPages, page, size };
  }

  let list = await fetchAllCmsMessages();
  if (sourceFilter !== "all") {
    list = list.filter((m) => m.source === sourceFilter);
  }
  if (dateFrom) {
    const fromTs = new Date(dateFrom).getTime();
    if (!Number.isNaN(fromTs)) {
      list = list.filter((m) => new Date(m.createdAt).getTime() >= fromTs);
    }
  }
  if (filter === "unread") list = list.filter((m) => !m.isRead);
  if (filter === "read") list = list.filter((m) => m.isRead);

  const query = String(search || "").trim().toLowerCase();
  if (query) {
    list = list.filter((m) =>
      [m.name, m.email, m.subject, m.message, m.phone]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(query))
    );
  }

  const [sortField = "sentAt", sortDir = "desc"] = String(sort).split(",");
  const mult = sortDir === "asc" ? 1 : -1;
  list.sort((a, b) => {
    if (sortField === "name" || sortField === "email") {
      return String(a[sortField] || "").localeCompare(String(b[sortField] || "")) * mult;
    }
    return (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()) * mult;
  });

  const totalElements = list.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const content = list.slice(page * size, page * size + size);
  return { content, totalElements, totalPages, page, size };
}

export async function getCmsDashboardStats() {
  if (!isSupabaseConfigured()) {
    return localMsgService.getDashboardStats();
  }

  const messages = await fetchAllCmsMessages();
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayOfWeek = now.getDay();
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let unreadMessages = 0;
  let todayMessages = 0;
  let thisWeekMessages = 0;
  let thisMonthMessages = 0;

  for (const m of messages) {
    if (!m.isRead) unreadMessages += 1;
    const ts = new Date(m.createdAt).getTime();
    if (!Number.isNaN(ts)) {
      if (ts >= startOfDay) todayMessages += 1;
      if (ts >= startOfWeek) thisWeekMessages += 1;
      if (ts >= startOfMonth) thisMonthMessages += 1;
    }
  }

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

  return {
    totalMessages: messages.length,
    unreadMessages,
    readMessages: messages.length - unreadMessages,
    todayMessages,
    thisWeekMessages,
    thisMonthMessages,
    dailyTrend,
    recentMessages: messages.slice(0, 5)
  };
}

export async function markCmsMessageRead(id, isRead = true) {
  if (!isSupabaseConfigured()) {
    return isRead ? localMsgService.markAsRead(id) : localMsgService.markAsUnread(id);
  }
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("contact_messages")
    .update({ read_status: isRead })
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapDbToMessage(data);
}

export async function markAllCmsMessagesRead() {
  if (!isSupabaseConfigured()) {
    return localMsgService.markAllAsRead();
  }
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("contact_messages")
    .update({ read_status: true })
    .eq("read_status", false)
    .select("id");
  if (error) throw new Error(error.message);
  return data?.length || 0;
}

export async function deleteCmsMessage(id) {
  if (!isSupabaseConfigured()) {
    return localMsgService.deleteMessage(id);
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.from("contact_messages").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
