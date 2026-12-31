import { describe,it,expect } from "vitest";
import { databaseId } from "@/lib/identifiers";
import { activeNarrative,validateInterval,parseTime,EMPTY_NARRATIVE,type NarrativeData } from "@/lib/narrative";
import { adminActionSchema } from "@/lib/admin-schema";
const bookId="20000000-0000-0000-0000-000000000001";
const chapterId="30000000-0000-0000-0000-000000000001";
const character={id:"character",book_id:bookId,name:"Personagem cadastrado",image_path:null,imageUrl:null,created_at:""};
const environment={id:"rain",book_id:bookId,name:"Clima cadastrado",effect:"rain",color:"#6ea8ba",intensity:0.6,created_at:""};
const event=(id:string,start:number,end:number,kind:string)=>({id,chapter_id:chapterId,start_seconds:start,end_seconds:end,kind,character_id:kind==="character"?character.id:null,environment_id:kind==="environment"?environment.id:null,created_at:""});
const data:NarrativeData={characters:[character],environments:[environment],events:[event("rain",5,10,"environment"),event("voice",7,9,"character")]};
describe("Narrative synchronization",()=>{
 it("uses default visuals when nothing is configured",()=>expect(activeNarrative(EMPTY_NARRATIVE,10)).toEqual({character:null,environment:null}));
 it("starts rain at the exact start",()=>expect(activeNarrative(data,5).environment?.effect).toBe("rain"));
 it("ends rain at the exact end",()=>expect(activeNarrative(data,10).environment).toBeNull());
 it("shows character and rain at the same time",()=>{expect(activeNarrative(data,8).character?.name).toBe(character.name);expect(activeNarrative(data,8).environment?.id).toBe(environment.id);});
 it("removes character when seeking back before the speech",()=>{activeNarrative(data,8);expect(activeNarrative(data,6).character).toBeNull();});
 it("removes all effects when seeking past events",()=>expect(activeNarrative(data,12)).toEqual({character:null,environment:null}));
 it("uses latest start for overlapping effects",()=>{const other={...environment,id:"snow",effect:"snow"};expect(activeNarrative({...data,environments:[environment,other],events:[...data.events,{...event("snow",8,11,"environment"),environment_id:"snow"}]},8).environment?.effect).toBe("snow");});
 it("rejects reversed and out-of-chapter intervals",()=>{expect(()=>validateInterval(5,4,10)).toThrow();expect(()=>validateInterval(-1,5,10)).toThrow();expect(()=>validateInterval(5,11,10)).toThrow();expect(()=>validateInterval(0,10,10)).not.toThrow();});
 it("accepts minute and hour input",()=>{expect(parseTime("1:30.5")).toBe(90.5);expect(parseTime("1:00:00")).toBe(3600);expect(parseTime("not time")).toBeNaN();});
 it("accepts the existing PostgreSQL book and chapter identifiers",()=>{expect(databaseId.safeParse(bookId).success).toBe(true);expect(databaseId.safeParse(chapterId).success).toBe(true);expect(adminActionSchema.safeParse({action:"bookStatus",id:bookId,status:"draft"}).success).toBe(true);});
 it("rejects malformed identifiers",()=>expect(databaseId.safeParse("../../file").success).toBe(false));
});

import { characterImagePath } from "@/lib/narrative";
describe("character image signing", () => {
  const book = "20000000-0000-0000-0000-000000000001";
  it("accepts an image stored in the character's own book folder", () => {
    expect(characterImagePath(`${book}/hero.jpg`, book)).toBe(`${book}/hero.jpg`);
  });
  it("refuses images from another book or nested or traversing paths", () => {
    for (const p of ["20000000-0000-0000-0000-000000000002/hero.jpg", `${book}/../x.jpg`, `${book}/a/b.jpg`, "hero.jpg"]) expect(characterImagePath(p, book)).toBeNull();
    expect(characterImagePath(null, book)).toBeNull();
  });
});
import { resumePosition } from "@/lib/listening";
import { publicMediaReference } from "@/lib/media-access";
import { sponsorLinkSchema, assertSponsorImage } from "@/lib/sponsors";
describe("resuming a chapter", () => {
  it("returns to where the listener stopped in that chapter", () => expect(resumePosition({ position: 201, completed: false }, 600)).toBe(201));
  it("starts from the beginning when the chapter was never opened", () => expect(resumePosition(null, 600)).toBe(0));
  it("starts a finished chapter from the beginning", () => { expect(resumePosition({ position: 600, completed: true }, 600)).toBe(0); expect(resumePosition({ position: 599, completed: false }, 600)).toBe(0); });
});
describe("sponsor banners", () => {
  it("only accepts secure outside links", () => { expect(sponsorLinkSchema.safeParse("https://novels.example.com/promo").success).toBe(true); for (const v of ["http://novels.example.com", "javascript:alert(1)", "novels.example.com", ""]) expect(sponsorLinkSchema.safeParse(v).success).toBe(false); });
  it("serves banner images through the public media address", () => expect(publicMediaReference("sponsors/abc/banner.png")?.bucket).toBe("sponsors"));
  it("ties a banner image to its own banner folder", () => { expect(() => assertSponsorImage("b1/banner.png", "b1")).not.toThrow(); expect(() => assertSponsorImage("b2/banner.png", "b1")).toThrow(); expect(() => assertSponsorImage("b1/../x.png", "b1")).toThrow(); });
});

import { listenIntent } from "@/lib/listening";
import { publicBookColumns } from "@/lib/media-access";
import { assertMediaPath } from "@/lib/admin-schema";
describe("main button on the book page", () => {
  it("starts the book for someone who never listened", () => { expect(listenIntent(null, "c1")).toBe("start"); expect(listenIntent({ chapterId: "c1", position: 2, completed: false }, "c1")).toBe("start"); });
  it("continues when the listener has real progress", () => { expect(listenIntent({ chapterId: "c1", position: 190, completed: false }, "c1")).toBe("continue"); expect(listenIntent({ chapterId: "c2", position: 0, completed: false }, "c1")).toBe("continue"); });
  it("offers to listen again after the book is finished", () => expect(listenIntent({ chapterId: "c9", position: 600, completed: true }, "c1")).toBe("again"));
});
describe("book page banner", () => {
  const book = "20000000-0000-0000-0000-000000000001";
  it("is published only as a cover or banner of a book, never as a sample", () => { expect(publicBookColumns("covers")).toEqual(["cover_url", "banner_url"]); expect(publicBookColumns("samples")).toEqual(["sample_url"]); });
  it("belongs only to its own book", () => { expect(() => assertMediaPath(`/api/public/media/covers/${book}/banner.jpg`, "covers", book)).not.toThrow(); expect(() => assertMediaPath("/api/public/media/covers/20000000-0000-0000-0000-000000000002/banner.jpg", "covers", book)).toThrow(); expect(() => assertMediaPath(null, "covers", book)).not.toThrow(); });
});
