import { readFileSync } from "node:fs";
const secret =
  process.env.GM_KEY ||
  readFileSync(
    process.env.VERGE_TEST_URL === "https://verge-event.wakabo.workers.dev"
      ? ".dev.vars.review"
      : ".dev.vars",
    "utf8",
  )
    .match(/^GM_KEY=(.+)$/m)![1]
    .trim();
async function launch(p: Page, solo = false) {
  await p.goto("/");
  await click(p, solo ? "ひとりで体験する" : "ルームを作成");
  if (solo) await p.getByText("標準版").click();
  await p.locator("#secret").fill(secret);
  await click(p, solo ? "体験を始める" : "待機室を開く");
}
import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
const fit = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
test("license notices are discoverable and available at 320px", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await fit(page);
  const link = page.getByRole("link", { name: "ライセンス", exact: true });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "/licenses/VERGE-educational-content.txt",
  );
  const notice = await request.get("/licenses/VERGE-educational-content.txt");
  expect(notice.ok()).toBe(true);
  expect(await notice.text()).toContain("CC BY-SA 4.0");
  const software = await request.get("/licenses/Apache-2.0.txt");
  expect(software.ok()).toBe(true);
  expect(await software.text()).toContain("Apache License");
});
test("solo full 14 scenes at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await launch(page, true);
  const order = "qdqqddqqqqqdqd";
  for (const [i, type] of [...order].entries()) {
    await expect(page.locator(".eyebrow span")).toHaveText(i + 1 + " / 14");
    await fit(page);
    await page.locator("button.option").first().click();
    if (type === "q") {
      await click(page, "答え合わせ");
      await expect(page.locator(".note")).toContainText("正解は");
    } else {
      await click(page, "理由を考える");
      await click(page, "振り返りへ");
    }
    await fit(page);
    await click(page, i === 13 ? "結果を見る" : "次の場面へ");
  }
  await expect(page.locator("h1")).toContainText("獲得ポイント");
  await click(page, "ホームに戻る");
});
test("GM + projection + two pairs • change vote, reload, lock, reveal, dialogue", async ({
  page: gm,
  browser,
  baseURL,
}) => {
  const a = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  // Close just the first live connection after an acknowledged vote.
  await a.addInitScript(() => {
    window.WebSocket = new Proxy(window.WebSocket, {
      construct(target, args) {
        const socket = Reflect.construct(target, args);
        window.addEventListener("test-disconnect", () => socket.close(), {
          once: true,
        });
        return socket;
      },
    });
  });
  const b = await browser.newPage({ baseURL });
  await launch(gm);
  const code = await gm.locator(".code").innerText();
  const [screen] = await Promise.all([
    gm.waitForEvent("popup"),
    gm.getByText("投影画面を開く").click(),
  ]);
  await expect(screen.locator(".bigcode")).toHaveText(code);
  await a.goto("/?join=" + code);
  await click(a, "参加する");
  await expect(a.locator("h1")).toContainText("ペア 1");
  await b.goto("/");
  await click(b, "ルームに参加");
  await b.locator("#code").fill(code.toLowerCase());
  await click(b, "参加する");
  await expect(gm.getByText("2 組が参加中")).toBeVisible();
  await click(gm, "ゲームを始める");
  await expect(a.locator(".note")).toContainText("心の中");
  await click(gm, "話し合いを始める");
  await expect(screen.locator(".note")).toContainText("理由");
  await click(gm, "振り返りへ");
  await click(gm, "次の場面へ");
  await click(gm, "一時停止");
  await expect(a.locator("h1")).toContainText("一時停止");
  await click(gm, "再開");

  await a.getByText("急いで玄関の外に飛び出す", { exact: true }).click();
  await expect(a.locator(".note")).toContainText("回答 A");
  await a.getByText("丈夫な机の下で頭を守る", { exact: true }).click();
  await expect(a.locator(".note")).toContainText("回答 B");
  const connected = a.waitForEvent("websocket");
  await a.evaluate(() => window.dispatchEvent(new Event("test-disconnect")));
  await connected;
  await expect(a.locator("button.option").first()).toBeEnabled();
  await expect(a.locator(".note")).toContainText("回答 B");
  await a.reload();
  await expect(a.locator(".note")).toContainText("回答 B");
  await click(gm, "回答を締め切る");
  await click(gm, "閉じる");
  await b.getByText("急いで玄関の外に飛び出す", { exact: true }).click();
  await expect(gm.getByText("2 / 2 組が回答")).toBeVisible();
  await click(gm, "回答を締め切る");
  await expect(screen.locator(".note")).toContainText("締め切り");
  await expect(a.locator("button.option")).toHaveCount(0);
  await gm.reload();
  await click(gm, "正解を公開");
  await expect(a.locator(".note")).toContainText("+1 LP");
  await expect(b.locator(".note")).toContainText("+0 LP");

  for (const answer of ["B", "A"]) {
    await click(gm, "次の場面へ");
    await a
      .locator("button.option")
      .nth(answer === "A" ? 0 : 1)
      .click();
    await b
      .locator("button.option")
      .nth(answer === "A" ? 0 : 1)
      .click();
    await expect(gm.getByText("2 / 2 組が回答")).toBeVisible();
    await click(gm, "回答を締め切る");
    await click(gm, "正解を公開");
  }
  await click(gm, "次の場面へ");
  await click(gm, "話し合いを始める");
  await click(gm, "振り返りへ");
  await expect(a.locator("h1")).toContainText("受け入れ");
  await click(gm, "結果を見る");
  await expect(screen.locator("h1")).toContainText("全3問");
  await expect(a.locator("h1")).toContainText("3 LP");
  await expect(b.locator("h1")).toContainText("2 LP");
  await a.close();
  await b.close();
});
test("event controls • paper, transfer, export and invalidation", async ({
  page: gm,
  browser,
  baseURL,
}) => {
  const a = await browser.newPage({ baseURL });
  const b = await browser.newPage({ baseURL });
  await launch(gm);
  const code = await gm.locator(".code").innerText();
  await a.goto("/?join=" + code);
  await click(a, "参加する");
  await expect(a.locator("h1")).toContainText("ペア 1");
  await gm.locator("summary").click();
  await click(gm, "紙で参加するペアを追加");
  await expect(gm.getByText("2 組が参加中")).toBeVisible();
  await click(gm, "再参加番号を発行");
  const pin = (await gm.getByText(/再参加番号 [A-F0-9]{8}/).innerText())
    .split(" ")[1]
    .slice(0, 8);
  await b.goto("/?join=" + code);
  await b.locator("dialog summary").click();
  await b.locator("#pin").fill(pin);
  await click(b, "参加する");
  await expect(b.locator("h1")).toContainText("ペア 1");
  await expect(a.getByRole("status")).toContainText("利用できません");
  const event = gm.waitForEvent("download");
  await click(gm, "紙進行用の台本を保存");
  const kit = readFileSync(await (await event).path(), "utf8");
  expect(kit.includes(pin) || kit.includes(secret)).toBe(false);
  expect(kit).toContain("通電火災");
  expect(kit).toContain("worker/LESSONS-LICENSE.md");
  expect(kit).toContain("教材のライセンス・権利情報");
  expect(kit).toContain("CC BY-SA 4.0");
  expect(kit).toContain("https://creativecommons.org/licenses/by-sa/4.0/");
  expect(kit).toContain("若者防災協議会（公開元）");
  await click(gm, "ゲームを始める");
  await click(gm, "スキップ");
  await click(gm, "実行する");
  await b.locator("button.option").last().click();
  await click(gm, "B");
  await expect(gm.getByText("2 / 2 組が回答")).toBeVisible();
  await click(gm, "回答を締め切る");
  await click(gm, "正解を公開");
  await expect(b.locator(".status")).toContainText("1 LP");
  await click(gm, "無効化");
  await click(gm, "実行する");
  await expect(b.locator(".status")).toContainText("0 LP");
  await click(gm, "途中終了");
  await click(gm, "実行する");
  await expect(b.locator("h1")).toContainText("0 LP");
  await a.close();
  await b.close();
});
