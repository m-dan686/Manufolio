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
  getCmsMessages,
  markCmsMessageRead,
  markAllCmsMessagesRead,
  deleteCmsMessage
} from "../services/cms/messageService";
import { isSupabaseConfigured } from "../services/cms/cmsClient";
import ConfirmDialog from "../components/modals/ConfirmDialog";
import { formatDateTime } from "../utils/formatting";

const AdminMessages = () => {
  const cloudMode = isSupabaseConfigured();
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
  const [dateFrom, setDateFrom] = useState("");

  const loadMessages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCmsMessages({
        page,
        size,
        sort,
        search,
        filter,
        dateFrom
      });
      setMessages(data.content || []);
      setTotalPages(data.totalPages || 1);
      setTotalElements(data.totalElements || 0);
    } catch (e) {
      console.error("Failed to load messages:", e);
    } finally {
      setLoading(false);
    }
  }, [page, size, sort, search, filter, dateFrom]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(0);
  };

  const handleMarkRead = async (id) => {
    const updated = await markCmsMessageRead(id, true);
    setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (selectedMessage?.id === id) setSelectedMessage(updated);
  };

  const handleMarkUnread = async (id) => {
    const updated = await markCmsMessageRead(id, false);
    setMessages((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (selectedMessage?.id === id) setSelectedMessage(updated);
  };

  const handleMarkAll = async () => {
    await markAllCmsMessagesRead();
    await loadMessages();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteCmsMessage(deleteTarget.id);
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
            {cloudMode ? "Supabase Contact Archive" : "IndexedDB Inbox"}
          </span>
          <h1 className="text-3xl font-extrabold mt-1">
            Contact <span className="text-[var(--green)]">Messages</span> ({totalElements})
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            View visitor inquiries saved from your portfolio contact form. Email notifications continue reaching your Gmail inbox directly via EmailJS.
          </p>
        </div>

        <button
          type="button"
          onClick={handleMarkAll}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer"
        >
          <FiCheckSquare /> Mark All as Read
        </button>
      </header>

      {/* Filters Toolbar */}
      <div
        className="p-4 rounded-2xl border flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <form onSubmit={handleSearch} className="relative flex-1 max-w-md flex gap-2">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search sender, email, subject..."
              className="w-full pl-10 pr-4 py-2 text-xs font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-[#0B0D0C] border-none cursor-pointer"
            style={{ backgroundColor: "var(--orange-solid)" }}
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap gap-2 items-center">
          {["all", "unread", "read"].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFilter(f);
                setPage(0);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold uppercase border cursor-pointer ${
                filter === f
                  ? "bg-[var(--green)] text-white border-[var(--green)]"
                  : "bg-transparent text-[var(--text-secondary)] border-[var(--border-neutral)]"
              }`}
            >
              {f}
            </button>
          ))}

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(0);
            }}
            className="text-xs font-mono px-2.5 py-1.5"
            aria-label="Filter messages from date"
          />

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
            className="text-xs font-mono px-2.5 py-1.5"
            aria-label="Sort messages"
          >
            <option value="sentAt,desc">Newest First</option>
            <option value="sentAt,asc">Oldest First</option>
            <option value="name,asc">Name A–Z</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className="border-b text-xs font-mono uppercase text-[var(--text-muted)]"
                style={{ borderColor: "var(--border-neutral)", backgroundColor: "var(--bg-secondary)" }}
              >
                <th className="py-3 px-4">Sender</th>
                <th className="py-3 px-4">Subject &amp; Preview</th>
                <th className="py-3 px-4">Received</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--border-neutral)" }}>
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-xs font-mono text-[var(--text-muted)]">
                    Loading messages...
                  </td>
                </tr>
              ) : messages.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-xs font-mono text-[var(--text-muted)]">
                    No messages match your current filters.
                  </td>
                </tr>
              ) : (
                messages.map((msg) => (
                  <tr
                    key={msg.id}
                    className={`hover:bg-white/5 transition-colors cursor-pointer ${
                      !msg.isRead ? "bg-[rgba(var(--green-rgb),0.04)]" : ""
                    }`}
                    onClick={() => handleOpenMessage(msg)}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            msg.isRead ? "bg-transparent border border-[var(--text-muted)]" : "bg-[var(--green)]"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate">{msg.name}</div>
                          <div className="text-xs font-mono text-[var(--text-muted)] truncate">{msg.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="text-sm font-medium truncate">{msg.subject}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">{msg.message}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-[var(--text-muted)] whitespace-nowrap">
                      {formatDateTime(msg.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenMessage(msg)}
                          className="p-2 rounded-lg border border-[var(--border-neutral)] text-[var(--text-secondary)] hover:text-[var(--green)] bg-transparent cursor-pointer"
                          title="View Details"
                        >
                          <FiEye />
                        </button>
                        {!msg.isRead ? (
                          <button
                            type="button"
                            onClick={() => handleMarkRead(msg.id)}
                            className="p-2 rounded-lg border border-[var(--border-neutral)] text-[var(--green)] bg-transparent cursor-pointer"
                            title="Mark as Read"
                          >
                            <FiCheck />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMarkUnread(msg.id)}
                            className="p-2 rounded-lg border border-[var(--border-neutral)] text-[var(--orange)] bg-transparent cursor-pointer"
                            title="Mark as Unread"
                          >
                            <FiRotateCcw />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(msg)}
                          className="p-2 rounded-lg border border-[var(--border-neutral)] text-red-400 hover:bg-red-500/10 bg-transparent cursor-pointer"
                          title="Delete"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-4 border-t flex items-center justify-between text-xs font-mono" style={{ borderColor: "var(--border-neutral)" }}>
            <span className="text-[var(--text-muted)]">
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
              >
                <FiChevronLeft />
              </button>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-2 rounded-lg border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
              >
                <FiChevronRight />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Full Message Details Modal */}
      {selectedMessage && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedMessage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Message from ${selectedMessage.name}`}
        >
          <div
            className="w-full max-w-xl rounded-3xl border-2 border-[var(--border-neutral)] p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            style={{ backgroundColor: "var(--card-bg)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--border-neutral)" }}>
              <div className="space-y-1">
                <span className="px-2 py-0.5 rounded text-[0.62rem] font-mono bg-[var(--bg-secondary)] border border-[var(--border-neutral)] text-[var(--text-secondary)]">
                  PORTFOLIO FORM
                </span>
                <h3 className="text-xl font-bold pt-1">{selectedMessage.subject || "Inquiry"}</h3>
                <p className="text-xs font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                  <FiClock /> {formatDateTime(selectedMessage.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="p-2 rounded-full bg-transparent border border-[var(--border-neutral)] text-[var(--text-primary)] cursor-pointer"
                aria-label="Close message details"
              >
                <FiX />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl border" style={{ borderColor: "var(--border-neutral)" }}>
                <span className="text-[var(--text-muted)] block mb-1">FROM</span>
                <span className="font-bold flex items-center gap-1.5">
                  <FiUser className="text-[var(--green)]" /> {selectedMessage.name}
                </span>
              </div>
              <div className="p-3 rounded-xl border" style={{ borderColor: "var(--border-neutral)" }}>
                <span className="text-[var(--text-muted)] block mb-1">EMAIL</span>
                <a href={`mailto:${selectedMessage.email}`} className="font-bold text-[var(--orange)] flex items-center gap-1.5 break-all">
                  <FiMail /> {selectedMessage.email}
                </a>
              </div>
              {selectedMessage.phone && (
                <div className="p-3 rounded-xl border" style={{ borderColor: "var(--border-neutral)" }}>
                  <span className="text-[var(--text-muted)] block mb-1">PHONE</span>
                  <span className="font-bold flex items-center gap-1.5">
                    <FiPhone className="text-[var(--green)]" /> {selectedMessage.phone}
                  </span>
                </div>
              )}
            </div>

            <div
              className="p-4 rounded-2xl border text-sm leading-relaxed whitespace-pre-wrap"
              style={{ backgroundColor: "var(--bg-secondary)", borderColor: "var(--border-neutral)" }}
            >
              {selectedMessage.message}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {!selectedMessage.isRead ? (
                <button
                  type="button"
                  onClick={() => handleMarkRead(selectedMessage.id)}
                  className="px-4 py-2 rounded-xl bg-[var(--green)] text-white text-xs font-mono font-bold border-none cursor-pointer"
                >
                  Mark as Read
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleMarkUnread(selectedMessage.id)}
                  className="px-4 py-2 rounded-xl border border-[var(--orange)] text-[var(--orange)] bg-transparent text-xs font-mono font-bold cursor-pointer"
                >
                  Mark Unread
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedMessage)}
                className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 bg-transparent text-xs font-mono font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Message?"
        message={`Delete inquiry from "${deleteTarget?.name}" (${deleteTarget?.email})?`}
        confirmLabel="Delete Message"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default AdminMessages;
