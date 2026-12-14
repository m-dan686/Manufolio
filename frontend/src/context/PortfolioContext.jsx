import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { projectsData as fallbackProjects } from "../data/projectsData";
import { certificatesData as fallbackCertificates } from "../data/certificatesData";
import { downloadsData as fallbackDownloads } from "../data/downloadsData";
import { aboutData as fallbackAbout } from "../data/aboutData";
import { defaultSettings } from "../data/settingsData";
import { SEED_RESUMES, SEED_EDUCATION, SEED_LINKS } from "../database/seed";
import { getDownloads, getAboutContent } from "../services/contentService";
import { getPortfolioSettings } from "../services/settingsService";
import { fetchProjects } from "../services/cms/projectService";
import { fetchCertificates } from "../services/cms/certificateService";
import { fetchResumes, getActiveResume } from "../services/cms/resumeService";
import { fetchEducation } from "../services/cms/educationService";
import { fetchPresentations } from "../services/cms/presentationService";
import { fetchExternalLinks } from "../services/cms/linkService";
import { fetchGalleryItems } from "../services/cms/galleryService";
import { isSupabaseConfigured, getProviderStatus } from "../services/cms/cmsClient";
import { isIndexedDBSupported } from "../database/db";

const PortfolioContext = createContext({
  projects: fallbackProjects,
  certificates: fallbackCertificates,
  downloads: fallbackDownloads,
  resumes: SEED_RESUMES,
  activeResume: SEED_RESUMES[0],
  education: SEED_EDUCATION,
  presentations: [],
  externalLinks: SEED_LINKS,
  galleryItems: [],
  about: fallbackAbout,
  settings: defaultSettings,
  providerStatus: getProviderStatus(),
  isReady: false,
  storageAvailable: true,
  storageWarning: "",
  refreshPortfolioData: async () => {}
});

export const PortfolioProvider = ({ children }) => {
  const [projects, setProjects] = useState(fallbackProjects);
  const [certificates, setCertificates] = useState(fallbackCertificates);
  const [downloads, setDownloads] = useState(fallbackDownloads);
  const [resumes, setResumes] = useState(SEED_RESUMES);
  const [activeResume, setActiveResume] = useState(SEED_RESUMES[0]);
  const [education, setEducation] = useState(SEED_EDUCATION);
  const [presentations, setPresentations] = useState([]);
  const [externalLinks, setExternalLinks] = useState(SEED_LINKS);
  const [galleryItems, setGalleryItems] = useState([]);
  const [about, setAbout] = useState(fallbackAbout);
  const [settings, setSettings] = useState(defaultSettings);
  const [isReady, setIsReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const storageAvailable = isIndexedDBSupported() || isSupabaseConfigured();
  const providerStatus = getProviderStatus();

  const refreshPortfolioData = useCallback(async () => {
    if (!storageAvailable) {
      setStorageWarning("Shared CMS & IndexedDB unavailable; displaying read-only defaults.");
      setIsReady(true);
      return;
    }

    try {
      const results = await Promise.allSettled([
        fetchProjects(),
        fetchCertificates(),
        getDownloads(),
        fetchResumes(),
        getActiveResume(),
        fetchEducation(),
        fetchPresentations(),
        fetchExternalLinks(),
        getAboutContent(),
        getPortfolioSettings(),
        fetchGalleryItems()
      ]);

      const unwrap = (idx) => (results[idx]?.status === "fulfilled" ? results[idx].value : null);

      const nextProjects = unwrap(0);
      const nextCerts = unwrap(1);
      const nextDownloads = unwrap(2);
      const nextResumes = unwrap(3);
      const nextActiveResume = unwrap(4);
      const nextEducation = unwrap(5);
      const nextPresentations = unwrap(6);
      const nextLinks = unwrap(7);
      const nextAbout = unwrap(8);
      const nextSettings = unwrap(9);
      const nextGallery = unwrap(10);

      if (Array.isArray(nextProjects) && nextProjects.length > 0) setProjects(nextProjects);
      if (Array.isArray(nextCerts) && nextCerts.length > 0) setCertificates(nextCerts);
      if (Array.isArray(nextDownloads) && nextDownloads.length > 0) setDownloads(nextDownloads);
      if (Array.isArray(nextResumes) && nextResumes.length > 0) setResumes(nextResumes);
      if (nextActiveResume) setActiveResume(nextActiveResume);
      if (Array.isArray(nextEducation) && nextEducation.length > 0) setEducation(nextEducation);
      if (Array.isArray(nextPresentations)) setPresentations(nextPresentations);
      if (Array.isArray(nextLinks) && nextLinks.length > 0) setExternalLinks(nextLinks);
      if (nextAbout) setAbout(nextAbout);
      if (nextSettings) setSettings(nextSettings);
      if (Array.isArray(nextGallery)) setGalleryItems(nextGallery);

      const hadFailure = results.some((r) => r.status === "rejected");
      setStorageWarning(
        hadFailure ? "Some CMS sources fell back to preserved local data." : ""
      );
    } catch (err) {
      console.error("[PORTFOLIO CONTEXT] Failed to load CMS data:", err);
      setStorageWarning("CMS storage could not be reached. Displaying fallback portfolio data.");
    } finally {
      setIsReady(true);
    }
  }, [storageAvailable]);

  useEffect(() => {
    const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
    const isTestEnv = typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";

    if (isAdminRoute || isTestEnv || isSupabaseConfigured()) {
      refreshPortfolioData();
      return undefined;
    }

    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(() => refreshPortfolioData(), { timeout: 2000 });
      } else {
        refreshPortfolioData();
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [refreshPortfolioData]);

  return (
    <PortfolioContext.Provider
      value={{
        projects,
        certificates,
        downloads,
        resumes,
        activeResume,
        education,
        presentations,
        externalLinks,
        galleryItems,
        about,
        settings,
        providerStatus,
        isReady,
        storageAvailable,
        storageWarning,
        refreshPortfolioData
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
};

export const usePortfolio = () => useContext(PortfolioContext);
