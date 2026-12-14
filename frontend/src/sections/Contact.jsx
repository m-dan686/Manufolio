import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { TextPlugin } from "gsap/TextPlugin";
import { validateContactForm } from "../utils/validation";
import { submitContact } from "../services/contactService";
import { usePortfolio } from "../context/PortfolioContext";
import { BorderTrail } from "../components/ui/border-trail";
import "../styles/contact.css";

gsap.registerPlugin(ScrollTrigger, TextPlugin);

export default function Contact() {
  const { settings } = usePortfolio();
  const leftRef = useRef(null);
  const rightRef = useRef(null);
  const submitBtnRef = useRef(null);

  const [submitState, setSubmitState] = useState(null);
  const [formData, setFormData] = useState({ name: "", email: "", subject: "", phone: "", message: "" });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e) => {
    const updated = { ...formData, [e.target.name]: e.target.value };
    setFormData(updated);
    if (touched[e.target.name]) {
      const fieldErrors = validateContactForm(updated);
      setErrors((prev) => ({ ...prev, [e.target.name]: fieldErrors[e.target.name] }));
    }
  };

  const handleBlur = (e) => {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }));
    const fieldErrors = validateContactForm(formData);
    setErrors((prev) => ({ ...prev, [e.target.name]: fieldErrors[e.target.name] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError("");

    setTouched({ name: true, email: true, subject: true, phone: true, message: true });
    const allErrors = validateContactForm(formData);
    setErrors(allErrors);

    if (Object.keys(allErrors).length > 0) {
      if (rightRef.current) {
        gsap.fromTo(
          rightRef.current,
          { x: -10 },
          { x: 0, duration: 0.4, ease: "elastic.out(1, 0.3)" }
        );
      }
      return;
    }

    setIsSubmitting(true);

    const btnTimeline = gsap.timeline();
    if (submitBtnRef.current) {
      btnTimeline
        .to(submitBtnRef.current, {
          duration: 0.35,
          text: { value: "Sending...", type: "diff" },
          ease: "sine.in"
        })
        .to(submitBtnRef.current, {
          duration: 0.35,
          text: { value: "Sending", type: "diff" },
          ease: "sine.inOut",
          repeat: 2,
          yoyo: true
        });
    }

    try {
      const result = await submitContact(formData);

      if (result.success) {
        btnTimeline.kill();
        if (submitBtnRef.current) {
          gsap.to(submitBtnRef.current, {
            duration: 0.35,
            text: { value: "Sent!", type: "diff" },
            ease: "power2.out",
            onComplete: () => {
              setSubmitState({ emailSent: result.emailSent, warning: result.warning || "" });
              setFormData({ name: "", email: "", subject: "", phone: "", message: "" });
              setErrors({});
              setTouched({});
            }
          });
        } else {
          setSubmitState({ emailSent: result.emailSent, warning: result.warning || "" });
          setFormData({ name: "", email: "", subject: "", phone: "", message: "" });
          setErrors({});
          setTouched({});
        }
      } else {
        btnTimeline.kill();
        if (submitBtnRef.current) {
          gsap.to(submitBtnRef.current, { text: "Send Message", duration: 0.25 });
        }
        setSubmitError(result.error || "Unable to send your message right now. Please try again.");
      }
    } catch (error) {
      console.error("[CONTACT] submission error:", error);
      btnTimeline.kill();
      if (submitBtnRef.current) {
        gsap.to(submitBtnRef.current, { text: "Send Message", duration: 0.25 });
      }
      setSubmitError("Unable to send your message right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) return undefined;

    const ctx = gsap.context(() => {
      if (leftRef.current) {
        gsap.fromTo(
          leftRef.current,
          { y: 50, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            ease: "power3.out",
            scrollTrigger: {
              trigger: ".contact-section",
              start: "top 82%",
              toggleActions: "play none none reverse"
            }
          }
        );
      }

      if (rightRef.current) {
        gsap.fromTo(
          rightRef.current,
          { y: 60, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.9,
            delay: 0.15,
            ease: "power3.out",
            scrollTrigger: {
              trigger: ".contact-section",
              start: "top 82%",
              toggleActions: "play none none reverse"
            }
          }
        );
      }
    });

    return () => ctx.revert();
  }, []);

  return (
    <section id="contact" className="contact-section relative z-[1] py-20">
      <div className="contact-wrapper container mx-auto px-6 grid lg:grid-cols-12 gap-8 items-start">
        <div ref={leftRef} className="contact-left lg:col-span-5 space-y-6">
          <div className="flex items-center gap-3">
            <span
              className="text-xs font-mono font-bold tracking-widest uppercase px-3 py-1 rounded-full"
              style={{
                backgroundColor: "var(--green-soft)",
                color: "var(--green)",
                border: "1px solid rgba(var(--green-rgb), 0.2)"
              }}
            >
              07 / CONTACT
            </span>
            <span className="text-xs font-mono text-[var(--text-muted)]">COMMUNICATION TERMINAL</span>
          </div>

          <div>
            <h2 className="text-4xl md:text-5xl font-extrabold tracking-tight" style={{ color: "var(--text-primary)" }}>
              Let&apos;s <span style={{ color: "var(--orange)" }}>Collaborate</span>
            </h2>
            <h3 className="text-2xl font-bold mt-1" style={{ color: "var(--text-primary)" }}>
              Get In <span style={{ color: "var(--green)" }}>Touch</span>
            </h3>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Let&apos;s build something meaningful together. Reach out for projects, research, or opportunities.
            </p>
          </div>

          <div
            className="info-card group p-6 rounded-2xl relative overflow-hidden shadow-lg border-2"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--green)" }}
          >
            <BorderTrail color="var(--green)" duration={6} />
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-base"
                  style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)", color: "var(--green)" }}
                >
                  📞
                </span>
                <div>
                  <small className="block text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">PHONE</small>
                  <a href={`tel:${settings.phone}`} className="font-mono font-bold text-sm hover:text-[var(--orange)] transition-colors">
                    {settings.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-base"
                  style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)", color: "var(--green)" }}
                >
                  ✉️
                </span>
                <div>
                  <small className="block text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">PORTFOLIO CONTACT EMAIL</small>
                  <a href={`mailto:${settings.email}`} className="font-mono font-bold text-sm hover:text-[var(--orange)] transition-colors">
                    {settings.email}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-base"
                  style={{ backgroundColor: "rgba(var(--green-rgb), 0.12)", color: "var(--green)" }}
                >
                  📍
                </span>
                <div>
                  <small className="block text-[0.65rem] font-mono uppercase text-[var(--text-muted)]">LOCATION</small>
                  <span className="font-mono font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                    {settings.location}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          ref={rightRef}
          className="contact-right group lg:col-span-7 p-8 rounded-3xl relative overflow-hidden shadow-xl border-2"
          style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)" }}
        >
          <BorderTrail color="var(--orange)" duration={6} />

          {!submitState ? (
            <form onSubmit={handleSubmit} noValidate className="space-y-5 relative z-10" autoComplete="off">
              <div>
                <label htmlFor="contact-name" className="block text-xs font-mono font-bold uppercase mb-2" style={{ color: "var(--text-secondary)" }}>
                  Your Name *
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  value={formData.name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Enter your name"
                  autoComplete="off"
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 outline-none border-2 ${
                    errors.name && touched.name ? "border-red-500 bg-red-500/5" : "border-[var(--border-neutral)] bg-[var(--bg-secondary)] focus:border-[var(--green)]"
                  }`}
                  style={{ color: "var(--text-primary)" }}
                />
                {errors.name && touched.name && (
                  <span className="text-xs font-mono text-red-500 mt-1 block">⚠ {errors.name}</span>
                )}
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-xs font-mono font-bold uppercase mb-2" style={{ color: "var(--text-secondary)" }}>
                  Your Email Address *
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="name@example.com"
                  autoComplete="off"
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 outline-none border-2 ${
                    errors.email && touched.email ? "border-red-500 bg-red-500/5" : "border-[var(--border-neutral)] bg-[var(--bg-secondary)] focus:border-[var(--green)]"
                  }`}
                  style={{ color: "var(--text-primary)" }}
                />
                {errors.email && touched.email && (
                  <span className="text-xs font-mono text-red-500 mt-1 block">⚠ {errors.email}</span>
                )}
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-xs font-mono font-bold uppercase mb-2" style={{ color: "var(--text-secondary)" }}>
                  Subject *
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  value={formData.subject}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Enter subject of your message"
                  autoComplete="off"
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 outline-none border-2 ${
                    errors.subject && touched.subject ? "border-red-500 bg-red-500/5" : "border-[var(--border-neutral)] bg-[var(--bg-secondary)] focus:border-[var(--green)]"
                  }`}
                  style={{ color: "var(--text-primary)" }}
                />
                {errors.subject && touched.subject && (
                  <span className="text-xs font-mono text-red-500 mt-1 block">⚠ {errors.subject}</span>
                )}
              </div>

              <div>
                <label htmlFor="contact-phone" className="block text-xs font-mono font-bold uppercase mb-2" style={{ color: "var(--text-secondary)" }}>
                  Phone Number (Optional)
                </label>
                <input
                  id="contact-phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="10-digit mobile number"
                  autoComplete="off"
                  maxLength={10}
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 outline-none border-2 ${
                    errors.phone && touched.phone ? "border-red-500 bg-red-500/5" : "border-[var(--border-neutral)] bg-[var(--bg-secondary)] focus:border-[var(--green)]"
                  }`}
                  style={{ color: "var(--text-primary)" }}
                />
                {errors.phone && touched.phone && (
                  <span className="text-xs font-mono text-red-500 mt-1 block">⚠ {errors.phone}</span>
                )}
              </div>

              <div>
                <label htmlFor="contact-message" className="block text-xs font-mono font-bold uppercase mb-2" style={{ color: "var(--text-secondary)" }}>
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  rows={5}
                  style={{ resize: "none", color: "var(--text-primary)" }}
                  placeholder="Describe your project, inquiry, or idea..."
                  className={`w-full px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 outline-none border-2 ${
                    errors.message && touched.message ? "border-red-500 bg-red-500/5" : "border-[var(--border-neutral)] bg-[var(--bg-secondary)] focus:border-[var(--green)]"
                  }`}
                />
                {errors.message && touched.message && (
                  <span className="text-xs font-mono text-red-500 mt-1 block">⚠ {errors.message}</span>
                )}
              </div>

              {submitError && (
                <div role="alert" className="p-3.5 rounded-xl text-xs font-mono text-red-500 bg-red-500/10 border border-red-500/30">
                  ⚠ {submitError}
                </div>
              )}

              <button
                ref={submitBtnRef}
                type="submit"
                disabled={isSubmitting}
                className="w-full py-4 rounded-xl text-sm font-mono font-bold text-white transition-all duration-200 cursor-pointer shadow-lg hover:shadow-2xl border-none disabled:opacity-50"
                style={{ backgroundColor: "var(--green-solid)" }}
              >
                Send Message
              </button>
            </form>
          ) : (
            <div className="success relative z-10 p-8 text-center animate-scaleUp">
              <div className="w-16 h-16 rounded-full bg-[var(--green-soft)] border border-[var(--green)] text-[var(--green)] flex items-center justify-center text-3xl mx-auto mb-4">
                ✓
              </div>
              <h4 className="text-2xl font-bold mb-2" style={{ color: "var(--text-primary)" }}>
                {submitState.emailSent ? "Message Sent Successfully!" : "Message Saved Locally"}
              </h4>
              <p className="text-xs leading-relaxed max-w-sm mx-auto mb-6" style={{ color: "var(--text-secondary)" }}>
                {submitState.emailSent
                  ? `Thank you for reaching out. Your email notification was sent to ${settings.ownerName} and saved to local message history.`
                  : submitState.warning}
              </p>
              <button
                type="button"
                className="px-6 py-3 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] hover:bg-[var(--orange)] transition-colors duration-200 border-none cursor-pointer"
                onClick={() => {
                  setSubmitState(null);
                  setTouched({});
                  setErrors({});
                  setSubmitError("");
                }}
              >
                ✉ Send Another Message
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
