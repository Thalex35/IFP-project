import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, Users, UsersRound, BookOpen, CalendarDays, ClipboardCheck,
  Wallet, ChartNoAxesCombined, Award, Bell, Settings, ShieldCheck, Menu, X,
  LogOut, Sun, Moon, ChevronDown, Languages, GraduationCap,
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

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, role, loading, demoMode, demoAuthenticated, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);

  if (pathname === "/login") return <LoginPage />;
  if (loading) return <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-500">Chargement de votre espace…</div>;
  const authenticated = demoMode ? demoAuthenticated : Boolean(user && role);
  if (!authenticated) return <LoginPage />;

  const sidebar = (
    <aside className="flex h-full w-[264px] flex-col bg-[#10243b] text-white">
      <div className="flex h-[84px] items-center border-b border-white/10 px-6"><Brand /></div>
      <div className="px-4 py-5">
        <div className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#8be0d7]"><GraduationCap size={15}/> ESPACE ADMINISTRATIF</div>
          <p className="mt-1 text-[11px] text-slate-400">Année de formation 2027</p>
        </div>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-5">
        {navSections.map((section) => (
          <div key={section.label}>
            <p className="mb-2 px-3 text-[9px] font-bold tracking-[0.17em] text-slate-500">{section.label}</p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const active = pathname === item.to;
                const Icon = item.icon;
                return <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${active ? "bg-[#1dafa9] text-[#082238] shadow-sm" : "text-slate-300 hover:bg-white/[0.07] hover:text-white"}`}><Icon size={17}/>{item.label}</Link>;
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <Link to="/settings" className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] ${pathname === "/settings" ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/[0.07]"}`}><Settings size={17}/> Paramètres</Link>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/[0.06] p-3">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#1dafa9] text-xs font-bold text-[#082238]">{demoMode ? "D" : (user?.email?.[0] ?? "A").toUpperCase()}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{demoMode ? "Compte Démo" : user?.email}</p><p className="text-[10px] text-slate-400">{role === "admin" ? "Administrateur" : "Secrétaire"}</p></div>
          <button title="Déconnexion" onClick={() => void signOut()} className="text-slate-400 hover:text-white"><LogOut size={16}/></button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className={dark ? "dark" : ""}>
      <div className="min-h-screen bg-[#f4f7fa] text-slate-800 dark:bg-[#0b1522] dark:text-slate-100">
        <div className="flex min-h-screen">
          <div className="hidden lg:block">{sidebar}</div>
          {mobileOpen && <div className="fixed inset-0 z-40 lg:hidden"><button aria-label="Fermer le menu" className="absolute inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)}/><div className="relative h-full w-[280px]">{sidebar}</div></div>}
          <main className="min-w-0 flex-1">
            <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-5 backdrop-blur dark:border-slate-800 dark:bg-[#101e2e]/90 md:px-8">
              <div className="flex items-center gap-3">
                <button className="rounded-lg p-2 hover:bg-slate-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu"><Menu size={20}/></button>
                <div><p className="text-xs text-slate-400">Institut de Formation Professionnelle</p><p className="text-sm font-semibold text-slate-800 dark:text-white">{navSections.flatMap(s => s.items).find(i => i.to === pathname)?.label ?? (pathname === "/settings" ? "Paramètres" : "Espace de gestion")}</p></div>
              </div>
              <div className="flex items-center gap-2">
                {demoMode && <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">MODE DÉMO</span>}
                <button className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300" title="Changer le thème" onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>
                <button className="hidden items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 sm:flex dark:border-slate-700 dark:text-slate-300"><Languages size={15}/> FR <ChevronDown size={13}/></button>
                <div className="ml-1 grid h-9 w-9 place-items-center rounded-full bg-[#d9f4f1] text-xs font-bold text-[#147d78]">IFP</div>
              </div>
            </header>
            <div className="mx-auto max-w-[1500px] p-5 md:p-8">{children}</div>
            <footer className="px-8 pb-6 text-center text-[10px] text-slate-400">© 2027 Institut de Formation Professionnelle · IFP</footer>
          </main>
        </div>
      </div>
    </div>
  );
}