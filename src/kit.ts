import { code, tokenFor } from "./session";
import type { Card } from "./types";

export async function downloadKit() {
  const res = await fetch("/api/" + code + "/kit", {
    method: "POST",
    headers: { "x-host": tokenFor(code, "gm") },
  });
  if (!res.ok) throw Error();
  const { edition, index, deck, roster } = (await res.json()) as {
    edition: string;
    index: number;
    deck: Card[];
    roster: { num: number; lp: number }[];
  };
  // Text nodes only. Never export credentials, votes or transfer pins.
  const doc = document.implementation.createHTMLDocument("VERGE 進行台本");
  doc.documentElement.lang = "ja";
  const add = (el: HTMLElement, tag: string, value: string) => {
    const node = doc.createElement(tag);
    node.textContent = value;
    el.appendChild(node);
    return node;
  };
  add(
    doc.head,
    "style",
    "body{font:18px/1.7 sans-serif;margin:auto;padding:2em;max-width:50em}section{border-top:2px solid;padding:1em 0;break-inside:avoid}summary{cursor:pointer} @media print{details>*{display:block}section{break-before:page}}",
  );
  add(doc.body, "h1", "VERGE　紙進行用台本");
  // Do not infer a license for future or unverified lesson editions.
  if (edition === "2026.12-r1") {
    add(
      doc.body,
      "p",
      "VERGE 防災教育教材 2026.12-r1 — 若者防災協議会（公開元）。再録した教材は CC BY-SA 4.0（出典元の著作物・第三者素材・ブランド・ソフトウェアを除く）。",
    );
    const licenseLink = add(
      doc.body,
      "a",
      "CC BY-SA 4.0 — https://creativecommons.org/licenses/by-sa/4.0/",
    );
    licenseLink.setAttribute(
      "href",
      "https://creativecommons.org/licenses/by-sa/4.0/",
    );
    add(
      doc.body,
      "p",
      "再配布・翻案時はクレジット、ライセンスへのリンク、変更表示を保持し、翻案の共有時は継承条件に従ってください。",
    );
  }
  const rightsLink = add(
    doc.body,
    "a",
    "教材のライセンス・権利情報（教材版の適用状況を確認）",
  );
  rightsLink.setAttribute(
    "href",
    "https://github.com/YouthBosaiCouncil/VERGE/blob/main/worker/LESSONS-LICENSE.md",
  );
  add(
    doc.body,
    "p",
    "教材の防災監修と権利確認は別工程です。この権利情報の表示は監修・推奨を示すものではありません。",
  );
  add(
    doc.body,
    "p",
    edition +
      "　保存時点 " +
      new Date().toLocaleString("ja-JP") +
      "　設問 " +
      (index + 1),
  );
  add(
    doc.body,
    "p",
    "通信が切れたら、最後に公開した問題と得点を確認して以後は手動で進行。A/Bカードで一斉回答し、クイズのみ正解ごとに1 LP。得点が確認できないときは表彰を省略します。対話は各自で選んでから理由を話し合い、パスも認めます。",
  );
  add(
    doc.body,
    "p",
    roster.map((p) => "ペア " + p.num + "　" + p.lp + " LP").join(" ／ "),
  );
  add(
    doc.body,
    "p",
    "紙の得点表　ペア番号 ＿＿　開始時 ＿＿ LP　各問の得点 □ □ □ □ □ □ □ □ □　合計 ＿＿ LP",
  );
  deck.forEach((x, i) => {
    const part = add(doc.body, "section", "");
    add(
      part,
      "h2",
      i +
        1 +
        "　" +
        x.scene +
        " ／ " +
        (x.kind === "quiz" ? "防災クイズ" : "VERGEタイム"),
    );
    for (const line of [
      x.title,
      x.question,
      "A　" + x.options.A,
      "B　" + x.options.B,
    ])
      add(part, "p", line);
    const d = add(part, "details", "");
    d.setAttribute("open", "");
    add(d, "summary", "進行役用");
    for (const line of [
      x.answer ? "正解　" + x.answer : x.followup!,
      x.explanation,
      x.note,
      x.publisher + "　" + x.source,
    ])
      add(d, "p", line);
  });
  add(doc.body, "h2", "最後に、今日から始める備えを一つ決めましょう。");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      ['<!doctype html><meta charset="utf-8">', doc.documentElement.outerHTML],
      { type: "text/html;charset=utf-8" },
    ),
  );
  link.download = "VERGE-" + code + ".html";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
