import { createFileRoute } from "@tanstack/react-router";
import { PageHeading, Panel } from "@/components/ui";
import { CalendarDays, UsersRound, BookOpen, ClipboardCheck, Wallet, ChartNoAxesCombined, Award, Bell, Settings, ArrowRight } from "lucide-react";
export const Route = createFileRoute("/settings")({ component: Page });
function Page() {
  const Icon = {"groups":UsersRound,"programs":BookOpen,"calendar":CalendarDays,"attendance":ClipboardCheck,"payments":Wallet,"reports":ChartNoAxesCombined,"certificates":Award,"notifications":Bell,"settings":Settings}["settings"]!;
  return <div><PageHeading title="Paramètres" description="Configurez les préférences et les informations de l'institution."/>
    <div className="grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
      <Panel><div className="mb-5 flex items-center gap-3"><div className="rounded-xl bg-[#e4f7f5] p-3 text-[#148c86]"><Icon size={22}/></div><div><h2 className="text-sm font-bold">Préférences de l'application</h2><p className="mt-1 text-[11px] text-slate-400">Français · English · Clair · Sombre</p></div></div>
      <p className="text-sm leading-7 text-slate-600">Les paramètres de langue, de thème, de profil institutionnel et de gestion des accès seront finalisés dans les prochaines étapes.</p>
      <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-700">Prochaine étape de développement</p><p className="mt-1 text-xs leading-5 text-slate-500">Connecter ce module aux tables Supabase, ajouter les formulaires de gestion, les validations, les permissions et les tests automatisés.</p></div>
      </Panel>
      <Panel><h3 className="text-sm font-bold">État du module</h3><div className="mt-4 rounded-xl bg-amber-50 p-4"><p className="text-xs font-semibold text-amber-800">Fondation UI disponible</p><p className="mt-1 text-[11px] leading-5 text-amber-700">Cette page constitue le point de départ visuel. Ne l'utilisez pas encore pour gérer des données réelles.</p></div><button className="mt-4 flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-600">Voir la feuille de route <ArrowRight size={14}/></button></Panel>
    </div>
  </div>;
}