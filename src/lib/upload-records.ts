import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { ensureUploadsDir } from "@/lib/storage";
import { supabase } from "@/lib/supabaseClient";
import type { UploadRecord } from "@/types/upload";

const TABLE = "upload_records";

type DbUploadRecord = {
  id: string;
  original_filename: string;
  stored_filename: string;
  size: number;
  type: string;
  url: string;
  created_at: string;
};

function getRecordsJsonPath(uploadsDir: string) {
  return path.join(uploadsDir, "records.json");
}

function toUploadRecord(row: DbUploadRecord): UploadRecord {
  return {
    id: row.id,
    originalFilename: row.original_filename,
    storedFilename: row.stored_filename,
    size: Number(row.size),
    type: row.type,
    url: row.url,
    createdAt: row.created_at,
  };
}

function toDbRow(record: UploadRecord): DbUploadRecord {
  return {
    id: record.id,
    original_filename: record.originalFilename,
    stored_filename: record.storedFilename,
    size: record.size,
    type: record.type,
    url: record.url,
    created_at: record.createdAt,
  };
}

async function readLocalBackupRecords(): Promise<UploadRecord[]> {
  const uploadsDir = await ensureUploadsDir();
  const recordsPath = getRecordsJsonPath(uploadsDir);
  try {
    const raw = await readFile(recordsPath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as UploadRecord[];
  } catch {
    return [];
  }
}

async function appendLocalBackupRecord(record: UploadRecord): Promise<void> {
  const uploadsDir = await ensureUploadsDir();
  const recordsPath = getRecordsJsonPath(uploadsDir);
  const existing = await readLocalBackupRecords();
  existing.unshift(record);
  const tmp = `${recordsPath}.${Date.now()}.tmp`;
  await mkdir(path.dirname(recordsPath), { recursive: true });
  await writeFile(tmp, JSON.stringify(existing, null, 2), "utf8");
  await rename(tmp, recordsPath);
}

/** 主数据源：Supabase `upload_records`（字段 snake_case ↔ UploadRecord camelCase） */
export async function readUploadRecords(): Promise<UploadRecord[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[upload-records] readUploadRecords:", error.message);
    return [];
  }

  if (!data?.length) return [];

  return (data as DbUploadRecord[]).map(toUploadRecord);
}

function formatPostgrestInsertError(
  error: {
    message: string;
    code?: string;
    details?: string | null;
    hint?: string | null;
  },
) {
  const bits = [`message=${error.message}`];
  if (error.code) bits.push(`code=${error.code}`);
  if (error.details) bits.push(`details=${error.details}`);
  if (error.hint) bits.push(`hint=${error.hint}`);
  return bits.join(" | ");
}

/** 写入 Supabase，并同步追加到 `uploads/records.json` 作为本地备份（不删除该文件） */
export async function addUploadRecord(record: UploadRecord): Promise<void> {
  const row = toDbRow(record);

  const { error } = await supabase.from(TABLE).insert(row);

  if (error) {
    const detail = formatPostgrestInsertError(error);
    console.error("[upload-records] Supabase insert failed:", {
      table: TABLE,
      row,
      supabaseError: error,
      formatted: detail,
    });
    throw new Error(`Supabase insert failed (${detail})`);
  }

  try {
    await appendLocalBackupRecord(record);
  } catch (e) {
    console.error(
      "[upload-records] local records.json backup failed:",
      e instanceof Error ? e.message : e,
    );
  }
}
