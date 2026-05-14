import { NextResponse } from "next/server";

export const runtime = "nodejs";

import { readUpload } from "@/lib/storage";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;

  try {
    const file = await readUpload(filename);
    return new NextResponse(new Uint8Array(file.data), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "文件不存在。" },
      { status: 404 },
    );
  }
}

