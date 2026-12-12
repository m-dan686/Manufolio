import React, { useEffect, useMemo, useState } from "react";
import { useTheme } from "../../context/ThemeContext";
import { Cloud, fetchSimpleIcons, renderSimpleIcon } from "react-icon-cloud";

const DEFAULT_SLUGS = [
  "python", "java", "cplusplus", "javascript", "react",
  "html5", "css3", "tailwindcss", "nodedotjs", "express",
  "mysql", "git", "github", "vite"
];

export const cloudProps = {
  containerProps: {
    style: {
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      width: "100%",
      paddingTop: 10,
    },
  },
  options: {
    reverse: true,
    depth: 1,
    wheelZoom: false,
    imageScale: 2,
    activeCursor: "default",
    tooltip: "native",
    initial: [0.08, -0.08],
    clickToFront: 500,
    tooltipDelay: 0,
    outlineColour: "#0000",
    maxSpeed: 0.03,
    minSpeed: 0.01,
  },
};

export const renderCustomIcon = (icon, theme) => {
  const bgHex = theme === "light" ? "#f4fff8" : "#050a08";
  const fallbackHex = theme === "light" ? "#ff7a00" : "#1f9d55";
  const minContrastRatio = theme === "dark" ? 2 : 1.2;

  return renderSimpleIcon({
    icon,
    bgHex,
    fallbackHex,
    minContrastRatio,
    size: 42,
    aProps: {
      href: undefined,
      target: undefined,
      rel: undefined,
      onClick: (e) => e.preventDefault(),
    },
  });
};

export function IconCloud({ iconSlugs = DEFAULT_SLUGS }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const { theme } = useTheme();

  useEffect(() => {
    let mounted = true;
    fetchSimpleIcons({ slugs: iconSlugs })
      .then((res) => {
        if (mounted && res?.simpleIcons && Object.keys(res.simpleIcons).length > 0) {
          setData(res);
        } else if (mounted) {
          setFailed(true);
        }
      })
      .catch(() => {
        if (mounted) setFailed(true);
      });

    return () => {
      mounted = false;
    };
  }, [iconSlugs]);

  const renderedIcons = useMemo(() => {
    if (!data?.simpleIcons) return null;
    return Object.values(data.simpleIcons).map((icon) =>
      renderCustomIcon(icon, theme || "dark")
    );
  }, [data, theme]);

  if (failed) {
    return (
      <div className="grid grid-cols-3 gap-2 w-full py-4 text-center">
        {iconSlugs.slice(0, 12).map((slug) => (
          <span
            key={slug}
            className="px-2 py-2 rounded-lg text-xs font-mono font-bold uppercase border"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--card-border)", color: "var(--green)" }}
          >
            {slug}
          </span>
        ))}
      </div>
    );
  }

  return (
    <Cloud {...cloudProps}>
      <>{renderedIcons}</>
    </Cloud>
  );
}
