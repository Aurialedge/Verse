"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { AuthShell } from "@/components/verse/auth-shell";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
});

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setSentTo(values.email);
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll send a secure recovery link if an account exists for that email."
    >
      {sentTo ? (
        <div className="space-y-4 rounded-[12px] border border-creator/25 bg-creator-soft p-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-creator shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-fg">Check your inbox</p>
              <p className="mt-1 text-xs text-fg-secondary leading-relaxed">
                Recovery instructions have been queued for{" "}
                <span className="font-medium text-fg">{sentTo}</span>. (Live
                email delivery connects in Phase 2.)
              </p>
            </div>
          </div>
          <Button variant="secondary" asChild className="w-full">
            <Link href="/login">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@studio.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-danger">{errors.email.message}</p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
            Send recovery link
          </Button>
          <div className="text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs text-fg-secondary hover:text-fg"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to sign in
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
