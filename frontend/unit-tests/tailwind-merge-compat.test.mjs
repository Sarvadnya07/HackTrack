import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { twMerge } from "tailwind-merge";

const frontendRoot = path.resolve(import.meta.dirname, "..");

test("tailwindcss v3 and tailwind-merge v2 are paired compatibly", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(frontendRoot, "package.json"), "utf8"));
  const lock = JSON.parse(fs.readFileSync(path.join(frontendRoot, "package-lock.json"), "utf8"));
  const twMergeVer = lock.packages["node_modules/tailwind-merge"]?.version ?? "";
  const tailwindVer = lock.packages["node_modules/tailwindcss"]?.version ?? "";

  assert.match(tailwindVer, /^3\./, `Expected Tailwind CSS v3, got ${tailwindVer}`);
  assert.match(twMergeVer, /^2\./, `Expected tailwind-merge v2 for Tailwind v3, got ${twMergeVer}`);
  assert.equal(pkg.dependencies["tailwind-merge"], "2.6.1");
});

test("twMerge resolves Tailwind v3 class conflicts cleanly", () => {
  assert.equal(twMerge("p-4 p-2"), "p-2");
  assert.equal(twMerge("px-4 py-2 p-6"), "p-6");
  assert.equal(twMerge("md:p-4 md:p-8 lg:p-2"), "md:p-8 lg:p-2");
  assert.equal(twMerge("hover:bg-blue-500 hover:bg-red-500"), "hover:bg-red-500");
  assert.equal(twMerge("focus:ring-2 focus:ring-4"), "focus:ring-4");
  assert.equal(twMerge("text-slate-200 text-white bg-slate-900 bg-[#090e19]"), "text-white bg-[#090e19]");
  assert.equal(twMerge("h-[420px] h-[540px]"), "h-[540px]");
});
