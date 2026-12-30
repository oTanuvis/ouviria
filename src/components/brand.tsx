export function Brand({ small = false }: { small?: boolean }) {
  return <span className="inline-flex items-center gap-2.5"><svg aria-hidden="true" viewBox="0 0 40 40" className={small ? "size-7 text-primary" : "size-9 text-primary"} fill="none"><circle cx="20" cy="20" r="17" stroke="currentColor" strokeWidth="2.5"/><g stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M13 16v8M20 11v18M27 16v8"/></g></svg><span className="font-display text-3xl font-medium tracking-tight">ouviria<span className="text-primary">.</span></span></span>;
}
