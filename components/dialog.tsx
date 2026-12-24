import { useEffect, useRef, type ReactNode } from "react";
import { ChevronRight, History, Trash2, X } from "lucide-react";
import { summarize, type Report } from "@/lib/benchmark";

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="dialog-content">
        <div className="card-heading">
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="icon-button" onClick={close} aria-label="关闭"><X size={20} /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Guide() {
  return (
    <div className="guide">
      <h3>1. 连接中转站</h3>
      <p>填写可信中转站提供的 Base URL 和 API Key。只填域名时会自动补上 <code>/v1/chat/completions</code>，填写带路径的地址时会补上 <code>/chat/completions</code>。</p>
      <p>也可以直接填写完整的接口地址。使用 Responses API 时，请填写以 <code>/v1/responses</code> 结尾的完整地址。</p>
      <p>使用 HTTPS，本机调试可使用 HTTP 的 localhost 或 127.0.0.1。中转站需允许浏览器跨域访问（CORS），并支持非流式请求。</p>
      <h3>2. 选择模型与题目</h3>
      <p>预设模型名仅供选择，实际可用的模型和 ID 取决于中转站。若有不同的命名，可选择「自定义模型 ID」。</p>
      <p>可切换题库版本，点击眼睛查看题目和答案。点击「单测」只发送该题，点击「开始测试」依次发送全部已选题目。每题独立请求一次，可能产生 API 费用。</p>
      <h3>3. 解读结果</h3>
      <p>客观题会去除首尾空白，再与指定答案逐字比对。额外的解释或格式偏差也会影响得分。绘图题需查看图片并手动评判。请求错误、未完成和待评判题不计入通过率。</p>
      <p>建议在不同接口使用相同的模型 ID 和题库多次测试。有两份报告对相同题目评分后，可在「同题对比」查看差异。只比较提示词和参考答案均相同的已评分题。</p>
      <p>返回模型名由服务方提供，得分与模型名均不能单独证明模型身份或降智。</p>
      <h3>隐私与存储</h3>
      <p>请求由浏览器直接发往填写的地址。测试时密钥保存在当前标签页的会话存储中，点击「重置」可立即清除。请勿使用不可信的地址或在共享设备上保留密钥。</p>
      <p>最近 20 次测试报告仅存于本机浏览器，可在历史记录中删除。报告含中转站域名和模型回答，不含密钥字段。</p>
    </div>
  );
}

export function HistoryList({ reports, remove, view }: {
  reports: Report[]; remove: (id: string) => void; view: (report: Report) => void;
}) {
  if (!reports.length) return (
    <div className="empty-history"><History size={34} /><h3>暂无测试记录</h3><p>完成一次测试后，可在这里回看报告。</p></div>
  );

  return (
    <div className="history">
      <p>仅在本机保留最近 20 次报告</p>
      {reports.map((report) => {
        const { graded, passed, manual, errors } = summarize(report.results);
        return (
          <div key={report.id} className="history-row">
            <button className="history-open" onClick={() => view(report)}>
              <span>
                <strong>{report.model} · {report.host}</strong>
                <small>{report.bank} · {new Date(report.started).toLocaleString("zh-CN", { hour12: false })}</small>
              </span>
              <span className="history-score">{graded ? `通过 ${passed}/${graded}` : manual ? "待评判" : errors ? "请求失败" : "已停止"}</span>
              <ChevronRight size={16} />
            </button>
            <button className="icon-button" onClick={() => remove(report.id)} aria-label={`删除记录 ${report.model}`} title="删除记录">
              <Trash2 size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
