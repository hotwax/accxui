import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

// Names are folded to match both kebab-case and PascalCase Vue templates.
const cardFields = new Set(["searchfiltercard", "findfiltercard", "uniformfilterlayout"]);
const fieldClasses = /^(find-filters|search-filter-grid|search-filter-controls|uniform-filter-grid|filter-controls|filter-grid|filter-row)$/;
const actionClasses = /^(filter-actions|clear-filter-btn|clear-filter-button)$/;

function attr(node, name) {
  return node.startTag.attributes.find(a => !a.directive && a.key.name === name);
}

function directive(node, name, argument) {
  return node.startTag.attributes.find(a => a.directive && a.key.name.name === name && (!argument || a.key.argument?.name === argument));
}

function enabled(node, name) {
  const literal = attr(node, name);
  if(literal) {return literal.value?.value !== "false";}
  const binding = directive(node, "bind", name)?.value?.expression;

  return binding && !(binding.type === "Literal" && !binding.value);
}

function inFilterFields(node, fieldComponent) {
  let matched = fieldComponent;
  for(let el = node; el.type === "VElement"; el = el.parent) {
    const name = el.name.replaceAll("-", "");
    const classes = attr(el, "class")?.value?.value.split(/\s+/) || [];
    const slot = directive(el, "slot")?.key.argument?.name;
    if(["ionmodal", "ionpopover", "iontoolbar", "ionfooter"].includes(name) || classes.some(c => actionClasses.test(c)) || slot === "actions") {return false;}
    if(cardFields.has(name) || classes.some(c => fieldClasses.test(c)) || slot === "filters") {matched = true;}
  }

  return matched;
}

const pickerRule = {
  meta: {
    type: "problem",
    schema: [],
    messages: { picker: "Use <ion-item button detail> with the filter label and selected value for a modal picker. Use type=\"reset\" for a separate clear button." },
  },
  create(context) {
    const fieldComponent = /(?:FilterItem|FiltersContent)\.vue$/i.test(context.filename);
    const modalTriggers = new Set();
    const popoverTriggers = new Set();
    const controls = [];

    // Ionic allows an overlay and its trigger to be siblings, in either order.
    function target(node, name) {
      const binding = directive(node, "bind", name)?.value?.expression;

      if(binding?.type === "Literal") {return binding.value;}

      return binding ? context.sourceCode.getText(binding) : attr(node, name)?.value?.value;
    }

    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        const name = node.name.replaceAll("-", "");
        if(name === "ionmodal" || name === "ionpopover") {
          const trigger = target(node, "trigger");
          if(trigger) {(name === "ionmodal" ? modalTriggers : popoverTriggers).add(trigger);}

          return;
        }
        const id = target(node, "id");
        const hasClick = directive(node, "on", "click");
        const isInput = ["input", "ioninput", "ionselect", "ioncheckbox", "ionsearchbar"].includes(name);
        const clickable = enabled(node, "button") || attr(node, "role")?.value?.value === "button" ||
          (hasClick && (!isInput || enabled(node, "readonly"))) || attr(node, "aria-haspopup")?.value?.value === "dialog";
        const isButton = name === "button" || name === "ionbutton";
        if(!(id || clickable || isButton) || !inFilterFields(node, fieldComponent)) {return;}
        if(isButton && ["reset", "submit"].includes(attr(node, "type")?.value?.value)) {return;}
        if(name === "ionitem" && enabled(node, "button") && enabled(node, "detail")) {return;}
        controls.push({ node, id, isPicker: isButton || clickable });
      },
      "VElement[parent.type='VDocumentFragment']:exit"() {
        for(const { node, id, isPicker } of controls) {
          if(modalTriggers.has(id) || (isPicker && !popoverTriggers.has(id))) {
            context.report({ node: node.startTag, messageId: "picker" });
          }
        }
      },
    });
  },
};

export default [{
  files: ["**/src/**/*.vue"],
  languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  plugins: { "find-page": { rules: { "modal-picker-item": pickerRule } } },
  rules: { "find-page/modal-picker-item": "error" },
}];
