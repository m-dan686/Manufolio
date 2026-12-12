import React, { useState, useEffect, useCallback } from "react";
import {
  FiEye,
  FiTrash2,
  FiCheck,
  FiCheckSquare,
  FiSearch,
  FiChevronLeft,
  FiChevronRight,
  FiX,
  FiUser,
  FiMail,
  FiPhone,
  FiClock,
  FiRotateCcw
} from "react-icons/fi";
import {
  getMessages,
  markAsRead,
  markAsUnread,
  markAllAsRead,
  deleteMessage
} from "../services/messageService";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatDateTime } from "../utils/formatting";

const AdminMessages = () => {
  const [messages, setMessages] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [page, setPage] = useState(0);
  const [size] = useState(8);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("sentAt,desc");
  const [filter, setFilter] = useState("all");

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getMessages({ page, size, sort, search, filter });
      setMessages(data.content || []);
      setTotalPages(data.totalPages || 0);
      setTotalElements(data.totalElements || 0);
    } catch (e) {
      console.error("Failed to load messages:", e);
    } finally {
      setLoading(false);
    }
  }, [page, size, sort, search, filter]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(0);
  };

  const handleMarkRead = async (id) => {
    const updated = await markAsRead(id);
    setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (selectedMessage?.id === id) setSelectedMessage(updated);
  };

  const handleMarkUnread = async (id) => {
    const updated = await markAsUnread(id);
    setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (selectedMessage?.id === id) setSelectedMessage(updated);
  };

  const handleMarkAll = async () => {
    await markAllAsRead();
    await loadMessages();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMessage(deleteTarget.id);
    if (selectedMessage?.id === deleteTarget.id) {
      setSelectedMessage(null);
    }
    setDeleteTarget(null);
    await loadMessages();
  };

  const handleOpenMessage = async (msg) => {
    setSelectedMessage(msg);
    if (!msg.isRead) {
      await handleMarkRead(msg.id);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[var(--orange)]">
            IndexedDB Inbox
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Contact <span className="text-[var(--green)]">Messages</span>
          </h1>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-1">
            {totalElements} message{totalElements !== 1 ? "s" : ""} stored in this browser
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAll}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-mono font-bold border-2 rounded-xl cursor-pointer transition-colors"
          style={{
            backgroundColor: "var(--orange-soft)",
            borderColor: "var(--orange)",
            color: "var(--orange)"
          }}
        >
          <FiCheckSquare /> Mark All Read
        </button>
      </header>

      {/* Filter Tabs + Search + Sort */}
      <div className="flex flex-col lg:flex-row gap-4 justify-between items-stretch lg:items-center">
        <div className="flex gap-2">
          {[
            { id: "all", label: "All" },
            { id: "unread", label: "Unread" },
            { id: "read", label: "Read" }
          ].map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => {
                setFilter(tabItem.id);
                setPage(0);
              }}
              className="px-4 py-2 rounded-xl text-xs font-mono font-bold cursor-pointer transition-all"
              style={{
                backgroundColor: filter === tabItem.id ? "var(--green)" : "var(--card-bg)",
                color: filter === tabItem.id ? "#ffffff" : "var(--text-secondary)",
                border: `1.5px solid ${filter === tabItem.id ? "var(--green)" : "var(--card-border)"}`
              }}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                if (!e.target.value.trim()) {
                  setSearch("");
                  setPage(0);
                }
              }}
              placeholder="Search name, email, or text..."
              aria-label="Search contact messages"
              className="px-4 py-2 text-sm font-mono w-full sm:w-64"
            />
            <button
              type="submit"
              aria-label="Search messages"
              className="px-4 py-2 rounded-xl bg-[var(--orange)] text-white border-none cursor-pointer flex items-center justify-center"
            >
              <FiSearch />
            </button>
          </form>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            aria-label="Sort messages"
            className="px-4 py-2 text-xs font-mono font-bold cursor-pointer"
          >
            <option value="sentAt,desc">Newest First</option>
            <option value="sentAt,asc">Oldest First</option>
            <option value="name,asc">Name A–Z</option>
            <option value="name,desc">Name Z–A</option>
          </select>
        </div>
      </div>

      {/* Messages List */}
      {loading ? (
        <div className="p-12 rounded-2xl border text-center font-mono text-sm text-[var(--text-muted)]" style={{ borderColor: "var(--card-border)" }}>
          Loading messages...
        </div>
      ) : messages.length === 0 ? (
        <div
          className="p-12 rounded-2xl border text-center font-mono text-sm text-[var(--text-muted)]"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          No messages match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              onClick={() => handleOpenMessage(msg)}
              className="p-4 rounded-2xl border flex gap-4 items-start transition-colors cursor-pointer group"
              style={{
                backgroundColor: msg.isRead ? "var(--card-bg)" : "var(--green-soft)",
                borderColor: msg.isRead ? "var(--card-border)" : "rgba(var(--green-rgb), 0.4)"
              }}
            >
              <div
                className={`mt-1.5 w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                  msg.isRead ? "bg-gray-500/40" : "bg-[var(--green)]"
                }`}
              />

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap gap-2 items-center mb-1">
                  <span className="font-bold text-sm group-hover:text-[var(--green)] transition-colors">
                    {msg.name}
                  </span>
                  <span className="text-xs text-[var(--text-muted)] font-mono">{msg.email}</span>
                  {msg.subject && (
                    <span className="text-[0.65rem] px-2 py-0.5 rounded font-mono bg-[var(--orange-soft)] text-[var(--orange)]">
                      {msg.subject}
                    </span>
                  )}
                  {!msg.isRead && (
                    <span className="text-[0.65rem] px-2 py-0.5 bg-[var(--green)] text-white rounded-full font-mono uppercase">
                      Unread
                    </span>
                  )}
                </div>
                <p className="text-sm text-[var(--text-secondary)] truncate">{msg.message}</p>
                <span className="text-[0.65rem] text-[var(--orange)] uppercase font-mono mt-1 block">
                  {formatDateTime(msg.createdAt)}
                </span>
              </div>

              <div className="flex gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => handleOpenMessage(msg)}
                  title="View message details"
                  aria-label="View message details"
                  className="p-2 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] bg-transparent border-none cursor-pointer"
                >
                  <FiEye />
                </button>
                {!msg.isRead ? (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(msg.id)}
                    title="Mark as read"
                    aria-label="Mark as read"
                    className="p-2 rounded-lg hover:bg-green/10 text-[var(--green)] bg-transparent border-none cursor-pointer"
                  >
                    <FiCheck />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMarkUnread(msg.id)}
                    title="Mark as unread"
                    aria-label="Mark as unread"
                    className="p-2 rounded-lg hover:bg-orange/10 text-[var(--orange)] bg-transparent border-none cursor-pointer"
                  >
                    <FiRotateCcw />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(msg)}
                  title="Delete message"
                  aria-label="Delete message"
                  className="p-2 rounded-lg hover:bg-red-500/10 text-red-400 bg-transparent border-none cursor-pointer"
                >
                  <FiTrash2 />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="p-2 rounded-xl border disabled:opacity-30 cursor-pointer bg-transparent"
            style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
            aria-label="Previous page"
          >
            <FiChevronLeft />
          </button>
          <span className="text-xs font-mono text-[var(--text-secondary)]">
            Page {page + 1} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            disabled={page >= totalPages - 1}
            className="p-2 rounded-xl border disabled:opacity-30 cursor-pointer bg-transparent"
            style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
            aria-label="Next page"
          >
            <FiChevronRight />
          </button>
        </div>
      )}

      {/* Message Detail Modal */}
      {selectedMessage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelectedMessage(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b flex justify-between items-center" style={{ borderColor: "var(--border-neutral)" }}>
              <div>
                <h3 className="text-lg font-bold">{selectedMessage.subject || "Contact Submission"}</h3>
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  ID #{selectedMessage.id} • Delivery: {selectedMessage.deliveryStatus || "LOCAL_SAVED"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="p-2 rounded-xl bg-transparent border-none text-[var(--text-secondary)] cursor-pointer"
                aria-label="Close message detail"
              >
                <FiX className="text-xl" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl border" style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono uppercase">
                    <FiUser /> Sender
                  </div>
                  <p className="font-bold text-sm mt-1">{selectedMessage.name}</p>
                </div>
                <div className="p-3.5 rounded-xl border" style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono uppercase">
                    <FiClock /> Received
                  </div>
                  <p className="font-mono text-xs text-[var(--orange)] mt-1">{formatDateTime(selectedMessage.createdAt)}</p>
                </div>
                <div className="p-3.5 rounded-xl border" style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono uppercase">
                    <FiMail /> Email
                  </div>
                  <a href={`mailto:${selectedMessage.email}`} className="font-mono text-xs text-[var(--green)] hover:underline break-all mt-1 block">
                    {selectedMessage.email}
                  </a>
                </div>
                <div className="p-3.5 rounded-xl border" style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono uppercase">
                    <FiPhone /> Phone
                  </div>
                  <p className="font-mono text-xs mt-1">{selectedMessage.phone || "Not provided"}</p>
                </div>
              </div>

              <div>
                <span className="text-xs font-mono uppercase text-[var(--text-muted)] block mb-2">Message</span>
                <div
                  className="whitespace-pre-wrap break-words p-4 rounded-xl border font-mono text-sm leading-relaxed"
                  style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
                >
                  {selectedMessage.message}
                </div>
              </div>
            </div>

            <div className="p-5 border-t flex justify-between items-center" style={{ borderColor: "var(--border-neutral)" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedMessage)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono font-bold text-red-400 bg-red-500/10 border border-red-500/30 cursor-pointer"
              >
                <FiTrash2 /> Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold border bg-transparent cursor-pointer"
                style={{ borderColor: "var(--border-neutral)", color: "var(--text-primary)" }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Contact Message"
        message={`Permanently delete the message from "${deleteTarget?.name || ""}"?`}
        confirmLabel="Delete Message"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminMessages;
