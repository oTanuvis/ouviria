import type { CSSProperties } from "react";
import type { Character, Environment } from "@/lib/narrative";
import { effectSchema } from "@/lib/narrative";
export function Atmosphere({environment,paused=false}:{environment:Environment|null;paused?:boolean}) {
  const effect=effectSchema.safeParse(environment?.effect).data;
  const color=environment && /^#[0-9a-f]{6}$/i.test(environment.color)?environment.color:"#6ea8ba";
  return <div aria-hidden="true" data-testid="atmosphere" data-effect={effect??"default"} className={`atmosphere atmosphere-${effect??"default"}${paused?" atmosphere-paused":""}`} style={{"--scene-color":color,"--scene-intensity":environment?.intensity??0.6} as CSSProperties}><div className="atmosphere-glow"/>{effect && Array.from({length:32},(_,i)=><i key={i} style={{"--x":`${(i*37)%100}%`,"--delay":`${-(i%11)*0.7}s`,"--speed":`${2+(i%7)*0.7}s`,"--drift":`${(i%5-2)*30}px`} as CSSProperties}/>)}</div>;
}
export function CharacterPortrait({character,large=false}:{character:Character;large?:boolean}) {
  return <div key={character.id} className={`character-entrance flex min-w-0 max-w-full items-center gap-5 ${large ? "flex-col text-center sm:flex-row sm:text-left" : ""}`} data-testid="active-character">{character.imageUrl&&<img src={character.imageUrl} alt={character.name} width={large?260:112} height={large?300:128} className={large?"h-52 w-40 shrink-0 rounded-2xl object-cover shadow-cover sm:h-80 sm:w-64":"h-28 w-24 shrink-0 rounded-xl object-cover shadow-cover"}/>}<div className="min-w-0 max-w-full"><p className="text-[10px] uppercase tracking-[.2em] text-primary">Nesta cena</p><p className={large?"mt-3 break-words font-serif text-3xl sm:text-5xl":"mt-2 font-serif text-2xl"}>{character.name}</p></div></div>;
}
