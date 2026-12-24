import { useState } from "react";
import {
  Bike, Brain, Calculator, Check, ChevronDown, ClipboardCheck, CodeXml,
  Copy, Eye, Layers, ListChecks, Play, TextSearch,
} from "lucide-react";
import { banks, topics, type Bank, type Question } from "@/lib/banks";

const icons = {
  drawing: Bike,
  logic: Brain,
  math: Calculator,
  code: CodeXml,
  instruction: ListChecks,
  text: TextSearch,
};

export function TopicIcon({ question }: { question: Question }) {
  const Icon = icons[question.topic];
  return <span className={`topic-icon ${question.topic}`}><Icon size={21} strokeWidth={1.9} /></span>;
}

export function QuestionList({
  bank, selected, running, changeBank, onSelect, preview, single,
}: {
  bank: Bank;
  selected: string[];
  running: boolean;
  changeBank: (bank: Bank) => void;
  onSelect: (ids: string[]) => void;
  preview: (question: Question) => void;
  single: (question: Question) => void;
}) {
  const all = selected.length === bank.questions.length;
  return (
    <section className="card questions" aria-labelledby="questions-title">
      <div className="card-heading">
        <h2 id="questions-title"><Layers />测试题库</h2>
        <label className="bank-select">
          <select
            aria-label="切换题库版本"
            disabled={running}
            value={bank.version}
            onChange={(e) => changeBank(banks.find((item) => item.version === e.target.value)!)}
          >
            {banks.map(({ name, version }) => (
              <option key={version} value={version}>{name} {version}</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </label>
        <div className="selection">
          <span>已选 <b>{selected.length}</b> / {bank.questions.length}</span>
          <button type="button" className="text-button" disabled={running}
            onClick={() => onSelect(all ? [] : bank.questions.map((q) => q.id))}>
            {all ? "取消全选" : "全选"}
          </button>
        </div>
      </div>
      <ul className="question-list">
        {bank.questions.map((question) => {
          const { id, title, topic } = question;
          const checked = selected.includes(id);
          return (
            <li key={id}>
              <label className="choice">
                <span className="checkbox">
                  <input
                    type="checkbox" aria-label={`选择${title}`}
                    checked={checked} disabled={running}
                    onChange={() => onSelect(checked ? selected.filter((item) => item !== id) : [...selected, id])}
                  />
                  <Check size={13} strokeWidth={3.2} />
                </span>
                <TopicIcon question={question} />
                <span className="choice-info">
                  <span className="question-name">{title}</span>
                  <span className="tag">{topics[topic]}</span>
                </span>
              </label>
              <div className="question-actions">
                <button type="button" className="icon-button preview" aria-label={`查看题目：${title}`}
                  title="查看题目" onClick={() => preview(question)}>
                  <Eye size={18} />
                </button>
                <button type="button" className="small-button single" disabled={running}
                  aria-label={`单独测试：${title}`} onClick={() => single(question)}>
                  <Play size={13} strokeWidth={2.1} /><span>单测</span>
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function QuestionPreview({ question, single, running }: {
  question: Question; single: () => void; running: boolean;
}) {
  const [copy, setCopy] = useState("复制提示词");
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(question.prompt);
      setCopy("已复制");
    } catch {
      setCopy("请手动复制");
    }
  }

  return (
    <>
      <div className="preview-heading"><TopicIcon question={question} />
        <h3>{question.title}</h3><span className="tag">{topics[question.topic]}</span>
      </div>
      <pre className="content-block">{question.prompt}</pre>
      <div className="explanation">
        <h4>{question.answer === null ? "人工评判要点" : "参考答案"}</h4>
        {question.answer !== null && <code>{question.answer}</code>}
        <p>{question.explanation}</p>
      </div>
      <div className="dialog-actions">
        <button type="button" className="small-button" onClick={copyPrompt}>
          {copy === "已复制" ? <ClipboardCheck /> : <Copy />}{copy}
        </button>
        <button type="button" className="primary" onClick={single} disabled={running}>
          <Play fill="currentColor" />单独测试
        </button>
      </div>
    </>
  );
}
