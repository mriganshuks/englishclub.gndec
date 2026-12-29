import * as React from "react";
import { motion, type Variants } from "motion/react";
import { cn } from "./utils";

export interface AnimatedTextProps extends React.HTMLAttributes<HTMLDivElement> {
  text: string;
  duration?: number;
  delay?: number;
  replay?: boolean;
  className?: string;
  textClassName?: string;
  underlineClassName?: string;
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "span";
  align?: "left" | "center";
  underlineGradient?: string;
  underlineHeight?: string;
  underlineOffset?: string;
}

const AnimatedText = React.forwardRef<HTMLDivElement, AnimatedTextProps>(
  (
    {
      text,
      duration = 0.035,
      delay = 0.04,
      replay = true,
      className,
      textClassName,
      underlineClassName,
      as: Component = "h1",
      align = "center",
      underlineGradient = "from-[#1b36b6] via-[#4f75ff] to-[#86a2ff] dark:from-[#4f75ff] dark:via-[#86a2ff] dark:to-[#c7d7ff]",
      underlineHeight = "h-[3px]",
      underlineOffset = "-bottom-2",
      ...props
    },
    ref
  ) => {
    const words = React.useMemo(() => text.split(" "), [text]);
    const totalChars = React.useMemo(() => Array.from(text).length, [text]);
    const effectiveStep =
      totalChars > 18 ? Math.min(duration, 0.55 / totalChars) : duration;

    const child: Variants = {
      hidden: {
        opacity: 0,
        y: 18,
      },
      visible: (charIndex: number) => ({
        opacity: 1,
        y: 0,
        transition: {
          type: "spring",
          damping: 12,
          stiffness: 200,
          delay: delay + charIndex * effectiveStep,
        },
      }),
    };

    const lineVariants: Variants = {
      hidden: {
        width: "0%",
        left: align === "center" ? "50%" : "0%",
      },
      visible: {
        width: "100%",
        left: "0%",
        transition: {
          delay: Math.min(delay + totalChars * effectiveStep * 0.75, 0.6),
          duration: 0.75,
          ease: "easeOut",
        },
      },
    };

    let runningIndex = 0;

    return (
      <div
        ref={ref}
        className={cn(
          "flex flex-col gap-2",
          align === "center"
            ? "items-center justify-center"
            : "items-start justify-start",
          className
        )}
        {...props}
      >
        <div className="relative inline-block max-w-full">
          <Component
            className={cn(
              "text-4xl font-bold",
              align === "center" ? "text-center" : "text-left",
              textClassName
            )}
          >
            <span className="sr-only">{text}</span>
            <motion.span
              aria-hidden="true"
              className={cn(
                "inline-flex flex-wrap overflow-hidden py-1 -my-1",
                align === "center" ? "justify-center" : "justify-start"
              )}
              initial="hidden"
              whileInView={replay ? "visible" : "hidden"}
              viewport={{ once: true, amount: "some" }}
            >
              {words.map((word, wordIdx) => {
                const chars = Array.from(word);
                const isLastWord = wordIdx === words.length - 1;
                const wordStartIndex = runningIndex;
                runningIndex += chars.length + (isLastWord ? 0 : 1);

                return (
                  <span
                    key={`${word}-${wordIdx}`}
                    className="inline-flex whitespace-nowrap"
                  >
                    {chars.map((letter, charIdx) => (
                      <motion.span
                        key={charIdx}
                        custom={wordStartIndex + charIdx}
                        variants={child}
                        className="inline-block"
                      >
                        {letter}
                      </motion.span>
                    ))}
                    {!isLastWord && (
                      <span className="inline-block">{"\u00A0"}</span>
                    )}
                  </span>
                );
              })}
            </motion.span>
          </Component>

          <motion.div
            aria-hidden="true"
            variants={lineVariants}
            initial="hidden"
            whileInView={replay ? "visible" : "hidden"}
            viewport={{ once: true, amount: "some" }}
            className={cn(
              "absolute rounded-full",
              underlineHeight,
              underlineOffset,
              "bg-gradient-to-r",
              underlineGradient,
              underlineClassName
            )}
          />
        </div>
      </div>
    );
  }
);
AnimatedText.displayName = "AnimatedText";

export { AnimatedText };
