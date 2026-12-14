import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FiCamera, FiCalendar, FiMapPin, FiSearch, FiLayers } from "react-icons/fi";
import { BorderTrail } from "../components/ui/border-trail";
import TextReveal from "../components/animations/TextReveal";
import { usePortfolio } from "../context/PortfolioContext";
import { GALLERY_CATEGORIES } from "../services/cms/galleryService";

gsap.registerPlugin(ScrollTrigger);

const GalleryLightbox = lazy(() => import("../components/modals/GalleryLightbox"));

const PAGE_SIZE = 9;

const Gallery = () => {
  const { galleryItems, settings } = usePortfolio();
  const sectionRef = useRef(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeEventId, setActiveEventId] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const publishedItems = useMemo(
    () => (galleryItems || []).filter((item) => item.isPublished === true),
    [galleryItems]
  );

  const categories = useMemo(() => {
    const unique = new Set(GALLERY_CATEGORIES);
    publishedItems.forEach((item) => {
      if (item.category) unique.add(item.category);
    });
    return ["All", ...Array.from(unique)];
  }, [publishedItems]);

  const eventGroupCounts = useMemo(() => {
    const map = new Map();
    publishedItems.forEach((item) => {
      if (!item.eventId) return;
      map.set(item.eventId, (map.get(item.eventId) || 0) + 1);
    });
    return map;
  }, [publishedItems]);

  const filteredItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return publishedItems.filter((item) => {
      const catOk = activeCategory === "All" || item.category === activeCategory;
      const eventOk = !activeEventId || item.eventId === activeEventId;
      const searchOk =
        !query ||
        [item.title, item.description, item.category, item.location, item.eventRole, item.caption]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(query));
      return catOk && eventOk && searchOk;
    });
  }, [publishedItems, activeCategory, activeEventId, searchTerm]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleLimit),
    [filteredItems, visibleLimit]
  );

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!sectionRef.current || prefersReducedMotion || visibleItems.length === 0) {
      return undefined;
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.batch(".gallery-photo-card", {
        start: "top 88%",
        once: true,
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            { y: 36, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: "power3.out", overwrite: true }
          );
        }
      });
    }, sectionRef);

    if (typeof import.meta !== "undefined" && import.meta.env?.MODE !== "test") {
      ScrollTrigger.refresh();
    }
    return () => ctx.revert();
  }, [visibleItems.length]);

  const headingTitle = settings?.galleryTitle || "Events & Experiences";
  const headingDescription =
    settings?.galleryDescription ||
    "A collection of my technical journey, event participations, leadership experiences, coordination responsibilities, workshops, and memorable milestones.";

  return (
    <section ref={sectionRef} id="gallery" className="py-20 relative z-[1]">
      <div className="container mx-auto px-6">
        <div className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--orange-soft)",
                color: "var(--orange)",
                border: "1px solid rgba(var(--orange-rgb), 0.25)"
              }}
            >
              04 / GALLERY
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">EVENTS &amp; EXPERIENCES</span>
          </div>
          <TextReveal
            text={headingTitle}
            as="h2"
            className="text-4xl md:text-5xl font-extrabold mb-3"
            style={{ color: "var(--text-primary)" }}
          />
          <TextReveal
            text={headingDescription}
            as="p"
            className="text-sm max-w-2xl leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          />
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mb-10 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            <div className="relative max-w-sm w-full">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setVisibleLimit(PAGE_SIZE);
                }}
                placeholder="Search events, location, roles..."
                aria-label="Search gallery events"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono"
              />
            </div>

            {activeEventId && (
              <button
                type="button"
                onClick={() => setActiveEventId("")}
                className="px-3.5 py-2 rounded-xl text-xs font-mono font-bold border border-[var(--orange)] text-[var(--orange)] bg-transparent cursor-pointer self-start lg:self-auto"
              >
                Showing Event Group Only ×
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--orange-solid)" : "var(--card-bg)",
                    color: active ? "#0B0D0C" : "var(--text-secondary)",
                    border: `1.5px solid ${active ? "var(--orange-solid)" : "var(--card-border)"}`
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content / Empty State */}
        {publishedItems.length === 0 ? (
          <div
            className="p-12 rounded-2xl border text-center space-y-2"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
          >
            <FiCamera className="text-3xl mx-auto text-[var(--orange)]" />
            <h3 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              Event Gallery Coming Soon
            </h3>
            <p className="text-xs font-mono max-w-md mx-auto" style={{ color: "var(--text-muted)" }}>
              Photographs from hackathons, workshops, event coordination, and leadership milestones will appear here once published in the Admin CMS.
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div
            className="p-10 rounded-2xl border text-center text-sm font-mono"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--text-muted)" }}
          >
            No event photographs match your current filter.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {visibleItems.map((item, idx) => {
                const groupCount = item.eventId ? eventGroupCounts.get(item.eventId) || 1 : 1;
                return (
                  <article
                    key={item.id}
                    className="gallery-photo-card relative rounded-2xl overflow-hidden border transition-colors hover:border-[var(--orange)] flex flex-col justify-between cursor-pointer group"
                    style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
                    onClick={() => setLightboxIndex(idx)}
                  >
                    <BorderTrail color={idx % 2 === 0 ? "var(--orange)" : "var(--green)"} duration={5} />

                    <div className="aspect-[4/3] w-full overflow-hidden bg-black/40 relative">
                      <img
                        src={item.thumbnailUrl || item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        width={640}
                        height={480}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span
                        className="absolute top-3 left-3 px-2.5 py-1 rounded text-[0.65rem] font-mono font-bold"
                        style={{ backgroundColor: "rgba(11,13,12,0.85)", color: "var(--orange)" }}
                      >
                        {item.category}
                      </span>
                      {groupCount > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveEventId(item.eventId);
                          }}
                          className="absolute bottom-3 right-3 px-2.5 py-1 rounded text-[0.65rem] font-mono font-bold border border-white/15 bg-black/80 text-[var(--green)] hover:border-[var(--green)] cursor-pointer inline-flex items-center gap-1"
                          title="Filter photos from this event"
                        >
                          <FiLayers /> {groupCount} Photos
                        </button>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1.5">
                        <h3 className="font-bold text-base line-clamp-2" style={{ color: "var(--text-primary)" }}>
                          {item.title}
                        </h3>
                        {(item.eventDate || item.location || item.eventRole) && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[0.7rem] font-mono text-[var(--text-muted)]">
                            {item.eventDate && (
                              <span className="inline-flex items-center gap-1">
                                <FiCalendar className="text-[var(--orange)]" /> {item.eventDate}
                              </span>
                            )}
                            {item.location && (
                              <span className="inline-flex items-center gap-1">
                                <FiMapPin className="text-[var(--green)]" /> {item.location}
                              </span>
                            )}
                          </div>
                        )}
                        {(item.caption || item.description) && (
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                            {item.caption || item.description}
                          </p>
                        )}
                      </div>

                      <div
                        className="pt-2 border-t flex items-center justify-between text-xs font-mono"
                        style={{ borderColor: "var(--border-neutral)" }}
                      >
                        <span className="font-bold text-[var(--orange)]">View Photograph →</span>
                        {item.eventRole && (
                          <span className="text-[0.68rem] text-[var(--green)]">{item.eventRole}</span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {filteredItems.length > visibleLimit && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                  className="px-6 py-2.5 rounded-xl text-xs font-mono font-bold border border-[var(--border-neutral)] text-[var(--text-primary)] hover:border-[var(--green)] bg-transparent cursor-pointer"
                >
                  Load More Photographs ({filteredItems.length - visibleLimit} remaining)
                </button>
              </div>
            )}
          </>
        )}

        <Suspense fallback={null}>
          {lightboxIndex !== null && (
            <GalleryLightbox
              items={filteredItems}
              activeIndex={lightboxIndex}
              onClose={() => setLightboxIndex(null)}
              onNavigate={(nextIdx) => setLightboxIndex(nextIdx)}
            />
          )}
        </Suspense>
      </div>
    </section>
  );
};

export default Gallery;
