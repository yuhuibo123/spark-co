import { Boxes, CheckCircle2, PenLine, RefreshCw, Target, UserRound } from "lucide-react";
import { useMemo } from "react";
import { SectionHeader } from "../components/SectionHeader";
import { profileSections } from "../data/product";
import { videoChannelGroups } from "../data/videoChannels";
import type { ProfileDraft } from "../types";

const icons = [UserRound, PenLine, Target];

type ContextPageProps = {
  profileDraft: ProfileDraft;
  onProfileChange: (draft: ProfileDraft) => void;
  saveStatus: "loading" | "saving" | "saved" | "error";
};

export function ContextPage({ profileDraft, onProfileChange, saveStatus }: ContextPageProps) {
  const contentPillars = profileDraft.content_pillars ?? "";
  const selectedCategories = useMemo(() => {
    const saved = contentPillars
      .split(/[，,\n]/)
      .map((item) => item.trim())
      .filter(Boolean);

    return saved;
  }, [contentPillars]);

  const toggleCategory = (item: string) => {
    const next = selectedCategories.includes(item)
      ? selectedCategories.filter((value) => value !== item)
      : [...selectedCategories, item];

    onProfileChange({ ...profileDraft, content_pillars: next.join("，") });
  };

  const statusText = {
    loading: "正在读取档案",
    saving: "正在保存",
    saved: "已保存",
    error: "保存失败",
  };

  return (
    <main className="page context-page">
      <div className="context-inner">
        <div className="profile-title-row">
          <SectionHeader
            title="我的档案"
            description="这些信息会影响 AI 为你生成的选题、文案和创作建议。"
          />
          <div className={`profile-save-status ${saveStatus}`}>{statusText[saveStatus]}</div>
        </div>
        <div className="profile-stack">
          {profileSections.map((section, index) => {
            const Icon = icons[index % icons.length];
            const value = profileDraft[section.key] ?? "";
            return (
              <section className="soft-panel profile-card" key={section.title}>
                <div className="profile-card-head">
                  <div className={`profile-icon icon-${index}`}>
                    <Icon size={22} />
                  </div>
                  <div>
                    <h3>{section.title}</h3>
                    <p>{section.subtitle}</p>
                  </div>
                </div>
                <label>{section.label}</label>
                <textarea
                  maxLength={500}
                  onChange={(event) =>
                    onProfileChange({ ...profileDraft, [section.key]: event.target.value })
                  }
                  placeholder={section.placeholder}
                  value={value}
                />
                <div className="profile-card-foot">
                  <small>{value.length}/500 个字符</small>
                </div>
              </section>
            );
          })}
          <section className="soft-panel profile-card channel-card">
            <div className="profile-card-head">
              <div className="profile-icon icon-3">
                <Boxes size={22} />
              </div>
              <div>
                <h3>内容垂类</h3>
                <p>选择视频号赛道，帮助 AI 匹配选题、钩子和爆款参考。</p>
              </div>
              <button className="refresh-button" type="button">
                <RefreshCw size={18} />
                根据档案推荐
              </button>
            </div>
            <div className="channel-groups">
              {videoChannelGroups.map((group) => (
                <div className="channel-group" key={group.title}>
                  <h4>{group.title}</h4>
                  <div className="category-grid">
                    {group.topics.map((item) => {
                      const selected = selectedCategories.includes(item);
                      return (
                        <button
                          className={selected ? "selected" : ""}
                          key={item}
                          onClick={() => toggleCategory(item)}
                          type="button"
                        >
                          {item}
                          {selected ? <CheckCircle2 size={16} /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
