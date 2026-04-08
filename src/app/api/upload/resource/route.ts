import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireUserId } from "@/lib/supabase/auth";
import { extractTextFromPdf } from "@/lib/parsers/pdf";
import { z } from "zod";

/**
 * POST /api/upload/resource
 *
 * Two modes:
 * 1. Small files (<10MB): Traditional upload via FormData (file + unitId + title)
 * 2. Large files: Client uploads directly to Supabase Storage, then calls this
 *    route with JSON { unitId, title, filePath, fileSize } to create the DB record.
 */

const registerSchema = z.object({
  unitId: z.uuid(),
  title: z.string().min(1),
  filePath: z.string().min(1),
  fileSize: z.number().positive(),
});

export async function POST(request: NextRequest) {
  const contentType = request.headers.get("content-type") || "";

  // Mode 2: JSON body — client already uploaded to storage, just register in DB
  if (contentType.includes("application/json")) {
    return handleRegister(request);
  }

  // Mode 1: FormData — small file upload through the server
  return handleDirectUpload(request);
}

/** Register a file that was already uploaded to Supabase Storage by the client */
async function handleRegister(request: NextRequest) {
  const body = await request.json();
  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: result.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { unitId, title, filePath, fileSize } = result.data;
  const userId = await requireUserId();
  const supabase = await createClient();

  const sizeMB = (fileSize / 1024 / 1024).toFixed(1);
  const bodyText = `[PDF — ${sizeMB}MB. Uploaded to storage. Text available on demand via "View PDF".]`;

  const { data, error } = await supabase
    .from("unit_resources")
    .insert({
      unit_id: unitId,
      title,
      resource_type: "textbook",
      file_path: filePath,
      body: bodyText,
      token_count: 0,
      metadata: {
        originalName: filePath.split("/").pop() || title,
        size: fileSize,
        type: "application/pdf",
        directUpload: true,
      },
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

/** Traditional server-side upload for smaller files */
async function handleDirectUpload(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const unitIdRaw = formData.get("unitId") as string | null;
  const titleRaw = formData.get("title") as string | null;

  if (!file) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json(
      { error: `File too large for server upload (${(file.size / 1024 / 1024).toFixed(1)}MB). Use direct upload for files over 10MB.` },
      { status: 400 }
    );
  }

  const unitId = unitIdRaw;
  const title = titleRaw;

  if (!unitId) {
    return NextResponse.json({ error: "unitId is required" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const userId = await requireUserId();
  const supabase = await createClient();

  // Upload to Supabase Storage
  const filePath = `${unitId}/${Date.now()}-${file.name}`;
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

  // Extract text for AI context
  let body = "";
  if (file.type === "application/pdf") {
    try {
      body = await extractTextFromPdf(buffer);
    } catch (err) {
      console.error("PDF text extraction failed for resource:", err);
      body = "[PDF text extraction failed — file stored for manual review]";
    }
  } else {
    body = buffer.toString("utf-8");
  }

  const tokenCount = Math.ceil(body.length / 4);

  const { data, error } = await supabase
    .from("unit_resources")
    .insert({
      unit_id: unitId,
      title: title || file.name,
      resource_type: "textbook",
      file_path: filePath,
      body,
      token_count: tokenCount,
      metadata: {
        originalName: file.name,
        size: file.size,
        type: file.type,
      },
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
