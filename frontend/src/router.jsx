import React, { Suspense, lazy } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import Home from "./sections/Home";
import About from "./sections/About";
import Projects from "./sections/Projects";
import Gallery from "./sections/Gallery";
import Downloads from "./sections/Downloads";
import Certifications from "./sections/Certifications";
import Contact from "./sections/Contact";

const AdminLogin = lazy(() => import("./admin/AdminLogin"));
const AdminLayout = lazy(() => import("./admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./admin/AdminDashboard"));
const AdminMessages = lazy(() => import("./admin/AdminMessages"));
const AdminProjects = lazy(() => import("./admin/AdminProjects"));
const GalleryManager = lazy(() => import("./admin/GalleryManager"));
const AdminCertificates = lazy(() => import("./admin/AdminCertificates"));
const ResumeManager = lazy(() => import("./admin/ResumeManager"));
const EducationManager = lazy(() => import("./admin/EducationManager"));
const PresentationsManager = lazy(() => import("./admin/PresentationsManager"));
const LinksManager = lazy(() => import("./admin/LinksManager"));
const AdminContent = lazy(() => import("./admin/AdminContent"));
const AdminSettings = lazy(() => import("./admin/AdminSettings"));

const SinglePagePortfolio = () => {
  return (
    <div className="scroll-smooth min-h-screen">
      <Home />
      <About />
      <Projects />
      <Gallery />
      <Downloads />
      <Certifications />
      <Contact />
    </div>
  );
};

const AppRoutes = () => {
  const location = useLocation();
  const routeKey = location.pathname.startsWith("/admin") ? "/admin" : location.pathname;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center text-xs font-mono text-[var(--text-muted)]">
          Loading...
        </div>
      }
    >
      <Routes location={location} key={routeKey}>
        <Route path="/" element={<SinglePagePortfolio />} />

        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/*" element={<AdminLayout />}>
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="certificates" element={<AdminCertificates />} />
          <Route path="resume" element={<ResumeManager />} />
          <Route path="education" element={<EducationManager />} />
          <Route path="projects" element={<AdminProjects />} />
          <Route path="gallery" element={<GalleryManager />} />
          <Route path="presentations" element={<PresentationsManager />} />
          <Route path="links" element={<LinksManager />} />
          <Route path="messages" element={<AdminMessages />} />
          <Route path="content" element={<AdminContent />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
