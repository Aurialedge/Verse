import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ManuscriptExperience } from "@/features/landing/manuscript-experience";
import { CreationModesLedger } from "@/features/landing/creation-modes-ledger";
import { AmbientSnowfall } from "@/features/landing/ambient-snowfall";
import { VerseLogo } from "@/components/verse/verse-logo";
import { HankoSeal } from "@/features/landing/paper-grain";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <main className="relative min-h-screen drafting-desk-bg text-fg">
      {/* Single continuous atmospheric snowfall spanning Acts I–VI, Modes Ledger, CTA & Footer */}
      <AmbientSnowfall fixed tone="dark" className="z-[1]" />

      {/* Continuous 6-Act Unfolding Manuscript Scroll Narrative */}
      <div className="relative z-20">
        <ManuscriptExperience />
      </div>

      {/* Editorial Colophon Ledger: The Three Backend-Enforced Creation Modes */}
      <CreationModesLedger />

      {/* Quiet Final Art-Book Monograph Colophon */}
      <section className="relative z-10 border-t border-[#F2ECE1]/10 bg-[#151412]/35 py-20 lg:py-24 text-[#F2ECE1]">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-10">
          <div className="max-w-xl">
            <div className="flex items-center gap-3 mb-4">
              <HankoSeal glyph="完" size="md" />
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#AAA296]">
                Open the drafting table
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] leading-[1.15] text-[#FBF8F1]">
              Your imagination. Your universe. Your manga.
            </h2>
            <p className="mt-3 text-sm text-[#C7BFAF] leading-relaxed">
              Start with a blank Creator Mode manuscript, selectively enable AI
              backgrounds and continuity checks, or invite writers, illustrators,
              and editors into one shared universe.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button size="lg" asChild>
              <Link href="/projects/new">
                Create your first universe
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-[#F2ECE1]/25 text-[#F2ECE1] hover:bg-[#F2ECE1]/10"
              asChild
            >
              <Link href="/dashboard">Enter Studio</Link>
            </Button>
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-[#F2ECE1]/10 bg-[#0B0A09]/45 py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col sm:flex-row items-center justify-between gap-4 px-5 lg:px-8 text-xs text-[#AAA296]">
          <div className="flex items-center gap-3 [&>span>span:last-child]:text-[#F2ECE1]">
            <VerseLogo />
            <span className="font-mono text-[10px] uppercase tracking-[0.12em]">
              · Collaborative Manga Studio
            </span>
          </div>
          <div className="flex items-center gap-6 font-mono text-[10px] uppercase tracking-[0.1em]">
            <Link href="/login" className="hover:text-[#F2ECE1] transition-colors">
              Log in
            </Link>
            <Link href="/signup" className="hover:text-[#F2ECE1] transition-colors">
              Sign up
            </Link>
            <Link href="/dashboard" className="hover:text-[#F2ECE1] transition-colors">
              Studio
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
