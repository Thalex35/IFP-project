import type { ReactNode } from "react";

export function PageHeading({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#159b95]">Gestion IFP</p><h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1><p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{description}</p></div>{action}</div>;
}
export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(16,36,59,.035)] dark:border-slate-800 dark:bg-[#101e2e] ${className}`}>{children}</section>;
}
export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: "bg-emerald-50 text-emerald-700", inactive: "bg-slate-100 text-slate-600", completed: "bg-sky-50 text-sky-700",
    present: "bg-emerald-50 text-emerald-700", absent: "bg-rose-50 text-rose-700", late: "bg-amber-50 text-amber-700",
    paid: "bg-emerald-50 text-emerald-700", partial: "bg-amber-50 text-amber-700", unpaid: "bg-rose-50 text-rose-700",
  };
  const labels: Record<string, string> = { active: "Actif", inactive: "Inactif", completed: "Terminé", present: "Présent", absent: "Absent", late: "En retard", paid: "Payé", partial: "Partiel", unpaid: "Impayé" };
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${styles[status] ?? "bg-slate-100 text-slate-600"}`}>{labels[status] ?? status}</span>;
}
export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="py-12 text-center"><p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p><p className="mt-1 text-xs text-slate-400">{description}</p></div>;
}