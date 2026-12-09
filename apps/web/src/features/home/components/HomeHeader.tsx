import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { Download, LogOut, Shield, UserPen } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import BookLogLogo from "@/components/BookLogLogo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ThemeToggleButton from "@/features/home/components/ThemeToggleButton";
import EditProfileModal from "@/features/profile/components/EditProfileModal";
import { useProfileNickname } from "@/features/profile/hooks/useProfileNickname";
import {
  getUserAvatarImageUrl,
  getUserEmail,
  getUserTextAvatar,
  resolveDisplayNickname,
} from "@/features/profile/lib/avatar";
import {
  clearAccountDeletePending,
  hasFreshAccountDeletePending,
} from "@/features/profile/lib/accountDeletion";
import { usePwaInstall } from "@/features/pwa/usePwaInstall";
import { cn } from "@/lib/utils";

type HomeHeaderProps = {
  user: User | null;
  onLogout: () => void;
  isLoggingOut?: boolean;
};

function headerNavLinkClass(isActive: boolean): string {
  return cn(
    "typo-label-sm inline-flex min-h-9 shrink-0 items-center rounded-md px-2 py-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:typo-label-md sm:min-h-0 sm:px-3 sm:py-1.5",
    isActive
      ? "text-text-primary"
      : "text-text-secondary hover:text-text-primary",
  );
}

export default function HomeHeader({
  user,
  onLogout,
  isLoggingOut = false,
}: HomeHeaderProps) {
  const navigate = useNavigate();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const isAdmin = user?.app_metadata?.role === "admin";
  const avatarImageUrl = getUserAvatarImageUrl(user);
  const textAvatar = getUserTextAvatar(user);
  const email = getUserEmail(user);
  const { data: profileNickname } = useProfileNickname(user?.id ?? null);
  const displayNickname = resolveDisplayNickname(user, profileNickname ?? null);
  const shouldResumeDeleteFlow =
    Boolean(user) && hasFreshAccountDeletePending();
  const { canShowInstallAction, triggerInstall } = usePwaInstall();

  async function handlePwaInstall() {
    const result = await triggerInstall();
    if (result === "ios-guide") {
      toast.info(
        "Safari 하단 공유 버튼(□↑)을 누른 뒤 '홈 화면에 추가'를 선택하면 앱처럼 바로 실행할 수 있어요.",
        { duration: 6000 },
      );
    } else if (result === "accepted") {
      toast.success("BookLog 앱이 홈 화면에 추가되었습니다.");
    }
  }

  return (
    <>
      <header className="relative flex w-full items-center justify-between gap-1.5 sm:gap-3">
        <div className="flex items-center">
          <Link
            to="/home"
            aria-label="BookLog 홈"
            className="focus-visible:ring-ring/50 inline-flex shrink-0 items-center rounded-md outline-none focus-visible:ring-2"
          >
            <BookLogLogo className="h-6 sm:h-7" />
          </Link>

          <nav
            aria-label="주요 메뉴"
            className="absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 p-0.5 sm:static sm:ml-6 sm:translate-x-0 sm:gap-4 sm:p-1"
          >
            <NavLink
              to="/home"
              end
              className={({ isActive }) => headerNavLinkClass(isActive)}
            >
              홈
            </NavLink>
            <NavLink
              to="/discover"
              className={({ isActive }) => headerNavLinkClass(isActive)}
            >
              추천
            </NavLink>
            <NavLink
              to="/stats"
              className={({ isActive }) => headerNavLinkClass(isActive)}
            >
              통계
            </NavLink>
            {isAdmin ? (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(headerNavLinkClass(isActive), "hidden sm:inline-flex")
                }
              >
                관리자
              </NavLink>
            ) : null}
          </nav>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
          <ThemeToggleButton />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="iconGhost"
                  size="icon-lg"
                  aria-label="프로필 메뉴 열기"
                  className="size-8 rounded-full sm:size-10"
                >
                  {avatarImageUrl ? (
                    <img
                      src={avatarImageUrl}
                      alt={`${displayNickname} 프로필 이미지`}
                      decoding="async"
                      className="border-border-default size-8 rounded-full border object-cover sm:size-10"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="bg-bg-elevated text-text-primary border-border-default flex size-8 items-center justify-center rounded-full border text-xs font-semibold sm:size-10 sm:text-sm">
                      {textAvatar}
                    </div>
                  )}
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" className="w-72 p-0">
                <div className="typo-label-sm text-text-primary px-2 pt-4 text-center">
                  {email}
                </div>

                <div className="flex flex-col items-center gap-4 px-4 py-4">
                  {avatarImageUrl ? (
                    <img
                      src={avatarImageUrl}
                      alt={`${displayNickname} 프로필 이미지`}
                      decoding="async"
                      className="border-border-default size-16 rounded-full border object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="bg-bg-elevated text-text-primary border-border-default flex size-16 items-center justify-center rounded-full border text-lg font-semibold">
                      {textAvatar}
                    </div>
                  )}

                  <p className="typo-body-md text-text-primary text-center">
                    안녕하세요, {displayNickname}님
                  </p>

                  <div className="w-full space-y-2">
                    {isAdmin ? (
                      <DropdownMenuItem
                        className="hover:bg-bg-surface-hover focus:bg-bg-surface-hover typo-label-sm h-9 justify-center gap-1.5 rounded-md"
                        onSelect={() => {
                          navigate("/admin");
                        }}
                      >
                        <Shield className="size-4" />
                        관리자 페이지
                      </DropdownMenuItem>
                    ) : null}
                    {canShowInstallAction ? (
                      <DropdownMenuItem
                        className="hover:bg-bg-surface-hover focus:bg-bg-surface-hover typo-label-sm h-9 justify-center gap-1.5 rounded-md"
                        onSelect={() => {
                          void handlePwaInstall();
                        }}
                      >
                        <Download className="size-4" />
                        앱으로 설치하기
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      className="hover:bg-bg-surface-hover focus:bg-bg-surface-hover typo-label-sm h-9 justify-center gap-1.5 rounded-md"
                      onSelect={() => {
                        requestAnimationFrame(() => setIsEditModalOpen(true));
                      }}
                    >
                      <UserPen className="size-4" />
                      정보 수정
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={isLoggingOut}
                      className="hover:bg-bg-surface-hover focus:bg-bg-surface-hover typo-label-sm hover:text-accent-red focus:text-accent-red h-9 justify-center gap-1.5 rounded-md"
                      onSelect={() => {
                        onLogout();
                      }}
                    >
                      <LogOut className="size-4" />
                      로그아웃
                    </DropdownMenuItem>
                  </div>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button
              asChild
              variant="default"
              size="sm"
              className="h-8 px-2.5 sm:h-9 sm:px-3.5"
            >
              <Link to="/login">로그인</Link>
            </Button>
          )}
        </div>
      </header>

      {user && (isEditModalOpen || shouldResumeDeleteFlow) ? (
        <EditProfileModal
          open={isEditModalOpen || shouldResumeDeleteFlow}
          onOpenChange={(nextOpen) => {
            setIsEditModalOpen(nextOpen);
            if (!nextOpen) {
              clearAccountDeletePending();
            }
          }}
          user={user}
          currentNickname={displayNickname}
        />
      ) : null}
    </>
  );
}
