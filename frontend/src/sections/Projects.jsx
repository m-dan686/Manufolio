import React, { Suspense, lazy, useState } from "react";
import { usePortfolio } from "../context/PortfolioContext";
import ProjectCard from "../components/ProjectCard";
import TextReveal from "../components/animations/TextReveal";

const ProjectDetailModal = lazy(() => import("../components/modals/ProjectDetailModal"));
const PPTViewer = lazy(() => import("../components/PPTViewer"));

export default function Projects() {
  const { projects } = usePortfolio();
  const [selectedProject, setSelectedProject] = useState(null);
  const [presentationProject, setPresentationProject] = useState(null);

  return (
    <section id="projects" className="py-20 relative z-[1]">
      <div className="container mx-auto px-6">
        <div className="mb-12 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span
                className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
                style={{
                  backgroundColor: "var(--green-soft)",
                  color: "var(--green)",
                  border: "1px solid rgba(var(--green-rgb), 0.2)"
                }}
              >
                03 / PROJECTS
              </span>
              <span className="text-xs font-mono text-[var(--text-muted)]">GITHUB REPOSITORIES</span>
            </div>
            <TextReveal text="Selected Projects" as="h2" className="text-4xl md:text-5xl font-extrabold tracking-tight" style={{ color: "var(--text-primary)" }} />
            <p className="mt-3 text-sm max-w-2xl" style={{ color: "var(--text-secondary)" }}>
              Full-stack platforms, AI/ML systems, and security dashboards built with React, Java/Spring Boot, Python, Node.js, and MySQL.
            </p>
          </div>

          <span className="text-xs font-mono font-bold flex-shrink-0" style={{ color: "var(--orange)" }}>
            {String(projects.length).padStart(2, "0")} PROJECTS
          </span>
        </div>

        {projects.length === 0 ? (
          <div
            className="p-12 rounded-2xl border text-center text-sm font-mono"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--text-muted)" }}
          >
            No projects currently stored. Add projects from the Admin Console.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                index={index}
                onOpen={setSelectedProject}
              />
            ))}
          </div>
        )}
      </div>

      <Suspense fallback={null}>
        {selectedProject && (
          <ProjectDetailModal
            project={selectedProject}
            onClose={() => setSelectedProject(null)}
            onOpenPresentation={(proj) => {
              setSelectedProject(null);
              setPresentationProject(proj);
            }}
          />
        )}

        {presentationProject && (
          <PPTViewer project={presentationProject} onClose={() => setPresentationProject(null)} />
        )}
      </Suspense>
    </section>
  );
}
