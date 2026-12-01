import { lazy, Suspense, useState } from "react";
import { MessageSquareHeart } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useFeedbackStore } from "../../store/useFeedbackStore";

const FeedbackSheet = lazy(() => import("../ui/FeedbackSheet").then((m) => ({ default: m.FeedbackSheet })));

export const FeedbackButton = () => {
  const [open, setOpen] = useState(false);
  const unreadReplies = useFeedbackStore((s) => s.unreadReplies);
  const location = useLocation();

  return (
    <>
      <div className="relative">
        <button
          onClick={() => setOpen(true)}
          title={unreadReplies > 0 ? `Donner mon avis · ${unreadReplies} réponse${unreadReplies > 1 ? "s" : ""}` : "Donner mon avis"}
          className={`p-2.5 tablet:p-3 rounded-xl transition-colors ${
            open
              ? "bg-orange-100 dark:bg-orange-900/40 text-orange-600"
              : "text-slate-400 hover:bg-muted hover:text-slate-600"
          }`}
        >
          <MessageSquareHeart className="w-5 h-5" />
        </button>
        {unreadReplies > 0 && (
          <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-orange-500 ring-2 ring-surface pointer-events-none" aria-label="Nouvelle réponse à un avis" />
        )}
      </div>

      <Suspense>
        {open && <FeedbackSheet screen={location.pathname} onClose={() => setOpen(false)} />}
      </Suspense>
    </>
  );
};
