/** 封面 AI 分析结果（mock 与真实 API 共用形状，便于替换实现） */
export type CoverAiResult = {
  title: string;
  subtitle: string;
  style: string;
  layout: string;
  tags: string[];
};
