import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, UsersRound, BookOpen, CalendarDays, ClipboardCheck,
  Wallet, ChartNoAxesCombined, Award, Bell, Settings, Menu, X, LogOut, Sun,
  Moon, ChevronDown, ChevronLeft, GraduationCap,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { useAuth } from "@/lib/auth";
import { LoginPage } from "@/components/login-page";

const navSections = [
  { label: "GÉNÉRAL", items: [{ to: "/", label: "Tableau de bord", icon: LayoutDashboard }] },
  { label: "GESTION ACADÉMIQUE", items: [
    { to: "/students", label: "Étudiants", icon: Users },
    { to: "/groups", label: "Groupes", icon: UsersRound },
    { to: "/programs", label: "Formations", icon: BookOpen },
    { to: "/calendar", label: "Calendrier", icon: CalendarDays },
    { to: "/attendance", label: "Présences", icon: ClipboardCheck },
  ]},
  { label: "GESTION FINANCIÈRE", items: [{ to: "/payments", label: "Paiements", icon: Wallet }] },
  { label: "INSTITUTION", items: [
    { to: "/reports", label: "Rapports", icon: ChartNoAxesCombined },
    { to: "/certificates", label: "Certificats", icon: Award },
    { to: "/notifications", label: "Notifications", icon: Bell },
  ]},
];

