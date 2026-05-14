import type { CoverAiResult } from "@/types/cover-ai";

/**
 * 占位：根据文件名/类型生成固定结构的 mock 建议。
 * 接入真实大模型时，新建 `cover-ai.ts`（或同名模块）并在此处改为调用真实 API 即可。
 */
export function getMockCoverAiResult(input: {
  originalFilename: string;
  mimeType: string;
}): CoverAiResult {
  void input.mimeType; // 预留：真实模型可按类型做不同 prompt
  const stem =
    input.originalFilename.replace(/\.[^.]+$/, "").trim() || "本期内容";

  return {
    title: `${stem}｜3 分钟讲清核心要点`,
    subtitle: "用一句话抓住注意力，适合首屏大标题区",
    style: "Apple 极简 · 黑白灰 · 大留白",
    layout: "上图下文：顶部 60% 主视觉，底部主标题 + 一行辅助信息左对齐",
    tags: ["干货", "避坑指南", "新手友好", "收藏向", "对比测评"],
  };
}
