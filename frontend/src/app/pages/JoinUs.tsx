import { LiquidMetalButton } from "../components/ui/liquid-metal-button";
import { AnimatedText } from "../components/ui/animated-text";

const WhatsAppIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.572-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347z" />
    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.119.554 4.108 1.523 5.834L0 24l6.326-1.503C8.01 23.447 9.948 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.841 0-3.578-.49-5.086-1.345l-.365-.207-3.766.895.918-3.666-.231-.382C2.55 15.753 2 13.935 2 12 2 6.486 6.486 2 12 2s10 4.486 10 10-4.486 10-10 10z" />
  </svg>
);

const CONVENER_WHATSAPP_LINK =
  "https://wa.me/918427144836?text=Hi%20Mriganshu%2C%20I%20would%20like%20more%20information%20regarding%20English%20Club%20recruitment.";

export function JoinUs() {
  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-16 bg-[#f7f8fa] dark:bg-[#090d16]">
      <div className="max-w-xl w-full text-center bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 rounded-2xl shadow-sm p-8 sm:p-12">
        <AnimatedText
          text="Join the English Club"
          as="h1"
          align="center"
          className="mb-5"
          textClassName="text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight"
        />
        <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          Become part of GNDEC&apos;s community for speaking, debating, writing and leadership.
        </p>
        <div className="pt-6 border-t border-slate-200 dark:border-white/10">
          <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white mb-2">
            Recruitment will start soon.
          </p>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mb-8 leading-relaxed">
            Contact{" "}
            <span className="font-semibold text-slate-950 dark:text-white">
              Mriganshu Kumar Singh
            </span>{" "}
            (Convener) for more information.
          </p>

          <LiquidMetalButton
            href={CONVENER_WHATSAPP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            size="lg"
            label="Chat on WhatsApp (+91 84271 44836)"
          >
            <WhatsAppIcon className="w-5 h-5 text-emerald-400" />
            <span>Chat on WhatsApp (+91 84271 44836)</span>
          </LiquidMetalButton>
        </div>
      </div>
    </div>
  );
}
