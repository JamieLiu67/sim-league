import { buildView } from "./model.ts";
import { mount } from "./render.ts";
import type { Ledger } from "./types.ts";
import "./styles.css";

const root = document.querySelector<HTMLElement>("#app");

async function main(): Promise<void> {
  if (!root) return;
  try {
    const url = new URL("data/ledger.json", document.baseURI);
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`ledger ${response.status}`);
    const ledger = (await response.json()) as Ledger;
    mount(root, buildView(ledger));
  } catch (error) {
    console.error(error);
    root.replaceChildren();
    const message = document.createElement("p");
    message.className = "boot";
    message.textContent = "账本没有加载出来。请稍后再打开这个页面。";
    root.append(message);
  }
}

void main();
