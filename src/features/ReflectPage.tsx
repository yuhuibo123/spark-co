import { CalendarDays, FileText, Sparkles } from "lucide-react";
import { useState } from "react";
import { SectionHeader } from "../components/SectionHeader";

const heatmapCells = Array.from({ length: 32 * 7 }, (_, index) => {
  if (index < 138) return 0;
  return [1, 0, 2, 1, 3, 0, 4][index % 7];
});

const weekLabels = ["8月23日", "9月20日", "10月18日", "11月15日", "12月13日"];
const dayLabels = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const moods = ["疲惫", "平淡", "充实", "热血", "灵感"];

export function ReflectPage() {
  const [mood, setMood] = useState("充实");
  const [saved, setSaved] = useState(false);

  return (
    <main className="page reflect-page">
      <div className="wide-inner">
        <SectionHeader
          title="运营复盘看板"
          description="把每日视频表现变成长期可复用的个人爆款公式。"
        />
        <section className="panel streak-panel">
          <div className="streak-heading">
            <CalendarDays size={27} />
            <div>
              <h3>12-day streak, keep it up!</h3>
              <p>12日连胜，继续保持！</p>
            </div>
          </div>
          <div className="heatmap-wrap">
            <div className="day-labels">
              {dayLabels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <div className="heatmap-main">
              <div className="heatmap-grid">
                {heatmapCells.map((level, index) => (
                  <span className={`heat-cell level-${level}`} key={index} />
                ))}
              </div>
              <div className="week-labels">
                {weekLabels.map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>
            </div>
          </div>
          <div className="heat-legend">
            <span>少</span>
            <i className="heat-cell level-0" />
            <i className="heat-cell level-1" />
            <i className="heat-cell level-2" />
            <i className="heat-cell level-3" />
            <i className="heat-cell level-4" />
            <span>多</span>
          </div>
        </section>
        <section className="panel reflect-panel">
          <div className="reflect-head">
            <CalendarDays size={24} />
            <h3>今日复盘</h3>
            <button className="primary-button" type="button">
              <Sparkles size={18} />
              生成 AI 建议
            </button>
          </div>
          <div className="reflect-grid">
            <label>
              今天发了什么？
              <textarea placeholder="输入视频主题、标题、发布时间..." />
            </label>
            <label>
              数据表现如何？
              <textarea placeholder="输入播放量、完播率、转发、收藏和你的主观感受..." />
            </label>
          </div>
          <div className="mood-row">
            {moods.map((item) => (
              <button
                className={mood === item ? "selected" : ""}
                key={item}
                onClick={() => setMood(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>
          <div className="formula-box">
            <FileText size={22} />
            <div>
              <b>AI 将提炼你的长期规律</b>
              <p>积累 20 条复盘后，系统会生成你的个人爆款公式与下周选题建议。</p>
            </div>
          </div>
          <button className="save-review" onClick={() => setSaved(true)} type="button">
            {saved ? "已保存今日复盘" : "保存今日复盘"}
          </button>
        </section>
      </div>
    </main>
  );
}
