import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSupabase } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { handler } from "@/lib/api/server";
import { deletePublished } from "@/lib/data/supabase-repo";

/** Removes a publish record (and its published draft) from Postly. The post stays on LinkedIn. */
export const DELETE = handler(async (_request: Request, ctx: RouteContext<"/api/published/[id]">) => {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "NOT_FOUND", "This post doesn't exist.");
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await deletePublished(supabase, userId, id));
});
