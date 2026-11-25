import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { requireSupabase } from "@/lib/api/context";
import { handler, parseBody } from "@/lib/api/server";
import { getSettings, saveSettings } from "@/lib/data/supabase-repo";
import { userSettingsSchema } from "@/lib/validations/draft";

export const GET = handler(async () => {
  const { supabase, userId } = await requireSupabase();
  return NextResponse.json(await getSettings(supabase, userId));
});

export const PUT = handler(async (request: Request) => {
  const { supabase, userId } = await requireSupabase();
  const settings = await parseBody(request, userSettingsSchema);
  const user = await currentUser();
  return NextResponse.json(
    await saveSettings(supabase, { id: userId, email: user?.primaryEmailAddress?.emailAddress ?? null }, settings),
  );
});
