import assert from "node:assert/strict";
import test from "node:test";
import { ESLint } from "eslint";
import root, { dbConfig, inputOutline } from "../../eslint.config.js";

test("Ionic text fields have an explicit outline, including after prop forwarding", async () => {
  const lint = new ESLint({ overrideConfigFile: true, overrideConfig: [inputOutline] });
  for(const [tag, count] of [
    ['<ion-textarea />', 1], ['<IonInput fill="solid"/>', 1], ['<IonTextarea :fill="appearance"/>', 1],
    ['<ion-input fill="outline" v-bind="attrs"/>', 1], ['<ion-input><ion-button fill="outline"/></ion-input>', 1],
    ['<IonInput fill="outline"/>', 0], ['<ion-textarea v-bind="attrs" :fill="\'outline\'"/>', 0],
    ['<ion-searchbar/><ion-select/><ion-checkbox/><input type="file"/>', 0],
  ]) {
    const [result] = await lint.lintText(`<template><div>${tag}</div></template>`, { filePath: "src/Form.vue" });
    assert.equal(result.fatalErrorCount, 0);
    assert.equal(result.messages.filter(m => m.ruleId === "ionic-form/outlined-input").length, count, tag);
  }
  for(const config of [root, dbConfig]) {
    const c = await new ESLint({ overrideConfigFile: true, overrideConfig: config }).calculateConfigForFile("apps/inventory/src/Form.vue");
    assert.equal(c.rules["ionic-form/outlined-input"][0], 2);
  }
});
