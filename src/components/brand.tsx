export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img src="/ifp-mark.svg" alt="Logo IFP" className="h-10 w-10 shrink-0" />
      {!compact && (
        <div className="min-w-0">
          <div className="text-[15px] font-extrabold tracking-[0.16em] text-white">IFP</div>
          <div className="text-[9px] font-medium uppercase tracking-[0.12em] text-slate-400">Institut de Formation Professionnelle</div>
        </div>
      )}
    </div>
  );
}