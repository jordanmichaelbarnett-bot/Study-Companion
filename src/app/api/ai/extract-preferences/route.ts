import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { extractPreferences } from "@/lib/ai/extract-preferences";
import { recordUsage } from "@/lib/ai/token-usage-tracker";
import { z } from "zod";

const schema = z.object({
  unitId: z.uuid(),
});

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = schema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { unitId } = result.data;
  await requireUserId();

  try {
    const preferences = await extractPreferences(unitId);

    // Save to unit record
    const supabase = await createClient();
    await supabase
      .from("units")
      .update({ professor_preferences: preferences })
      .eq("id", unitId);

    recordUsage(2000);

    return NextResponse.json({ preferences, count: preferences.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Extraction failed" },
      { status: 500 }
    );
  }
}
