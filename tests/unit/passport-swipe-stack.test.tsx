// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import PassportSwipeStack from "@/features/stats/components/PassportSwipeStack";

const ITEMS = [
  { id: "b1", title: "코스모스" },
  { id: "b2", title: "사피엔스" },
  { id: "b3", title: "총, 균, 쇠" },
] as const;

describe("PassportSwipeStack 컴포넌트", () => {
  it("axisMode='x'일 때 세로 스크롤 허용(touch-pan-y) 및 좌우 방향키로만 순환 이동한다", async () => {
    const user = userEvent.setup();
    const onChangeIndex = vi.fn();

    render(
      <PassportSwipeStack
        items={ITEMS}
        activeIndex={0}
        onChangeIndex={onChangeIndex}
        getItemKey={(item) => item.id}
        renderCard={(item) => <button type="button">{item.title}</button>}
        axisMode="x"
        loop
      />,
    );

    const region = screen.getByRole("region", {
      name: "카드 스택 (좌우 방향키로 이동 가능)",
    });
    const frontWrapper = region.querySelector(".grid > div");
    expect(frontWrapper).toHaveClass("touch-pan-y");
    expect(frontWrapper).not.toHaveClass("touch-none");

    region.focus();
    await user.keyboard("{ArrowRight}");
    expect(onChangeIndex).toHaveBeenCalledWith(1);

    await user.keyboard("{ArrowLeft}");
    expect(onChangeIndex).toHaveBeenCalledWith(2);

    onChangeIndex.mockClear();
    await user.keyboard("{ArrowDown}{ArrowUp}");
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it("loop={false}일 때 첫/마지막 인덱스에서 경계를 벗어나지 않는다", () => {
    const onChangeIndex = vi.fn();

    const { rerender } = render(
      <PassportSwipeStack
        items={ITEMS}
        activeIndex={0}
        onChangeIndex={onChangeIndex}
        getItemKey={(item) => item.id}
        renderCard={(item) => <div>{item.title}</div>}
        axisMode="x"
        loop={false}
      />,
    );

    const region = screen.getByRole("region");
    fireEvent.keyDown(region, { key: "ArrowLeft" });
    expect(onChangeIndex).not.toHaveBeenCalled();

    rerender(
      <PassportSwipeStack
        items={ITEMS}
        activeIndex={2}
        onChangeIndex={onChangeIndex}
        getItemKey={(item) => item.id}
        renderCard={(item) => <div>{item.title}</div>}
        axisMode="x"
        loop={false}
      />,
    );

    fireEvent.keyDown(region, { key: "ArrowRight" });
    expect(onChangeIndex).not.toHaveBeenCalled();
  });

  it("드래그가 아닌 일반 클릭은 내부 버튼/링크 클릭 핸들러를 차단하지 않는다", async () => {
    const user = userEvent.setup();
    const onCardClick = vi.fn();

    render(
      <PassportSwipeStack
        items={ITEMS}
        activeIndex={0}
        onChangeIndex={vi.fn()}
        getItemKey={(item) => item.id}
        renderCard={(item) => (
          <button type="button" onClick={() => onCardClick(item.id)}>
            {item.title}
          </button>
        )}
        axisMode="x"
        loop
      />,
    );

    await user.click(screen.getByRole("button", { name: "코스모스" }));
    expect(onCardClick).toHaveBeenCalledWith("b1");
  });
});
