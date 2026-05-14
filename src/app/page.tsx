"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";

import type { CoverAiResult } from "@/types/cover-ai";
import type { UploadRecord } from "@/types/upload";

function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "-";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let size = bytes;
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i += 1;
  }
  const decimals = i === 0 ? 0 : size < 10 ? 2 : 1;
  return `${size.toFixed(decimals)} ${units[i]}`;
}

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [history, setHistory] = useState<UploadRecord[]>([]);
  const [uploadResult, setUploadResult] = useState<{
    success: boolean;
    filename: string;
    storedFilename: string;
    path: string;
    url: string;
    size: number;
    type: string;
    record?: UploadRecord;
    aiResult?: CoverAiResult;
  } | null>(null);

  const fileMeta = useMemo(() => {
    if (!file) return null;
    return {
      name: file.name,
      size: formatFileSize(file.size),
      type: file.type || "unknown",
    };
  }, [file]);

  const previewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      setHistoryError(null);
      setHistoryLoading(true);
      try {
        const res = await fetch("/api/uploads", { method: "GET" });
        const data = (await res.json()) as
          | { success: true; records: UploadRecord[] }
          | { success: false; error?: string };

        if (!res.ok || !data.success) {
          const message =
            "error" in data && data.error
              ? data.error
              : "加载上传历史失败。";
          throw new Error(message);
        }

        if (!cancelled) setHistory(data.records);
      } catch (e) {
        if (!cancelled) {
          setHistoryError(
            e instanceof Error ? e.message : "加载上传历史失败。",
          );
        }
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, []);

  function openFilePicker() {
    setError(null);
    setUploadError(null);
    fileInputRef.current?.click();
  }

  function resetSelection() {
    setError(null);
    setUploadError(null);
    setUploadResult(null);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function setSelectedFile(next: File | null) {
    if (!next) return;

    const isAllowed =
      next.type === "image/png" ||
      next.type === "image/jpeg" ||
      /\.png$/i.test(next.name) ||
      /\.(jpe?g)$/i.test(next.name);

    if (!isAllowed) {
      setError("仅支持 PNG / JPG 图片。");
      resetSelection();
      return;
    }

    setError(null);
    setUploadError(null);
    setUploadResult(null);
    setFile(next);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    setSelectedFile(next);
  }

  async function uploadSelectedFile() {
    setUploadError(null);
    setUploadResult(null);

    if (!file) {
      setUploadError("请先选择一张 PNG/JPG 图片。");
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as
        | {
            success: true;
            filename: string;
            storedFilename: string;
            path: string;
            url: string;
            size: number;
            type: string;
            record?: UploadRecord;
            aiResult?: CoverAiResult;
          }
        | { success: false; error?: string };

      if (!res.ok || !data.success) {
        const message =
          "error" in data && data.error ? data.error : "上传失败，请稍后重试。";
        throw new Error(message);
      }

      setUploadResult(data);
      if (data.record) {
        setHistory((prev) => [data.record!, ...prev]);
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "上传失败，请稍后重试。");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col bg-white text-zinc-950 dark:bg-black dark:text-zinc-50">
      <header className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/70 backdrop-blur dark:border-white/10 dark:bg-black/40">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <a
            href="#top"
            className="inline-flex items-center gap-2 rounded-full px-2 py-1 text-sm font-semibold tracking-tight text-zinc-950 hover:bg-zinc-950/5 dark:text-zinc-50 dark:hover:bg-white/10"
          >
            <span className="grid h-7 w-7 place-items-center rounded-full border border-zinc-200 bg-white text-[11px] font-semibold text-zinc-950 shadow-sm dark:border-white/10 dark:bg-black dark:text-zinc-50">
              AI
            </span>
            小红书封面
          </a>

          <nav className="hidden items-center gap-1 md:flex">
            <a
              href="#features"
              className="rounded-full px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50"
            >
              功能
            </a>
            <a
              href="#cases"
              className="rounded-full px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50"
            >
              案例
            </a>
            <a
              href="#pricing"
              className="rounded-full px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50"
            >
              价格
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href="#upload"
              className="hidden rounded-full px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-950/5 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-zinc-50 sm:inline-flex"
            >
              开始使用
            </a>
            <a
              href="#upload"
              className="inline-flex h-10 items-center justify-center rounded-full bg-zinc-950 px-4 text-sm font-semibold text-white shadow-sm shadow-zinc-950/10 transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
            >
              生成我的封面
            </a>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        <section className="relative">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -top-24 left-1/2 h-72 w-[46rem] -translate-x-1/2 rounded-full bg-zinc-950/5 blur-3xl dark:bg-white/10" />
          </div>

          <div className="mx-auto w-full max-w-6xl px-6 pb-10 pt-16 sm:pt-20">
            <div className="mx-auto max-w-3xl text-center">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/70 px-3 py-1 text-xs font-medium text-zinc-600 shadow-sm backdrop-blur dark:border-white/10 dark:bg-black/40 dark:text-zinc-300">
                静态 Demo · 无需登录 · 立即预览
              </p>
              <h1 className="text-balance text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl">
                AI 小红书封面生成器
              </h1>
              <p className="mt-5 text-pretty text-lg leading-8 text-zinc-600 dark:text-zinc-300">
                上传一张图片，自动生成高级感封面排版与标题建议。极简、克制、留白
                充足，让内容更像“爆款”。
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center rounded-full bg-zinc-950 px-6 text-sm font-semibold text-white shadow-sm shadow-zinc-950/10 transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                  onClick={uploadSelectedFile}
                  disabled={isUploading}
                >
                  {isUploading ? "上传中…" : "开始生成"}
                </button>
                <a
                  href="#cases"
                  className="inline-flex h-11 items-center justify-center rounded-full border border-zinc-200 bg-white px-6 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-black dark:text-zinc-50 dark:hover:bg-white/5"
                >
                  查看案例
                </a>
              </div>
            </div>
          </div>
        </section>

        <section id="upload" className="mx-auto w-full max-w-6xl px-6 pb-14 pt-4">
          <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black sm:p-10">
            <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <h2 className="text-xl font-semibold tracking-tight">
                  拖拽上传你的素材
                </h2>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                  这里只做视觉与布局示意。后续接入真实上传与生成能力时，这块区域可直接复用。
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="inline-flex h-6 items-center rounded-full border border-zinc-200 bg-white px-2 dark:border-white/10 dark:bg-black">
                  PNG/JPG
                </span>
                <span className="inline-flex h-6 items-center rounded-full border border-zinc-200 bg-white px-2 dark:border-white/10 dark:bg-black">
                  1:1 / 3:4
                </span>
                <span className="inline-flex h-6 items-center rounded-full border border-zinc-200 bg-white px-2 dark:border-white/10 dark:bg-black">
                  建议 ≥ 1080px
                </span>
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 p-10 text-center dark:border-white/20 dark:bg-white/5">
              <div className="mx-auto flex max-w-md flex-col items-center">
                <div className="grid h-12 w-12 place-items-center rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-white/10 dark:bg-black">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="text-zinc-600 dark:text-zinc-300"
                    aria-hidden="true"
                  >
                    <path
                      d="M12 16V8m0 0L8.5 11.5M12 8l3.5 3.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M20 16.5v.5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <p className="mt-4 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {file ? "已选择图片" : "拖拽图片到此处"}
                </p>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                  {file
                    ? "你可以重新选择另一张图片。"
                    : "或者点击选择文件（本地预览，不会上传到云端）"}
                </p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                  className="sr-only"
                  onChange={handleInputChange}
                />

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center rounded-full bg-zinc-950 px-5 text-sm font-semibold text-white shadow-sm shadow-zinc-950/10 transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
                    onClick={openFilePicker}
                    disabled={isUploading}
                  >
                    {file ? "重新选择" : "选择文件"}
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-black dark:text-zinc-50 dark:hover:bg-white/5"
                    onClick={resetSelection}
                    disabled={!file}
                  >
                    清除
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-black dark:text-zinc-50 dark:hover:bg-white/5"
                    onClick={uploadSelectedFile}
                    disabled={!file || isUploading}
                  >
                    {isUploading ? "上传中…" : "开始生成"}
                  </button>
                </div>

                {error ? (
                  <p className="mt-4 text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    <span className="rounded-full bg-zinc-950/5 px-3 py-1 dark:bg-white/10">
                      {error}
                    </span>
                  </p>
                ) : null}

                {uploadError ? (
                  <p className="mt-4 text-sm font-medium text-zinc-950 dark:text-zinc-50">
                    <span className="rounded-full bg-zinc-950/5 px-3 py-1 dark:bg-white/10">
                      {uploadError}
                    </span>
                  </p>
                ) : null}

                {fileMeta ? (
                  <div className="mt-6 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-sm dark:border-white/10 dark:bg-black">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {fileMeta.name}
                        </p>
                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                          {fileMeta.size} · {fileMeta.type}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="shrink-0 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-black dark:text-zinc-50 dark:hover:bg-white/5"
                        onClick={openFilePicker}
                      >
                        换一张
                      </button>
                    </div>

                    {previewUrl ? (
                      <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5">
                        <Image
                          src={previewUrl}
                          alt="上传图片预览"
                          width={1200}
                          height={1200}
                          className="h-auto w-full"
                        />
                      </div>
                    ) : null}

                    {uploadResult?.aiResult ? (
                      <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm dark:border-white/10 dark:bg-black">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                            AI 生成建议
                          </p>
                          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500 dark:border-white/10 dark:bg-white/5 dark:text-zinc-400">
                            Mock
                          </span>
                        </div>
                        <p className="mt-3 text-base font-semibold leading-snug tracking-tight text-zinc-950 dark:text-zinc-50">
                          {uploadResult.aiResult.title}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                          {uploadResult.aiResult.subtitle}
                        </p>
                        <dl className="mt-4 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
                          <div className="flex gap-2">
                            <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                              风格
                            </dt>
                            <dd>{uploadResult.aiResult.style}</dd>
                          </div>
                          <div className="flex gap-2">
                            <dt className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                              排版
                            </dt>
                            <dd className="min-w-0">{uploadResult.aiResult.layout}</dd>
                          </div>
                        </dl>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {uploadResult.aiResult.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {uploadResult ? (
                      <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-200">
                        <p className="font-semibold">后端返回</p>
                        <p className="mt-1">
                          success: {String(uploadResult.success)}
                        </p>
                        <p>filename: {uploadResult.filename}</p>
                        <p>storedFilename: {uploadResult.storedFilename}</p>
                        <p className="break-all">path: {uploadResult.path}</p>
                        <p className="break-all">
                          url:{" "}
                          <a
                            href={uploadResult.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold underline underline-offset-2"
                          >
                            {uploadResult.url}
                          </a>
                        </p>
                        <p>size: {uploadResult.size} bytes</p>
                        <p>type: {uploadResult.type}</p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto w-full max-w-6xl px-6 py-12">
          <div className="flex items-end justify-between gap-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">功能</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                专注封面三件事：生成、排版、标题。
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black">
              <p className="text-sm font-semibold">AI 生成封面</p>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                以你的素材为中心，生成多套极简风格封面方案，统一视觉语言与留白比例。
              </p>
              <div className="mt-6 h-24 rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black">
              <p className="text-sm font-semibold">智能排版</p>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                自动对齐、层级、字重与行距建议，让标题更稳、信息更清晰，整体更“高级”。
              </p>
              <div className="mt-6 grid h-24 grid-cols-3 gap-2">
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
              </div>
            </div>

            <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black">
              <p className="text-sm font-semibold">爆款标题建议</p>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                从你的内容关键词出发，生成多风格标题：克制、犀利、情绪、干货，随手可用。
              </p>
              <div className="mt-6 space-y-2">
                <div className="h-8 rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
                <div className="h-8 rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
              </div>
            </div>
          </div>
        </section>

        <section id="cases" className="mx-auto w-full max-w-6xl px-6 py-12">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black sm:p-10">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">案例</h2>
                <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                  这里先放占位布局，后续可接真实生成结果与预览网格。
                </p>
              </div>
              <a
                href="#upload"
                className="inline-flex h-10 items-center justify-center rounded-full border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-black dark:text-zinc-50 dark:hover:bg-white/5"
              >
                去生成一张
              </a>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="aspect-[3/4] rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
              <div className="aspect-[3/4] rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
              <div className="aspect-[3/4] rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5" />
            </div>
          </div>
        </section>

        <section id="history" className="mx-auto w-full max-w-6xl px-6 py-12">
          <div className="flex items-end justify-between gap-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">上传历史</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                最近上传的图片记录（来自 `uploads/records.json` 模拟数据库）。
              </p>
            </div>
          </div>

          {historyError ? (
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-4 text-sm text-zinc-950 dark:border-white/10 dark:bg-black dark:text-zinc-50">
              <span className="rounded-full bg-zinc-950/5 px-3 py-1 dark:bg-white/10">
                {historyError}
              </span>
            </div>
          ) : null}

          <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-6 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black">
            {historyLoading ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                加载中…
              </p>
            ) : history.length === 0 ? (
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                还没有记录。上传一张图片试试。
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {history.slice(0, 9).map((r) => (
                  <div
                    key={r.id}
                    className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/5"
                  >
                    <a href={r.url} target="_blank" rel="noreferrer">
                      <Image
                        src={r.url}
                        alt={r.originalFilename}
                        width={1200}
                        height={1200}
                        className="h-auto w-full"
                      />
                    </a>
                    <div className="space-y-1 p-3">
                      <p className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                        {r.originalFilename}
                      </p>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300">
                        {formatFileSize(r.size)} · {r.type}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {new Date(r.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section id="pricing" className="mx-auto w-full max-w-6xl px-6 py-12">
          <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-[0_1px_0_0_rgba(0,0,0,0.04)] dark:border-white/10 dark:bg-black sm:p-10">
            <h2 className="text-2xl font-semibold tracking-tight">价格</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              先用静态版做展示。后续可扩展：免费试用、会员、按次购买等。
            </p>

            <div className="mt-8 grid gap-4 lg:grid-cols-3">
              <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-6 dark:border-white/10 dark:bg-white/5">
                <p className="text-sm font-semibold">免费试用</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">
                  ¥0
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                    {" "}
                    / 天
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <li>· 生成 3 次</li>
                  <li>· 基础排版</li>
                  <li>· 标题建议</li>
                </ul>
              </div>

              <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-black">
                <p className="text-sm font-semibold">专业版</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">
                  ¥39
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                    {" "}
                    / 月
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <li>· 无限生成</li>
                  <li>· 多风格模板</li>
                  <li>· 高清导出</li>
                </ul>
              </div>

              <div className="rounded-3xl border border-zinc-200 bg-zinc-50 p-6 dark:border-white/10 dark:bg-white/5">
                <p className="text-sm font-semibold">团队版</p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">
                  ¥129
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                    {" "}
                    / 月
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                  <li>· 多成员协作</li>
                  <li>· 品牌字体/配色</li>
                  <li>· 批量生成</li>
                </ul>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200/70 py-10 dark:border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 text-sm text-zinc-600 dark:text-zinc-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} AI 小红书封面生成器</p>
          <div className="flex items-center gap-4">
            <a
              href="#features"
              className="hover:text-zinc-950 dark:hover:text-zinc-50"
            >
              功能
            </a>
            <a
              href="#pricing"
              className="hover:text-zinc-950 dark:hover:text-zinc-50"
            >
              价格
            </a>
            <a
              href="#upload"
              className="hover:text-zinc-950 dark:hover:text-zinc-50"
            >
              开始使用
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
