"use client";

import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  FileText,
  Folder,
  Library,
  Search,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiClient } from "../services/apiClient";
import "./WorkspacePage.css";

type WorkspaceBlock = {
  id: string | null;
  name: string;
  creationGoal: string;
  coreIdea: string;
  targetAudience: string;
  contentAngle: string;
  growthGoal: string;
  threeSecondHook: string;
  sixtySecondScript: string;
  titleOptions: string[];
  distributionCopy: Record<string, string>;
  privateDomainScript: string;
  seriesTopics: string[];
  monetizationHook: string;
  riskNote: string;
  reviewMetrics: string[];
  updatedAt?: string | null;
};

type LibraryItem = {
  id: string;
  itemType: string;
  title: string;
  source: string;
  niche: string;
  summary: string;
  rawContent: string;
  tags: string[];
  updatedAt: string;
};

type WorkspaceResponse = {
  ok: boolean;
  workspace: WorkspaceBlock | null;
};

type LibraryResponse = {
  ok: boolean;
  items: LibraryItem[];
};

type WorkspaceDoc = {
  id: string;
  title: string;
  kind: "workspace" | "library";
  folder: string;
  body: string;
  updatedAt?: string | null;
};

function workspaceToMarkdown(workspace: WorkspaceBlock) {
  return [
    `# ${workspace.name || "当前工作区"}`,
    "",
    workspace.coreIdea ? `## 当前 idea\n${workspace.coreIdea}` : "",
    workspace.creationGoal ? `## 下一步\n${workspace.creationGoal}` : "",
    workspace.targetAudience ? `## 目标观众\n${workspace.targetAudience}` : "",
    workspace.contentAngle ? `## 内容角度\n${workspace.contentAngle}` : "",
    workspace.growthGoal ? `## 增长目标\n${workspace.growthGoal}` : "",
    workspace.threeSecondHook ? `## 3 秒钩子\n${workspace.threeSecondHook}` : "",
    workspace.sixtySecondScript ? `## 60 秒脚本\n${workspace.sixtySecondScript}` : "",
    workspace.titleOptions?.length
      ? `## 标题备选\n${workspace.titleOptions.map((title) => `- ${title}`).join("\n")}`
      : "",
    Object.keys(workspace.distributionCopy ?? {}).length
      ? `## 分发文案\n${Object.entries(workspace.distributionCopy)
          .filter(([key]) => !["growth_goal", "monetization_hook", "risk_note"].includes(key))
          .map(([key, value]) => `- ${key}: ${value}`)
          .join("\n")}`
      : "",
    workspace.privateDomainScript ? `## 私域话术\n${workspace.privateDomainScript}` : "",
    workspace.seriesTopics?.length
      ? `## 系列选题\n${workspace.seriesTopics.map((topic) => `- ${topic}`).join("\n")}`
      : "",
    workspace.monetizationHook ? `## 商业化伏笔\n${workspace.monetizationHook}` : "",
    workspace.riskNote ? `## 风险提醒\n${workspace.riskNote}` : "",
    workspace.reviewMetrics?.length
      ? `## 待复盘指标\n${workspace.reviewMetrics.map((metric) => `- ${metric}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function renderMarkdown(text: string) {
  return text.split(/\n/).map((line, index) => {
    const value = line.trim();
    if (!value) return <br key={index} />;
    if (value.startsWith("# ")) return <h1 key={index}>{value.slice(2)}</h1>;
    if (value.startsWith("## ")) return <h2 key={index}>{value.slice(3)}</h2>;
    if (value.startsWith("- ")) return <li key={index}>{value.slice(2)}</li>;
    if (/^\d+[.)、]\s/.test(value)) return <li key={index}>{value.replace(/^\d+[.)、]\s/, "")}</li>;
    return <p key={index}>{value}</p>;
  });
}

function formatDate(value?: string | null) {
  if (!value) return "刚刚";
  return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit" }).format(new Date(value));
}

const folderOrder = [
  "🎯 求职：投简历",
  "📚 大学生 AI 自救指南",
  "⏱️ 时间管理",
  "🎥 视频号作品集",
  "📝 内容选题",
  "🧑‍💼 实习求职",
  "🧠 学习整理方法",
  "🧰 AI提示词与模板",
  "学生创作 / 对话工作区",
  "学生素材库",
  "已保存文件",
];

function folderFromLibraryItem(item: LibraryItem) {
  const matched = folderOrder.find((folder) => item.tags?.includes(folder) || item.niche === folder);
  if (matched) return matched;
  if (item.tags?.includes("大学生 AI 自救指南")) return "📚 大学生 AI 自救指南";
  if (item.tags?.includes("当前工作区")) return "已保存文件";
  return item.niche || "学生素材库";
}

