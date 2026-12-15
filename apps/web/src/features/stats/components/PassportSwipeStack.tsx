import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, ReactNode } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useIsPresent,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import type { MotionValue, PanInfo, Variants } from "framer-motion";

type SwipeAxis = "x" | "y";

type TransitionMeta =
  | {
      kind: "next";
      axis: SwipeAxis;
      initialProgress: number;
      exitDistance: number;
    }
  | {
      kind: "prev";
      axis: SwipeAxis;
      initialProgress: number;
      exitDistance: number;
    }
  | { kind: "jump"; direction: 1 | -1 };

type TransitionState = {
  index: number;
  meta: TransitionMeta;
  pendingTarget: number | null;
  pendingMeta: TransitionMeta | null;
  exitingKey: string | null;
  recentlyExitedKey: string | null;
};

export type PassportSwipeStackProps<T> = {
  items: readonly T[];
  activeIndex: number;
  onChangeIndex: (nextIndex: number) => void;
  getItemKey: (item: T, index: number) => string;
  renderCard: (
    item: T,
    options: { isBackground: boolean; index: number },
  ) => ReactNode;
  axisMode: "x" | "both";
  loop?: boolean;
  className?: string;
};

type SwipeFrontCardProps = {
  axisMode: "x" | "both";
  canNext: boolean;
  canPrev: boolean;
  dragX: MotionValue<number>;
  dragY: MotionValue<number>;
  transitionMeta: TransitionMeta;
  variants: Variants;
  onSwipe: (kind: "next" | "prev", axis: SwipeAxis) => void;
  children: ReactNode;
};

