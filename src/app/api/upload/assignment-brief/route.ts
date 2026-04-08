import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { extractTextFromPdf } from "@/lib/parsers/pdf";
import { uploadAssignmentBriefSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json(
      { error: "file is required" },
      { status: 400 }
    );
  }

  const result = uploadAssignmentBriefSchema.safeParse({
    unitId: formData.get("unitId") as string | null,
    title: formData.get("title") as string | null,
    dueDate: formData.get("dueDate") as string | null,
    weighting: formData.get("weighting") as string | null,
  });

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { unitId, title, dueDate, weighting } = result.data;
  const userId = await requireUserId();

  const buffer = Buffer.from(await file.arrayBuffer());
  const supabase = await createClient();

  // Upload PDF to Supabase Storage
  const filePath = `assignments/${unitId}/${Date.now()}-${file.name}`;
  const { error: storageError } = await supabase.storage
    .from("resources")
    .upload(filePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (storageError) {
    return NextResponse.json(
      { error: `Storage upload failed: ${storageError.message}` },
      { status: 500 }
    );
  }

  // Extract text from PDF for the brief
  let brief = "";
  try {
    brief = await extractTextFromPdf(buffer);
  } catch (err) {
    console.error("PDF text extraction failed:", err);
    // Store a placeholder — the file is still in storage for re-extraction
    brief = "[PDF text extraction failed — file stored for manual review]";
  }

  // Create assignment with extracted brief and file path
  const { data, error } = await supabase
    .from("assignments")
    .insert({
      unit_id: unitId,
      title: title.trim(),
      brief,
      file_path: filePath,
      due_date: dueDate ?? null,
      weighting: weighting ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
