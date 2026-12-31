/** A person's photo, or their initial when they have none. */
export function UserAvatar({ name, url, className = "size-9 text-sm" }: { name: string; url: string | null; className?: string }) {
  return url
    ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" className={`shrink-0 rounded-full bg-secondary object-cover ${className}`}/>
    : <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary ${className}`}>{(name.trim() || "O").slice(0, 1).toUpperCase()}</span>;
}
