import { test, expect, type Page } from "@playwright/test";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
const fit = async (p: Page) =>
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
test("one device • quiz, reflection, final score", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await fit(page);
  await click(page, "ひとりで体験する");
  await page.getByText("ない", { exact: true }).click();
  await click(page, "答え合わせ");
  await expect(page.getByText(/通電火災/)).toBeVisible();
  await fit(page);
  await click(page, "VERGEタイムへ");
  await page.getByText("近くの小学校の避難所").click();
  await click(page, "理由を考える");
  await click(page, "振り返りへ");
  await click(page, "結果を見る");
  await expect(page.locator("h1")).toContainText("0 LP");
  await click(page, "ホームに戻る");
  await expect(page.getByText("ひとりで体験する")).toBeVisible();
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
  await gm.goto("/");
  await click(gm, "ルームを作成");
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
  await click(gm, "クイズを始める");
  await a.getByText("ない", { exact: true }).click();
  await expect(a.locator(".note")).toContainText("回答 B");
  await a.getByText("ある", { exact: true }).click();
  await expect(a.locator(".note")).toContainText("回答 A");
  const connected = a.waitForEvent("websocket");
  await a.evaluate(() => window.dispatchEvent(new Event("test-disconnect")));
  await connected;
  await expect(a.locator("button.option").first()).toBeEnabled();
  await expect(a.locator(".note")).toContainText("回答 A");
  await a.reload();
  await expect(a.locator(".note")).toContainText("回答 A");
  await click(gm, "回答を締め切る");
  await click(gm, "閉じる");
  await b.getByText("ない", { exact: true }).click();
  await expect(gm.getByText("2 / 2 組が回答")).toBeVisible();
  await click(gm, "回答を締め切る");
  await expect(screen.locator(".note")).toContainText("締め切り");
  await expect(a.locator("button.option")).toHaveCount(0);
  await gm.reload();
  await click(gm, "正解を公開");
  await expect(a.locator(".note")).toContainText("+1 LP");
  await expect(b.locator(".note")).toContainText("+0 LP");
  await expect(screen.locator(".note")).toContainText("通電火災");
  await fit(a);
  await click(gm, "VERGEタイムへ");
  await expect(a.locator(".note")).toContainText("心の中");
  await fit(a);
  await click(gm, "話し合いを始める");
  await expect(screen.locator(".note")).toContainText("理由");
  await click(gm, "振り返りへ");
  await expect(a.locator("h1")).toContainText("受け入れ");
  await click(gm, "結果を見る");
  await expect(screen.locator("h1")).toContainText("1 組が正解");
  await expect(a.locator("h1")).toContainText("1 LP");
  await expect(b.locator("h1")).toContainText("0 LP");
  await a.close();
  await b.close();
});