const pageTitle = (pathname: string) => navSections.flatMap((section) => section.items)
  .find((item) => item.to === pathname)?.label ?? (pathname === "/settings" ? "Paramètres" : "Espace de gestion");

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, role, loading, demoMode, demoAuthenticated, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const sidebarCollapsed = collapsed && !mobileOpen;

  useEffect(() => {
    setDark(window.localStorage.getItem("ifp-theme") === "dark");
  }, []);

  function toggleTheme() {
    setDark((current) => {
      const next = !current;
      window.localStorage.setItem("ifp-theme", next ? "dark" : "light");
      return next;
    });
  }

  if (pathname === "/login") return <LoginPage />;
  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-500">Chargement de votre espace…</div>;
  const authenticated = demoMode ? demoAuthenticated : Boolean(user && role);
  if (!authenticated) return <LoginPage />;

  const sidebar = (
    <aside className={`flex h-full flex-col bg-[#111d35] text-white transition-[width] duration-200 ${sidebarCollapsed ? "w-[76px]" : "w-[260px]"}`}>
      <div className={`flex h-[78px] shrink-0 items-center border-b border-white/10 ${sidebarCollapsed ? "justify-center px-2" : "px-5"}`}>
        <Brand compact={sidebarCollapsed} />
        <button type="button" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu" className="ml-auto rounded-lg p-2 text-slate-300 hover:bg-white/10 lg:hidden"><X size={18}/></button>
      </div>
      {!sidebarCollapsed && <div className="px-4 py-5"><div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3"><div className="flex items-center gap-2 text-xs font-semibold text-[#8be0d7]"><GraduationCap size={15}/> ESPACE ADMINISTRATIF</div><p className="mt-1 text-[11px] text-slate-400">Année de formation 2027</p></div></div>}
      <nav aria-label="Navigation principale" className={`min-h-0 flex-1 space-y-6 overflow-y-auto pb-5 ${sidebarCollapsed ? "px-2 pt-5" : "px-3"}`}>
        {navSections.map((section) => <div key={section.label}>
          {!sidebarCollapsed && <p className="mb-2 px-3 text-[9px] font-bold tracking-[.17em] text-slate-500">{section.label}</p>}
          <div className="space-y-1">{section.items.map((item) => {
            const active = pathname === item.to;
            const Icon = item.icon;
            return <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} title={sidebarCollapsed ? item.label : undefined} aria-current={active ? "page" : undefined} className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${sidebarCollapsed ? "justify-center" : ""} ${active ? "bg-[#2563eb] text-white shadow-[0_8px_20px_rgba(37,99,235,.22)]" : "text-slate-300 hover:bg-white/[.07] hover:text-white"}`}><Icon size={18} strokeWidth={1.9}/>{!sidebarCollapsed && <span>{item.label}</span>}</Link>;
          })}</div>
        </div>)}
      </nav>
      <div className="shrink-0 border-t border-white/10 p-3">
        <Link to="/settings" onClick={() => setMobileOpen(false)} title={sidebarCollapsed ? "Paramètres" : undefined} className={`flex min-h-10 items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] ${sidebarCollapsed ? "justify-center" : ""} ${pathname === "/settings" ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/[.07]"}`}><Settings size={17}/>{!sidebarCollapsed && "Paramètres"}</Link>
        <div className={`mt-3 flex items-center gap-3 rounded-xl bg-white/[.06] p-2 ${sidebarCollapsed ? "justify-center" : "p-3"}`}>
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#1dafa9] text-xs font-bold text-[#082238]">{demoMode ? "D" : (user?.email?.[0] ?? "A").toUpperCase()}</div>
          {!sidebarCollapsed && <><div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{demoMode ? "Compte Démo" : user?.email}</p><p className="text-[10px] text-slate-400">{role === "admin" ? "Administrateur" : "Secrétaire"}</p></div><button type="button" title="Déconnexion" onClick={() => void signOut()} className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"><LogOut size={16}/></button></>}
          {sidebarCollapsed && <button type="button" title="Déconnexion" aria-label="Déconnexion" onClick={() => void signOut()} className="sr-only">Déconnexion</button>}
        </div>
      </div>
    </aside>
  );

  return <div className={dark ? "dark" : ""}>
    <div className="min-h-screen bg-[#f4f7fa] text-slate-800 dark:bg-[#0b1522] dark:text-slate-100">
      <div className="flex min-h-screen">
        <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">{sidebar}</div>
        {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden"><button type="button" aria-label="Fermer le menu" className="absolute inset-0 bg-slate-950/55" onClick={() => setMobileOpen(false)}/><div className="relative h-full w-[280px] shadow-2xl">{sidebar}</div></div>}
        <main className={`min-w-0 flex-1 transition-[margin] duration-200 ${collapsed ? "lg:ml-[76px]" : "lg:ml-[260px]"}`}>
          <header className="sticky top-0 z-20 flex h-[70px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-[#101e2e]/90 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button type="button" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu"><Menu size={20}/></button>
              <button type="button" className="hidden rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 lg:grid" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Développer la barre latérale" : "Réduire la barre latérale"} title={collapsed ? "Développer le menu" : "Réduire le menu"}><ChevronLeft className={`transition-transform ${collapsed ? "rotate-180" : ""}`} size={17}/></button>
              <div className="min-w-0"><p className="truncate text-[11px] text-slate-400">Institut de Formation Professionnelle</p><p className="truncate text-sm font-semibold text-slate-800 dark:text-white">{pageTitle(pathname)}</p></div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              {demoMode && <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 sm:inline-flex">MODE DÉMO</span>}
              <Link to="/notifications" aria-label="Notifications" title="Notifications" className="relative rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><Bell size={17}/></Link>
              <button type="button" className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" title="Changer le thème" aria-label="Changer le thème" onClick={toggleTheme}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
              <div className="relative">
                <button type="button" onClick={() => setProfileOpen((value) => !value)} aria-expanded={profileOpen} className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#d9f4f1] text-[10px] font-bold text-[#147d78]">{demoMode ? "D" : (user?.email?.[0] ?? "A").toUpperCase()}</span><ChevronDown size={14} className="text-slate-400"/></button>
                {profileOpen && <><button type="button" aria-label="Fermer le menu du profil" className="fixed inset-0 z-20 cursor-default" onClick={() => setProfileOpen(false)}/><div className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-[#101e2e]"><p className="truncate text-xs font-semibold">{demoMode ? "Compte Démo" : user?.email}</p><p className="mt-1 text-[10px] text-slate-500">{role === "admin" ? "Administrateur" : "Secrétaire"}</p><Link to="/settings" onClick={() => setProfileOpen(false)} className="mt-3 flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"><Settings size={14}/> Paramètres</Link><button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"><LogOut size={14}/> Déconnexion</button></div></>}
              </div>
            </div>
          </header>
          <div className="mx-auto min-h-[calc(100vh-132px)] max-w-[1500px] p-4 sm:p-6 lg:p-8">{children}</div>
          <footer className="px-4 pb-5 text-center text-[10px] text-slate-400 sm:px-8">© 2027 Institut de Formation Professionnelle · IFP</footer>
        </main>
      </div>
    </div>
  </div>;
}
