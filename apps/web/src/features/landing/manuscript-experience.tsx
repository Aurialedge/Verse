"use client";

import * as React from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight } from "lucide-react";
import { VerseLogo } from "@/components/verse/verse-logo";
import { ThemeToggle } from "@/components/verse/theme-toggle";
import { Button } from "@/components/ui/button";
import { ManuscriptFolio } from "@/features/landing/manuscript-folio";
import { HankoSeal } from "@/features/landing/paper-grain";
import { AmbientSnowfall } from "@/features/landing/ambient-snowfall";

gsap.registerPlugin(ScrollTrigger);

interface ActCopy {
  num: string;
  glyph: string;
  kicker: string;
  headline: React.ReactNode;
  body: string;
}

const ACTS: ActCopy[] = [
  {
    num: "01",
    glyph: "白",
    kicker: "Act I · The Beginning",
    headline: (
      <>
        Every universe begins
        <br />
        with a blank page.
      </>
    ),
    body: "Build worlds. Create characters. Tell stories. Bring your manga to life with VERSE.",
  },
  {
    num: "02",
    glyph: "世",
    kicker: "Act II · Worlds Unfold",
    headline: (
      <>
        Before the story,
        <br />
        there is a world.
      </>
    ),
    body: "Map geographies, architecture, factions, rules, and timelines inside structured relational records — never lost in chat history.",
  },
  {
    num: "03",
    glyph: "人",
    kicker: "Act III · Characters Emerge",
    headline: (
      <>
        Every universe needs
        <br />
        someone to live in it.
      </>
    ),
    body: "Craft appearance notes, personality arcs, relationships, turnarounds, and approved reference sheets connected straight to your scenes.",
  },
  {
    num: "04",
    glyph: "構",
    kicker: "Act IV · Stories Take Shape",
    headline: (
      <>
        Every story deserves
        <br />
        to be told.
      </>
    ),
    body: "Move fluidly from overarching arcs to chapters, scenes, rough storyboards, and dialogue — with immutable version snapshots.",
  },
  {
    num: "05",
    glyph: "協",
    kicker: "Act V · Better Together",
    headline: (
      <>
        Great stories are rarely
        <br />
        created alone.
      </>
    ),
    body: "Write, ink, annotate, and review on the same manuscript in real time with 6-role RBAC permissions and conflict-free Yjs syncing.",
  },
  {
    num: "06",
    glyph: "完",
    kicker: "Act VI · The Final Reveal",
    headline: (
      <>
        Your imagination.
        <br />
        Your universe.
        <br />
        <span className="text-[#D14534]">Your manga.</span>
      </>
    ),
    body: "Editable dialogue bubbles, structured panel composition, and print-ready exports — built for creators who refuse to compromise craft.",
  },
];

