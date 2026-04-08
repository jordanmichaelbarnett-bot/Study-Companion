import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { countTokens } from "@/lib/ai/token-manager";
import { uploadTextSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = uploadTextSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { moduleId, content, title } = result.data;

  const tokenCount = await countTokens(content);
  const userId = await requireUserId();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content")
    .insert({
      module_id: moduleId,
      title: title || "Pasted text",
      body: content,
      source_type: "uploaded_text",
      token_count: tokenCount,
      metadata: {},
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
