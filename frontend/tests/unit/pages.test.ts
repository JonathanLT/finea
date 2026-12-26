import { expect, it } from "vitest";

it("tests every page (034 SC-001)", () => {
  const pages = Object.keys(import.meta.glob("../../src/pages/*.tsx"));
  const tests = Object.values(
    import.meta.glob<string>("./*.test.tsx", { query: "?raw", import: "default", eager: true })
  ).join("\n");
  expect(pages.length).toBeGreaterThan(10);
  expect(pages.filter((page) => !tests.includes(page.replace(/tsx$/, "js")))).toEqual([]);
});
