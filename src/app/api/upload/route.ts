import { NextResponse } from "next/server";
import crypto from "node:crypto";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export const runtime = "nodejs";

import { getMockCoverAiResult } from "@/lib/cover-ai-mock";
import { saveUpload } from "@/lib/storage";
import { addUploadRecord } from "@/lib/upload-records";
import type { UploadRecord } from "@/types/upload";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, error: "缺少文件字段 file。" },
        { status: 400 },
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, error: "仅支持 PNG / JPG 图片。" },
        { status: 400 },
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { success: false, error: "文件大小无效。" },
        { status: 400 },
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, error: "文件过大，请上传 5MB 以内的图片。" },
        { status: 413 },
      );
    }

    const id =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : crypto.randomBytes(16).toString("hex");

    let stored: Awaited<ReturnType<typeof saveUpload>>;
    try {
      stored = await saveUpload(file);
      console.info("[api/upload] saveUpload ok:", {
        storedFilename: stored.storedFilename,
        url: stored.url,
      });
    } catch (e) {
      console.error("[api/upload] saveUpload failed:", e);
      throw Object.assign(
        e instanceof Error ? e : new Error(String(e)),
        { step: "saveUpload" as const },
      );
    }

    const record: UploadRecord = {
      id,
      originalFilename: file.name,
      storedFilename: stored.storedFilename,
      size: file.size,
      type: file.type,
      url: stored.url,
      createdAt: new Date().toISOString(),
    };

    try {
      await addUploadRecord(record);
      console.info("[api/upload] addUploadRecord ok:", {
        id: record.id,
        storedFilename: record.storedFilename,
      });
    } catch (e) {
      console.error("[api/upload] addUploadRecord failed (after saveUpload):", {
        record,
        error: e,
      });
      throw Object.assign(
        e instanceof Error ? e : new Error(String(e)),
        { step: "addUploadRecord" as const },
      );
    }

    const aiResult = getMockCoverAiResult({
      originalFilename: file.name,
      mimeType: file.type,
    });

    return NextResponse.json({
      success: true,
      filename: file.name,
      storedFilename: stored.storedFilename,
      path: stored.storedPath,
      url: stored.url,
      size: file.size,
      type: file.type,
      record,
      aiResult,
    });
  } catch (e) {
    const err = e as Error & { step?: "saveUpload" | "addUploadRecord" };
    const message =
      err instanceof Error ? err.message : "上传失败，请稍后重试。";
    const step = err.step;
    console.error("[api/upload] POST failed:", { step, message, cause: e });
    return NextResponse.json(
      {
        success: false,
        error: message,
        ...(step ? { step } : {}),
      },
      { status: 500 },
    );
  }
}

