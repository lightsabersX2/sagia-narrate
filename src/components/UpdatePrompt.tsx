import { AnimatePresence, motion } from "motion/react";
import { useRegisterSW } from "virtual:pwa-register/react";

const UPDATE_CHECK_MS = 60 * 60 * 1000;

/**
 * Tells the reader when a new version of Sagia has been downloaded in the background.
 * Nothing switches until they choose Update, so a story is never cut off mid-sentence.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Installed apps can stay open for days: look for a new version once an hour.
      setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => undefined);
      }, UPDATE_CHECK_MS);
    },
  });

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          role="status"
          className="fixed top-3 inset-x-0 z-50 flex justify-center px-3 pointer-events-none"
        >
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-2 gap-y-1 max-w-md bg-text-burgundy text-bg-beige rounded-2xl shadow-xl pl-4 pr-2 py-2">
            <span className="text-sm font-medium py-1.5">A new version of Sagia is ready.</span>
            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={() => setNeedRefresh(false)}
                className="min-h-11 px-3 rounded-full text-sm font-medium text-bg-beige/80 hover:bg-bg-beige/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg-beige"
              >
                Later
              </button>
              <button
                type="button"
                onClick={() => updateServiceWorker(true)}
                className="min-h-11 px-4 rounded-full text-sm font-semibold bg-accent-coral text-[var(--sagia-on-coral)] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bg-beige"
              >
                Update
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
