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

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const login = useVerseStore((s) => s.login);
  const [showPw, setShowPw] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "ren@aurialedge.studio", password: "" },
  });

  const [apiError, setApiError] = React.useState<string | null>(null);

  const onSubmit = async (values: LoginValues) => {
    setApiError(null);
    try {
      const { user } = await verseApi.auth.login({
        email: values.email,
        password: values.password,
      });
      login(user.email);
      toast.success(`Signed in as ${user.displayName}`);
      router.push("/dashboard");
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : "Unable to sign in. Verify the backend API is running.";
      setApiError(message);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to continue building your manga universes."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs text-accent hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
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
          {isSubmitting ? "Signing in…" : "Sign in to Studio"}
          <ArrowRight className="h-4 w-4" />
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="md"
          className="w-full"
          onClick={() => {
            login("ren@aurialedge.studio");
            toast.success("Entered Phase 1 demo workspace");
            router.push("/dashboard");
          }}
        >
          Continue with demo workspace
        </Button>

        <p className="pt-2 text-center text-xs text-fg-secondary">
          New to VERSE?{" "}
          <Link href="/signup" className="text-accent font-medium hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
