import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarDays, Clock3 } from "lucide-react";
import { EmptyState, PageHeading, Panel } from "@/components/ui";
import { getProgramModules, getPrograms } from "@/lib/data";
import type { Program, ProgramModule } from "@/lib/types";

export const Route = createFileRoute("/programs")({ component: ProgramsPage });

function ProgramsPage() {
  const [programs, setPrograms] = useState<Program[]>([]);
  const [modules, setModules] = useState<ProgramModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getPrograms(), getProgramModules()])
      .then(([nextPrograms, nextModules]) => {
        if (!active) return;
        setPrograms(nextPrograms);
        setModules(nextModules);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load program records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const modulesByProgram = useMemo(() => {
    const result = new Map<string, ProgramModule[]>();
    for (const module of modules) {
      const current = result.get(module.program_id) ?? [];
      current.push(module);
      result.set(module.program_id, current);
    }
    return result;
  }, [modules]);

  return <div className="min-w-0">
    <PageHeading title="Formations" description="Consultez les programmes, modules et périodes enregistrés."/>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load program records: {error}</p>}
    {loading ? <Panel><EmptyState title="Chargement des formations" description="Récupération des programmes et modules."/></Panel>
      : error ? null
      : programs.length === 0 ? <Panel><EmptyState title="Aucune formation enregistrée" description="Les programmes créés apparaîtront ici."/></Panel>
      : <div className="grid gap-4 lg:grid-cols-2">{programs.map((program) => {
        const programModules = modulesByProgram.get(program.id) ?? [];
        return <Panel key={program.id} className="min-w-0">
          <div className="flex items-start justify-between gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#e4f7f5] text-[#148c86]"><BookOpen size={19}/></span>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${program.is_active ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{program.is_active ? "Active" : "Inactive"}</span>
          </div>
          <h2 className="mt-4 text-sm font-bold text-slate-900 dark:text-white">{program.name}</h2>
          {program.description && <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{program.description}</p>}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-y border-slate-100 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span className="flex items-center gap-2"><Clock3 size={14}/>{program.duration_months} months</span>
            <span className="flex items-center gap-2"><CalendarDays size={14}/>{formatPeriod(program)}</span>
          </div>
          <div className="mt-4">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Modules · {programModules.length}</p>
            {programModules.length ? <ol className="mt-2 space-y-2">{programModules.map((module) => <li key={module.id} className="flex gap-2 text-xs text-slate-700 dark:text-slate-200"><span className="text-slate-400">{module.position}.</span><span>{module.title}</span></li>)}</ol> : <p className="mt-2 text-xs text-slate-400">No modules recorded.</p>}
          </div>
          {(program.registration_fee !== null || program.training_fee !== null) && <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800"><span>Registration fee: {formatAmount(program.registration_fee)}</span><span>Training fee: {formatAmount(program.training_fee)}</span></div>}
        </Panel>;
      })}</div>}
  </div>;
}

function formatPeriod(program: Program): string {
  if (!program.start_date && !program.end_date) return "Dates not set";
  return `${program.start_date ? formatDate(program.start_date) : "—"} – ${program.end_date ? formatDate(program.end_date) : "—"}`;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}

function formatAmount(value: number | null): string {
  return value === null ? "Not set" : new Intl.NumberFormat("fr-HT", { style: "currency", currency: "HTG", maximumFractionDigits: 0 }).format(value);
}
