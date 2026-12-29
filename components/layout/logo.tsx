import Link from "next/link";
import type { BrandSettings } from "@/lib/settings/branding";
import { cn } from "@/lib/utils";

type LogoProps = {
  className?: string;
  compact?: boolean;
  href?: string;
  brand?: Pick<BrandSettings, "logoUrl" | "darkLogoUrl">;
};

function DefaultLogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-xs transition-all duration-200 group-hover:scale-105",
        compact ? "h-7 w-7 rounded-lg" : "h-9 w-9"
      )}
    >
      <svg
        width={compact ? "16" : "20"}
        height={compact ? "16" : "20"}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <path
          d="M4 6C4 4.89543 4.89543 4 6 4H18C19.1046 4 20 4.89543 20 6V18C20 19.1046 19.1046 20 18 20H6C4.89543 20 4 19.1046 4 18V6Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16 2V6M8 2V6M4 10H20"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="12" cy="15" r="1.5" fill="currentColor" />
      </svg>
    </div>
  );
}

function DefaultWordmark({ compact }: { compact: boolean }) {
  return (
    <>
      <DefaultLogoMark compact={compact} />
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold tracking-tight text-foreground transition-all duration-200",
            compact ? "text-sm" : "text-base"
          )}
        >
          Seni de Bekleriz
        </span>
        {!compact && (
          <span className="text-[10px] font-semibold tracking-wide text-primary/80 uppercase pt-0.5">
            Kültür, Sanat &amp; Ajanda
          </span>
        )}
      </div>
    </>
  );
}

export function Logo({ className = "", compact = false, href = "/", brand }: LogoProps) {
  const lightLogoUrl = brand?.logoUrl ?? null;
  const darkLogoUrl = brand?.darkLogoUrl ?? null;

  const imgClasses = cn(
    "w-auto object-contain object-left transition-all duration-200 group-hover:scale-[1.02]",
    compact
      ? "h-7 sm:h-8 max-w-[132px] sm:max-w-[210px]"
      : "h-9 sm:h-11 max-w-[160px] sm:max-w-[320px]"
  );

  return (
    <Link href={href} className={cn("group flex min-w-0 shrink items-center gap-2.5", className)}>
      {lightLogoUrl && darkLogoUrl ? (
        <>
          <img
            src={lightLogoUrl}
            alt="Seni de Bekleriz"
            className={cn(imgClasses, "brand-logo-light dark:hidden")}
          />
          <img
            src={darkLogoUrl}
            alt="Seni de Bekleriz"
            className={cn(imgClasses, "brand-logo-dark hidden dark:block")}
          />
        </>
      ) : lightLogoUrl ? (
        <img src={lightLogoUrl} alt="Seni de Bekleriz" className={imgClasses} />
      ) : darkLogoUrl ? (
        <>
          <span className="brand-logo-light flex items-center gap-2.5 dark:hidden">
            <DefaultWordmark compact={compact} />
          </span>
          <img
            src={darkLogoUrl}
            alt="Seni de Bekleriz"
            className={cn(imgClasses, "brand-logo-dark hidden dark:block")}
          />
        </>
      ) : (
        <DefaultWordmark compact={compact} />
      )}
    </Link>
  );
}
