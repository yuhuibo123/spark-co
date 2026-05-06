import type { Metadata } from "next";
import "../styles/global.css";
import "../components/SectionHeader.css";
import "../components/Sidebar.css";
import "../components/Topbar.css";
import "../features/ComposePage.css";
import "../features/ComposeWorkspace.css";
import "../features/ContextPage.css";
import "../features/CrmPage.css";
import "../features/HomePage.css";
import "../features/InspirationPage.css";
import "../features/ReflectPage.css";
import "../features/ReflectReview.css";

export const metadata: Metadata = {
  title: "Spark Co",
  description: "视频号 AI 教练工作台",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
