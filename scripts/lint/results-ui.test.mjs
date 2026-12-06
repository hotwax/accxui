import assert from "node:assert/strict";
import test from "node:test";
import { ESLint } from "eslint";
import root, { dbConfig } from "../../eslint.config.js";
import config from "./results-ui.js";

const engine = new ESLint({ overrideConfigFile: true, overrideConfig: config });
async function lint(source, filePath = "src/views/Find.vue") {
  const [r] = await engine.lintText(source, { filePath });
  assert.equal(r.fatalErrorCount, 0, JSON.stringify(r.messages));
  return r.messages.map(m => m.messageId);
}
const page = inner => `<template><ion-content><FindFilterCard/>${inner}</ion-content></template>`;
test("uses the reference results header for sorting and bulk selection", async () => {
  for(const bad of [
    '<ion-list-header><ion-select v-model="sort"/></ion-list-header>',
    '<ion-button @click="store.toggleSort()">Created date</ion-button>',
    '<ion-item><ion-checkbox :checked="allCurrentPageSelected"/></ion-item>',
    '<ion-button @click="toggleSelectMode">Select</ion-button>',
    '<ion-footer v-if="selectMode"><button>Archive</button></ion-footer>',
    '<ResultSortPopover v-model="sort"/>',
    '<FindResultsHeader :count-label="count"/>',
    '<FindResultsHeader :count-label="count" :select-mode="selectMode" />',
    '<FindResultsHeader><OrderSortPopover v-model="sort"/></FindResultsHeader>',
  ]) {assert.ok((await lint(page(bad))).length, bad);}
  assert.deepEqual(await lint(page('<FindResultsHeader :selectable="false" :count-label="count"><OrderSortPopover v-model="sort"/></FindResultsHeader>')), []);
  assert.deepEqual(await lint('<template><ion-content><ion-searchbar/><ion-select v-model="sort"/><ion-list/></ion-content></template>'), []);
  assert.ok((await lint('<template><ion-content><ion-card><ion-searchbar/></ion-card><ion-select v-model="sort"/><ion-list/></ion-content></template>')).includes("sort"));
  const native = '<ion-list-header><ion-checkbox v-if="selectMode" :checked="allSelected" :indeterminate="someSelected && !allSelected" aria-label="Select loaded records" @ionChange="selectAll"/><ion-label>{{ resultsSummary }}</ion-label><OrderSortPopover v-model="sort"/><ion-button @click="toggleSelectMode">{{ selectMode ? "Done" : "Select" }}</ion-button></ion-list-header>';
  assert.deepEqual(await lint(page(native)), []);
  assert.ok((await lint(page(native.replace(':indeterminate="someSelected && !allSelected"', '')))).includes("bulk"));
  assert.deepEqual(await lint(page('<ion-select v-model="filters.status"/><ion-checkbox v-for="item in rows" :checked="isSelected(item)"/>')), []);
  assert.deepEqual(await lint('<template><ion-list-header>History</ion-list-header><ion-select v-model="shippingMethod"/></template>'), []);
});
test("rejects dots in rendered fields and computed labels without autofixing them", async () => {
  for(const example of [
    '<template><p>{{ removed }} &middot; {{ added }}</p></template>',
    '<template><p>Units removed &bull; Units added</p></template>',
    '<template><p>{{ a }}<span aria-hidden="true">·</span>{{ b }}</p></template>',
    '<template><p>{{ a }} {{ b }}</p></template><style scoped>small::before { content: "•" }</style>',
    '<template><p>{{ [sku,id].join(" · ") }}</p></template>',
    '<template><p :title="`Removed ${count} · Added ${added}`"/></template>',
    '<template><ion-button aria-label="Select all • Apply"/></template>',
    '<script setup>const label = [x,y].join("\\u00b7")</script>',
  ]) {assert.ok((await lint(example)).includes("fields"), example);}
  assert.deepEqual(await lint('{"result":"{shown} · {total}"}', 'src/locales/en.json'), ["fields"]);
  assert.deepEqual(await lint('const label = [a,b].join(" • ");', 'src/utils/format.ts'), ["fields"]);
  assert.deepEqual(await lint('<template><p>1.25</p><p>• Check stock</p><p>2 · 3</p><p>••••</p></template><script setup>/* a · b */</script>'), []);
});
test("both shared ESLint exports enforce both rules", async () => {
  for(const rules of [root, dbConfig]) {
    const e = new ESLint({ overrideConfigFile: true, overrideConfig: rules });
    const c = await e.calculateConfigForFile("apps/example/src/views/Find.vue");
    for(const key of ["find-results-controls","no-dot-separator"]) {
      assert.equal(c.rules["accxui-ui/" + key][0], 2);
    }
  }
});
