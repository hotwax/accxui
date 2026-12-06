import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const rule = {
  meta: { type: "problem", schema: [], messages: {
    outline: 'Use fill="outline" on Ionic inputs and textareas. Place the field where its outline and label are fully visible.',
  } },
  create(context) {
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        if(!["ioninput", "iontextarea"].includes(node.name.toLowerCase().replaceAll("-", ""))) {return;}
        // A later v-bind can override an earlier fill.
        const fill = node.startTag.attributes.findLast(attr => attr.directive
          ? attr.key.name.name === "bind" && (attr.key.argument?.type !== "VIdentifier" || attr.key.argument.name === "fill")
          : attr.key.name === "fill");
        const outlined = fill?.directive
          ? fill.key.argument?.name === "fill" && fill.value?.expression?.value === "outline"
          : fill?.value?.value === "outline";
        if(!outlined) {context.report({ node: node.startTag, messageId: "outline" });}
      },
    });
  },
};

export const inputOutline = {
  files: ["**/*.vue"],
  languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  plugins: { "ionic-form": { rules: { "outlined-input": rule } } },
  rules: { "ionic-form/outlined-input": "error" },
};
export default inputOutline;
