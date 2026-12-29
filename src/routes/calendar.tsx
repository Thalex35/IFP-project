import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarDays, Clock3 } from "lucide-react";
import { EmptyState, PageHeading, Panel } from "@/components/ui";
import { getGroups, getPrograms, getUpcomingSessions } from "@/lib/data";
import type { Program, TrainingGroup, TrainingSession } from "@/lib/types";

export const Route = createFileRoute("/calendar")({ component: CalendarPage });

function CalendarPage() {
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getUpcomingSessions(100), getGroups(), getPrograms()])
      .then(([nextSessions, nextGroups, nextPrograms]) => {
        if (!active) return;
        setSessions(nextSessions);
        setGroups(nextGroups);
        setPrograms(nextPrograms);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load schedule records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const activePrograms = programs.filter((program) => program.is_active);

  return <div className="min-w-0">
    <PageHeading title="Calendrier" description="Consultez les séances et périodes enregistrées."/>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load schedule records: {error}</p>}
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel className="min-w-0">
        <div className="mb-5 flex items-center gap-2"><CalendarDays size={17} className="text-[#148c86]"/><h2 className="text-sm font-bold">Upcoming sessions</h2></div>
        {loading ? <EmptyState title="Chargement des séances" description="Recherche des séances à venir."/>
          : error ? <EmptyState title="Données indisponibles" description="Consultez le message d'erreur ci-dessus."/>
          : sessions.length === 0 ? <EmptyState title="Aucune séance planifiée" description="Les séances enregistrées apparaîtront ici."/>
          : <div className="space-y-3">{sessions.map((session) => <div key={session.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white dark:bg-slate-700"><Clock3 size={17} className="text-slate-400"/></span><div className="min-w-0"><p className="text-xs font-semibold text-slate-900 dark:text-white">{groupNames.get(session.group_id) ?? "Group unavailable"}</p><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{formatDate(session.session_date)}{session.starts_at ? ` · ${session.starts_at.slice(0, 5)}` : ""}{session.ends_at ? `–${session.ends_at.slice(0, 5)}` : ""}</p>{session.notes && <p className="mt-1 text-[11px] text-slate-400">{session.notes}</p>}</div></div>)}</div>}
      </Panel>
      <Panel className="min-w-0">
        <div className="mb-5"><h2 className="text-sm font-bold">Program periods</h2><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Active dates from program records</p></div>
        {loading ? <EmptyState title="Chargement des périodes" description="Récupération des programmes actifs."/>
          : error ? <EmptyState title="Données indisponibles" description="Consultez le message d'erreur ci-dessus."/>
          : activePrograms.length === 0 ? <EmptyState title="Aucune période enregistrée" description="Les programmes actifs avec leurs dates apparaîtront ici."/>
          : <div className="space-y-3">{activePrograms.map((program) => <div key={program.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-xs font-semibold text-slate-900 dark:text-white">{program.name}</p><p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{program.start_date ? formatDate(program.start_date) : "Start date not set"} – {program.end_date ? formatDate(program.end_date) : "End date not set"}</p></div>)}</div>}
      </Panel>
    </div>
  </div>;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}
