import { useCallback, useEffect, useId, useMemo, useRef } from "react";
import { cn } from "./utils";

interface UseMorphingTextOptions {
  morphTime: number;
  cooldownTime: number;
}

const useMorphingText = (
  texts: string[],
  { morphTime, cooldownTime }: UseMorphingTextOptions
) => {
  const textIndexRef = useRef(0);
  const morphRef = useRef(0);
  const cooldownRef = useRef(cooldownTime);
  const timeRef = useRef(0);

  const text1Ref = useRef<HTMLSpanElement>(null);
  const text2Ref = useRef<HTMLSpanElement>(null);

  const setStyles = useCallback(
    (fraction: number) => {
      const [current1, current2] = [text1Ref.current, text2Ref.current];
      if (!current1 || !current2 || texts.length === 0) return;

      const safeFraction = Math.max(fraction, 0.0001);
      current2.style.filter = `blur(${Math.min(8 / safeFraction - 8, 100)}px)`;
      current2.style.opacity = `${Math.pow(fraction, 0.4) * 100}%`;

      const invertedFraction = Math.max(1 - fraction, 0);
      const safeInverted = Math.max(invertedFraction, 0.0001);
      current1.style.filter = `blur(${Math.min(8 / safeInverted - 8, 100)}px)`;
      current1.style.opacity = `${Math.pow(invertedFraction, 0.4) * 100}%`;

      current1.textContent = texts[textIndexRef.current % texts.length];
      current2.textContent = texts[(textIndexRef.current + 1) % texts.length];
    },
    [texts]
  );

  const doMorph = useCallback(() => {
    morphRef.current -= cooldownRef.current;
    cooldownRef.current = 0;

    let fraction = morphRef.current / morphTime;

    if (fraction > 1) {
      cooldownRef.current = cooldownTime;
      fraction = 1;
    }

    setStyles(fraction);

    if (fraction === 1) {
      textIndexRef.current++;
    }
  }, [cooldownTime, morphTime, setStyles]);

  const doCooldown = useCallback(() => {
    morphRef.current = 0;
    const [current1, current2] = [text1Ref.current, text2Ref.current];
    if (current1 && current2) {
      current2.style.filter = "none";
      current2.style.opacity = "100%";
      current1.style.filter = "none";
      current1.style.opacity = "0%";
    }
  }, []);

  useEffect(() => {
    const [current1, current2] = [text1Ref.current, text2Ref.current];
    if (!current1 || !current2 || texts.length === 0) return;

    // Show texts[0] first at full clarity before morphing into texts[1]
    textIndexRef.current = 0;
    morphRef.current = 0;
    cooldownRef.current = cooldownTime;
    timeRef.current = performance.now();

    current1.textContent = texts[0];
    current1.style.filter = "none";
    current1.style.opacity = "0%";

    current2.textContent = texts[0];
    current2.style.filter = "none";
    current2.style.opacity = "100%";

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || texts.length < 2) {
      return;
    }

    let animationFrameId = 0;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);

      const dt = Math.min(Math.max((now - timeRef.current) / 1000, 0), 0.1);
      timeRef.current = now;

      cooldownRef.current -= dt;

      if (cooldownRef.current <= 0) doMorph();
      else doCooldown();
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [texts, cooldownTime, doMorph, doCooldown]);

  return { text1Ref, text2Ref };
};

export interface MorphingTextProps {
  className?: string;
  textClassName?: string;
  texts: string[];
  morphTime?: number;
  cooldownTime?: number;
}

const SvgFilters = ({ filterId }: { filterId: string }) => (
  <svg
    aria-hidden="true"
    className="fixed h-0 w-0 pointer-events-none"
    preserveAspectRatio="xMidYMid slice"
  >
    <defs>
      <filter id={filterId} x="-20%" y="-20%" width="140%" height="140%">
        <feColorMatrix
          in="SourceGraphic"
          type="matrix"
          values="1 0 0 0 0
                  0 1 0 0 0
                  0 0 1 0 0
                  0 0 0 255 -140"
        />
      </filter>
    </defs>
  </svg>
);

export function MorphingText({
  texts,
  className,
  textClassName,
  morphTime = 1.5,
  cooldownTime = 0.5,
}: MorphingTextProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `morph-threshold-${rawId}`;
  const { text1Ref, text2Ref } = useMorphingText(texts, {
    morphTime,
    cooldownTime,
  });

  // Reserve vertical space using the tallest/longest text so layout never jumps across breakpoints
  const sizerText = useMemo(() => {
    if (texts.length === 0) return "";
    return texts.reduce((best, item) => {
      const bestLines = best.split("\n").length;
      const itemLines = item.split("\n").length;
      if (itemLines !== bestLines) return itemLines > bestLines ? item : best;
      return item.length > best.length ? item : best;
    }, texts[0]);
  }, [texts]);

  return (
    <div
      className={cn(
        "relative mx-auto w-full text-center font-sans font-bold leading-none",
        className
      )}
    >
      <span className="sr-only">{texts.join(" — ")}</span>

      {/* Invisible sizer keeps consistent responsive height for single- and multi-line phrases */}
      <span
        aria-hidden="true"
        className="invisible pointer-events-none select-none block w-full whitespace-pre-line"
      >
        {sizerText}
      </span>

      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ filter: `url(#${filterId}) blur(0.6px)` }}
      >
        <span
          ref={text1Ref}
          className={cn(
            "absolute inset-x-0 top-1/2 -translate-y-1/2 block w-full whitespace-pre-line will-change-[filter,opacity]",
            textClassName
          )}
        />
        <span
          ref={text2Ref}
          className={cn(
            "absolute inset-x-0 top-1/2 -translate-y-1/2 block w-full whitespace-pre-line will-change-[filter,opacity]",
            textClassName
          )}
        />
      </div>

      <SvgFilters filterId={filterId} />
    </div>
  );
}
