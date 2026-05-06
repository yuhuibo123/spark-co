import { CircleHelp, Settings } from "lucide-react";
import { navItems } from "../data/product";
import type { ModuleId } from "../types";

type SidebarProps = {
  active: ModuleId;
  onNavigate: (id: ModuleId) => void;
};

export function Sidebar({ active, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div>
          <h1>Spark Co</h1>
          <p>AI Video Coach</p>
        </div>
      </div>

      <nav className="nav-list">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              className={`nav-item ${isActive ? "is-active" : ""}`}
              key={item.id}
              onClick={() => onNavigate(item.id)}
              type="button"
            >
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button className="nav-item" type="button">
          <CircleHelp size={20} />
          <span>帮助中心</span>
        </button>
        <button className="nav-item" type="button">
          <Settings size={20} />
          <span>系统设置</span>
        </button>
      </div>
    </aside>
  );
}
