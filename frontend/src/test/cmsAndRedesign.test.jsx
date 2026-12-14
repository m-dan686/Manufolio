import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { ThemeProvider } from "../context/ThemeContext";
import { PortfolioProvider } from "../context/PortfolioContext";
import { resetDatabaseConnection } from "../database/db";
import { resetSeedCache } from "../database/seed";
import { exitDemoSession } from "../services/demoAuthService";
import { upsertCertificate, fetchCertificates, removeCertificateRecord } from "../services/cms/certificateService";
import { uploadNewResumeVersion, fetchResumes, setActiveResume, deleteResumeVersion, getActiveResume } from "../services/cms/resumeService";
import { saveEducationEntry, fetchEducation, deleteEducationEntry } from "../services/cms/educationService";
import { saveProjectRecord, fetchProjects, deleteProjectRecord } from "../services/cms/projectService";
import { savePresentationRecord, fetchPresentations, deletePresentationRecord } from "../services/cms/presentationService";
import { saveExternalLink, fetchExternalLinks, deleteExternalLink } from "../services/cms/linkService";
import { validateProject, validateExternalLink } from "../utils/validation";

function renderApp(initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ThemeProvider>
        <PortfolioProvider>
          <App />
        </PortfolioProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe("Manufolio UI Redesign, CMS CRUD & Security", () => {
  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    exitDemoSession();
    resetSeedCache();
    await resetDatabaseConnection();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase("manufolioDB");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it("removes SIGNAL WORKSHOP branding, keeps single-line hero name structure, clean roles, and enlarged portrait", async () => {
    renderApp("/");

    expect(screen.queryByText(/SIGNAL WORKSHOP/i)).not.toBeInTheDocument();

    const heading = await screen.findByRole("heading", { level: 1, name: "Manu Anandan G" });
    expect(heading).toHaveClass("hero-name");

    expect(screen.getAllByText(/Software Engineer \| AI & Machine Learning Enthusiast/i).length).toBeGreaterThanOrEqual(1);

    const avatar = screen.getByAltText("Manu Anandan G");
    expect(avatar).toHaveClass("object-cover", "object-top");
    expect(avatar.parentElement).toHaveClass("lg:w-[330px]", "xl:w-[360px]");

    const phoneLinks = screen.getAllByRole("link", { name: /9342770249/i });
    expect(phoneLinks.length).toBeGreaterThanOrEqual(1);
    phoneLinks.forEach((link) => expect(link).toHaveAttribute("href", "tel:9342770249"));

    const emailLinks = screen.getAllByRole("link", { name: /manuanandan686@gmail\.com/i });
    expect(emailLinks.length).toBeGreaterThanOrEqual(1);
    emailLinks.forEach((link) => expect(link).toHaveAttribute("href", "mailto:manuanandan686@gmail.com"));
  });

  it("redirects unauthenticated visitors away from protected CMS routes", async () => {
    renderApp("/admin/certificates");

    await waitFor(() => {
      expect(screen.getByText("Demonstration Access Gate")).toBeInTheDocument();
    });
  });

  it("supports Certificate CMS CRUD and validation", async () => {
    const created = await upsertCertificate({
      title: "Cloud Security Architect",
      issuingOrganization: "AWS",
      issueDate: "2026",
      category: "Security",
      description: "Verified cloud security credential.",
      credentialUrl: "https://example.com/verify/123",
      fileUrl: "files/certificates/pdf/Java Programming.pdf",
      pdf: "files/certificates/pdf/Java Programming.pdf",
      image: "files/certificates/images/Java Programming_page-0001.webp",
      displayOrder: 20,
      isPublished: true
    });

    const all = await fetchCertificates();
    expect(all.some((c) => c.title === "Cloud Security Architect")).toBe(true);

    await expect(
      upsertCertificate({
        title: "Invalid URL Cert",
        fileUrl: "files/certificates/pdf/Java Programming.pdf",
        credentialUrl: "javascript:alert(1)"
      })
    ).rejects.toThrow();

    await removeCertificateRecord(created);
    const afterDelete = await fetchCertificates();
    expect(afterDelete.some((c) => c.title === "Cloud Security Architect")).toBe(false);
  });

  it("supports Resume version upload, active swap, and active deletion protection", async () => {
    const initialActive = await getActiveResume();
    expect(initialActive.isActive).toBe(true);

    const mockFile = new File(["%PDF-1.4 mock"], "Resume-2026-v2.pdf", { type: "application/pdf" });
    const uploaded = await uploadNewResumeVersion({
      file: mockFile,
      title: "Manu Anandan G — Updated Resume",
      version: "v2.0",
      setActive: true
    });

    const activeNow = await getActiveResume();
    expect(activeNow.version).toBe("v2.0");

    // Active resume cannot be deleted directly
    await expect(deleteResumeVersion(activeNow)).rejects.toThrow(/Cannot delete the currently active resume/i);

    // Switch back to initial resume, then delete v2.0
    await setActiveResume(initialActive.id);
    await deleteResumeVersion({ ...uploaded, isActive: false });
    const listAfter = await fetchResumes();
    expect(listAfter.some((r) => r.id === uploaded.id)).toBe(false);
  });

  it("supports Education, Project, Presentation, and External Link CMS operations with URL validation", async () => {
    const edu = await saveEducationEntry({
      institution: "Sri Krishna College of Technology",
      degree: "Honors Track in AI Systems",
      department: "IT",
      academicYear: "2026",
      cgpa: "8.85 / 10.00",
      displayOrder: 3,
      isPublished: true
    });
    expect((await fetchEducation()).some((e) => e.id === edu.id)).toBe(true);
    await deleteEducationEntry(edu.id);

    const invalidProjErrors = validateProject({
      title: "Test",
      description: "Valid description",
      githubUrl: "https://evil-not-github.com/repo",
      liveUrl: "ftp://invalid"
    });
    expect(invalidProjErrors.githubUrl).toBeDefined();
    expect(invalidProjErrors.liveUrl).toBeDefined();

    const pres = await savePresentationRecord({
      title: "Architecture Deck",
      fileName: "architecture.pptx",
      fileUrl: "https://example.com/architecture.pptx",
      fileType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      displayOrder: 1,
      isPublished: true
    });

    const proj = await saveProjectRecord({
      title: "CMS Sync Project",
      description: "Synchronized portfolio item",
      githubUrl: "https://github.com/m-dan686/CyberForeSight",
      relatedPptId: pres.id,
      displayOrder: 10
    });
    expect((await fetchProjects()).some((p) => p.title === "CMS Sync Project")).toBe(true);
    await deleteProjectRecord(proj);

    expect((await fetchPresentations()).some((pr) => pr.id === pres.id)).toBe(true);
    await deletePresentationRecord(pres);

    const linkErr = validateExternalLink({ title: "Docs", url: "not-a-url" });
    expect(linkErr.url).toBeDefined();
    const link = await saveExternalLink({
      title: "Research Paper",
      url: "https://example.com/paper",
      category: "Research publications",
      isPublished: true
    });
    expect((await fetchExternalLinks()).some((l) => l.id === link.id)).toBe(true);
    await deleteExternalLink(link.id);
  });
});
