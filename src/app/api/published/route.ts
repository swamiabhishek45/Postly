import { NextResponse } from "next/server";
import { requireSupabase } from "@/lib/api/context";
import { handler } from "@/lib/api/server";
import { listPublished } from "@/lib/data/supabase-repo";

export const GET = handler(async () => {
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await listPublished(supabase, userId));
});
