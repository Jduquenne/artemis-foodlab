import { lazy, ReactNode, Suspense, useState } from "react";
import { Check, MessageSquareHeart, Settings, Sparkles } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { getProfileColorHex } from "../../../core/logic/profile/profileLogic";
import { useAuthStore } from "../../store/useAuthStore";
import { useFeedbackStore } from "../../store/useFeedbackStore";
import { useNewsStore } from "../../store/useNewsStore";
import { useProfileStore } from "../../store/useProfileStore";
import { ProfileDot } from "../ui/profiles/ProfileDot";

const NewsModal = lazy(() => import("../../../features/news/NewsModal").then((m) => ({ default: m.NewsModal })));
const FeedbackSheet = lazy(() => import("../ui/FeedbackSheet").then((m) => ({ default: m.FeedbackSheet })));

type OpenWindow = "news" | "feedback" | "none";

interface MenuRowProps {
  icon: ReactNode;
  label: string;
  aside?: ReactNode;
  onClick: () => void;
}

const MenuRow = ({ icon, label, aside, onClick }: MenuRowProps) => (
  <button type="button" onClick={onClick} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-slate-700 hover:bg-subtle transition-colors">
    {icon}
    <span className="flex-1 min-w-0 truncate text-left">{label}</span>
    {aside}
  </button>
);

const ROW_ICON = "w-4 h-4 text-slate-400 shrink-0";

export const SidebarAccountMenu = () => {
  const [open, setOpen] = useState(false);
  const [openWindow, setOpenWindow] = useState<OpenWindow>("none");
  const navigate = useNavigate();
  const location = useLocation();
  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const setActiveProfile = useProfileStore((s) => s.setActiveProfile);
  const accountName = useAuthStore((s) => s.user?.displayName || s.user?.email || "");
  const hasNews = useNewsStore((s) => s.hasNew);
  const markNewsAsSeen = useNewsStore((s) => s.markAsSeen);
  const unreadReplies = useFeedbackStore((s) => s.unreadReplies);

  const active = profiles.find((profile) => profile.id === activeProfileId);
  const initial = (active?.name ?? accountName).trim().charAt(0).toUpperCase() || "?";
  const onSettings = location.pathname.startsWith("/settings");
  const run = (action: () => void) => () => { setOpen(false); action(); };

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          title={active ? `${active.name} · profil, nouveautés, avis, réglages` : "Profil, nouveautés, avis, réglages"}
          aria-label="Menu du compte"
          aria-expanded={open}
          className={`w-9 h-9 tablet:w-11 tablet:h-11 rounded-full grid place-items-center text-sm font-black text-white shadow-sm ring-2 transition-transform hover:scale-105 ${active ? "" : "bg-orange-500"} ${open || onSettings ? "ring-orange-400" : "ring-surface"}`}
          style={active ? { backgroundColor: getProfileColorHex(active.color) } : undefined}
        >
          {initial}
        </button>
        {(hasNews || unreadReplies > 0) && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-500 ring-2 ring-surface pointer-events-none" aria-label={hasNews ? "Nouveautés à voir" : "Réponse à un avis à lire"} />
        )}

        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <div role="menu" className="absolute bottom-0 left-full ml-3 z-50 w-60 bg-surface border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
              {profiles.length > 1 && (
                <div className="py-1.5 border-b border-slate-100">
                  <p className="px-4 pt-1.5 pb-1 text-[11px] font-black uppercase tracking-widest text-slate-400">Profil actif</p>
                  {profiles.map((profile) => (
                    <MenuRow
                      key={profile.id}
                      icon={<ProfileDot color={profile.color} />}
                      label={profile.name}
                      aside={profile.id === activeProfileId && <Check className="w-4 h-4 text-orange-500 shrink-0" />}
                      onClick={run(() => setActiveProfile(profile.id))}
                    />
                  ))}
                </div>
              )}
              <div className="py-1.5">
                <MenuRow
                  icon={<Sparkles className={ROW_ICON} />}
                  label="Nouveautés"
                  aside={hasNews && <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">Nouveau</span>}
                  onClick={run(() => { setOpenWindow("news"); markNewsAsSeen(); })}
                />
                <MenuRow
                  icon={<MessageSquareHeart className={ROW_ICON} />}
                  label="Donner mon avis"
                  aside={unreadReplies > 0 && (
                    <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                      {unreadReplies} réponse{unreadReplies > 1 ? "s" : ""}
                    </span>
                  )}
                  onClick={run(() => setOpenWindow("feedback"))}
                />
                <MenuRow icon={<Settings className={ROW_ICON} />} label="Réglages" onClick={run(() => navigate("/settings"))} />
              </div>
            </div>
          </>
        )}
      </div>

      <Suspense>
        {openWindow === "news" && <NewsModal onClose={() => setOpenWindow("none")} />}
        {openWindow === "feedback" && <FeedbackSheet screen={location.pathname} onClose={() => setOpenWindow("none")} />}
      </Suspense>
    </>
  );
};
