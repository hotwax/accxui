import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import fullConfig, { dbConfig } from "../../eslint.config.js";
import findFilters from "./find-filter-pickers.js";

const ruleId = "find-page/modal-picker-item";
const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: findFilters });
const view = "src/views/FindOrders.vue";

async function violations(template, filename = view) {
  const [result] = await eslint.lintText(`<template>${template}</template>`, { filePath: filename });
  assert.equal(result.fatalErrorCount, 0);

  return result.messages.filter(m => m.ruleId === ruleId).length;
}

test("the app build, framework and standalone configs all enforce the same rule", async () => {
  for(const config of [dbConfig, fullConfig, findFilters]) {
    const lint = new ESLint({ overrideConfigFile: true, overrideConfig: config });
    for(const filename of [view, `apps/example/${view}`]) {
      assert.equal((await lint.calculateConfigForFile(filename)).rules[ruleId][0], 2);
    }
  }
});

test("find fields require an interactive item with a detail chevron", async () => {
  for(const card of ["SearchFilterCard", "find-filter-card", "UniformFilterLayout"]) {
    assert.equal(await violations(`<${card}><div><IonButton @click="selectProduct" /></div></${card}>`), 1);
  }
  assert.equal(await violations("<Queue><template #filters><button @click=\"pick\" /></template></Queue>"), 1);
  assert.equal(await violations("<ion-button @click=\"pick\" />", "src/components/ProductFilterItem.vue"), 1);
  assert.equal(await violations("<ion-input readonly @click=\"pick\" />", "src/components/TransferFiltersContent.vue"), 1);
  assert.equal(await violations("<div class=\"filter-controls\"><ion-item button :detail=\"false\" /></div>"), 1);
  assert.equal(await violations("<ion-modal trigger=\"facility\"/><div class=\"filter-grid\"><ion-item detail id=\"facility\" /></div>"), 1);
});

test("fields, reset and submit controls, action slots and overlay contents remain usable", async () => {
  assert.equal(await violations(`
    <SearchFilterCard>
      <IonItem button detail @click="pick"><ion-label>Product<p>{{ selected }}</p></ion-label></IonItem>
      <ion-select /><ion-input @click="trackFocus" /><button type="reset" /><button type="submit" />
      <ion-button :id="calendarId" /><ion-popover :trigger="calendarId"><ion-button @click="apply" /></ion-popover>
      <ion-modal><div class="filter-grid"><ion-button @click="close" /></div></ion-modal>
      <ion-button id="dates" /><ion-popover :trigger="'dates'" />
      <template #actions><ion-button @click="exportRows" /></template>
    </SearchFilterCard>
    <ion-toolbar><ion-button @click="createOrder" /></ion-toolbar>
  `), 0);
});
