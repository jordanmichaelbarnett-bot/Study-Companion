import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { extractTextFromPdf } from "@/lib/parsers/pdf";
import { countTokens } from "@/lib/ai/token-manager";
import { uploadFileModuleIdSchema } from "@/lib/validators";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const moduleIdRaw = formData.get("moduleId") as string | null;

  if (!file) {
    return NextResponse.json(
      { error: "file is required" },
      { status: 400 }
    );
  }

  const result = uploadFileModuleIdSchema.safeParse({ moduleId: moduleIdRaw });

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid moduleId" },
      { status: 400 }
    );
  }

  const moduleId = result.data.moduleId;

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB.` },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let text: string;
  let sourceType: string;

  if (file.type === "application/pdf") {
    text = await extractTextFromPdf(buffer);
    sourceType = "uploaded_pdf";
  } else {
    text = buffer.toString("utf-8");
    sourceType = "uploaded_text";
  }

  const tokenCount = await countTokens(text);
  const userId = await requireUserId();

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("content")
    .insert({
      module_id: moduleId,
      title: file.name,
      body: text,
      source_type: sourceType,
      token_count: tokenCount,
      metadata: { originalName: file.name, size: file.size, type: file.type },
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
