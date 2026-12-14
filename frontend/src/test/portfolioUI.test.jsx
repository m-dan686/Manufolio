import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import { ThemeProvider } from "../context/ThemeContext";
import { PortfolioProvider } from "../context/PortfolioContext";
import { exitDemoSession, isDemoAuthenticated } from "../services/demoAuthService";
import { resetDatabaseConnection } from "../database/db";
import { resetSeedCache } from "../database/seed";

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

describe("Manufolio Frontend-Only Integration", () => {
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

  it("renders a single unified Projects section with all 7 GitHub repositories and placeholders", async () => {
    renderApp("/");

    expect(document.querySelectorAll("#projects")).toHaveLength(1);
    expect(document.getElementById("home")).toBeInTheDocument();
    expect(document.getElementById("about")).toBeInTheDocument();
    expect(document.getElementById("downloads")).toBeInTheDocument();
    expect(document.getElementById("certifications")).toBeInTheDocument();
    expect(document.getElementById("contact")).toBeInTheDocument();

    const expectedRepos = [
      { title: "Green Pharmacies", url: "https://github.com/m-dan686/Green_pharmacies" },
      { title: "TransitOps", url: "https://github.com/m-dan686/Transitops" },
      { title: "CyberForeSight", url: "https://github.com/m-dan686/CyberForeSight" },
      { title: "GN Pharmacies AD", url: "https://github.com/m-dan686/GN-Pharmacies-AD" },
      { title: "SkillMatch AI", url: "https://github.com/m-dan686/SkillMatch_AI" },
      { title: "AI Transparency & Data Usage Control", url: "https://github.com/m-dan686/AI_Transperancy" },
      { title: "AegisVault – RBAC Dashboard", url: "https://github.com/m-dan686/AegisVault-RBAC-Dashboard" }
    ];

    for (const repo of expectedRepos) {
      expect(await screen.findByText(repo.title)).toBeInTheDocument();
      const link = screen.getByRole("link", { name: `Open ${repo.title} on GitHub` });
      expect(link).toHaveAttribute("href", repo.url);
    }

    // 4 projects use Screenshot Coming Soon placeholders (Green Pharmacies, TransitOps, CyberForeSight, AegisVault)
    expect(screen.getAllByText("Screenshot Coming Soon")).toHaveLength(4);
    expect(screen.queryByText(/Live Demo/i)).not.toBeInTheDocument();

    // Resume profile details reflected
    expect(screen.getByText(/CGPA: 8.70 \/ 10.00 \(up to 4th Semester\)/i)).toBeInTheDocument();
    expect(screen.getByText(/IGNITE Technical Club — Secretary/i)).toBeInTheDocument();

    // Theme toggle persists
    const themeSwitch = screen.getByRole("switch");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(themeSwitch);
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("opens detailed project modal for placeholder projects and filters certifications", async () => {
    renderApp("/");

    const projectCardTitle = await screen.findByText("CyberForeSight");
    fireEvent.click(projectCardTitle);

    const dialog = await screen.findByRole("dialog", { name: "CyberForeSight" }, { timeout: 4000 });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View Repository/i })).toHaveAttribute(
      "href",
      "https://github.com/m-dan686/CyberForeSight"
    );
    fireEvent.click(screen.getByRole("button", { name: "Close project modal" }));

    const certSearch = screen.getByLabelText("Search certifications");
    fireEvent.change(certSearch, { target: { value: "Large Language Models" } });
    expect(screen.getByText("Large Language Models")).toBeInTheDocument();
    expect(screen.queryByText("Discrete Mathematics Part 1")).not.toBeInTheDocument();
  });

  it("allows entering, navigating, and exiting the Admin Demo Console", async () => {
    renderApp("/admin");

    expect(await screen.findByText("Demonstration Access Gate")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Enter Demo Admin Console/i }));

    await waitFor(() => {
      expect(isDemoAuthenticated()).toBe(true);
    });

    expect(await screen.findByText(/Local Browser Analytics/i)).toBeInTheDocument();

    // Navigate through admin sections
    fireEvent.click(screen.getByRole("link", { name: "Messages" }));
    expect(await screen.findByText(/IndexedDB Inbox/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Projects" }));
    expect(await screen.findByRole("button", { name: /Add Project/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Settings & Storage" }));
    expect(await screen.findByText(/Backup, Restore & Recovery/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Exit Demo Console/i }));
    await waitFor(() => {
      expect(isDemoAuthenticated()).toBe(false);
    });
  });
});
