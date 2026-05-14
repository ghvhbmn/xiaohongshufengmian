import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { readUploadRecords } from "@/lib/upload-records";

export async function GET() {
  const records = await readUploadRecords();
  return NextResponse.json({ success: true, records });
}

