"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/verse/auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useVerseStore } from "@/stores/verse-store";
import { verseApi } from "@/lib/api/verse-api";
import { ApiClientError } from "@/lib/api/http-client";

const signupSchema = z.object({
  displayName: z.string().min(2, "Display name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Use at least 8 characters"),
});

type SignupValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const signup = useVerseStore((s) => s.signup);
  const [showPw, setShowPw] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
  });

  const pw = watch("password") ?? "";
  const strength = Math.min(
    4,
    (pw.length >= 8 ? 1 : 0) +
      (/[A-Z]/.test(pw) ? 1 : 0) +
      (/[0-9]/.test(pw) ? 1 : 0) +
      (/[^A-Za-z0-9]/.test(pw) ? 1 : 0)
  );

  const [apiError, setApiError] = React.useState<string | null>(null);

  const onSubmit = async (values: SignupValues) => {
    setApiError(null);
    try {
      const { user } = await verseApi.auth.register({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
      });
      signup(user.displayName, user.email);
      toast.success("Account created — let's personalize your studio");
      router.push("/onboarding");
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to register. Verify the backend API is running.";
      setApiError(message);
    }
  };

  return (
    <AuthShell
      title="Create your studio"
      subtitle="Start building original manga universes solo or with a team."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="displayName">Creator name</Label>
          <Input
            id="displayName"
            placeholder="e.g. Akira Sato"
            {...register("displayName")}
          />
          {errors.displayName && (
            <p className="text-xs text-danger">{errors.displayName.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@studio.com"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-danger">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              className="pr-10"
              {...register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg cursor-pointer"
            >
              {showPw ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          {pw.length > 0 && (
            <div className="flex items-center gap-1 pt-1">
              {[1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className="h-1 flex-1 rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      strength >= level
                        ? strength <= 1
                          ? "var(--status-danger)"
                          : strength === 2
                            ? "var(--mode-limited)"
                            : "var(--mode-creator)"
                        : "var(--border-default)",
                  }}
                />
              ))}
            </div>
          )}
          {errors.password && (
            <p className="text-xs text-danger">{errors.password.message}</p>
          )}
        </div>

        {apiError && (
          <div
            role="alert"
            className="rounded-[3px] border border-danger/35 bg-danger-soft px-3 py-2 text-xs text-danger"
          >
            {apiError}
          </div>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          Create Account
          <ArrowRight className="h-4 w-4" />
        </Button>

        <p className="pt-2 text-center text-xs text-fg-secondary">
          Already have an account?{" "}
          <Link href="/login" className="text-accent font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
