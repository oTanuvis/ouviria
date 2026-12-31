import type { CSSProperties } from "react";
import type { Character, Environment } from "@/lib/narrative";
import { effectSchema } from "@/lib/narrative";
export function Atmosphere({environment,paused=false}:{environment:Environment|null;paused?:boolean}) {
  const effect=effectSchema.safeParse(environment?.effect).data;
  const color=environment && /^#[0-9a-f]{6}$/i.test(environment.color)?environment.color:"#6ea8ba";
  return <div aria-hidden="true" data-testid="atmosphere" data-effect={effect??"default"} className={`atmosphere atmosphere-${effect??"default"}${paused?" atmosphere-paused":""}`} style={{"--scene-color":color,"--scene-intensity":environment?.intensity??0.6} as CSSProperties}><div className="atmosphere-glow"/>{effect && Array.from({length:32},(_,i)=><i key={i} style={{"--x":`${(i*37)%100}%`,"--delay":`${-(i%11)*0.7}s`,"--speed":`${2+(i%7)*0.7}s`,"--drift":`${(i%5-2)*30}px`} as CSSProperties}/>)}</div>;
}
/** Large portrait for the open player: the speaking character takes the stage. */
export function CharacterPortrait({character}:{character:Character}) {
  return <div key={character.id} data-testid="active-character" className="character-entrance flex min-w-0 max-w-full flex-col items-center text-center">{character.imageUrl?<img src={character.imageUrl} alt={character.name} width={320} height={320} className="size-[min(28dvh,19rem)] sm:size-[min(36dvh,19rem)] rounded-3xl object-cover shadow-cover ring-1 ring-primary/40"/>:<span className="flex size-40 items-center justify-center rounded-3xl bg-primary/10 font-display text-6xl text-primary">{character.name.slice(0,1).toUpperCase()}</span>}<p className="mt-5 text-[10px] font-bold uppercase tracking-[.22em] text-primary">Nesta cena</p><p className="mt-1 max-w-full break-words font-display text-3xl sm:text-4xl">{character.name}</p></div>;
}
/** Small portrait for the closed player bar. */
export function CharacterThumb({character}:{character:Character}) {
  return <span key={character.id} data-testid="active-character" className="character-entrance block size-12 shrink-0 overflow-hidden rounded-xl ring-2 ring-primary/60 sm:size-14">{character.imageUrl?<img src={character.imageUrl} alt={character.name} width={56} height={56} className="size-full object-cover"/>:<span className="flex size-full items-center justify-center bg-primary/15 font-display text-xl text-primary">{character.name.slice(0,1).toUpperCase()}</span>}</span>;
}
