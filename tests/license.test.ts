import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { lesson } from "../worker/content";

const read = (path: string) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("software and educational content have separate license notices", () => {
  expect(JSON.parse(read("package.json")).license).toBe("Apache-2.0");
  expect(read("public/licenses/Apache-2.0.txt")).toBe(read("LICENSE"));
  expect(read("public/licenses/NOTICE.txt")).toBe(read("NOTICE"));
  expect(lesson.rights).toContain("CC BY-SA 4.0");
  expect(read("worker/lessons.json.license")).toContain(
    "SPDX-License-Identifier: CC-BY-SA-4.0",
  );
  expect(read("worker/LESSONS-LICENSE.md")).toContain(lesson.edition);
  const publicNotice = read("public/licenses/VERGE-educational-content.txt");
  expect(publicNotice).toContain(lesson.edition);
  expect(publicNotice).toContain(
    "https://creativecommons.org/licenses/by-sa/4.0/",
  );
});
