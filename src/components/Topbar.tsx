import { Bell, Radio, Search, Settings } from "lucide-react";

export function Topbar() {
  return (
    <header className="topbar">
      <div className="searchbox">
        <Search size={21} />
        <input placeholder="搜索教程、脚本或功能..." />
      </div>
      <div className="top-actions">
        <button className="icon-button" type="button" aria-label="通知">
          <Bell size={21} />
        </button>
        <button className="icon-button" type="button" aria-label="在线状态">
          <Radio size={21} />
        </button>
        <button className="icon-button" type="button" aria-label="设置">
          <Settings size={21} />
        </button>
        <div className="avatar">李</div>
      </div>
    </header>
  );
}
