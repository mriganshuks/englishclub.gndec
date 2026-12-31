import { liquidMetalFragmentShader, ShaderMount } from "@paper-design/shaders";
import { Sparkles } from "lucide-react";
import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { cn } from "./utils";

export interface LiquidMetalButtonProps {
  label?: string;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  viewMode?: "text" | "icon";
  to?: string;
  toState?: unknown;
  href?: string;
  target?: string;
  rel?: string;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  fullWidth?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  ariaLabel?: string;
}

const STYLE_ID = "liquid-metal-shader-style";

function ensureLiquidMetalStyles() {
  if (typeof document === "undefined" || document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    .lm-shader-host canvas {
      width: 100% !important;
      height: 100% !important;
      display: block !important;
      position: absolute !important;
      inset: 0 !important;
      border-radius: 9999px !important;
      pointer-events: none !important;
    }
    @keyframes lm-ripple {
      0% {
        transform: translate(-50%, -50%) scale(0);
        opacity: 0.65;
      }
      100% {
        transform: translate(-50%, -50%) scale(4.5);
        opacity: 0;
      }
    }
    @keyframes lm-sheen {
      0% {
        background-position: 0% 50%;
      }
      50% {
        background-position: 100% 50%;
      }
      100% {
        background-position: 0% 50%;
      }
    }
    .lm-fallback-chrome {
      background: linear-gradient(
        115deg,
        #1e293b 0%,
        #94a3b8 22%,
        #f8fafc 38%,
        #4f75ff 52%,
        #cbd5e1 68%,
        #1e293b 86%,
        #94a3b8 100%
      );
      background-size: 260% 260%;
      animation: lm-sheen 7s ease-in-out infinite;
    }
  `;
  document.head.appendChild(style);
}

export function LiquidMetalButton({
  label = "Get Started",
  children,
  onClick,
  viewMode = "text",
  to,
  toState,
  href,
  target,
  rel,
  type = "button",
  disabled = false,
  fullWidth = false,
  size = "md",
  className,
  ariaLabel,
}: LiquidMetalButtonProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [inView, setInView] = useState(false);
  const [ripples, setRipples] = useState<Array<{ x: number; y: number; id: number }>>([]);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const shaderRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const shaderMount = useRef<any>(null);
  const rippleId = useRef(0);

  useEffect(() => {
    ensureLiquidMetalStyles();
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: "120px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || disabled) {
      if (shaderMount.current?.dispose) {
        shaderMount.current.dispose();
        shaderMount.current = null;
      }
      return;
    }

    const host = shaderRef.current;
    if (!host) return;

    try {
      if (shaderMount.current?.dispose) {
        shaderMount.current.dispose();
      }
      shaderMount.current = new ShaderMount(
        host,
        liquidMetalFragmentShader,
        {
          u_colorBack: [0.05, 0.07, 0.13, 1],
          u_colorTint: [0.76, 0.84, 1.0, 1],
          u_image: undefined,
          u_isImage: false,
          u_repetition: 4,
          u_softness: 0.5,
          u_shiftRed: 0.28,
          u_shiftBlue: 0.35,
          u_distortion: 0.08,
          u_contour: 0.25,
          u_angle: 45,
          u_scale: 4,
          u_shape: 0,
          u_offsetX: 0.1,
          u_offsetY: -0.1,
          u_originX: 0.5,
          u_originY: 0.5,
          u_worldWidth: 0,
          u_worldHeight: 0,
          u_fit: 2,
          u_rotation: 0,
        },
        undefined,
        0.6
      );
    } catch {
      // Fallback animated metallic border remains visible automatically
    }

    return () => {
      if (shaderMount.current?.dispose) {
        shaderMount.current.dispose();
        shaderMount.current = null;
      }
    };
  }, [inView, disabled]);

  const handleMouseEnter = () => {
    if (disabled) return;
    setIsHovered(true);
    shaderMount.current?.setSpeed?.(1.1);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setIsPressed(false);
    shaderMount.current?.setSpeed?.(0.6);
  };

  const handleClick = (e: React.MouseEvent<HTMLElement>) => {
    if (disabled) {
      e.preventDefault();
      return;
    }

    if (shaderMount.current?.setSpeed) {
      shaderMount.current.setSpeed(2.4);
      window.setTimeout(() => {
        shaderMount.current?.setSpeed?.(isHovered ? 1.1 : 0.6);
      }, 300);
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const ripple = { x, y, id: rippleId.current++ };
    setRipples((prev) => [...prev, ripple]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== ripple.id));
    }, 600);

    onClick?.(e);
  };

  const sizeClasses =
    viewMode === "icon"
      ? size === "sm"
        ? "w-8 h-8 sm:w-9 sm:h-9"
        : size === "lg"
        ? "w-11 h-11 sm:w-12 sm:h-12"
        : "w-10 h-10 sm:w-11 sm:h-11"
      : size === "sm"
      ? "h-8 sm:h-9 px-3 sm:px-4 text-[11px] sm:text-xs"
      : size === "lg"
      ? "h-10 sm:h-12 px-4 sm:px-6 text-xs sm:text-base"
      : "h-9 sm:h-11 px-4 sm:px-5 text-xs sm:text-sm";

  const capsuleClassName = cn(
    "relative z-10 rounded-full flex items-center justify-center gap-2 font-semibold whitespace-nowrap overflow-hidden no-underline outline-none focus-visible:ring-2 focus-visible:ring-[#6b8cff] transition-colors",
    fullWidth && "w-full",
    disabled ? "cursor-not-allowed" : "cursor-pointer",
    sizeClasses
  );

  const capsuleStyle: React.CSSProperties = {
    background: "linear-gradient(180deg, #222634 0%, #090c14 100%)",
    boxShadow: isPressed
      ? "inset 0 2px 5px rgba(0, 0, 0, 0.7)"
      : "inset 0 1px 0 rgba(255, 255, 255, 0.14)",
    color: isHovered ? "#ffffff" : "#e2e8f0",
    textShadow: "0 1px 2px rgba(0, 0, 0, 0.65)",
  };

  const innerContent = (
    <>
      {viewMode === "icon" ? (
        children || <Sparkles size={16} />
      ) : (
        <span className="relative z-10 inline-flex items-center justify-center gap-2">
          {children || label}
        </span>
      )}

      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: `${ripple.x}px`,
            top: `${ripple.y}px`,
            width: "22px",
            height: "22px",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0) 70%)",
            pointerEvents: "none",
            animation: "lm-ripple 0.6s ease-out",
          }}
        />
      ))}
    </>
  );

  const sharedInteractionProps = {
    "data-lm-btn": "1",
    onClick: handleClick,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    onMouseDown: () => !disabled && setIsPressed(true),
    onMouseUp: () => setIsPressed(false),
    "aria-label": ariaLabel || label,
    className: capsuleClassName,
    style: capsuleStyle,
  };

  return (
    <div
      ref={wrapperRef}
      className={cn(
        "relative inline-flex max-w-full select-none",
        fullWidth && "w-full",
        disabled && "opacity-55",
        className
      )}
      style={{ perspective: "1000px" }}
    >
      <div
        className={cn(
          "relative max-w-full rounded-full p-[2px] overflow-hidden lm-fallback-chrome transition-transform duration-150 ease-out",
          fullWidth ? "w-full" : "inline-flex",
          isPressed ? "scale-[0.98] translate-y-[1px]" : isHovered ? "-translate-y-[1px]" : ""
        )}
        style={{
          boxShadow: isPressed
            ? "0 1px 2px rgba(0,0,0,0.6)"
            : isHovered
            ? "0 10px 24px -6px rgba(79, 117, 255, 0.35), 0 4px 12px rgba(0, 0, 0, 0.45)"
            : "0 6px 16px -4px rgba(0, 0, 0, 0.45)",
        }}
      >
        {/* Live Liquid Metal WebGL Shader Layer */}
        <div
          ref={shaderRef}
          aria-hidden="true"
          className="lm-shader-host absolute inset-0 rounded-full overflow-hidden pointer-events-none"
        />

        {/* Sculpted Dark Inner Capsule (native <a> / <Link> for links, <button> for actions) */}
        {href && !disabled ? (
          <a
            href={href}
            target={target}
            rel={target === "_blank" ? rel || "noopener noreferrer" : rel}
            {...sharedInteractionProps}
          >
            {innerContent}
          </a>
        ) : to && !disabled ? (
          <Link to={to} state={toState} {...sharedInteractionProps}>
            {innerContent}
          </Link>
        ) : (
          <button type={type} disabled={disabled} {...sharedInteractionProps}>
            {innerContent}
          </button>
        )}
      </div>
    </div>
  );
}
