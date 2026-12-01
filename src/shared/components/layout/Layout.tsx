import { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { SidebarLink } from './SidebarLink';
import { BarChart3, ChefHat } from 'lucide-react';
import { SidebarLogo } from './SidebarLogo';
import { SidebarNav } from './SidebarNav';
import { SidebarAccountMenu } from './SidebarAccountMenu';
import { DemoBanner } from './DemoBanner';
import { useIsAdmin } from '../../hooks/useIsAdmin';
import { useAppRefresh } from '../../hooks/useAppRefresh';
import { useAuthStore } from '../../store/useAuthStore';

export const Layout = ({ children }: { children: ReactNode }) => {
  const isAdmin = useIsAdmin();
  const demoExpiresAt = useAuthStore((s) => (s.user?.isDemo ? s.user.demoExpiresAt : null));
  useAppRefresh();
  const location = useLocation();

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-slate-50">
      <aside className="w-14 sm:w-16 tablet:w-20 bg-surface border-r border-slate-200 flex flex-col items-center justify-between py-5 tablet:py-8">
        <SidebarLogo />

        <SidebarNav />

        <div className="flex flex-col items-center gap-3 tablet:gap-4">
          {isAdmin && (
            <div className="flex flex-col items-center gap-1 pb-3 tablet:pb-4 border-b border-slate-200">
              <SidebarLink to="/recipe-builder" label="Créateur de recette" icon={<ChefHat className="w-5 h-5" />} active={location.pathname.startsWith('/recipe-builder')} />
              <SidebarLink to="/dashboard" label="Dashboard" icon={<BarChart3 className="w-5 h-5" />} active={location.pathname.startsWith('/dashboard')} />
            </div>
          )}
          <SidebarAccountMenu />
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {demoExpiresAt && <DemoBanner expiresAt={demoExpiresAt} />}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 tablet:p-8">
          {children}
        </main>
      </div>
    </div>
  );
};
