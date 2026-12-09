import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";
import rootConfig, { dbConfig } from "../../eslint.config.js";
import config from "./single-select-list.js";

const lint = new ESLint({ overrideConfigFile: true, overrideConfig: config });
async function errors(html, script = "") {
  const [result] = await lint.lintText(`<template>${html}</template><script setup>${script}</script>`, { filePath: "src/views/Example.vue" });
  assert.equal(result.fatalErrorCount, 0);

  return result.messages.filter(m => m.ruleId === "ionic-list/single-select-radio").length;
}

test("rejects button pickers, hand-built selection state and non-Ionic radio lists", async () => {
  for(const row of [
    "<ion-item v-for=\"user in users\" @click=\"select(user)\"/>",
    "<IonItem v-for=\"user in users\" @click=\"useAccount(user)\" />",
    "<ion-radio-group v-for=\"u in users\" v-model=\"selected\"><ion-item><ion-radio :value=\"u.id\"/></ion-item></ion-radio-group>",
    "<button @click=\"selectedId = user.id\"/>",
    "<ion-checkbox v-for=\"u in users\" :checked=\"selectedId === u.id\"/>",
    "<li role=\"radio\" aria-checked=\"false\"/>", "<input type=\"radio\"/>", "<ion-radio/>",
    "<div role=\"listbox\"><div role=\"option\"/></div>",
  ]) {assert.equal(await errors(`<ion-list>${row}</ion-list>`, "function useAccount(user) { modalController.dismiss({ user }, \"confirm\") }"), 1, row);}
});

test("accepts grouped Ionic radio rows, multi-selects, drill-down and ordinary actions", async () => {
  for(const list of [
    "<IonList><IonRadioGroup v-model=\"id\"><IonItem><IonRadio value=\"\"/></IonItem><IonItem v-for=\"u in users\"><IonRadio :value=\"u.id\"/></IonItem></IonRadioGroup></IonList>",
    "<ion-list><ion-radio-group><ion-item v-for=\"u in users\" @click=\"select(u)\"><ion-radio :value=\"u.id\"/></ion-item></ion-radio-group></ion-list>",
    "<ion-list><ion-item v-for=\"u in users\"><ion-checkbox :checked=\"ids.includes(u.id)\"/></ion-item></ion-list>",
    "<ion-list><ion-item v-for=\"u in users\" @click=\"openDetails(u)\"/></ion-list>",
    "<ion-list><ion-item v-for=\"u in users\" @click=\"selectUser(u)\"/></ion-list>",
    '<ion-list><ion-item v-for="u in users" @click="selectProfile(u)"><ion-checkbox :checked="selection[u.id] === true"/></ion-item></ion-list>',
    "<ion-list><ion-item button @click=\"openPicker()\"/></ion-list>",
    "<ion-list><ion-item button @click=\"dismiss('retry')\"/></ion-list>",
    "<div role=\"listbox\" aria-multiselectable=\"true\"><div role=\"option\"/></div>",
  ]) {assert.equal(await errors(list, "function selectProfile(u) { router.replace(u.path) } function openDetails(u) { selectedStyle.value = u; loadVariants(u.id) } function selectUser(u) { selectedIds.value.push(u.id) }"), 0, list);}
});

test("shared and application ESLint configs both enforce the rule as an error", async () => {
  for(const cfg of [rootConfig, dbConfig]) {
    const actual = await new ESLint({ overrideConfigFile: true, overrideConfig: cfg }).calculateConfigForFile("src/components/Example.vue");
    assert.equal(actual.rules["ionic-list/single-select-radio"][0], 2);
  }
});
