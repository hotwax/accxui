import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import fullConfig, { dbConfig } from "../../eslint.config.js";
import config from "./modal-layout.js";

const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config });
const header = `<IonHeader><IonToolbar>
  <IonButtons slot="start"><IonButton @click="cancel" :aria-label="t('Close')">
    <IonIcon slot="icon-only" :icon="closeOutline" />
  </IonButton></IonButtons><IonTitle>Pick</IonTitle></IonToolbar></IonHeader>`;
const fab = "<ion-fab slot=\"fixed\" vertical=\"bottom\" horizontal=\"end\"><ion-fab-button @click=\"apply\"><ion-icon :icon=\"checkmarkOutline\"/></ion-fab-button></ion-fab>";
async function messages(body, name = "FacilityModal") {
  const [result] = await eslint.lintText(`<template>${body}</template>`, { filePath: `src/components/${name}.vue` });
  assert.equal(result.fatalErrorCount, 0);

  return result.messages.map(m => m.messageId);
}
test("the facility selector and a read-only modal follow the skill", async () => {
  assert.deepEqual(await messages(`${header }<ion-content>${ fab }</ion-content>`), []);
  assert.deepEqual(await messages(`${header }<ion-content><ion-button @click='download'>Export</ion-button></ion-content>`), []);
});
test("flags the original text Cancel and toolbar Apply, including inside an inline modal", async () => {
  const old = "<ion-header><ion-toolbar><ion-buttons slot=\"start\"><ion-button @click=\"cancel\">Cancel</ion-button></ion-buttons><ion-title>Pick</ion-title><ion-buttons slot=\"end\"><ion-button @click=\"apply\">Apply</ion-button></ion-buttons></ion-toolbar></ion-header><ion-content/>";
  assert.deepEqual(await messages(old), ["close", "primary"]);
  assert.deepEqual((await messages(`<ion-page><ion-modal :is-open="open">${old}</ion-modal></ion-page>`, "Find")).sort(), ["close","inline","primary"]);
});
test("flags missing frames, inaccessible close buttons and misplaced primary actions", async () => {
  assert.deepEqual(await messages(`<ion-page>${header}<ion-content/></ion-page>`), ["frame"]);
  assert.deepEqual(await messages(`${header.replace(":aria-label=\"t('Close')\"", "") }<ion-content/>`), ["close"]);
  assert.deepEqual(await messages(`${header }<ion-content/>${ fab}`), ["fab"]);
  assert.deepEqual(await messages(`${header }<ion-content/><ion-footer><ion-toolbar><ion-buttons><ion-button @click='applySelection'>Apply</ion-button></ion-buttons></ion-toolbar></ion-footer>`), ["primary"]);
});
test("preserves page toolbars, native datetime buttons, trigger pickers and secondary actions", async () => {
  assert.deepEqual(await messages("<ion-page><ion-header><ion-toolbar><ion-title>Find</ion-title></ion-toolbar></ion-header><ion-content/></ion-page>", "Orders"), []);
  assert.deepEqual(await messages("<ion-datetime-button datetime=\"when\"/><ion-modal><ion-datetime id=\"when\" /></ion-modal>", "Dates"), []);
  assert.deepEqual(await messages(`<ion-modal trigger="pick">${header}<ion-content/></ion-modal>`, "Find"), []);
});
test("the full config and app build config provide editor feedback", async () => {
  for(const cfg of [fullConfig, dbConfig]) {
    const result = await new ESLint({ overrideConfigFile: true, overrideConfig: cfg }).calculateConfigForFile("src/components/FacilityModal.vue");
    assert.equal(result.rules["modal/layout"][0], 1);
  }
});
