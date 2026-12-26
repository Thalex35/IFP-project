import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LockKeyhole, Mail, ArrowRight, GraduationCap } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Brand } from "@/components/brand";
import { isSupabaseConfigured } from "@/lib/supabase";

export function LoginPage() {
  const { signIn, demoMode } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(demoMode ? "demo@ifp.ht" : "");
  const [password, setPassword] = useState(demoMode ? "ifp-demo-2027" : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      await signIn(email, password);
      await navigate({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-screen bg-[#f4f7fa] lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#10243b] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-28 -top-24 h-96 w-96 rounded-full border border-white/10"/><div className="absolute -bottom-36 -left-24 h-[460px] w-[460px] rounded-full border border-white/10"/>
        <Brand/>
        <div className="relative max-w-lg"><p className="mb-4 text-xs font-bold uppercase tracking-[.22em] text-[#72d6ce]">Apprendre · Se former · Réussir</p><h1 className="text-5xl font-bold leading-[1.12]">Construire les compétences de demain.</h1><p className="mt-6 max-w-md text-sm leading-7 text-slate-300">Un espace de gestion conçu pour accompagner la formation, suivre les étudiants et structurer les opérations de l'IFP.</p></div>
        <p className="text-xs text-slate-500">© 2027 Institut de Formation Professionnelle</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden"><Brand/></div>
          <div className="mb-8"><div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#d9f4f1] text-[#147d78]"><GraduationCap size={24}/></div><h2 className="text-2xl font-bold text-slate-900">Bienvenue</h2><p className="mt-2 text-sm text-slate-500">Connectez-vous à votre espace administratif IFP.</p></div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Adresse e-mail</span><span className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 focus-within:border-[#1dafa9]"><Mail size={17} className="text-slate-400"/><input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nom@institut.ht" className="h-12 w-full bg-transparent text-sm outline-none"/></span></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Mot de passe</span><span className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 focus-within:border-[#1dafa9]"><LockKeyhole size={17} className="text-slate-400"/><input required type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Votre mot de passe" className="h-12 w-full bg-transparent text-sm outline-none"/></span></label>
            {error && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#10243b] text-sm font-semibold text-white transition hover:bg-[#193958] disabled:opacity-60">{busy ? "Connexion…" : "Se connecter"} <ArrowRight size={16}/></button>
          </form>
          {!isSupabaseConfigured && !demoMode && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Supabase n'est pas configuré. Copiez <code>.env.example</code> vers <code>.env.local</code>, puis ajoutez l'URL et la clé publique de votre projet IFP.</div>}
          {demoMode && <p className="mt-5 rounded-xl bg-teal-50 p-3 text-xs leading-5 text-teal-800">Démo locale : demo@ifp.ht / ifp-demo-2027. Ces identifiants ne sont pas un vrai compte.</p>}
          <p className="mt-8 text-center text-[11px] text-slate-400">Accès réservé au personnel autorisé de l'IFP.</p>
        </div>
      </section>
    </div>
  );
}