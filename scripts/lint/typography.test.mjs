import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { newTypography, typography } from "./typography.js";

test("reject typography declarations across Vue, CSS and SCSS without flagging layout or Ionic color props", () => {
  const source = `<template><ion-item color="warning" style="margin:0;color:red" :style="[text, ok ? { fontWeight: 600 } : { gap: space }]"><ion-note>color: red</ion-note></ion-item></template>
<script setup lang="ts">const text = computed(() => ({fontSize: '2rem'}))</script>
<style scoped lang="scss">.row { gap: 1rem; background-color: white; & > span { font-variant-numeric: tabular-nums; } }</style>
<style>.other { --color: var(--ion-color-secondary); } /* font-size: 14px */</style>`;
  const props = (s, file) => typography(s, file).map(d => d.prop).sort();
  assert.deepEqual(props(`<template><ion-item :style="selected && { margin: '1rem' }" /></template><script setup>const selected = ref('item-1')</script>`, "Form.vue"), []);
  assert.deepEqual(props(source, "Form.vue"), ["--color", "color", "font-size", "font-variant-numeric", "font-weight"]);
  assert.deepEqual(props('.row {font: inherit; border-color: red; content: "color: red";}', "form.css"), ["font"]);
  assert.deepEqual(props('// color: green\n.row { &:focus { color: $foreground; line-height: 2; } }', "form.scss"), ["color", "line-height"]);
});

test("flags SVG labels in scalable viewports and leaves fixed artwork and unscaled labels alone", () => {
  const check = markup => typography(`<template>${markup}</template>`, "Chart.vue").map(d => d.prop);
  assert.deepEqual(check('<svg :viewBox="bounds"><g><text y="10"><tspan>{{ value }}</tspan></text></g></svg>'), ["SVG text"]);
  assert.deepEqual(check('<svg viewBox="0 0 100 50" width="100%" height="50"><svg width="16" height="16"><text>A</text></svg></svg>'), ["SVG text"]);
  assert.deepEqual(check('<svg viewBox="0 0 100 50" :width="width" height="50"><text>A</text></svg>'), ["SVG text"]);
  assert.deepEqual(check('<svg viewBox="0 0 16 16" width="16" height="16" style="width:100%"><text>A</text></svg>'), ["SVG text"]);
  assert.deepEqual(check('<svg width="16" height="16px" viewBox="0 0 16 16"><text>A</text></svg>'), []);
  assert.deepEqual(check('<svg><svg viewBox="0 0 100 100"><title>Stock</title><path d="M0 0" /></svg><text x="50%">50%</text></svg>'), []);
});

test("only new or modified declarations fail, even when equivalent overrides exist elsewhere", () => {
  const check = (old, next) => newTypography(typography(old, "test.css"), typography(next, "test.css")).map(d => d.prop);
  assert.deepEqual(check(".old{color:red}", ".old { color:red; padding:1rem }"), []);
  assert.deepEqual(check(".old{color:red}", ".new{color:red}"), ["color"]);
  assert.deepEqual(check(".old{color:red}", ".old{color:blue;font-size:12px}"), ["color", "font-size"]);
});

test("CLI checks new files, staged changes and committed PR changes against their base", t => {
  const cwd = mkdtempSync(path.join(tmpdir(), "accxui-typography-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd, stdio: "pipe" });
  const cli = fileURLToPath(new URL("./check-typography.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [cli, cwd, ...args], { encoding: "utf8" });
  git("init", "-q");
  mkdirSync(path.join(cwd, "src"));
  const write = (name, css) => writeFileSync(path.join(cwd, "src", name), css);
  write("theme.css", ".old { color: red }");
  git("add", "src");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD").toString().trim();
  write("theme.css", ".old { color: red; padding: 1rem }");
  write("New.vue", '<template><ion-label :style="{ fontSize: size }" /></template>');
  const working = run("HEAD");
  assert.equal(working.status, 1);
  assert.match(working.stderr, /New\.vue:1 .*"font-size"/);
  assert.doesNotMatch(working.stderr, /theme\.css/);
  assert.equal(run("HEAD", "--staged").status, 0);
  git("add", "src");
  write("New.vue", "<template><ion-note /></template>");
  assert.equal(run("HEAD").status, 0);
  assert.equal(run("HEAD", "--staged").status, 1);
  git("commit", "-qm", "branch change");
  git("restore", "src");
  assert.equal(run(base).status, 1);
});
