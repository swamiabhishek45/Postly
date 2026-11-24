import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSupabase } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { handler } from "@/lib/api/server";
import { duplicateDraft } from "@/lib/data/supabase-repo";

export const POST = handler(async (_request: Request, ctx: RouteContext<"/api/drafts/[id]/duplicate">) => {
  const { supabase, userId } = await requireSupabase();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist.");
  return NextResponse.json(await duplicateDraft(supabase, userId, id), { status: 201 });
});
