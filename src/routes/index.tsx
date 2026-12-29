import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Users, UserCheck, Wallet, GraduationCap, ArrowUpRight, CalendarDays,
  ChevronRight, TrendingUp, AlertCircle, ReceiptText, Clock3,
} from "lucide-react";
import { PageHeading, Panel, StatusPill, EmptyState } from "@/components/ui";
import { formatHTG } from "@/lib/format";
import {
  getGroups,
  getPayments,
  getPrograms,
  getStudents,
  getUpcomingSessions,
} from "@/lib/data";
import { summarizeStudentFinancials } from "@/lib/student-details";
import type { Payment, Program, Student, TrainingGroup, TrainingSession } from "@/lib/types";

export const Route = createFileRoute("/")({ component: DashboardPage });

function DashboardPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getStudents(), getGroups(), getPayments(), getPrograms(), getUpcomingSessions()])
      .then(([nextStudents, nextGroups, nextPayments, nextPrograms, nextSessions]) => {
        if (!active) return;
        setStudents(nextStudents);
        setGroups(nextGroups);
        setPayments(nextPayments);
        setPrograms(nextPrograms);
        setSessions(nextSessions);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Impossible de charger les données du tableau de bord.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const activeStudents = students.filter((student) => student.status === "active").length;
  const totalReceived = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const outstanding = students.reduce((sum, student) =>
    sum + (summarizeStudentFinancials(student, payments)?.balance ?? 0), 0);
  const activeGroups = groups.filter((group) => group.is_active).length;
  const groupCounts = useMemo(() => groups.map((group) => ({
    ...group,
    enrolled: students.filter((student) => student.group_id === group.id && student.status === "active").length,
  })), [groups, students]);
  const recentStudents = [...students].sort((a, b) => b.enrolled_at.localeCompare(a.enrolled_at)).slice(0, 5);
  const recentPayments = [...payments].sort((a, b) => b.paid_at.localeCompare(a.paid_at)).slice(0, 4);
  const paymentNames = new Map(students.map((student) => [student.id, `${student.first_name} ${student.last_name}`]));
  const activePrograms = programs.filter((program) => program.is_active);
  const today = localDateValue();
  const nextProgram = activePrograms
    .filter((program) => program.start_date && program.start_date >= today)
    .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""))[0];

  const metrics = [
    { label: "Étudiants inscrits", value: String(students.length), note: "Dossiers dans la base", icon: Users, tone: "teal" },
    { label: "Étudiants actifs", value: String(activeStudents), note: `${students.length ? Math.round(activeStudents / students.length * 100) : 0} % des inscrits`, icon: UserCheck, tone: "blue" },
    { label: "Groupes actifs", value: String(activeGroups), note: `${groups.length} groupes au total`, icon: GraduationCap, tone: "violet" },
    { label: "Paiements reçus", value: formatHTG(totalReceived), note: "Transactions enregistrées", icon: Wallet, tone: "amber" },
    { label: "Soldes restants", value: formatHTG(outstanding), note: "Frais enregistrés moins paiements", icon: AlertCircle, tone: "rose" },
    { label: "Transactions", value: String(payments.length), note: "Paiements enregistrés", icon: ReceiptText, tone: "cyan" },
  ];

  return <div>
    <PageHeading title="Tableau de bord" description="Vue d'ensemble de l'activité de votre institution." action={<Link to="/students" className="inline-flex items-center gap-2 rounded-xl bg-[#10243b] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#193958]"><ArrowUpRight size={15}/> Nouvelle inscription</Link>}/>
    {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">Erreur de chargement : {error}</div>}
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#10243b] to-[#1b5265] p-6 text-white md:p-8">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-[#8be0d7]">Espace administratif</p><h2 className="mt-2 text-2xl font-bold">Bienvenue à l'IFP</h2><p className="mt-2 max-w-xl text-xs leading-6 text-slate-300">Les indicateurs et activités affichés proviennent des dossiers et transactions enregistrés.</p></div>
        <div className="rounded-xl border border-white/15 bg-white/10 p-4 md:min-w-[220px]">
          <p className="text-[10px] text-slate-300">Prochaine formation active</p>
          <p className="mt-1 text-base font-bold">{loading || error ? "—" : nextProgram?.name ?? "Aucune date planifiée"}</p>
          <p className="mt-1 text-[10px] text-[#8be0d7]">{nextProgram?.start_date && !error ? formatDate(nextProgram.start_date) : ""}</p>
        </div>
      </div>
    </div>
    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      {metrics.map((metric) => { const Icon = metric.icon; return <Panel key={metric.label} className="min-w-0 p-4 sm:p-5"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-xs text-slate-500 dark:text-slate-400">{metric.label}</p><p className="mt-2 break-words text-xl font-bold tracking-tight text-slate-900 dark:text-white">{loading || error ? "—" : metric.value}</p></div><div className={`shrink-0 rounded-xl p-2.5 ${metric.tone === "blue" ? "bg-blue-50 text-blue-600" : metric.tone === "violet" ? "bg-violet-50 text-violet-600" : metric.tone === "amber" ? "bg-amber-50 text-amber-600" : metric.tone === "rose" ? "bg-rose-50 text-rose-600" : metric.tone === "cyan" ? "bg-cyan-50 text-cyan-600" : "bg-[#e4f7f5] text-[#148c86]"}`}><Icon size={18}/></div></div><p className="mt-3 text-[10px] text-slate-400">{metric.note}</p></Panel>; })}
    </div>
    <div className="grid gap-5 xl:grid-cols-[1.35fr_.85fr]">
      <Panel className="min-w-0"><div className="mb-5 flex items-center justify-between"><div><h3 className="text-sm font-bold">Inscriptions récentes</h3><p className="mt-1 text-[11px] text-slate-400">Derniers étudiants ajoutés</p></div><Link to="/students" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#148c86]">Voir tout <ArrowUpRight size={13}/></Link></div>{loading ? <EmptyState title="Chargement des inscriptions" description="Récupération des dossiers étudiants."/> : error ? <EmptyState title="Données indisponibles" description="Consultez le message d'erreur ci-dessus."/> : recentStudents.length === 0 ? <EmptyState title="Aucune inscription" description="Les nouvelles inscriptions apparaîtront ici."/> : <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800"><th className="pb-3 font-semibold">Étudiant</th><th className="pb-3 font-semibold">Code</th><th className="pb-3 font-semibold">Groupe</th><th className="pb-3 font-semibold">Statut</th></tr></thead><tbody>{recentStudents.map((student) => <tr key={student.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800"><td className="py-3"><p className="text-xs font-semibold">{student.first_name} {student.last_name}</p><p className="text-[10px] text-slate-400">{student.email ?? student.phone ?? "—"}</p></td><td className="py-3 text-[11px] text-slate-500">{student.student_code}</td><td className="py-3 text-[11px] text-slate-500">{groups.find((group) => group.id === student.group_id)?.name ?? "Non assigné"}</td><td className="py-3"><StatusPill status={student.status}/></td></tr>)}</tbody></table></div>}</Panel>
      <Panel className="min-w-0"><div className="mb-5"><h3 className="text-sm font-bold">Capacité des groupes</h3><p className="mt-1 text-[11px] text-slate-400">Étudiants actifs par groupe</p></div>{loading ? <EmptyState title="Chargement des groupes" description="Récupération des effectifs."/> : groupCounts.length === 0 ? <EmptyState title="Aucun groupe" description="Les groupes créés apparaîtront ici."/> : <div className="space-y-5">{groupCounts.map((group) => { const percentage = group.capacity > 0 ? Math.min(100, group.enrolled / group.capacity * 100) : 0; return <div key={group.id}><div className="mb-2 flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-xs font-semibold">{group.name}</p><p className="mt-0.5 text-[10px] text-slate-400">{group.training_day === "saturday" ? "Samedi" : "Dimanche"}</p></div><span className="shrink-0 text-xs font-semibold">{group.enrolled} / {group.capacity}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-[#1dafa9] transition-all" style={{ width: `${percentage}%` }}/></div></div>; })}</div>}<Link to="/groups" className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] font-semibold text-[#148c86] dark:border-slate-800">Gérer les groupes <ChevronRight size={14}/></Link></Panel>
    </div>
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <Panel className="min-w-0"><div className="mb-4 flex items-center gap-2"><CalendarDays size={17} className="text-[#148c86]"/><h3 className="text-sm font-bold">Prochaines séances</h3></div>{loading ? <EmptyState title="Chargement des séances" description="Recherche des séances à venir."/> : sessions.length === 0 ? <EmptyState title="Aucune séance planifiée" description="Les séances enregistrées apparaîtront ici."/> : <div className="space-y-3">{sessions.map((session) => <div key={session.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white dark:bg-slate-700"><Clock3 size={17} className="text-slate-400"/></div><div className="min-w-0"><p className="text-xs font-semibold">{groups.find((group) => group.id === session.group_id)?.name ?? "Groupe indisponible"}</p><p className="mt-1 text-[10px] text-slate-400">{formatDate(session.session_date)}{session.starts_at ? ` · ${session.starts_at.slice(0, 5)}` : ""}{session.ends_at ? `–${session.ends_at.slice(0, 5)}` : ""}</p></div></div>)}</div>}</Panel>
      <Panel className="min-w-0"><div className="mb-4 flex items-center justify-between"><div><div className="flex items-center gap-2"><TrendingUp size={17} className="text-[#148c86]"/><h3 className="text-sm font-bold">Aperçu financier</h3></div><p className="mt-1 text-[11px] text-slate-400">Dossiers avec frais enregistrés</p></div><Link to="/payments" className="text-[11px] font-semibold text-[#148c86]">Voir les paiements</Link></div><div className="grid grid-cols-2 gap-3"><div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/30"><p className="text-[10px] text-emerald-700 dark:text-emerald-300">Reçu</p><p className="mt-1 text-lg font-bold text-emerald-800 dark:text-emerald-200">{loading ? "—" : formatHTG(totalReceived)}</p></div><div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30"><p className="text-[10px] text-amber-700 dark:text-amber-300">Reste estimé</p><p className="mt-1 text-lg font-bold text-amber-800 dark:text-amber-200">{loading ? "—" : formatHTG(outstanding)}</p></div></div><p className="mt-3 text-[10px] leading-5 text-slate-400">Le reste additionne les soldes des étudiants dont le barème de frais est enregistré. Il ne s'agit pas d'un solde comptable rapproché.</p></Panel>
    </div>
    <Panel className="mt-5 min-w-0"><div className="mb-4 flex items-center justify-between"><div><h3 className="text-sm font-bold">Paiements récents</h3><p className="mt-1 text-[11px] text-slate-400">Dernières transactions enregistrées</p></div><Link to="/payments" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#148c86]">Tout voir <ArrowUpRight size={13}/></Link></div>{loading ? <EmptyState title="Chargement des paiements" description="Récupération des transactions."/> : recentPayments.length === 0 ? <EmptyState title="Aucun paiement" description="Les paiements enregistrés apparaîtront ici."/> : <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400 dark:border-slate-800"><th className="pb-3 font-semibold">Étudiant</th><th className="pb-3 font-semibold">Type</th><th className="pb-3 font-semibold">Date</th><th className="pb-3 text-right font-semibold">Montant</th></tr></thead><tbody>{recentPayments.map((payment) => <tr key={payment.id} className="border-b border-slate-50 last:border-0 dark:border-slate-800"><td className="py-3 text-xs font-semibold">{paymentNames.get(payment.student_id) ?? "Étudiant inconnu"}</td><td className="py-3 text-xs text-slate-500">{payment.payment_type === "registration" ? "Inscription" : "Formation"}</td><td className="py-3 text-xs text-slate-500">{formatDate(payment.paid_at)}</td><td className="py-3 text-right text-xs font-semibold">{formatHTG(payment.amount)}</td></tr>)}</tbody></table></div>}</Panel>
  </div>;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("fr-HT", { day: "2-digit", month: "short", year: "numeric" }).format(date)
    : value;
}

function localDateValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
