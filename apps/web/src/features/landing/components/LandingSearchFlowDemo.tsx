import { Suspense, lazy } from "react";
import SearchFlowScene from "@/features/landing/components/SearchFlowScene";
import { useHeroSearchFlowMachine } from "@/features/landing/hooks/useHeroSearchFlowMachine";
import { SCENE_VARIANTS } from "@/features/landing/lib/heroSearchFlowConstants";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

const HomeFlowScene = lazy(
  () => import("@/features/landing/components/HomeFlowScene"),
);
const DetailFlowScene = lazy(
  () => import("@/features/landing/components/DetailFlowScene"),
);

export default function LandingSearchFlowDemo() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const {
    selectedBook,
    renderScene,
    renderSearchPhase,
    renderHomePhase,
    renderDetailPhase,
    renderQuery,
    renderDetailCurrentPageText,
    renderDetailRating,
    renderDetailNotes,
  } = useHeroSearchFlowMachine({ prefersReducedMotion });

  return (
    <div
      aria-hidden="true"
      inert
      className="pointer-events-none relative flex h-[clamp(420px,70vh,720px)] flex-col overflow-hidden rounded-2xl p-4 sm:p-5"
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={renderScene}
            variants={SCENE_VARIANTS}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.3, ease: "easeOut" }
            }
            className="absolute inset-0 w-full overflow-hidden"
          >
            {renderScene === "searchFlow" ? (
              <SearchFlowScene
                query={renderQuery}
                searchPhase={renderSearchPhase}
                selectedBook={selectedBook}
              />
            ) : null}
            {renderScene === "homeFlow" ? (
              <Suspense fallback={null}>
                <HomeFlowScene
                  selectedBook={selectedBook}
                  homePhase={renderHomePhase}
                />
              </Suspense>
            ) : null}
            {renderScene === "detailFlow" ? (
              <Suspense fallback={null}>
                <DetailFlowScene
                  selectedBook={selectedBook}
                  detailPhase={renderDetailPhase}
                  detailCurrentPageText={renderDetailCurrentPageText}
                  detailRating={renderDetailRating}
                  detailNotes={renderDetailNotes}
                />
              </Suspense>
            ) : null}
          </motion.section>
        </AnimatePresence>
      </div>
    </div>
  );
}
