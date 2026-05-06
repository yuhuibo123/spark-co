import {
  ExternalLink,
  MessageCircle,
  Search,
  Star,
  ThumbsUp,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { inspirationKeywords } from "../data/inspiration";
import { apiClient } from "../services/apiClient";
import type { RemixLaunch } from "../types";

type InspirationItem = {
  id: string;
  platform: string;
  title: string;
  authorName: string;
  contentUrl: string | null;
  summary: string;
  rawContent: string;
  thumbnailUrl: string | null;
  likesCount: number | null;
  favoritesCount: number | null;
  sharesCount: number | null;
  commentsCount: number | null;
  heatScore: number | null;
  interactionStrength: string;
  repeatability: string;
  hotReason: string;
  fitReason: string;
  userNote: string;
  savedToLibrary: boolean;
  createdAt: string;
};

type InspirationItemsResponse = {
  ok: boolean;
  items: InspirationItem[];
};

type SaveItemResponse = {
  ok: boolean;
  item: InspirationItem;
  libraryItem: {
    id: string;
  };
};

type AnalyzeItemResponse = {
  ok: boolean;
  item: InspirationItem;
};

type CollectResponse = {
  ok: boolean;
  message: string;
  task: {
    status: string;
    failure_reason?: string | null;
    failureReason?: string | null;
  };
  items: unknown[];
};

type InspirationPageProps = {
  onStartRemix?: (payload: RemixLaunch) => void;
};

const platformLabels: Record<string, string> = {
  xhs: "小红书",
  dy: "抖音",
  douyin: "抖音",
  bili: "B站",
  bilibili: "B站",
  wb: "微博",
  weibo: "微博",
  zhihu: "知乎",
};

const collectModes = [
  { value: "keyword", label: "关键词" },
  { value: "account", label: "账号" },
  { value: "link", label: "链接" },
  { value: "manual", label: "手动导入" },
] as const;

const platformOptions = [
  { value: "xhs", label: "小红书" },
  { value: "douyin", label: "抖音" },
  { value: "bilibili", label: "B站" },
  { value: "weibo", label: "微博" },
  { value: "zhihu", label: "知乎" },
] as const;

function formatMetric(value: number | null | undefined) {
  if (value === null || value === undefined) return "-";
  if (value >= 10000) return `${(value / 10000).toFixed(1)}w`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

function buildMeta(item: InspirationItem) {
  const platform = platformLabels[item.platform] ?? item.platform;
  return `${platform} · ${item.authorName || "未知作者"}`;
}

export function InspirationPage({ onStartRemix }: InspirationPageProps) {
  const [collectMode, setCollectMode] = useState<(typeof collectModes)[number]["value"]>("keyword");
  const [platform, setPlatform] = useState("xhs");
  const [query, setQuery] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [includeComments, setIncludeComments] = useState(false);
  const [limit, setLimit] = useState(10);
  const [results, setResults] = useState<InspirationItem[]>([]);
  const [status, setStatus] = useState<"loading" | "collecting" | "ready" | "error">("loading");
  const [savingIds, setSavingIds] = useState<string[]>([]);
  const [analyzingIds, setAnalyzingIds] = useState<string[]>([]);
  const [remixingIds, setRemixingIds] = useState<string[]>([]);
  const [selectedItem, setSelectedItem] = useState<InspirationItem | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const visibleResults = results;

  const buildCollectPayload = (search: string) => ({
    taskType: collectMode,
    platform,
    query: collectMode === "keyword" ? search : undefined,
    account: collectMode === "account" ? search : undefined,
    contentUrl: collectMode === "link" || collectMode === "manual" ? search : undefined,
    manualTitle: collectMode === "manual" ? manualTitle.trim() || search : undefined,
    manualContent: collectMode === "manual" ? manualContent.trim() || search : undefined,
    limit,
    includeComments,
  });

  const loadItems = (nextQuery = query, autoCollect = false) => {
    setStatus("loading");
    setStatusMessage("");
    const search = nextQuery.trim();
    const path = search
      ? `/api/inspiration/items?q=${encodeURIComponent(search)}`
      : "/api/inspiration/items";

    return apiClient<InspirationItemsResponse>(path)
      .then(async ({ data }) => {
        if (data.items.length > 0) {
          setResults(data.items);
          setStatusMessage("");
        } else if (autoCollect && (search || manualTitle.trim() || manualContent.trim())) {
          setStatus("collecting");
          setStatusMessage("正在创建采集任务");
          const collected = await apiClient<CollectResponse>("/api/crawler/collect", {
            method: "POST",
            body: JSON.stringify(buildCollectPayload(search)),
          });
          const refreshed = await apiClient<InspirationItemsResponse>(path);
          setResults(refreshed.data.items);
          const failure = collected.data.task.failure_reason || collected.data.task.failureReason;
          setStatusMessage(
            failure
              ? `采集任务${collected.data.task.status}：${failure}`
              : `采集完成，新增 ${collected.data.items.length} 条素材。${collected.data.message}`,
          );
        } else {
          setResults(data.items);
          setStatusMessage("");
        }
        setStatus("ready");
      })
      .catch(() => {
        setStatusMessage("搜索或采集失败，请稍后再试。");
        setStatus("error");
      });
  };

  useEffect(() => {
    loadItems("");
  }, []);

  const saveToLibrary = (itemId: string) => {
    setSavingIds((current) => [...current, itemId]);
    apiClient<SaveItemResponse>(`/api/inspiration/items/${itemId}/save`, { method: "POST" })
      .then(({ data }) => {
        setResults((current) =>
          current.map((item) => (item.id === itemId ? { ...item, ...data.item } : item)),
        );
        setSelectedItem((current) =>
          current?.id === itemId ? { ...current, ...data.item } : current,
        );
      })
      .finally(() => {
        setSavingIds((current) => current.filter((id) => id !== itemId));
      });
  };

  const analyzeItem = (itemId: string) => {
    setAnalyzingIds((current) => [...current, itemId]);
    apiClient<AnalyzeItemResponse>(`/api/inspiration/items/${itemId}/analyze`, { method: "POST" })
      .then(({ data }) => {
        setResults((current) =>
          current.map((item) => (item.id === itemId ? { ...item, ...data.item } : item)),
        );
        setSelectedItem((current) =>
          current?.id === itemId ? { ...current, ...data.item } : current,
        );
      })
      .finally(() => {
        setAnalyzingIds((current) => current.filter((id) => id !== itemId));
      });
  };

  const startRemixWithHermes = async (item: InspirationItem) => {
    if (!onStartRemix || remixingIds.includes(item.id)) return;
    setRemixingIds((current) => [...current, item.id]);
    setStatusMessage("正在把 Remix 上下文交给 Hermes");

    try {
      let remixItem = item;
      if (!item.hotReason || !item.repeatability || !item.fitReason) {
        const analyzed = await apiClient<AnalyzeItemResponse>(`/api/inspiration/items/${item.id}/analyze`, {
          method: "POST",
        });
        remixItem = analyzed.data.item;
        setResults((current) =>
          current.map((entry) => (entry.id === item.id ? { ...entry, ...remixItem } : entry)),
        );
        setSelectedItem((current) =>
          current?.id === item.id ? { ...current, ...remixItem } : current,
        );
      }

      const saved = await apiClient<SaveItemResponse>(`/api/inspiration/items/${item.id}/save`, {
        method: "POST",
      });
      setResults((current) =>
        current.map((entry) => (entry.id === item.id ? { ...entry, ...saved.data.item } : entry)),
      );
      setSelectedItem(null);
      setStatusMessage("");
      onStartRemix({
        id: `${item.id}-${Date.now()}`,
        libraryItemId: saved.data.libraryItem.id,
        title: remixItem.title,
        summary: remixItem.summary || remixItem.rawContent || "",
        viralSignal: remixItem.hotReason,
        structureBreakdown: remixItem.repeatability,
        personalRemix: remixItem.fitReason,
        riskNote: remixItem.userNote,
      });
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : "Remix 交给 Hermes 失败，请重试。");
    } finally {
      setRemixingIds((current) => current.filter((id) => id !== item.id));
    }
  };

  return (
    <main className="page inspiration-page">
      <div className="wide-inner">
        <section className="inspiration-hero">
          <h2>灵感发现</h2>
          <p>记录和搜索社媒内容信号，发现可复刻的选题、钩子和转发结构。</p>
        </section>

        <section className="search-row">
          <div className="search-panel">
            <Search size={25} />
            <input
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") loadItems(query, true);
              }}
              placeholder={
                collectMode === "account"
                  ? "输入账号或作者名称..."
                  : collectMode === "link"
                    ? "粘贴内容链接..."
                    : collectMode === "manual"
                      ? "可粘贴原文链接，也可留空..."
                      : "搜索关键词、赛道、账号或素材备注..."
              }
              value={query}
            />
            <button disabled={status === "collecting"} onClick={() => loadItems(query, true)} type="button">
              {status === "collecting" ? "采集中" : "搜索"}
            </button>
          </div>
        </section>

        <section className="collect-controls" aria-label="采集设置">
          <div className="segmented-control">
            {collectModes.map((mode) => (
              <button
                className={collectMode === mode.value ? "active" : ""}
                key={mode.value}
                onClick={() => setCollectMode(mode.value)}
                type="button"
              >
                {mode.label}
              </button>
            ))}
          </div>
          <label>
            平台
            <select onChange={(event) => setPlatform(event.target.value)} value={platform}>
              {platformOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            数量
            <input
              max={20}
              min={1}
              onChange={(event) => setLimit(Number(event.target.value))}
              type="number"
              value={limit}
            />
          </label>
        </section>

        {collectMode === "manual" ? (
          <section className="manual-import">
            <input
              onChange={(event) => setManualTitle(event.target.value)}
              placeholder="手动导入标题"
              value={manualTitle}
            />
            <textarea
              onChange={(event) => setManualContent(event.target.value)}
              placeholder="粘贴原文、评论样本或你整理的素材内容..."
              value={manualContent}
            />
          </section>
        ) : null}

        <div className="keyword-row">
          {inspirationKeywords.map((keyword) => (
            <button
              key={keyword}
              onClick={() => {
                setQuery(keyword);
                loadItems(keyword, true);
              }}
              type="button"
            >
              {keyword}
            </button>
          ))}
        </div>

        <p className="result-caption">
          {statusMessage ||
          (status === "loading"
            ? "正在读取灵感库素材"
            : status === "collecting"
              ? "采集中"
              : `显示 ${visibleResults.length} 条素材`)}
        </p>

        {status === "error" ? (
          <div className="empty-state">
            <h3>灵感库读取失败</h3>
            <p>请先确认 Supabase 配置和后端服务状态</p>
          </div>
        ) : visibleResults.length > 0 ? (
          <div className="result-list">
            {visibleResults.map((item) => (
              <article className="soft-panel result-card" key={item.id}>
                <div className="result-main">
                  <span>{buildMeta(item)}</span>
                  <h3>{item.title}</h3>
                  <div className="metric-row">
                    <b><ThumbsUp size={14} />{formatMetric(item.likesCount)}</b>
                    <b><Star size={14} />{formatMetric(item.favoritesCount)}</b>
                    <b><MessageCircle size={14} />{formatMetric(item.commentsCount)}</b>
                  </div>
                </div>
                <div className="result-actions">
                  <button className="ghost-action" onClick={() => setSelectedItem(item)} type="button">
                    查看详情
                  </button>
                  <button
                    className="ghost-action"
                    disabled={analyzingIds.includes(item.id)}
                    onClick={() => analyzeItem(item.id)}
                    type="button"
                  >
                    {analyzingIds.includes(item.id) ? "拆解中" : "AI拆解"}
                  </button>
                  {item.contentUrl ? (
                    <a href={item.contentUrl} rel="noreferrer" target="_blank">
                      <ExternalLink size={16} />
                      原文
                    </a>
                  ) : null}
                  {onStartRemix ? (
                    <button
                      className="ghost-action"
                      disabled={remixingIds.includes(item.id)}
                      onClick={() => startRemixWithHermes(item)}
                      type="button"
                    >
                      {remixingIds.includes(item.id) ? "Remix中" : "Remix"}
                    </button>
                  ) : null}
                  <button
                    disabled={item.savedToLibrary || savingIds.includes(item.id)}
                    onClick={() => saveToLibrary(item.id)}
                    type="button"
                  >
                    {item.savedToLibrary
                      ? "已收藏"
                      : savingIds.includes(item.id)
                        ? "收藏中"
                        : "收藏到图书馆"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>{status === "loading" ? "正在加载素材" : "灵感库暂无素材"}</h3>
            <p>{status === "loading" ? "稍等一下，正在连接 Supabase" : "下一步接入内部采集后，这里会显示真实采集结果"}</p>
          </div>
        )}
      </div>
      {selectedItem ? (
        <div className="inspiration-modal-backdrop" onClick={() => setSelectedItem(null)}>
          <section className="inspiration-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>{platformLabels[selectedItem.platform] ?? selectedItem.platform}</span>
                <h3>{selectedItem.title}</h3>
                <p>{buildMeta(selectedItem)}</p>
              </div>
              <button aria-label="关闭" onClick={() => setSelectedItem(null)} type="button">
                <X size={20} />
              </button>
            </div>
            <div className="modal-metrics">
              <b>点赞 {formatMetric(selectedItem.likesCount)}</b>
              <b>收藏 {formatMetric(selectedItem.favoritesCount)}</b>
              <b>转发 {formatMetric(selectedItem.sharesCount)}</b>
              <b>评论 {formatMetric(selectedItem.commentsCount)}</b>
              <b>热度 {selectedItem.heatScore ?? "-"}</b>
            </div>
            <div className="modal-section">
              <h4>原文内容</h4>
              <p>{selectedItem.rawContent || selectedItem.summary || "MediaCrawler 未返回正文。"}</p>
            </div>
            <div className="modal-section">
              <h4>内容信号</h4>
              <p>{selectedItem.interactionStrength || "MediaCrawler 未返回互动信号。"}</p>
            </div>
            <div className="modal-section">
              <h4>AI 爆款拆解</h4>
              <dl>
                <dt>爆款信号 Agent</dt>
                <dd>{selectedItem.hotReason || "待 AI 拆解。"}</dd>
                <dt>结构拆解 Agent</dt>
                <dd>{selectedItem.repeatability || "待 AI 拆解。"}</dd>
                <dt>个人 Remix Agent</dt>
                <dd>{selectedItem.fitReason || "待结合我的档案判断。"}</dd>
                <dt>风险提醒</dt>
                <dd>{selectedItem.userNote || "不要照搬原文表达，优先复用结构和用户痛点。"}</dd>
              </dl>
            </div>
            <div className="modal-actions">
              <button
                disabled={analyzingIds.includes(selectedItem.id)}
                onClick={() => analyzeItem(selectedItem.id)}
                type="button"
              >
                {analyzingIds.includes(selectedItem.id) ? "拆解中" : "AI拆解"}
              </button>
              {selectedItem.contentUrl ? (
                <a href={selectedItem.contentUrl} rel="noreferrer" target="_blank">
                  <ExternalLink size={16} />
                  打开原文
                </a>
              ) : null}
              <button
                disabled={selectedItem.savedToLibrary || savingIds.includes(selectedItem.id)}
                onClick={() => saveToLibrary(selectedItem.id)}
                type="button"
              >
                {selectedItem.savedToLibrary ? "已收藏" : "收藏到图书馆"}
              </button>
              <button
                className="remix-action"
                disabled={remixingIds.includes(selectedItem.id)}
                onClick={() => startRemixWithHermes(selectedItem)}
                type="button"
              >
                {remixingIds.includes(selectedItem.id) ? "交给 Hermes 中" : "带着 Remix 和 Hermes 继续聊"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