export function ManuscriptExperience() {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const rigRef = React.useRef<HTMLDivElement>(null);
  const [activeAct, setActiveAct] = React.useState(0);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  React.useEffect(() => {
    if (reducedMotion || !trackRef.current) return;

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Desktop split-spread choreography: Manuscript left, ALL 6 Acts on the right
      mm.add("(min-width: 1024px)", () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: trackRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.75,
            onUpdate: (self) => {
              const p = self.progress;
              const idx =
                p < 0.14 ? 0 : p < 0.32 ? 1 : p < 0.5 ? 2 : p < 0.67 ? 3 : p < 0.83 ? 4 : 5;
              setActiveAct(idx);
            },
          },
        });

        // Act I resting poise — centered generously inside the left manuscript stage
        gsap.set(".folio-rig", { rotateX: 7, rotateY: -8, scale: 1.0, x: 0, y: 8 });

        // ─── ACT 2: Top Flap unfolds UP (World Map) ───
        tl.to(".folio-rig", { rotateX: 3, rotateY: 0, scale: 0.92, y: 112, duration: 1.4, ease: "power2.inOut" }, 0.6)
          .to(".leaf-top", { rotateX: 0, duration: 1.4, ease: "power2.inOut" }, 0.6)
          .to(".top-crease", { opacity: 0.18, duration: 1.2 }, 0.8)
          .to(".layer-blank", { opacity: 0.45, duration: 0.9 }, 0.8)
          .to(".desk-act-0", { opacity: 0, y: -16, pointerEvents: "none", duration: 0.5 }, 0.65)
          .to(".desk-act-1", { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.65 }, 1.15);

        // ─── ACT 3: Left Wing swings OPEN (Character Sheet) ───
        tl.to(".folio-rig", { rotateY: 4, x: 88, scale: 0.78, y: 88, duration: 1.4, ease: "power2.inOut" }, 2.2)
          .to(".leaf-left", { rotateY: 0, opacity: 1, duration: 1.4, ease: "power2.inOut" }, 2.2)
          .to(".left-crease", { opacity: 0.2, duration: 1.1 }, 2.5)
          .to(".desk-act-1", { opacity: 0, y: -16, pointerEvents: "none", duration: 0.5 }, 2.2)
          .to(".desk-act-2", { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.65 }, 2.75);

        // ─── ACT 4: Right Wing swings OPEN + Storyboard pencils ───
        tl.to(".folio-rig", { rotateX: 2, rotateY: 0, x: 0, y: 74, scale: 0.66, duration: 1.4, ease: "power2.inOut" }, 3.8)
          .to(".leaf-right", { rotateY: 0, opacity: 1, duration: 1.4, ease: "power2.inOut" }, 3.8)
          .to(".right-crease", { opacity: 0.2, duration: 1.1 }, 4.1)
          .to(".layer-blank", { opacity: 0, duration: 0.7 }, 3.9)
          .to(".layer-storyboard", { opacity: 1, duration: 1.0 }, 4.05)
          .to(".desk-act-2", { opacity: 0, y: -16, pointerEvents: "none", duration: 0.5 }, 3.8)
          .to(".desk-act-3", { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.65 }, 4.35);

        // ─── ACT 5: Collaboration red-pen marks & cursors ───
        tl.to(".folio-rig", { rotateX: 0, scale: 0.7, y: 74, duration: 1.2, ease: "power2.inOut" }, 5.4)
          .to(".layer-collab", { opacity: 1, duration: 0.7 }, 5.55)
          .from(".annotation-item", { y: 8, opacity: 0, stagger: 0.14, duration: 0.6 }, 5.65)
          .to(".desk-act-3", { opacity: 0, y: -16, pointerEvents: "none", duration: 0.5 }, 5.4)
          .to(".desk-act-4", { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.65 }, 5.95);

        // ─── ACT 6: Final Reveal — Large Full-Height Manga Page beside copy ───
        tl.to(".leaf-top, .leaf-left, .leaf-right", { opacity: 0, duration: 0.85 }, 7.0)
          .to(".layer-collab", { opacity: 0, duration: 0.55 }, 7.0)
          .to(".layer-storyboard", { opacity: 0, duration: 0.7 }, 7.15)
          .to(".layer-final", { opacity: 1, duration: 0.9 }, 7.2)
          .to(".folio-rig", { scale: 1.22, x: 0, y: 8, rotateX: 0, rotateY: 2, duration: 1.4, ease: "power2.out" }, 7.0)
          .from(".dialogue-bubble", { scale: 0.92, y: 6, opacity: 0, stagger: 0.12, duration: 0.65, ease: "power2.out" }, 7.75)
          .to(".desk-act-4", { opacity: 0, y: -16, pointerEvents: "none", duration: 0.5 }, 7.0)
          .to(".desk-act-5", { opacity: 1, y: 0, pointerEvents: "auto", duration: 0.75 }, 7.55);
      });

      // Tablet & Mobile streamlined vertical manuscript + dedicated bottom slot
      mm.add("(max-width: 1023px)", () => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: trackRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
            onUpdate: (self) => {
              const p = self.progress;
              const idx =
                p < 0.15 ? 0 : p < 0.33 ? 1 : p < 0.51 ? 2 : p < 0.68 ? 3 : p < 0.84 ? 4 : 5;
              setActiveAct(idx);
            },
          },
        });

        tl.to(".leaf-top", { rotateX: 0, duration: 1.1 }, 0.6)
          .to(".mob-act-0", { opacity: 0, duration: 0.45 }, 0.6)
          .to(".mob-act-1", { opacity: 1, duration: 0.55 }, 0.95)
          .to(".layer-blank", { opacity: 0, duration: 0.45 }, 0.8)
          .to(".layer-mobile-world", { opacity: 1, duration: 0.55 }, 0.9)
          .to(".layer-mobile-world", { opacity: 0, duration: 0.45 }, 2.1)
          .to(".layer-mobile-char", { opacity: 1, duration: 0.55 }, 2.2)
          .to(".mob-act-1", { opacity: 0, duration: 0.45 }, 2.1)
          .to(".mob-act-2", { opacity: 1, duration: 0.55 }, 2.4)
          .to(".layer-mobile-char", { opacity: 0, duration: 0.45 }, 3.5)
          .to(".layer-storyboard", { opacity: 1, duration: 0.55 }, 3.6)
          .to(".mob-act-2", { opacity: 0, duration: 0.45 }, 3.5)
          .to(".mob-act-3", { opacity: 1, duration: 0.55 }, 3.85)
          .to(".layer-collab", { opacity: 1, duration: 0.55 }, 4.9)
          .to(".mob-act-3", { opacity: 0, duration: 0.45 }, 4.8)
          .to(".mob-act-4", { opacity: 1, duration: 0.55 }, 5.1)
          .to(".leaf-top", { opacity: 0.1, duration: 0.6 }, 6.1)
          .to(".layer-collab, .layer-storyboard", { opacity: 0, duration: 0.55 }, 6.1)
          .to(".layer-final", { opacity: 1, duration: 0.7 }, 6.2)
          .to(".mob-act-4", { opacity: 0, duration: 0.45 }, 6.1)
          .to(".mob-act-5", { opacity: 1, duration: 0.6 }, 6.4);
      });
    }, trackRef);

    // Subtle cursor-parallax on desktop (separate wrapper so ScrollTrigger never snaps)
    const onMove = (e: PointerEvent) => {
      if (window.innerWidth < 1024 || !rigRef.current) return;
      const nx = (e.clientX / window.innerWidth - 0.5) * 5;
      const ny = (e.clientY / window.innerHeight - 0.5) * -3.5;
      gsap.to(rigRef.current, {
        rotateY: nx,
        rotateX: ny,
        duration: 0.85,
        ease: "power2.out",
        overwrite: "auto",
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onMove);
      ctx.revert();
    };
  }, [reducedMotion]);

  const jumpToAct = (idx: number) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const trackTop = window.scrollY + rect.top;
    const scrollable = trackRef.current.offsetHeight - window.innerHeight;
    const stops = [0, 0.24, 0.42, 0.59, 0.75, 0.99];
    window.scrollTo({
      top: trackTop + scrollable * (stops[idx] ?? 0),
      behavior: "smooth",
    });
  };

  /* Reduced-motion calm vertical monograph fallback */
  if (reducedMotion) {
    return (
      <div className="bg-canvas text-fg">
        <header className="sticky top-0 z-40 h-16 border-b border-line bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-5 lg:px-8">
            <VerseLogo />
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Button size="sm" asChild>
                <Link href="/dashboard">Enter VERSE</Link>
              </Button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-4xl px-5 py-16 space-y-20">
          {ACTS.map((act, i) => (
            <article key={act.num} className="space-y-4 border-b border-line pb-16">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">
                {act.kicker}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium">
                {act.headline}
              </h2>
              <p className="text-sm text-fg-secondary max-w-xl leading-relaxed">
                {act.body}
              </p>
              {i === 1 && <img src="/images/act2-world-map.jpg" alt="World map" className="mt-6 w-full max-w-xl border border-line-default" />}
              {i === 2 && <img src="/images/act3-character-sheet.jpg" alt="Character sheet" className="mt-6 w-full max-w-xl border border-line-default" />}
              {i === 3 && <img src="/images/act4-storyboard-name.jpg" alt="Storyboard" className="mt-6 w-full max-w-md border border-line-default" />}
              {i === 5 && <img src="/images/act6-final-manga-page.jpg" alt="Finished manga page" className="mt-6 w-full max-w-md border border-line-default" />}
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div ref={trackRef} className="relative h-[540vh] w-full drafting-desk-bg text-[#F2ECE1]">
      {/* Fixed Minimal Editorial Navigation */}
      <header className="fixed top-0 inset-x-0 z-50 h-16 px-5 lg:px-10 flex items-center justify-between bg-gradient-to-b from-[#0E0D0C]/92 via-[#0E0D0C]/55 to-transparent">
        <Link href="/" className="[&>span>span:last-child]:text-[#F2ECE1]">
          <VerseLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-7 font-mono text-[11px] uppercase tracking-[0.12em] text-[#AAA296]">
          <button onClick={() => jumpToAct(1)} className="hover:text-[#F2ECE1] transition-colors cursor-pointer">
            Worlds
          </button>
          <button onClick={() => jumpToAct(2)} className="hover:text-[#F2ECE1] transition-colors cursor-pointer">
            Characters
          </button>
          <button onClick={() => jumpToAct(3)} className="hover:text-[#F2ECE1] transition-colors cursor-pointer">
            Story
          </button>
          <a href="#modes" className="hover:text-[#F2ECE1] transition-colors">
            AI Policies
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/login"
            className="hidden sm:inline font-mono text-[11px] uppercase tracking-[0.1em] text-[#AAA296] hover:text-[#F2ECE1] transition-colors px-2"
          >
            Log in
          </Link>
          <Button size="sm" asChild>
            <Link href="/dashboard">
              Enter VERSE
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </header>

      {/* Pinned Full-Viewport Split Spread Stage */}
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col lg:grid lg:grid-cols-12">
        {/* Quiet Warm-Ivory Atmospheric Snowfall Behind Manuscript & Copy */}
        <AmbientSnowfall className="z-[1]" />

        {/* Left Folio Act Progress Thread (Desktop) */}
        <aside
          aria-label="Story Acts"
          className="hidden xl:flex fixed left-7 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-3"
        >
          {ACTS.map((act, idx) => {
            const isCurrent = activeAct === idx;
            return (
              <button
                key={act.num}
                type="button"
                onClick={() => jumpToAct(idx)}
                title={act.kicker}
                className="group flex items-center gap-2.5 cursor-pointer py-0.5"
              >
                <span
                  className={`block transition-all duration-300 ${
                    isCurrent
                      ? "h-5 w-[2px] bg-[#C63A2A]"
                      : "h-2 w-[1px] bg-[#F2ECE1]/25 group-hover:bg-[#F2ECE1]/60"
                  }`}
                />
                <span
                  className={`font-mono text-[9px] tracking-[0.12em] transition-opacity ${
                    isCurrent
                      ? "text-[#F2ECE1] opacity-100"
                      : "text-[#AAA296] opacity-0 group-hover:opacity-90"
                  }`}
                >
                  {act.num}
                </span>
              </button>
            );
          })}
        </aside>

        {/* LEFT STAGE — Full-Height Manuscript Canvas */}
        <div className="relative z-10 flex-1 min-h-0 lg:col-span-7 xl:col-span-8 flex items-center justify-center pt-16 lg:pt-12 pb-4 lg:pb-8 px-5 lg:pl-16 lg:pr-6">
          <ManuscriptFolio ref={rigRef} />
        </div>

        {/* RIGHT EDITORIAL COLUMN (Desktop lg+) — ALL 6 ACTS live here beside the artwork */}
        <div className="hidden lg:flex lg:col-span-5 xl:col-span-4 relative items-center justify-start px-8 xl:px-12 py-20 z-30">
          <div className="relative w-full max-w-[420px] grid items-center">
            {ACTS.map((act, idx) => (
              <div
                key={act.num}
                className={`desk-act-${idx} col-start-1 row-start-1 flex flex-col items-start text-left ${
                  idx === 0 ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                }`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <HankoSeal glyph={act.glyph} size={idx === 5 ? "md" : "sm"} />
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#DF867B]">
                    {act.kicker}
                  </span>
                </div>
                <h2 className="font-display text-3xl xl:text-[42px] font-medium tracking-[-0.025em] leading-[1.12] text-[#FBF8F1]">
                  {act.headline}
                </h2>
                <p className="mt-4 text-sm xl:text-[15px] text-[#C7BFAF] leading-relaxed">
                  {act.body}
                </p>

                {idx === 0 && (
                  <div className="mt-7 flex flex-wrap items-center gap-4">
                    <Button size="lg" asChild>
                      <Link href="/dashboard">
                        Enter VERSE
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                    <button
                      type="button"
                      onClick={() => jumpToAct(1)}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#C7BFAF] hover:text-[#FBF8F1] border-b border-[#C7BFAF]/35 pb-0.5 transition-colors cursor-pointer"
                    >
                      Explore the experience
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {idx > 0 && idx < 5 && (
                  <button
                    type="button"
                    onClick={() => jumpToAct(idx + 1)}
                    className="mt-7 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#AAA296] hover:text-[#F2ECE1] transition-colors cursor-pointer"
                  >
                    <span>Next Act</span>
                    <ArrowDown className="h-3 w-3" />
                  </button>
                )}

                {idx === 5 && (
                  <div className="mt-7 flex flex-wrap items-center gap-3">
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
                      <Link href="/dashboard">Open studio</Link>
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* MOBILE / TABLET (< lg) Dedicated Non-Overlapping Caption Footer */}
        <div className="lg:hidden relative z-30 shrink-0 border-t border-[#F2ECE1]/8 bg-[#090807]/94 backdrop-blur-sm px-5 pt-5 pb-6">
          <div className="relative mx-auto max-w-xl grid items-center justify-items-center text-center">
            {ACTS.map((act, idx) => (
              <div
                key={act.num}
                className={`mob-act-${idx} col-start-1 row-start-1 w-full flex flex-col items-center ${
                  idx === 0 ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                }`}
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <HankoSeal glyph={act.glyph} size="sm" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#DF867B]">
                    {act.kicker}
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] leading-[1.15] text-[#FBF8F1]">
                  {act.headline}
                </h2>
                <p className="mt-2 text-xs sm:text-sm text-[#C7BFAF] leading-relaxed">
                  {act.body}
                </p>

                {idx === 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <Button size="md" asChild>
                      <Link href="/dashboard">
                        Enter VERSE
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                    <button
                      type="button"
                      onClick={() => jumpToAct(1)}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#C7BFAF] hover:text-[#FBF8F1] border-b border-[#C7BFAF]/35 pb-0.5 cursor-pointer"
                    >
                      Explore
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {idx === 5 && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    <Button size="md" asChild>
                      <Link href="/projects/new">
                        Create your first universe
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
