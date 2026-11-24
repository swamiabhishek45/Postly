import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSupabase } from "@/lib/api/context";
import { ApiError } from "@/lib/api/errors";
import { handler, parseBody } from "@/lib/api/server";
import { deleteDraft, getDraft, updateDraft } from "@/lib/data/supabase-repo";
import { draftInputSchema } from "@/lib/validations/draft";

async function draftId(ctx: RouteContext<"/api/drafts/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, "NOT_FOUND", "This draft doesn't exist.");
  return id;
}

export const GET = handler(async (_request: Request, ctx: RouteContext<"/api/drafts/[id]">) => {
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await getDraft(supabase, userId, await draftId(ctx)));
});

export const PATCH = handler(async (request: Request, ctx: RouteContext<"/api/drafts/[id]">) => {
  const { supabase, userId } = await requireSupabase();
  const id = await draftId(ctx);
  const input = await parseBody(request, draftInputSchema);
  return NextResponse.json(await updateDraft(supabase, userId, id, input));
});

export const DELETE = handler(async (_request: Request, ctx: RouteContext<"/api/drafts/[id]">) => {
  const { supabase, userId } = await requireSupabase();
  await deleteDraft(supabase, userId, await draftId(ctx));
  return new NextResponse(null, { status: 204 });
});
