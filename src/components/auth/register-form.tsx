"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { PasswordInput } from "./password-input";
import { UserTypeFields } from "./user-type-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField, describedBy } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { emptyProfile, formToProfile } from "@/features/profile/profile";
import { registerSchema, type RegisterValues } from "@/schemas/auth";
import { authService } from "@/services/auth-service";
import { useFeatureAccess } from "@/hooks/use-features";
import { useHydrated } from "@/hooks/use-store";

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s;
}

export function RegisterForm() {
  const access = useFeatureAccess("registration");
  const hydrated = useHydrated();
  if (hydrated && access === "hidden") return <RegistrationClosed />;
  if (hydrated && access === "coming_soon") return <RegistrationClosed comingSoon />;
  if (hydrated && access === "preview") {
    return (
      <>
        <p role="status" className="mb-5 rounded-md border border-brass/40 bg-brass-soft px-3 py-2.5 text-sm text-sand-700">
          Registration is not published. As an administrator you can test the form — submitting checks it without creating an account.
        </p>
        <OpenRegisterForm testMode />
      </>
    );
  }
  return <OpenRegisterForm />;
}

/** Shown instead of the form while an administrator has paused new sign-ups. */
function RegistrationClosed({ comingSoon }: { comingSoon?: boolean }) {
  return (
    <div role="status" className="rounded-lg border border-sand-300 bg-sand-100 p-5 text-sm leading-relaxed text-sand-700">
      <p className="flex items-center gap-2 font-semibold text-olive-950"><Lock className="size-4" aria-hidden /> {comingSoon ? "Registration is coming soon" : "Registration is temporarily closed"}</p>
      <p className="mt-2">We&apos;re finishing setting up Mission: SITREP and aren&apos;t accepting new accounts right now. Please check back soon.</p>
      <p className="mt-2">Already a member? <Link href="/login" className="font-semibold text-olive-700 underline-offset-2 hover:underline">Sign in</Link> as usual.</p>
    </div>
  );
}

function OpenRegisterForm({ testMode }: { testMode?: boolean }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", userType: undefined, ...emptyProfile, password: "", confirm: "", terms: false },
  });
  const pw = useWatch({ control, name: "password" }) ?? "";
  const score = strength(pw);
  const labels = ["Too weak", "Weak", "Fair", "Good", "Strong"];

  async function onSubmit(v: RegisterValues) {
    setFormError(null);
    if (testMode) return void toast.success("Form check passed", { description: "Preview only — no account was created." });
    try {
      const user = await authService.register({ ...formToProfile(v), email: v.email });
      toast.success(`Welcome to the community, ${user.name.split(" ")[0]}!`, { description: "Your demo account is ready." });
      router.push("/dashboard");
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong.";
      setFormError(message);
      toast.error("Registration failed", { description: message });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          {formError}
        </p>
      )}
      <FormField label="Full name" htmlFor="name" error={errors.name?.message} required>
        <Input id="name" autoComplete="name" placeholder="Alex Morgan" aria-invalid={!!errors.name} aria-describedby={describedBy("name", errors.name?.message)} {...register("name")} />
      </FormField>

      <FormField label="Email" htmlFor="reg-email" error={errors.email?.message} required>
        <Input id="reg-email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} aria-describedby={describedBy("reg-email", errors.email?.message)} {...register("email")} />
      </FormField>

      <UserTypeFields control={control} register={register} errors={errors} idPrefix="reg" />

      <FormField label="Password" htmlFor="reg-password" error={errors.password?.message} hint="8+ characters, one uppercase letter and one number." required>
        <PasswordInput id="reg-password" autoComplete="new-password" aria-invalid={!!errors.password} aria-describedby={describedBy("reg-password", errors.password?.message, "hint")} {...register("password")} />
        {pw && (
          <div className="pt-1.5" aria-live="polite">
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((i) => (
                <span key={i} className={cn("h-1 flex-1 rounded-full bg-sand-200 transition-colors", score >= i && (score <= 1 ? "bg-destructive" : score === 2 ? "bg-brass" : "bg-olive-600"))} />
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Strength: {labels[score]}</p>
          </div>
        )}
      </FormField>

      <FormField label="Confirm password" htmlFor="confirm" error={errors.confirm?.message} required>
        <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} aria-describedby={describedBy("confirm", errors.confirm?.message)} {...register("confirm")} />
      </FormField>

      <div>
        <Controller
          control={control}
          name="terms"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug">
              <Checkbox className="mt-0.5" checked={field.value} onCheckedChange={(v) => field.onChange(!!v)} aria-invalid={!!errors.terms} />
              <span>I understand this is a preview and no real account is created.</span>
            </label>
          )}
        />
        {errors.terms && <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">{errors.terms.message}</p>}
        <p className="mt-2 text-xs text-muted-foreground">
          Read our draft <Link href="/terms" target="_blank" className="font-semibold text-olive-700 underline underline-offset-2">Terms</Link> and{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-olive-700 underline underline-offset-2">Privacy Policy</Link>.
        </p>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Loader2 className="animate-spin" /> Creating account…
          </>
        ) : (
          "Create account"
        )}
      </Button>
    </form>
  );
}

export function RegisterFooter() {
  return (
    <>
      Already have an account?{" "}
      <Link href="/login" className="font-semibold text-olive-700 underline-offset-2 hover:underline">
        Sign in
      </Link>
    </>
  );
}
