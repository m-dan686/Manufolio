import { usePortfolio } from "../context/PortfolioContext";

export function useCertificates() {
  const { certificates, refreshPortfolioData, isReady } = usePortfolio();
  return {
    certificates,
    publishedCertificates: certificates.filter((c) => c.isPublished !== false),
    refreshCertificates: refreshPortfolioData,
    isReady
  };
}

export function useResume() {
  const { resumes, activeResume, refreshPortfolioData, isReady } = usePortfolio();
  return { resumes, activeResume, refreshResumes: refreshPortfolioData, isReady };
}

export function useEducation() {
  const { education, refreshPortfolioData, isReady } = usePortfolio();
  return {
    education,
    publishedEducation: education.filter((e) => e.isPublished !== false),
    refreshEducation: refreshPortfolioData,
    isReady
  };
}

export function useProjects() {
  const { projects, refreshPortfolioData, isReady } = usePortfolio();
  return {
    projects,
    publishedProjects: projects.filter((p) => p.isPublished !== false),
    refreshProjects: refreshPortfolioData,
    isReady
  };
}

export function usePresentations() {
  const { presentations, refreshPortfolioData, isReady } = usePortfolio();
  return {
    presentations,
    publishedPresentations: presentations.filter((p) => p.isPublished !== false),
    refreshPresentations: refreshPortfolioData,
    isReady
  };
}

export function useLinks() {
  const { externalLinks, refreshPortfolioData, isReady } = usePortfolio();
  return {
    externalLinks,
    publishedLinks: externalLinks.filter((l) => l.isPublished !== false),
    refreshLinks: refreshPortfolioData,
    isReady
  };
}

export function useGallery() {
  const { galleryItems, refreshPortfolioData, isReady } = usePortfolio();
  return {
    galleryItems,
    publishedGalleryItems: galleryItems.filter((g) => g.isPublished === true),
    refreshGallery: refreshPortfolioData,
    isReady
  };
}
