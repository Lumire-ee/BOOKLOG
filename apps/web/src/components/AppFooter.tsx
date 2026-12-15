import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "@/shared/constants/contact";

export default function AppFooter() {
  return (
    <footer className="border-border-default text-text-secondary mt-12 border-t pt-6">
      <div className="flex flex-col items-center justify-between gap-2 sm:flex-row sm:text-sm">
        <div className="typo-body-sm flex gap-6">
          <Link
            to="/privacy-policy"
            className="hover:text-text-primary inline-flex min-h-7 items-center py-1 underline-offset-4 transition-colors hover:underline"
          >
            개인정보 처리방침
          </Link>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="hover:text-text-primary inline-flex min-h-7 items-center py-1 underline-offset-4 transition-colors hover:underline"
          >
            문의하기
          </a>
        </div>
        <div className="typo-caption text-text-tertiary">
          <p>Contact: {CONTACT_EMAIL}</p>
        </div>
      </div>
    </footer>
  );
}
