import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type {
  FieldErrors,
  RegisterOptions,
  UseFormRegister,
} from "react-hook-form";
import type { ResetPasswordFormValues } from "../lib/types";

type ResetPasswordFieldsProps = {
  register: UseFormRegister<ResetPasswordFormValues>;
  errors: FieldErrors<ResetPasswordFormValues>;
  passwordRules: RegisterOptions<ResetPasswordFormValues, "password">;
  passwordConfirmRules: RegisterOptions<
    ResetPasswordFormValues,
    "passwordConfirm"
  >;
};

export default function ResetPasswordFields({
  register,
  errors,
  passwordRules,
  passwordConfirmRules,
}: ResetPasswordFieldsProps) {
  const passwordErrorMessage = errors.password?.message;
  const passwordConfirmErrorMessage = errors.passwordConfirm?.message;

  return (
    <>
      <div className="space-y-2">
        <Label
          htmlFor="new-password"
          className={cn(
            "typo-label-sm text-text-primary",
            errors.password && "text-status-danger",
          )}
        >
          새 비밀번호
        </Label>
        <Input
          id="new-password"
          type="password"
          enterKeyHint="next"
          className="bg-bg-base/45 border-charcoal/25 h-10 w-full rounded-md border px-3 py-2 text-base [@media(hover:hover)_and_(pointer:fine)]:text-sm"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={
            passwordErrorMessage ? "new-password-error" : undefined
          }
          {...register("password", passwordRules)}
        />
        {passwordErrorMessage && (
          <p
            id="new-password-error"
            role="alert"
            className="typo-label-sm text-status-danger"
          >
            {passwordErrorMessage}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="new-password-confirm"
          className={cn(
            "typo-label-sm text-text-primary",
            errors.passwordConfirm && "text-status-danger",
          )}
        >
          비밀번호 확인
        </Label>
        <Input
          id="new-password-confirm"
          type="password"
          enterKeyHint="done"
          className="bg-bg-base/45 border-charcoal/25 h-10 w-full rounded-md border px-3 py-2 text-base [@media(hover:hover)_and_(pointer:fine)]:text-sm"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.passwordConfirm)}
          aria-describedby={
            passwordConfirmErrorMessage
              ? "new-password-confirm-error"
              : undefined
          }
          {...register("passwordConfirm", passwordConfirmRules)}
        />
        {passwordConfirmErrorMessage && (
          <p
            id="new-password-confirm-error"
            role="alert"
            className="typo-label-sm text-status-danger"
          >
            {passwordConfirmErrorMessage}
          </p>
        )}
      </div>
    </>
  );
}
