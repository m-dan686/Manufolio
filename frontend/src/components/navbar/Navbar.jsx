import React, { useRef, useEffect, useState } from "react";
import gsap from "gsap";
import ThemeToggle from "./ThemeToggle";
import { FiMenu, FiX } from "react-icons/fi";
import ManufolioLogo from "./ManufolioLogo";
import { scrollToSection } from "../../utils/smoothScroll";
import { usePortfolio } from "../../context/PortfolioContext";

const navLinks = [
  { name: "HOME", id: "#home", num: "01" },
  { name: "ABOUT", id: "#about", num: "02" },
  { name: "PROJECTS", id: "#projects", num: "03" },
  { name: "GALLERY", id: "#gallery", num: "04" },
  { name: "DOWNLOADS", id: "#downloads", num: "05" },
  { name: "CERTIFICATIONS", id: "#certifications", num: "06" },
  { name: "CONTACT", id: "#contact", num: "07" }
];

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [showNavbar, setShowNavbar] = useState(true);
  const [activeSection, setActiveSection] = useState("#home");
  const lastScrollY = useRef(0);
  const entranceRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const mobileLinksRef = useRef([]);
  const { settings } = usePortfolio();

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let ctx = null;
    if (entranceRef.current && !prefersReducedMotion) {
      ctx = gsap.context(() => {
        gsap.fromTo(
          entranceRef.current,
          { y: -40, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, ease: "power3.out", clearProps: "transform,opacity" }
        );
      }, entranceRef);
    }

    let observer = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setActiveSection(`#${entry.target.id}`);
            }
          }
        },
        { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
      );

      navLinks.forEach((link) => {
        const el = document.getElementById(link.id.slice(1));
        if (el) observer.observe(el);
      });
    }

    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        if (currentScrollY > lastScrollY.current && currentScrollY > 120) {
          setShowNavbar(false);
        } else {
          setShowNavbar(true);
        }
        lastScrollY.current = currentScrollY;
        ticking = false;
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      if (ctx) ctx.revert();
      window.removeEventListener("scroll", handleScroll);
      if (observer) observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!mobileMenuRef.current || !isOpen) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        mobileMenuRef.current,
        { xPercent: 100 },
        { xPercent: 0, duration: 0.4, ease: "power3.out" }
      );
      gsap.from(mobileLinksRef.current.filter(Boolean), {
        x: 24,
        opacity: 0,
        stagger: 0.05,
        duration: 0.3,
        delay: 0.1,
        ease: "power2.out",
      });
    }, mobileMenuRef);

    return () => ctx.revert();
  }, [isOpen]);

  const handleNavClick = (id) => {
    setIsOpen(false);
    setActiveSection(id);
    scrollToSection(id);
  };

  return (
    <>
      <nav
        className={`fixed top-0 left-0 w-full z-50 transition-transform duration-300 ${
          showNavbar ? "translate-y-0" : "-translate-y-full"
        }`}
        style={{
          backgroundColor: "var(--card-bg)",
          borderBottom: "1px solid var(--border-neutral)"
        }}
      >
        <div
          ref={entranceRef}
          className="container mx-auto px-6 py-3 flex lg:grid lg:grid-cols-[1fr_auto_1fr] justify-between items-center gap-4 relative"
        >
          {/* Left: Logo + Brand Name Only */}
          <button
            type="button"
            onClick={() => handleNavClick("#home")}
            className="justify-self-start flex items-center gap-2.5 bg-transparent border-none cursor-pointer group p-0"
          >
            <ManufolioLogo />
            <span
              className="font-extrabold text-base sm:text-lg tracking-tight whitespace-nowrap transition-colors duration-200 group-hover:text-[var(--orange)]"
              style={{ color: "var(--text-primary)" }}
            >
              {settings.brandName || "Manufolio"}
            </span>
          </button>

          {/* Center: Desktop Navigation Items */}
          <div className="hidden lg:flex items-center justify-center gap-7 justify-self-center">
            {navLinks.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <button
                  type="button"
                  key={link.name}
                  onClick={() => handleNavClick(link.id)}
                  className="group relative py-1.5 px-0.5 bg-transparent border-none cursor-pointer flex items-center gap-1.5 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <span
                    className="text-[0.65rem] font-mono font-bold transition-colors duration-200"
                    style={{ color: isActive ? "var(--orange)" : "var(--text-muted)" }}
                  >
                    {link.num}
                  </span>
                  <span
                    className="text-xs font-mono font-bold tracking-wider whitespace-nowrap transition-colors duration-200"
                    style={{ color: isActive ? "var(--green)" : "var(--text-primary)" }}
                  >
                    {link.name}
                  </span>

                  <span
                    className={`absolute bottom-0 left-0 h-[2px] rounded-full transition-all duration-300 ${
                      isActive ? "w-full bg-[var(--orange)]" : "w-0 bg-[var(--green)] group-hover:w-full"
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: Theme Toggle + Mobile Menu Trigger */}
          <div className="justify-self-end flex items-center gap-3.5">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="lg:hidden text-xl border-none bg-transparent cursor-pointer p-1"
              style={{ color: "var(--text-primary)" }}
              aria-label="Toggle menu"
            >
              {isOpen ? <FiX /> : <FiMenu />}
            </button>
          </div>
        </div>
      </nav>

      {isOpen && (
        <div
          ref={mobileMenuRef}
          className="fixed inset-0 z-[45] lg:hidden flex flex-col justify-center items-center gap-6"
          style={{ backgroundColor: "var(--bg-primary)" }}
        >
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="absolute top-5 right-6 text-2xl border-none bg-transparent cursor-pointer"
            style={{ color: "var(--text-primary)" }}
            aria-label="Close menu"
          >
            <FiX />
          </button>

          {navLinks.map((link, i) => {
            const isActive = activeSection === link.id;
            return (
              <button
                type="button"
                key={link.name}
                ref={(el) => {
                  mobileLinksRef.current[i] = el;
                }}
                onClick={() => handleNavClick(link.id)}
                className="text-xl font-mono font-bold bg-transparent border-none cursor-pointer transition-colors duration-200 flex items-center gap-3"
                style={{ color: isActive ? "var(--orange)" : "var(--text-primary)" }}
              >
                <span className="text-xs text-[var(--green)] font-mono">{link.num}</span>
                {link.name}
              </button>
            );
          })}

          <div className="mt-4">
            <ThemeToggle />
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
