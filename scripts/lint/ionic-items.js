import tsParser from "@typescript-eslint/parser";
import vue from "eslint-plugin-vue";
import vueParser from "vue-eslint-parser";
import findFilterPickers from "./find-filter-pickers.js";

export default [
  ...findFilterPickers,
  {
    files: ["**/*.vue"],
    languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
    plugins: { vue },
    rules: {
      "vue/no-restricted-syntax": ["error", {
        selector: "VElement[rawName='button']:has(VElement[name=/^ion-?label$/])",
        message: "Use <ion-item button> for a clickable Ionic label row, or <ion-card button> for a card. A plain button supplies browser typography.",
      }],
    },
  },
];
