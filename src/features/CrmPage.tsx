import { Upload, UsersRound, Zap } from "lucide-react";
import { useState } from "react";
import { SectionHeader } from "../components/SectionHeader";
import { crmContacts } from "../data/mock";

export function CrmPage() {
  const [handledContacts, setHandledContacts] = useState<string[]>([]);

  return (
    <main className="page crm-page">
      <div className="wide-inner">
        <SectionHeader
          title="开始管理你的关系链"
          description="导入微信或社群联系人，快速开启激活、维护与扩圈任务。"
        />
        <section className="panel import-panel">
          <UsersRound size={32} />
          <div>
            <h3>关系数据先由用户主动导入</h3>
            <p>不触碰平台封闭 API，只管理你授权提供的信息。</p>
          </div>
          <button className="primary-button" type="button">
            <Upload size={18} />
            导入联系人
          </button>
        </section>
        <section className="contact-list">
          <div className="list-title">
            <Zap size={22} />
            <h3>激活任务</h3>
            <span>共 8 位</span>
          </div>
          {crmContacts.map((contact) => (
            <div className="soft-panel contact-row" key={contact.name}>
              <div className="contact-avatar">{contact.name.slice(0, 1)}</div>
              <div>
                <b>{contact.name}</b>
                <p>{contact.meta}</p>
              </div>
              <button
                className={handledContacts.includes(contact.name) ? "done" : ""}
                onClick={() => setHandledContacts((items) => [...items, contact.name])}
                type="button"
              >
                {handledContacts.includes(contact.name) ? "已加入任务" : contact.action}
              </button>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
