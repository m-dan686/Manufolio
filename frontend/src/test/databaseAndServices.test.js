import { describe, it, expect, beforeEach } from "vitest";
import { resetDatabaseConnection } from "../database/db";
import { ensureDatabaseSeeded, resetToDefaultSeed, resetSeedCache } from "../database/seed";
import {
  createMessage,
  getDashboardStats,
  getMessages,
  markAsRead,
  markAsUnread,
  markAllAsRead,
  deleteMessage
} from "../services/messageService";
import {
  getProjects,
  saveProject,
  removeProject,
  getCertificates,
  saveCertificate,
  removeCertificate,
  getDownloads,
  saveDownloadResource,
  removeDownloadResource
} from "../services/contentService";
import {
  exportFullBackup,
  restoreFromBackup,
  getStorageOverview
} from "../services/backupService";
import { validateBackupPayload } from "../utils/validation";

async function cleanDatabase() {
  resetSeedCache();
  await resetDatabaseConnection();
  await new Promise((resolve) => {
    const req = indexedDB.deleteDatabase("manufolioDB");
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

describe("IndexedDB Persistence & Services", () => {
  beforeEach(async () => {
    await cleanDatabase();
    await ensureDatabaseSeeded();
  });

  it("seeds initial portfolio data on first initialization", async () => {
    const [projects, certs, downloads] = await Promise.all([
      getProjects(),
      getCertificates(),
      getDownloads()
    ]);

    expect(projects.length).toBe(7);
    expect(certs.length).toBe(13);
    expect(downloads.length).toBe(8);
  });

  it("supports message CRUD, analytics, search, filter, sort, and pagination", async () => {
    const m1 = await createMessage({
      name: "Alice Johnson",
      email: "alice@example.com",
      subject: "AI Collaboration",
      message: "Interested in collaborating on SkillMatch AI."
    });
    const m2 = await createMessage({
      name: "Bob Smith",
      email: "bob@example.com",
      subject: "Internship",
      message: "Would like to discuss a software engineering role."
    });

    let stats = await getDashboardStats();
    expect(stats.totalMessages).toBe(2);
    expect(stats.unreadMessages).toBe(2);
    expect(stats.todayMessages).toBe(2);

    // Search
    const searchRes = await getMessages({ search: "SkillMatch" });
    expect(searchRes.totalElements).toBe(1);
    expect(searchRes.content[0].name).toBe("Alice Johnson");

    // Mark as read & filter
    await markAsRead(m1.id);
    const unreadRes = await getMessages({ filter: "unread" });
    expect(unreadRes.totalElements).toBe(1);
    expect(unreadRes.content[0].id).toBe(m2.id);

    // Mark unread
    await markAsUnread(m1.id);
    stats = await getDashboardStats();
    expect(stats.unreadMessages).toBe(2);

    // Mark all read
    const updatedCount = await markAllAsRead();
    expect(updatedCount).toBe(2);
    stats = await getDashboardStats();
    expect(stats.unreadMessages).toBe(0);

    // Sort by name asc + pagination size 1
    const page1 = await getMessages({ page: 0, size: 1, sort: "name,asc" });
    expect(page1.totalPages).toBe(2);
    expect(page1.content[0].name).toBe("Alice Johnson");

    // Delete
    await deleteMessage(m1.id);
    stats = await getDashboardStats();
    expect(stats.totalMessages).toBe(1);
  });

  it("supports project, certificate, and download CRUD operations", async () => {
    const createdProject = await saveProject({
      title: "Test Portfolio Migration",
      description: "Frontend-only IndexedDB architecture test project.",
      technologies: "React, Vite, IndexedDB",
      category: "Architecture"
    });
    expect(createdProject.id).toBe("test-portfolio-migration");
    expect((await getProjects()).length).toBe(8);

    await removeProject(createdProject.id);
    expect((await getProjects()).length).toBe(7);

    const createdCert = await saveCertificate({
      title: "Cloud Architecture",
      issuer: "Cloud Academy",
      category: "Cloud",
      date: "2026",
      image: "files/certificates/images/nptel llms.png"
    });
    expect((await getCertificates()).length).toBe(14);
    await removeCertificate(createdCert.id);
    expect((await getCertificates()).length).toBe(13);

    const createdDl = await saveDownloadResource({
      title: "Sem 5 Marksheet",
      name: "sem5-marksheet.pdf",
      filePath: "files/academics/college/sem4-marksheet.pdf",
      protected: true
    });
    expect((await getDownloads()).length).toBe(9);
    await removeDownloadResource(createdDl.id);
    expect((await getDownloads()).length).toBe(8);
  });

  it("exports, validates, and restores full JSON backups and resets defaults", async () => {
    await createMessage({
      name: "Backup Tester",
      email: "backup@example.com",
      subject: "Backup",
      message: "Verifying IndexedDB backup export and restore."
    });
    await saveProject({
      title: "Custom Project",
      description: "Custom project to verify restore.",
      tech: ["React"]
    });

    const backup = await exportFullBackup();
    expect(backup.app).toBe("Manufolio");
    expect(backup.stores.messages.length).toBe(1);
    expect(backup.stores.projects.length).toBe(8);

    expect(validateBackupPayload(null).valid).toBe(false);
    expect(validateBackupPayload({ stores: { messages: "invalid" } }).valid).toBe(false);
    expect(validateBackupPayload(backup).valid).toBe(true);

    // Reset defaults preserving messages
    await resetToDefaultSeed({ includeMessages: false });
    expect((await getProjects()).length).toBe(7);
    expect((await getDashboardStats()).totalMessages).toBe(1);

    // Restore backup with 8 projects
    const restoreSummary = await restoreFromBackup(backup);
    expect(restoreSummary.counts.projects).toBe(8);
    expect((await getProjects()).length).toBe(8);

    const overview = await getStorageOverview();
    expect(overview.database).toBe("manufolioDB");
    expect(overview.counts.projects).toBe(8);
  });

  it("preserves existing messages during seed upgrade and does not overwrite custom edits or duplicate records", async () => {
    // Save a visitor message and a custom edit after v2 seed
    await createMessage({
      name: "Preserved Visitor",
      email: "preserve@example.com",
      subject: "Keep Me",
      message: "Existing visitor messages must survive re-seeding."
    });
    await saveProject({
      id: "custom-kept",
      title: "Custom Kept Project",
      description: "Must not be overwritten on repeated initialization.",
      technologies: ["React"]
    });

    // Re-running ensureDatabaseSeeded must not duplicate or overwrite
    resetSeedCache();
    await ensureDatabaseSeeded();
    expect((await getProjects()).length).toBe(8);
    expect((await getMessages()).totalElements).toBe(1);

    // Failed restore must throw and leave existing records intact
    await expect(restoreFromBackup({ invalid: true })).rejects.toThrow();
    expect((await getProjects()).length).toBe(8);
    expect((await getMessages()).totalElements).toBe(1);
  });
});
