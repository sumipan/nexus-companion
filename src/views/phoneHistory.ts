import { getHistory, onHistoryChange, type HistoryEntry } from "../state/messageHistory.ts";

/**
 * Phone-side (Even app WebView) list of messages received since launch,
 * newest first, with the full text (the glass view truncates long messages).
 */

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatReceivedAt(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function renderEntry(entry: HistoryEntry): HTMLElement {
  const item = document.createElement("div");
  item.style.cssText = "padding:10px 0;border-bottom:1px solid #ddd";
  const time = document.createElement("div");
  time.style.cssText = "font:12px/1.4 monospace;color:#666";
  time.textContent = formatReceivedAt(entry.receivedAt);
  const body = document.createElement("div");
  body.style.cssText = "font:16px/1.5 sans-serif;white-space:pre-wrap;word-break:break-word";
  body.textContent = entry.text;
  item.append(time, body);
  return item;
}

/** Create the history section and keep it in sync with received messages. */
export function mountPhoneHistory(parent: HTMLElement): void {
  const section = document.createElement("section");
  section.style.cssText = "padding:12px;color:#000;background:#fff";
  const heading = document.createElement("h2");
  heading.style.cssText = "margin:0 0 4px;font:bold 15px/1.4 sans-serif";
  heading.textContent = "メッセージ（起動後に受信）";
  const list = document.createElement("div");
  section.append(heading, list);
  parent.appendChild(section);

  const render = (): void => {
    const entries = getHistory();
    if (entries.length === 0) {
      const empty = document.createElement("div");
      empty.style.cssText = "padding:10px 0;font:14px/1.4 sans-serif;color:#666";
      empty.textContent = "まだ受信していません";
      list.replaceChildren(empty);
      return;
    }
    list.replaceChildren(...entries.map(renderEntry));
  };
  render();
  onHistoryChange(render);
}
