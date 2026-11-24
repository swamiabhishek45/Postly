import { NextResponse } from "next/server";
import { requireSupabase } from "@/lib/api/context";
import { handler, parseBody } from "@/lib/api/server";
import { createDraft, listDrafts } from "@/lib/data/supabase-repo";
import { draftInputSchema } from "@/lib/validations/draft";

export const GET = handler(async () => {
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await listDrafts(supabase, userId));
});

export const POST = handler(async (request: Request) => {
  const { supabase, userId } = await requireSupabase();
  const input = await parseBody(request, draftInputSchema);
  return NextResponse.json(await createDraft(supabase, userId, input), { status: 201 });
});
