import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchChapterComments, fetchPublicProfile } from "./profiles.server";

export const getPublicProfile = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ username: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => fetchPublicProfile(data.username));

export const getChapterComments = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ chapterId: z.string().max(100), before: z.string().max(40).optional() }).parse(d))
  .handler(async ({ data }) => fetchChapterComments(data.chapterId, data.before));
