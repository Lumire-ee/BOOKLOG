import type { RegisterOptions, UseFormGetValues } from "react-hook-form";
import type {
  EmailOnlyFormValues,
  FormValues,
  ResetPasswordFormValues,
} from "./types";

const PASSWORD_REQUIRED_MESSAGE = "비밀번호를 입력해 주세요.";
const PASSWORD_MIN_LENGTH_MESSAGE = "비밀번호는 최소 6자 이상이어야 합니다.";

const EMAIL_REQUIRED_MESSAGE = "이메일을 입력해 주세요.";
const EMAIL_PATTERN_MESSAGE = "올바른 이메일 형식이 아닙니다.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BASE_EMAIL_RULES = {
  required: EMAIL_REQUIRED_MESSAGE,
  pattern: {
    value: EMAIL_PATTERN,
    message: EMAIL_PATTERN_MESSAGE,
  },
} as const;

const BASE_MIN_LENGTH_PASSWORD_RULES = {
  required: PASSWORD_REQUIRED_MESSAGE,
  minLength: {
    value: 6,
    message: PASSWORD_MIN_LENGTH_MESSAGE,
  },
} as const;

export const emailRules: RegisterOptions<FormValues, "email"> =
  BASE_EMAIL_RULES;

export const emailOnlyRules: RegisterOptions<EmailOnlyFormValues, "email"> =
  BASE_EMAIL_RULES;

export const loginPasswordRules: RegisterOptions<FormValues, "password"> = {
  required: PASSWORD_REQUIRED_MESSAGE,
};

export const signupPasswordRules: RegisterOptions<FormValues, "password"> =
  BASE_MIN_LENGTH_PASSWORD_RULES;

export const resetPasswordRules: RegisterOptions<
  ResetPasswordFormValues,
  "password"
> = BASE_MIN_LENGTH_PASSWORD_RULES;

export function passwordConfirmRules(
  getValues: UseFormGetValues<ResetPasswordFormValues>,
): RegisterOptions<ResetPasswordFormValues, "passwordConfirm"> {
  return {
    required: "비밀번호 확인을 입력해 주세요.",
    validate: (value) =>
      value === getValues("password") || "비밀번호가 일치하지 않습니다.",
  };
}
