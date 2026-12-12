import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { projectsData as fallbackProjects } from "../data/projectsData";
import { certificatesData as fallbackCertificates } from "../data/certificatesData";
import { downloadsData as fallbackDownloads } from "../data/downloadsData";
import { aboutData as fallbackAbout } from "../data/aboutData";
import { defaultSettings } from "../data/settingsData";
import {
  getProjects,
  getCertificates,
  getDownloads,
  getAboutContent
} from "../services/contentService";
import { getPortfolioSettings } from "../services/settingsService";
import { isIndexedDBSupported } from "../database/db";

const PortfolioContext = createContext({
  projects: fallbackProjects,
  certificates: fallbackCertificates,
  downloads: fallbackDownloads,
  about: fallbackAbout,
  settings: defaultSettings,
  isReady: false,
  storageAvailable: true,
  storageWarning: "",
  refreshPortfolioData: async () => {}
});

export const PortfolioProvider = ({ children }) => {
  const [projects, setProjects] = useState(fallbackProjects);
  const [certificates, setCertificates] = useState(fallbackCertificates);
  const [downloads, setDownloads] = useState(fallbackDownloads);
  const [about, setAbout] = useState(fallbackAbout);
  const [settings, setSettings] = useState(defaultSettings);
  const [isReady, setIsReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const storageAvailable = isIndexedDBSupported();

  const refreshPortfolioData = useCallback(async () => {
    if (!storageAvailable) {
      setStorageWarning("IndexedDB is unavailable in this browser; displaying read-only defaults.");
      setIsReady(true);
      return;
    }

    try {
      const [nextProjects, nextCerts, nextDownloads, nextAbout, nextSettings] = await Promise.all([
        getProjects(),
        getCertificates(),
        getDownloads(),
        getAboutContent(),
        getPortfolioSettings()
      ]);

      setProjects(nextProjects);
      setCertificates(nextCerts);
      setDownloads(nextDownloads);
      setAbout(nextAbout);
      setSettings(nextSettings);
      setStorageWarning("");
    } catch (err) {
      console.error("[PORTFOLIO CONTEXT] Failed to load IndexedDB data:", err);
      setStorageWarning("Browser storage could not be loaded. Displaying default portfolio data.");
    } finally {
      setIsReady(true);
    }
  }, [storageAvailable]);

  useEffect(() => {
    // Run immediately on /admin routes or in test environments; defer to idle on public routes to keep TBT low
    const isAdminRoute = typeof window !== "undefined" && window.location.pathname.startsWith("/admin");
    const isTestEnv = typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";

    if (isAdminRoute || isTestEnv) {
      refreshPortfolioData();
      return undefined;
    }

    // Defer background IndexedDB hydration past initial TTI on public routes
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(() => refreshPortfolioData(), { timeout: 2500 });
      } else {
        refreshPortfolioData();
      }
    }, 3600);
    return () => clearTimeout(timer);
  }, [refreshPortfolioData]);

  return (
    <PortfolioContext.Provider
      value={{
        projects,
        certificates,
        downloads,
        about,
        settings,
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