function SwipeFrontCard({
  axisMode,
  canNext,
  canPrev,
  dragX,
  dragY,
  transitionMeta,
  variants,
  onSwipe,
  children,
}: SwipeFrontCardProps) {
  const isPresent = useIsPresent();
  const localX = useMotionValue(0);
  const localY = useMotionValue(0);
  const didDragRef = useRef(false);
  const lastDragEndAtRef = useRef(0);
  const swipingOutRef = useRef(false);
  const snapBackControlsRef = useRef<Array<ReturnType<typeof animate>>>([]);

  function stopSnapBack() {
    for (const control of snapBackControlsRef.current) {
      control.stop();
    }
    snapBackControlsRef.current = [];
  }

  useEffect(() => {
    return () => {
      stopSnapBack();
    };
  }, []);

  useMotionValueEvent(localX, "change", (latest) => {
    if (isPresent && !swipingOutRef.current) {
      dragX.set(latest);
    }
  });

  useMotionValueEvent(localY, "change", (latest) => {
    if (isPresent && !swipingOutRef.current) {
      dragY.set(latest);
    }
  });

  function handleDragStart() {
    stopSnapBack();
    swipingOutRef.current = false;
    didDragRef.current = false;
  }

  function handleDrag(
    _event: globalThis.MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    if (!didDragRef.current && Math.hypot(info.offset.x, info.offset.y) > 6) {
      didDragRef.current = true;
    }
  }

  function handleDragEnd(
    _event: globalThis.MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) {
    const { offset, velocity } = info;
    if (didDragRef.current || Math.hypot(offset.x, offset.y) > 6) {
      lastDragEndAtRef.current = performance.now();
    }

    let triggeredSwipe = false;

    if (axisMode === "x") {
      if (
        canNext &&
        (offset.x < -48 || (velocity.x < -320 && offset.x < -16))
      ) {
        triggeredSwipe = true;
        swipingOutRef.current = true;
        onSwipe("next", "x");
      } else if (
        canPrev &&
        (offset.x > 48 || (velocity.x > 320 && offset.x > 16))
      ) {
        triggeredSwipe = true;
        swipingOutRef.current = true;
        onSwipe("prev", "x");
      }
    } else if (Math.abs(offset.x) >= Math.abs(offset.y)) {
      if (
        canNext &&
        (offset.x < -48 || (velocity.x < -320 && offset.x < -16))
      ) {
        triggeredSwipe = true;
        swipingOutRef.current = true;
        onSwipe("next", "x");
      } else if (
        canPrev &&
        (offset.x > 48 || (velocity.x > 320 && offset.x > 16))
      ) {
        triggeredSwipe = true;
        swipingOutRef.current = true;
        onSwipe("prev", "x");
      }
    } else if (
      canNext &&
      (offset.y < -44 || (velocity.y < -300 && offset.y < -16))
    ) {
      triggeredSwipe = true;
      swipingOutRef.current = true;
      onSwipe("next", "y");
    } else if (
      canPrev &&
      (offset.y > 44 || (velocity.y > 300 && offset.y > 16))
    ) {
      triggeredSwipe = true;
      swipingOutRef.current = true;
      onSwipe("prev", "y");
    }

    if (!triggeredSwipe) {
      stopSnapBack();
      const spring = {
        type: "spring" as const,
        stiffness: 420,
        damping: 42,
      };
      const controls: Array<ReturnType<typeof animate>> = [
        animate(localX, 0, spring),
      ];
      if (axisMode === "both" || localY.get() !== 0) {
        controls.push(animate(localY, 0, spring));
      }
      snapBackControlsRef.current = controls;
    }

    requestAnimationFrame(() => {
      didDragRef.current = false;
    });
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (
      !didDragRef.current &&
      performance.now() - lastDragEndAtRef.current >= 250
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    didDragRef.current = false;
  }

  const dragConstraints =
    axisMode === "x"
      ? {
          ...(canNext ? {} : { left: 0 }),
          ...(canPrev ? {} : { right: 0 }),
          top: 0,
          bottom: 0,
        }
      : {
          ...(canNext ? {} : { left: 0, top: 0 }),
          ...(canPrev ? {} : { right: 0, bottom: 0 }),
        };

  return (
    <motion.div
      custom={transitionMeta}
      variants={variants}
      initial="enter"
      animate="center"
      exit="exit"
      drag={isPresent ? (axisMode === "x" ? "x" : true) : false}
      dragDirectionLock={axisMode === "both"}
      dragConstraints={dragConstraints}
      dragElastic={
        axisMode === "x"
          ? {
              left: canNext ? 0.9 : 0.18,
              right: canPrev ? 0.9 : 0.18,
              top: 0,
              bottom: 0,
            }
          : 0.85
      }
      dragMomentum={false}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      onClickCapture={handleClickCapture}
      style={{ x: localX, y: localY }}
      className={`relative z-30 col-start-1 row-start-1 ${axisMode === "x" ? "touch-pan-y" : "touch-none"} select-none ${isPresent ? "" : "pointer-events-none"}`}
    >
      {children}
    </motion.div>
  );
}

export default function PassportSwipeStack<T>({
  items,
  activeIndex,
  onChangeIndex,
  getItemKey,
  renderCard,
  axisMode,
  loop = false,
  className,
}: PassportSwipeStackProps<T>) {
  const count = items.length;
  const safeIndex =
    count === 0
      ? 0
      : loop
        ? ((activeIndex % count) + count) % count
        : Math.max(0, Math.min(count - 1, activeIndex));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion() ?? false;
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);

  const [transitionState, setTransitionState] = useState<TransitionState>(
    () => ({
      index: safeIndex,
      meta: { kind: "jump", direction: 1 },
      pendingTarget: null,
      pendingMeta: null,
      exitingKey: null,
      recentlyExitedKey: null,
    }),
  );

  let activeMeta: TransitionMeta = transitionState.meta;
  let activeExitingKey = transitionState.exitingKey;
  if (safeIndex !== transitionState.index) {
    const preserveExit =
      transitionState.pendingTarget === safeIndex &&
      transitionState.pendingMeta !== null;
    if (preserveExit && transitionState.pendingMeta !== null) {
      activeMeta = transitionState.pendingMeta;
    } else {
      activeMeta = {
        kind: "jump",
        direction: safeIndex >= transitionState.index ? 1 : -1,
      };
    }
    activeExitingKey = preserveExit ? transitionState.exitingKey : null;
    setTransitionState({
      index: safeIndex,
      meta: activeMeta,
      pendingTarget: null,
      pendingMeta: null,
      exitingKey: activeExitingKey,
      recentlyExitedKey: null,
    });
  }

  useEffect(() => {
    dragX.set(0);
    dragY.set(0);
  }, [safeIndex, dragX, dragY]);

  const dragNextProgress = useTransform([dragX, dragY], (values: number[]) => {
    const x = values[0] ?? 0;
    const y = values[1] ?? 0;
    const raw = axisMode === "x" ? Math.max(0, -x) : Math.max(0, -x, -y);
    return Math.min(1, raw / 120);
  });

  const dragPrevProgress = useTransform([dragX, dragY], (values: number[]) => {
    const x = values[0] ?? 0;
    const y = values[1] ?? 0;
    const raw = axisMode === "x" ? Math.max(0, x) : Math.max(0, x, y);
    return Math.min(1, raw / 120);
  });

  const combinedProgress = useTransform(
    [dragNextProgress, dragPrevProgress],
    (values: number[]) => Math.max(values[0] ?? 0, values[1] ?? 0),
  );

  const back1Scale = useTransform(dragNextProgress, [0, 1], [0.96, 1]);
  const back1Y = useTransform(dragNextProgress, [0, 1], [8, 0]);
  const back1Opacity = useTransform(
    [dragNextProgress, dragPrevProgress],
    (values: number[]) => {
      const n = values[0] ?? 0;
      const p = values[1] ?? 0;
      if (p > 0.01) {
        return Math.max(0, 0.78 * (1 - p * 6));
      }
      return 0.78 + 0.22 * n;
    },
  );

  const sharedBack1Scale = useTransform(combinedProgress, [0, 1], [0.96, 1]);
  const sharedBack1Y = useTransform(combinedProgress, [0, 1], [8, 0]);
  const sharedBack1Opacity = useTransform(combinedProgress, [0, 1], [0.78, 1]);

  const back2Scale = useTransform(dragNextProgress, [0, 1], [0.92, 0.96]);
  const back2Y = useTransform(dragNextProgress, [0, 1], [14, 8]);
  const back2Opacity = useTransform(
    [dragNextProgress, dragPrevProgress],
    (values: number[]) => {
      const n = values[0] ?? 0;
      const p = values[1] ?? 0;
      if (p > 0.01) {
        return Math.max(0, 0.48 * (1 - p * 6));
      }
      return 0.48 + 0.3 * n;
    },
  );

  const prevScale = useTransform(dragPrevProgress, [0, 1], [0.96, 1]);
  const prevY = useTransform(dragPrevProgress, [0, 1], [8, 0]);
  const prevOpacity = useTransform(
    dragPrevProgress,
    [0, 0.04, 1],
    [0, 0.82, 1],
  );

  if (count === 0) {
    return null;
  }

  if (count === 1) {
    const singleCard = renderCard(items[0], { isBackground: false, index: 0 });
    return className ? (
      <div className={className}>{singleCard}</div>
    ) : (
      singleCard
    );
  }

  const canNext = loop ? count > 1 : safeIndex < count - 1;
  const canPrev = loop ? count > 1 : safeIndex > 0;

  const back1Index =
    count >= 2
      ? loop
        ? (safeIndex + 1) % count
        : safeIndex + 1 < count
          ? safeIndex + 1
          : null
      : null;

  const back2Index =
    count >= 3
      ? loop
        ? (safeIndex + 2) % count
        : safeIndex + 2 < count
          ? safeIndex + 2
          : null
      : null;

  const prevIndex =
    count >= 2
      ? loop
        ? (safeIndex - 1 + count) % count
        : safeIndex - 1 >= 0
          ? safeIndex - 1
          : null
      : null;

  const back1Key =
    back1Index !== null ? getItemKey(items[back1Index], back1Index) : null;
  const back2Key =
    back2Index !== null ? getItemKey(items[back2Index], back2Index) : null;
  const prevKey =
    prevIndex !== null ? getItemKey(items[prevIndex], prevIndex) : null;
  const isSharedTwoCardBack = prevIndex !== null && prevIndex === back1Index;
  const hideBack1 = back1Key !== null && back1Key === activeExitingKey;
  const hideBack2 = back2Key !== null && back2Key === activeExitingKey;
  const hidePrevPreview = prevKey !== null && prevKey === activeExitingKey;
  const revealBack1FromExit =
    !prefersReducedMotion &&
    !hideBack1 &&
    back1Key !== null &&
    back1Key === transitionState.recentlyExitedKey;
  const revealBack2FromExit =
    !prefersReducedMotion &&
    !hideBack2 &&
    back2Key !== null &&
    back2Key === transitionState.recentlyExitedKey;

  const cardVariants: Variants = {
    enter: (meta: TransitionMeta) => {
      if (prefersReducedMotion) {
        return { opacity: 0, x: 0, y: 0, scale: 1 };
      }
      if (meta.kind === "next" || meta.kind === "prev") {
        const p = Math.max(0, Math.min(1, meta.initialProgress));
        return {
          x: 0,
          y: 8 * (1 - p),
          scale: 0.96 + 0.04 * p,
          opacity: 0.78 + 0.22 * p,
        };
      }
      if (meta.kind === "jump") {
        return {
          x: meta.direction > 0 ? 36 : -36,
          y: 0,
          scale: 0.97,
          opacity: 0,
        };
      }
      return { x: 0, y: 0, scale: 1, opacity: 1 };
    },
    center: {
      x: 0,
      y: 0,
      scale: 1,
      opacity: 1,
      zIndex: 30,
      transition: prefersReducedMotion
        ? { duration: 0.12 }
        : { type: "spring", stiffness: 380, damping: 32, mass: 0.8 },
    },
    exit: (meta: TransitionMeta) => {
      if (prefersReducedMotion) {
        return { opacity: 0, transition: { duration: 0.1 } };
      }
      if (meta.kind === "next") {
        return meta.axis === "x"
          ? {
              x: -meta.exitDistance,
              y: 0,
              opacity: 0,
              zIndex: 40,
              transition: {
                duration: 0.18,
                ease: [0.22, 1, 0.36, 1],
                opacity: { duration: 0.16, ease: "easeOut" },
                zIndex: { duration: 0 },
              },
            }
          : {
              x: 0,
              y: -meta.exitDistance,
              opacity: 0,
              zIndex: 40,
              transition: {
                duration: 0.18,
                ease: [0.22, 1, 0.36, 1],
                opacity: { duration: 0.16, ease: "easeOut" },
                zIndex: { duration: 0 },
              },
            };
      }
      if (meta.kind === "prev") {
        return meta.axis === "x"
          ? {
              x: meta.exitDistance,
              y: 0,
              opacity: 0,
              zIndex: 40,
              transition: {
                duration: 0.18,
                ease: [0.22, 1, 0.36, 1],
                opacity: { duration: 0.16, ease: "easeOut" },
                zIndex: { duration: 0 },
              },
            }
          : {
              x: 0,
              y: meta.exitDistance,
              opacity: 0,
              zIndex: 40,
              transition: {
                duration: 0.18,
                ease: [0.22, 1, 0.36, 1],
                opacity: { duration: 0.16, ease: "easeOut" },
                zIndex: { duration: 0 },
              },
            };
      }
      if (meta.kind === "jump") {
        return {
          x: meta.direction > 0 ? -36 : 36,
          y: 0,
          opacity: 0,
          zIndex: 25,
          transition: {
            duration: 0.18,
            ease: "easeOut",
            zIndex: { duration: 0 },
          },
        };
      }
      return {
        opacity: 0,
        zIndex: 25,
        transition: {
          duration: 0.18,
          ease: "easeOut",
          zIndex: { duration: 0 },
        },
      };
    },
  };

  function handleSwipe(kind: "next" | "prev", axis: SwipeAxis) {
    const nextIndex =
      kind === "next"
        ? loop
          ? (safeIndex + 1) % count
          : Math.min(count - 1, safeIndex + 1)
        : loop
          ? (safeIndex - 1 + count) % count
          : Math.max(0, safeIndex - 1);

    if (nextIndex === safeIndex) return;

    const rect = containerRef.current?.getBoundingClientRect();
    const exitDistance =
      axis === "x"
        ? Math.max(360, Math.ceil((rect?.width ?? 360) + 48))
        : Math.max(220, Math.ceil((rect?.height ?? 160) + 64));
    const currentProgress =
      kind === "next" ? dragNextProgress.get() : dragPrevProgress.get();
    const exitingKey = getItemKey(items[safeIndex], safeIndex);

    const meta: TransitionMeta = {
      kind,
      axis,
      initialProgress: currentProgress,
      exitDistance,
    };

    dragX.set(0);
    dragY.set(0);

    setTransitionState((prev) => ({
      ...prev,
      meta,
      pendingTarget: nextIndex,
      pendingMeta: meta,
      exitingKey,
      recentlyExitedKey: null,
    }));
    onChangeIndex(nextIndex);
  }

  function handleExitComplete() {
    setTransitionState((prev) =>
      prev.exitingKey !== null
        ? { ...prev, exitingKey: null, recentlyExitedKey: prev.exitingKey }
        : prev,
    );
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (items.length <= 1) return;
    if (event.key === "ArrowRight") {
      if (!canNext) return;
      event.preventDefault();
      handleSwipe("next", "x");
    } else if (axisMode === "both" && event.key === "ArrowDown") {
      if (!canNext) return;
      event.preventDefault();
      handleSwipe("next", "y");
    } else if (event.key === "ArrowLeft") {
      if (!canPrev) return;
      event.preventDefault();
      handleSwipe("prev", "x");
    } else if (axisMode === "both" && event.key === "ArrowUp") {
      if (!canPrev) return;
      event.preventDefault();
      handleSwipe("prev", "y");
    }
  }

  const containerOverflowClass =
    axisMode === "both"
      ? "relative isolate overflow-hidden pb-4"
      : "relative isolate overflow-x-clip pb-4";

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="카드 스택 (좌우 방향키로 이동 가능)"
      tabIndex={items.length > 1 ? 0 : undefined}
      onKeyDown={handleKeyDown}
      className={
        className
          ? `focus-visible:ring-ring/50 rounded-xl outline-none focus-visible:ring-2 ${containerOverflowClass} ${className}`
          : `focus-visible:ring-ring/50 rounded-xl outline-none focus-visible:ring-2 ${containerOverflowClass}`
      }
    >
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {items.length > 1 ? `${safeIndex + 1} / ${items.length}` : ""}
      </span>
      {back2Index !== null && !hideBack2 ? (
        <motion.div
          key={`back-2-${back2Key}`}
          aria-hidden="true"
          style={
            prefersReducedMotion
              ? { scale: 0.92, y: 14, opacity: 0.48 }
              : { scale: back2Scale, y: back2Y, opacity: back2Opacity }
          }
          className="pointer-events-none absolute inset-x-0 top-0 z-10"
        >
          <motion.div
            initial={
              revealBack2FromExit ? { opacity: 0, scale: 0.96, y: 4 } : false
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {renderCard(items[back2Index], {
              isBackground: true,
              index: back2Index,
            })}
          </motion.div>
        </motion.div>
      ) : null}

      {back1Index !== null && !hideBack1 ? (
        <motion.div
          key={`back-1-${back1Key}`}
          aria-hidden="true"
          style={
            prefersReducedMotion
              ? { scale: 0.96, y: 8, opacity: 0.78 }
              : isSharedTwoCardBack
                ? {
                    scale: sharedBack1Scale,
                    y: sharedBack1Y,
                    opacity: sharedBack1Opacity,
                  }
                : { scale: back1Scale, y: back1Y, opacity: back1Opacity }
          }
          className="pointer-events-none absolute inset-x-0 top-0 z-20"
        >
          <motion.div
            initial={
              revealBack1FromExit ? { opacity: 0, scale: 0.96, y: 4 } : false
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {renderCard(items[back1Index], {
              isBackground: true,
              index: back1Index,
            })}
          </motion.div>
        </motion.div>
      ) : null}

      {prevIndex !== null &&
      !isSharedTwoCardBack &&
      !hidePrevPreview &&
      !prefersReducedMotion ? (
        <motion.div
          key={`prev-preview-${prevKey}`}
          aria-hidden="true"
          data-swipe-prev-preview="true"
          style={{ scale: prevScale, y: prevY, opacity: prevOpacity }}
          className="pointer-events-none absolute inset-x-0 top-0 z-[25]"
        >
          {renderCard(items[prevIndex], {
            isBackground: true,
            index: prevIndex,
          })}
        </motion.div>
      ) : null}

      <div className="grid">
        <AnimatePresence
          initial={false}
          custom={activeMeta}
          onExitComplete={handleExitComplete}
        >
          <SwipeFrontCard
            key={getItemKey(items[safeIndex], safeIndex)}
            axisMode={axisMode}
            canNext={canNext}
            canPrev={canPrev}
            dragX={dragX}
            dragY={dragY}
            transitionMeta={activeMeta}
            variants={cardVariants}
            onSwipe={handleSwipe}
          >
            {renderCard(items[safeIndex], {
              isBackground: false,
              index: safeIndex,
            })}
          </SwipeFrontCard>
        </AnimatePresence>
      </div>
    </div>
  );
}
