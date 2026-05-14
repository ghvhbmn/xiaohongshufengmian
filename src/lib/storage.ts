import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { supabase } from "@/lib/supabaseClient";

/** Supabase Storage bucket（需在 Dashboard / 迁移 SQL 中创建） */
export const UPLOAD_IMAGES_BUCKET = "upload-images";

/**
 * 主存储：Supabase Storage `upload-images`。
 * `uploads/` 目录仅作同内容的本地备份（非主存储）；旧文件仍可通过 readUpload 本地回退读取。
 */
export type StoredUpload = {
  storedFilename: string;
  /** 本地备份完整路径（备份失败时仍指向预期路径，便于排查） */
  storedPath: string;
  /** 对外访问：Storage public URL */
  url: string;
};

export type ReadUpload = {
  data: Buffer;
  contentType: string;
};

function extFromType(type: string) {
  if (type === "image/png") return ".png";
  if (type === "image/jpeg") return ".jpg";
  return "";
}

function contentTypeFromExt(ext: string) {
  const e = ext.toLowerCase();
  if (e === ".png") return "image/png";
  if (e === ".jpg" || e === ".jpeg") return "image/jpeg";
  return "application/octet-stream";
}

export function getUploadsDir() {
  return path.join(process.cwd(), "uploads");
}

export async function ensureUploadsDir() {
  const uploadsDir = getUploadsDir();
  await mkdir(uploadsDir, { recursive: true });
  return uploadsDir;
}

export function getUploadUrl(storedFilename: string) {
  assertSafeFilename(storedFilename);
  const { data } = supabase.storage
    .from(UPLOAD_IMAGES_BUCKET)
    .getPublicUrl(storedFilename);
  return data.publicUrl;
}

function assertSafeFilename(filename: string) {
  if (
    typeof filename !== "string" ||
    filename.length === 0 ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("..")
  ) {
    throw new Error("非法文件名。");
  }
}

export async function saveUpload(file: File): Promise<StoredUpload> {
  const uploadsDir = await ensureUploadsDir();

  const id =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : crypto.randomBytes(16).toString("hex");

  const safeExt = extFromType(file.type) || path.extname(file.name) || "";
  const storedFilename = `${Date.now()}-${id}${safeExt}`;
  const localPath = path.join(uploadsDir, storedFilename);

  const buf = Buffer.from(await file.arrayBuffer());
  const contentType =
    file.type && file.type.length > 0 ? file.type : "application/octet-stream";

  const { error: uploadError } = await supabase.storage
    .from(UPLOAD_IMAGES_BUCKET)
    .upload(storedFilename, buf, {
      contentType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Storage upload failed: ${uploadError.message}`);
  }

  try {
    await writeFile(localPath, buf);
  } catch (e) {
    console.error(
      "[storage] local backup write failed:",
      e instanceof Error ? e.message : e,
    );
  }

  const url = getUploadUrl(storedFilename);

  return {
    storedFilename,
    storedPath: localPath,
    url,
  };
}

/**
 * 读取对象：优先从 Supabase Storage 下载；失败时回退到本地 `uploads/`（兼容迁移前数据）。
 */
export async function readUpload(storedFilename: string): Promise<ReadUpload> {
  assertSafeFilename(storedFilename);
  const ext = path.extname(storedFilename);
  const contentType = contentTypeFromExt(ext);

  const { data: blob, error } = await supabase.storage
    .from(UPLOAD_IMAGES_BUCKET)
    .download(storedFilename);

  if (!error && blob) {
    const ab = await blob.arrayBuffer();
    return {
      data: Buffer.from(ab),
      contentType: blob.type || contentType,
    };
  }

  const uploadsDir = await ensureUploadsDir();
  const filePath = path.join(uploadsDir, storedFilename);
  const data = await readFile(filePath);
  return {
    data,
    contentType,
  };
}
