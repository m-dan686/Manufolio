import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FiSearch, FiFileText } from "react-icons/fi";
import ResolvedImage from "../components/ResolvedImage";
import { BorderTrail } from "../components/ui/border-trail";
import TextReveal from "../components/animations/TextReveal";
import { usePortfolio } from "../context/PortfolioContext";

gsap.registerPlugin(ScrollTrigger);

const CertificateModal = lazy(() => import("../components/modals/CertificateModal"));

const Certifications = () => {
  const { certificates } = usePortfolio();
  const [selectedCert, setSelectedCert] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const sectionRef = useRef(null);

  const publishedCertificates = useMemo(
    () => (certificates || []).filter((c) => c.isPublished !== false),
    [certificates]
  );

  const categories = useMemo(() => {
    const unique = new Set(publishedCertificates.map((c) => c.category || "General").filter(Boolean));
    return ["All", ...Array.from(unique)];
  }, [publishedCertificates]);

  const filteredCertificates = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return publishedCertificates.filter((cert) => {
      const catMatch = activeCategory === "All" || (cert.category || "General") === activeCategory;
      const queryMatch =
        !query ||
        [cert.title, cert.issuer, cert.issuingOrganization, cert.category, cert.date, cert.issueDate]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(query));
      return catMatch && queryMatch;
    });
  }, [publishedCertificates, searchTerm, activeCategory]);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const stage = sectionRef.current;
    if (!stage || prefersReducedMotion) return undefined;

    let rafId = null;

    const ctx = gsap.context(() => {
      ScrollTrigger.batch(".certification-card", {
        start: "top 88%",
        once: true,
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            { opacity: 0, y: 50, scale: 0.94 },
            { opacity: 1, y: 0, scale: 1, duration: 0.75, stagger: 0.08, ease: "power3.out", overwrite: true }
          );
        },
      });

      const cards = gsap.utils.toArray(".certification-card");
      const radius = 220;
      const maxScale = 1.08;
      const duration = 0.35;

      const handleMouseMove = (event) => {
        if (rafId) return;
        const mouseX = event.clientX;
        const mouseY = event.clientY;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          cards.forEach((card) => {
            const rect = card.getBoundingClientRect();
            const cardCenterX = rect.left + rect.width / 2;
            const cardCenterY = rect.top + rect.height / 2;
            const distance = Math.hypot(mouseX - cardCenterX, mouseY - cardCenterY);

            const proximity = gsap.utils.clamp(
              0,
              1,
              gsap.utils.mapRange(0, radius, 1, 0, distance)
            );

            gsap.to(card, {
              scale: 1 + (maxScale - 1) * proximity,
              overwrite: true,
              duration,
              ease: "power2.out"
            });
          });
        });
      };

      const handleMouseLeave = () => {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        cards.forEach((card) => {
          gsap.to(card, {
            scale: 1,
            duration: duration * 2,
            overwrite: true,
            ease: "power2.out"
          });
        });
      };

      stage.addEventListener("mousemove", handleMouseMove, { passive: true });
      stage.addEventListener("mouseleave", handleMouseLeave);

      return () => {
        if (rafId) window.cancelAnimationFrame(rafId);
        stage.removeEventListener("mousemove", handleMouseMove);
        stage.removeEventListener("mouseleave", handleMouseLeave);
      };
    }, sectionRef);

    if (typeof import.meta !== "undefined" && import.meta.env?.MODE !== "test") {
      ScrollTrigger.refresh();
    }
    return () => ctx.revert();
  }, [filteredCertificates.length]);

  return (
    <section ref={sectionRef} id="certifications" className="py-20 relative z-[1]">
      <div className="container mx-auto px-6">
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--green-soft)",
                color: "var(--green)",
                border: "1px solid rgba(var(--green-rgb), 0.2)"
              }}
            >
              06 / CERTIFICATIONS
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">VERIFIED CREDENTIALS</span>
          </div>
          <TextReveal text="Professional Certifications" as="h2" className="text-4xl md:text-5xl font-extrabold mb-3" style={{ color: "var(--text-primary)" }} />
          <TextReveal text="Verified course completions across Algorithms, Python, AI, Java, C++, Systems, & Soft Skills." as="p" className="text-sm max-w-xl" style={{ color: "var(--text-secondary)" }} />
        </div>

        <div className="mb-10 flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
          <div className="relative max-w-sm w-full">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search certifications or issuers..."
              aria-label="Search certifications"
              className="w-full pl-10 pr-4 py-2.5 text-sm font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--orange-solid)" : "var(--card-bg)",
                    color: active ? "#ffffff" : "var(--text-secondary)",
                    border: `1.5px solid ${active ? "var(--orange-solid)" : "var(--card-border)"}`
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {filteredCertificates.length === 0 ? (
          <div
            className="p-10 rounded-2xl border text-center text-sm font-mono"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--text-muted)" }}
          >
            No certifications match your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredCertificates.map((cert, index) => (
              <div
                key={cert.id}
                className="certification-card relative cursor-pointer rounded-2xl overflow-hidden group transition-all duration-300 shadow-md bg-[var(--card-bg)] border-2 border-[var(--border-neutral)] hover:border-[var(--orange)] flex flex-col justify-between"
                onClick={() => setSelectedCert(cert)}
              >
                <BorderTrail color={index % 2 === 0 ? "var(--orange)" : "var(--green)"} duration={5} />

                <div className="overflow-hidden aspect-video w-full relative bg-black/30">
                  {cert.thumbnailUrl || cert.image || cert.imageFileId ? (
                    <ResolvedImage
                      src={cert.thumbnailUrl || cert.image}
                      fileId={cert.imageFileId}
                      alt={cert.title}
                      loading="lazy"
                      width={640}
                      height={360}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                      <FiFileText className="text-3xl text-[var(--orange)] mb-2" />
                      <span className="text-[0.68rem] font-mono uppercase tracking-widest text-[var(--text-muted)]">
                        PDF Credential
                      </span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded text-[0.65rem] font-mono font-bold bg-black/60 backdrop-blur-sm text-white border border-white/10">
                    CREDENTIAL #{String(index + 1).padStart(2, "0")}
                  </div>
                </div>

                <div className="p-5 flex flex-col justify-between flex-grow">
                  <div>
                    <h3 className="font-bold text-base line-clamp-2 mb-1.5" style={{ color: "var(--text-primary)" }}>
                      {cert.title}
                    </h3>
                    {(cert.issuer || cert.category) && (
                      <p className="text-[0.7rem] font-mono mb-3" style={{ color: "var(--text-muted)" }}>
                        {[cert.issuer, cert.date].filter(Boolean).join(" • ")}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: "var(--border-neutral)" }}>
                    <span className="text-xs font-mono font-bold uppercase" style={{ color: "var(--orange)" }}>
                      Inspect Certificate →
                    </span>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--green)" }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <Suspense fallback={null}>
          {selectedCert && (
            <CertificateModal
              isOpen={Boolean(selectedCert)}
              onClose={() => setSelectedCert(null)}
              pdf={selectedCert?.pdf || selectedCert?.fileUrl}
              image={selectedCert?.image || selectedCert?.thumbnailUrl}
              fileId={selectedCert?.pdfFileId || selectedCert?.imageFileId}
              title={selectedCert?.title}
              issuer={selectedCert?.issuingOrganization || selectedCert?.issuer}
              date={selectedCert?.issueDate || selectedCert?.date}
              description={selectedCert?.description}
              credentialUrl={selectedCert?.credentialUrl}
            />
          )}
        </Suspense>
      </div>
    </section>
  );
};

export default Certifications;
