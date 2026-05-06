import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import type { ModuleId } from "../types";

type LayoutProps = {
  active: ModuleId;
  children: ReactNode;
  onNavigate: (id: ModuleId) => void;
};

export function Layout({ active, children, onNavigate }: LayoutProps) {
  return (
    <div className="app-shell">
      <Sidebar active={active} onNavigate={onNavigate} />
      <div>
        <Topbar />
        {children}
      </div>
    </div>
  );
}
