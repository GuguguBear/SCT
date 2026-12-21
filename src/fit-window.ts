import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";

let fitSeq = 0;

export async function fitWindowTo(selector: string, pad = 16) {
  const seq = ++fitSeq;
  const node = document.querySelector<HTMLElement>(selector);
  if (!node) return;
  const rect = node.getBoundingClientRect();
  const width = Math.ceil(Math.max(rect.width + pad, 280));
  const height = Math.ceil(rect.height + pad);
  const win = getCurrentWindow();
  const current = await win.innerSize().catch(() => null);
  const scale = await win.scaleFactor().catch(() => 1);
  if (seq !== fitSeq) return;
  if (current) {
    const currentWidth = current.width / scale;
    const currentHeight = current.height / scale;
    if (Math.abs(currentWidth - width) < 2 && Math.abs(currentHeight - height) < 2) return;
  }
  if (seq !== fitSeq) return;
  await win.setSize(new LogicalSize(width, height)).catch(() => undefined);
}