function sortFolders(folders: string[]) {
  return [...folders].sort((a, b) => {
    const ai = folderOrder.indexOf(a);
    const bi = folderOrder.indexOf(b);
    if (ai >= 0 && bi >= 0) return ai - bi;
    if (ai >= 0) return -1;
    if (bi >= 0) return 1;
    return a.localeCompare(b, "zh-CN");
  });
}

export function WorkspacePage() {
  const [workspace, setWorkspace] = useState<WorkspaceBlock | null>(null);
  const [libraryDocs, setLibraryDocs] = useState<LibraryItem[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    Promise.all([
      apiClient<WorkspaceResponse>("/api/workspaces/current"),
      apiClient<LibraryResponse>("/api/library/items?tag=大学生 AI 自救指南"),
    ])
      .then(([workspaceResult, libraryResult]) => {
        setWorkspace(workspaceResult.data.workspace);
        setLibraryDocs(libraryResult.data.items);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const docs = useMemo<WorkspaceDoc[]>(() => {
    const current = workspace
      ? [
          {
            id: `workspace-${workspace.id ?? "current"}`,
            title: workspace.name || "当前内容工作区",
            kind: "workspace" as const,
            folder: "学生创作 / 对话工作区",
            body: workspaceToMarkdown(workspace),
            updatedAt: workspace.updatedAt,
          },
        ]
      : [];

    const saved = libraryDocs.map((item) => ({
      id: `library-${item.id}`,
      title: item.title,
      kind: "library" as const,
      folder: folderFromLibraryItem(item),
      body: item.rawContent || `# ${item.title}\n\n${item.summary}`,
      updatedAt: item.updatedAt,
    }));

    return [...current, ...saved];
  }, [workspace, libraryDocs]);

  const filteredDocs = docs.filter((doc) => doc.title.includes(query) || doc.body.includes(query));
  const selected = filteredDocs.find((doc) => doc.id === selectedId) ?? filteredDocs[0] ?? null;
  const folders = sortFolders(Array.from(new Set(["📚 大学生 AI 自救指南", ...docs.map((doc) => doc.folder)])));

  return (
    <main className="workspace-page">
      <aside className="workspace-filebar">
        <div className="workspace-brand-row">
          <b>Workspace</b>
          <span>工作区</span>
        </div>
        <div className="workspace-search">
          <Search size={17} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索文件..."
            value={query}
          />
        </div>
        <section>
          <h3>Recents 近期</h3>
          {docs.slice(0, 5).map((doc) => (
            <button
              className={selected?.id === doc.id ? "active" : ""}
              key={doc.id}
              onClick={() => setSelectedId(doc.id)}
              type="button"
            >
              <FileText size={16} />
              {doc.title}
            </button>
          ))}
        </section>
        <section>
          <h3>Workspace 工作区</h3>
          {folders.map((folder) => (
            <button
              className={selected?.folder === folder ? "active" : ""}
              key={folder}
              onClick={() => {
                const firstInFolder = filteredDocs.find((doc) => doc.folder === folder);
                if (firstInFolder) setSelectedId(firstInFolder.id);
              }}
              type="button"
            >
              <Folder size={17} />
              {folder}
            </button>
          ))}
        </section>
      </aside>

      <section className="workspace-document-shell">
        <div className="workspace-breadcrumb">
          <ChevronLeft size={18} />
          <span>Workspace</span>
          <span>/</span>
          <b>{selected?.folder ?? "工作区"}</b>
        </div>

        {status === "loading" ? (
          <div className="workspace-empty">
            <Sparkles size={28} />
            <h2>正在读取 Agent 生成的文件</h2>
          </div>
        ) : status === "error" ? (
          <div className="workspace-empty">
            <h2>工作区读取失败</h2>
            <p>请确认 Supabase 配置和本地服务状态。</p>
          </div>
        ) : selected ? (
          <article className="workspace-doc-view">
            <div className="doc-meta">
              <span>
                {selected.kind === "workspace" ? <Sparkles size={15} /> : <Library size={15} />}
                {selected.kind === "workspace" ? "Eden AI / Hermes Agent" : "Saved file"}
              </span>
              <span>
                <CalendarDays size={15} />
                {formatDate(selected.updatedAt)}
              </span>
              {selected.kind === "workspace" ? (
                <span>
                  <CheckCircle2 size={15} />
                  自动保存
                </span>
              ) : null}
            </div>
            <div className="markdown-document">{renderMarkdown(selected.body)}</div>
          </article>
        ) : (
          <div className="workspace-empty">
            <Sparkles size={28} />
            <h2>还没有 Agent 生成的文件</h2>
            <p>去内容创造和 Hermes 对话，工作区会自动生成文件。</p>
          </div>
        )}
      </section>
    </main>
  );
}
