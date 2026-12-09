import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type {
  FieldErrors,
  FieldValues,
  Path,
  RegisterOptions,
  UseFormRegister,
} from "react-hook-form";
import type { EmailOnlyFormValues, FormValues } from "../lib/types";

type CommonFieldProps = {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
};

type EmailFieldProps<T extends FieldValues & { email: string }> = {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  rules: RegisterOptions<T, "email" & Path<T>>;
};

export function EmailField<T extends FieldValues & { email: string }>({
  register,
  errors,
  rules,
}: EmailFieldProps<T>) {
  const emailError = errors.email;
  const emailErrorMessage =
    typeof emailError?.message === "string" ? emailError.message : undefined;

  return (
    <div className="space-y-2">
      <Label
        htmlFor="email"
        className={cn(
          "typo-label-sm text-text-primary",
          emailError && "text-status-danger",
        )}
      >
        Email
      </Label>
      <Input
        id="email"
        type="email"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="next"
        className="bg-bg-base/45 border-charcoal/25 h-10 w-full rounded-md border px-3 py-2 text-base [@media(hover:hover)_and_(pointer:fine)]:text-sm"
        autoComplete="email"
        aria-invalid={Boolean(emailError)}
        aria-describedby={emailErrorMessage ? "email-error" : undefined}
        {...register("email" as "email" & Path<T>, rules)}
      />
      {emailErrorMessage && (
        <p
          id="email-error"
          role="alert"
          className="typo-label-sm text-status-danger"
        >
          {emailErrorMessage}
        </p>
      )}
    </div>
  );
}

export function EmailOnlyField(props: EmailFieldProps<EmailOnlyFormValues>) {
  return <EmailField {...props} />;
}

export function PasswordField({
  register,
  errors,
  rules,
  autoComplete,
}: CommonFieldProps & {
  rules: RegisterOptions<FormValues, "password">;
  autoComplete?: string;
}) {
  const passwordErrorMessage = errors.password?.message;

  return (
    <div className="space-y-2">
      <Label
        htmlFor="password"
        className={cn(
          "typo-label-sm text-text-primary",
          errors.password && "text-status-danger",
        )}
      >
        Password
      </Label>

      <Input
        id="password"
        type="password"
        enterKeyHint="done"
        className="bg-bg-base/45 border-charcoal/25 h-10 w-full rounded-md border px-3 py-2 text-base [@media(hover:hover)_and_(pointer:fine)]:text-sm"
        autoComplete={autoComplete}
        aria-invalid={Boolean(errors.password)}
        aria-describedby={passwordErrorMessage ? "password-error" : undefined}
        {...register("password", rules)}
      />

      {passwordErrorMessage && (
        <p
          id="password-error"
          role="alert"
          className="typo-label-sm text-status-danger"
        >
          {passwordErrorMessage}
        </p>
      )}
    </div>
  );
}
