import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { VerseLogo } from "@/components/verse/verse-logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-canvas px-6 text-center">
      <VerseLogo />
      <p className="mt-8 font-mono text-xs uppercase tracking-[0.14em] text-accent">
        404 · Page Not Found
      </p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.025em]">
        This panel hasn&apos;t been inked yet.
      </h1>
      <p className="mt-2 max-w-md text-sm text-fg-secondary">
        The route you&apos;re looking for doesn&apos;t exist or may have been moved.
      </p>
      <div className="mt-7 flex items-center gap-3">
        <Button asChild>
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>
        <Button variant="secondary" asChild>
          <Link href="/">Landing Page</Link>
        </Button>
      </div>
    </div>
  );
}
