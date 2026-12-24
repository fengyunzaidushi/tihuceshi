import { useState } from "react";
import { Check, PenLine, Search } from "lucide-react";
import { Dialog } from "./dialog";

export function ModelPicker({ models, current, select, close }: {
  models: string[];
  current: string;
  select: (id: string) => void;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const filter = query.trim().toLowerCase();
  const matches = models.filter((id) => id.toLowerCase().includes(filter));

  return (
    <Dialog title="选择测试模型" close={close}>
      <div className="input-shell model-search">
        <Search size={17} />
        <input type="search" aria-label="搜索模型" placeholder="搜索模型 ID"
          autoComplete="off" spellCheck={false} value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing && matches.length) {
              select(matches[0]);
            }
          }} />
      </div>
      <div className="model-summary">
        <span role="status">{filter ? `匹配 ${matches.length} / ${models.length} 个模型` : `已获取 ${models.length} 个模型`}</span>
        <button type="button" className="text-button" onClick={() => select("")}>
          <PenLine size={14} />自定义模型 ID
        </button>
      </div>
      <div className="model-list" key={filter}>
        {matches.map((id) => (
          <button key={id} type="button" aria-pressed={current === id} onClick={() => select(id)}>
            <span>{id}</span>{current === id && <Check size={17} />}
          </button>
        ))}
        {!matches.length && <p>没有匹配的模型，请换个关键词或手动输入模型 ID。</p>}
      </div>
    </Dialog>
  );
}
