import React, { useEffect, useRef, ReactNode } from "react";
import { cn } from "./utils";

export interface GlowCardProps {
  children?: ReactNode;
  className?: string;
  glowColor?: "blue" | "purple" | "green" | "red" | "orange" | "neutral";
  size?: "sm" | "md" | "lg";
  width?: string | number;
  height?: string | number;
  customSize?: boolean; // When true, ignores size prop and uses width/height or className
}

const glowColorMap = {
  blue: { base: 220, spread: 35, saturation: 82 },
  purple: { base: 280, spread: 45, saturation: 80 },
  green: { base: 145, spread: 35, saturation: 72 },
  red: { base: 0, spread: 35, saturation: 78 },
  orange: { base: 30, spread: 35, saturation: 84 },
  neutral: { base: 220, spread: 10, saturation: 18 },
};

const sizeMap = {
  sm: "w-48 h-64",
  md: "w-64 h-80",
  lg: "w-80 h-96",
};

const STYLE_ID = "spotlight-card-glow-styles";

// Single shared pointer listener for all mounted GlowCard instances
const activeCards = new Set<HTMLDivElement>();
let listenerAttached = false;

function handleGlobalPointerMove(e: PointerEvent) {
  const x = e.clientX;
  const y = e.clientY;
  const xp = window.innerWidth > 0 ? (x / window.innerWidth).toFixed(3) : "0";
  const yp = window.innerHeight > 0 ? (y / window.innerHeight).toFixed(3) : "0";
  const xStr = x.toFixed(2);
  const yStr = y.toFixed(2);

  activeCards.forEach((el) => {
    el.style.setProperty("--x", xStr);
    el.style.setProperty("--xp", xp);
    el.style.setProperty("--y", yStr);
    el.style.setProperty("--yp", yp);
  });
}

function ensureSpotlightStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    [data-glow] {
      --radius: 16;
      --border: 1.5;
      --size: 220;
      --outer: 1;
      --border-size: calc(var(--border, 1.5) * 1px);
      --spotlight-size: calc(var(--size, 220) * 1px);
      --hue: calc(var(--base, 220) + (var(--xp, 0) * var(--spread, 35)));
      --bg-spot-opacity: 0.07;
      --border-spot-opacity: 0.55;
      --border-light-opacity: 0.45;
      --card-surface: #ffffff;
      --card-border: rgba(15, 23, 42, 0.1);
      position: relative;
      background-color: var(--card-surface);
      background-image: radial-gradient(
        var(--spotlight-size) var(--spotlight-size) at
        calc(var(--x, -999) * 1px)
        calc(var(--y, -999) * 1px),
        hsl(var(--hue, 220) calc(var(--saturation, 70) * 1%) 56% / var(--bg-spot-opacity)),
        transparent 75%
      );
      background-size: calc(100% + (2 * var(--border-size))) calc(100% + (2 * var(--border-size)));
      background-position: 50% 50%;
      background-attachment: fixed;
      border: var(--border-size) solid var(--card-border);
      outline: none !important;
    }

    .dark [data-glow] {
      --bg-spot-opacity: 0.12;
      --border-spot-opacity: 0.78;
      --border-light-opacity: 0.55;
      --card-surface: #111827;
      --card-border: rgba(255, 255, 255, 0.1);
      background-image: radial-gradient(
        var(--spotlight-size) var(--spotlight-size) at
        calc(var(--x, -999) * 1px)
        calc(var(--y, -999) * 1px),
        hsl(var(--hue, 220) calc(var(--saturation, 75) * 1%) 68% / var(--bg-spot-opacity)),
        transparent 75%
      );
    }

    [data-glow]::before,
    [data-glow]::after {
      pointer-events: none;
      content: "";
      position: absolute;
      inset: calc(var(--border-size) * -1);
      border: var(--border-size) solid transparent;
      border-radius: inherit;
      background-attachment: fixed;
      background-size: calc(100% + (2 * var(--border-size))) calc(100% + (2 * var(--border-size)));
      background-repeat: no-repeat;
      background-position: 50% 50%;
      -webkit-mask: linear-gradient(transparent, transparent), linear-gradient(white, white);
      mask: linear-gradient(transparent, transparent), linear-gradient(white, white);
      -webkit-mask-clip: padding-box, border-box;
      mask-clip: padding-box, border-box;
      -webkit-mask-composite: source-in;
      mask-composite: intersect;
      z-index: 2;
    }

    [data-glow]::before {
      background-image: radial-gradient(
        calc(var(--spotlight-size) * 0.8) calc(var(--spotlight-size) * 0.8) at
        calc(var(--x, -999) * 1px)
        calc(var(--y, -999) * 1px),
        hsl(var(--hue, 220) calc(var(--saturation, 75) * 1%) 54% / var(--border-spot-opacity)),
        transparent 100%
      );
      filter: brightness(1.35);
    }

    [data-glow]::after {
      background-image: radial-gradient(
        calc(var(--spotlight-size) * 0.48) calc(var(--spotlight-size) * 0.48) at
        calc(var(--x, -999) * 1px)
        calc(var(--y, -999) * 1px),
        hsl(0 0% 100% / var(--border-light-opacity)),
        transparent 100%
      );
    }

    [data-glow] [data-glow-inner] {
      position: absolute;
      inset: 0;
      will-change: filter;
      opacity: 0.4;
      border-radius: inherit;
      filter: blur(12px);
      background: none;
      pointer-events: none;
      border: none;
      z-index: 0;
    }

    [data-glow]:focus,
    [data-glow]:focus-visible,
    [data-glow] a:focus,
    [data-glow] a:focus-visible,
    a:has(> [data-glow]):focus,
    a:has(> [data-glow]):focus-visible {
      outline: none !important;
      box-shadow: none;
    }
  `;
  document.head.appendChild(style);
}

const GlowCard: React.FC<GlowCardProps> = ({
  children,
  className = "",
  glowColor = "blue",
  size = "md",
  width,
  height,
  customSize = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ensureSpotlightStyles();
    const el = cardRef.current;
    if (!el) return;

    activeCards.add(el);
    if (!listenerAttached) {
      document.addEventListener("pointermove", handleGlobalPointerMove, { passive: true });
      listenerAttached = true;
    }

    return () => {
      activeCards.delete(el);
      if (activeCards.size === 0 && listenerAttached) {
        document.removeEventListener("pointermove", handleGlobalPointerMove);
        listenerAttached = false;
      }
    };
  }, []);

  const { base, spread, saturation } = glowColorMap[glowColor] || glowColorMap.blue;

  const inlineStyles: React.CSSProperties & Record<string, string | number> = {
    "--base": base,
    "--spread": spread,
    "--saturation": saturation,
  };

  if (width !== undefined) {
    inlineStyles.width = typeof width === "number" ? `${width}px` : width;
  }
  if (height !== undefined) {
    inlineStyles.height = typeof height === "number" ? `${height}px` : height;
  }

  return (
    <div
      ref={cardRef}
      data-glow=""
      style={inlineStyles}
      className={cn(
        !customSize && sizeMap[size],
        !customSize && "aspect-[3/4] grid grid-rows-[1fr_auto] p-4 gap-4",
        "rounded-xl sm:rounded-2xl relative shadow-sm dark:shadow-[0_12px_28px_-14px_rgba(0,0,0,0.75)] transition-transform duration-200",
        className
      )}
    >
      <div data-glow-inner="" aria-hidden="true" />
      {children}
    </div>
  );
};

export { GlowCard };
