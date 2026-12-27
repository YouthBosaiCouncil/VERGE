import * as z from "zod/mini";
import raw from "./lessons.json";
const field = z.string().check(z.minLength(1));
const shared = {
  id: field,
  scene: field,
  title: field,
  question: field,
  options: z.strictObject({ A: field, B: field }),
  explanation: field,
  source: z.string().check(z.startsWith("https://")),
  publisher: field,
  note: field,
  short: z.boolean(),
};
const card = z.discriminatedUnion("kind", [
  z.strictObject({
    ...shared,
    kind: z.literal("quiz"),
    answer: z.enum(["A", "B"]),
  }),
  z.strictObject({ ...shared, kind: z.literal("dialogue"), followup: field }),
]);
export const lesson = z
  .strictObject({
    edition: field,
    checked: field,
    rights: field,
    status: z.enum(["review", "approved"]),
    items: z.array(card),
  })
  .parse(raw);
if (new Set(lesson.items.map((x) => x.id)).size !== lesson.items.length)
  throw Error("設問IDの重複");
export type Item = (typeof lesson.items)[number];
