import Link from "next/link";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-canvas text-fg">
      {/* Left Artwork Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative overflow-hidden border-r border-line bg-[#0B0B10] flex-col justify-between p-10">
        <img
          src="/images/cover-neon-reverie.jpg"
          alt="VERSE creative studio illustration"
          className="absolute inset-0 h-full w-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/60" />

        <div className="relative z-10">
          <Link href="/" className="inline-flex">
            <VerseLogo className="[&_span:last-child]:text-white" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md">
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#A896FF]">
            Creative Control · Always
          </p>
          <blockquote className="mt-3 font-display text-2xl xl:text-3xl font-semibold leading-[1.2] tracking-[-0.02em] text-white">
            &ldquo;Your imagination. Your universe. Your manga.&rdquo;
          </blockquote>
          <p className="mt-3 text-sm text-white/70 leading-relaxed">
            Whether you draw every line manually or selectively enable AI
            backgrounds and continuity checks, your story always stays yours.
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:hidden">
            <VerseLogo />
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>

        <div className="mx-auto w-full max-w-[400px] py-10">
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold tracking-[-0.025em] text-fg">
            {title}
          </h1>
          <p className="mt-2 text-sm text-fg-secondary">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </div>

        <p className="text-center text-[11px] text-fg-muted font-mono">
          Phase 1 Preview · Local session state (real API auth connects in Phase 2)
        </p>
      </div>
    </div>
  );
}
