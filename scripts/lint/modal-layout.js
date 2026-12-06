import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const tag = node => node?.name?.toLowerCase().replaceAll("-", "");
const elements = node => (node?.children || []).filter(child => child.type === "VElement");
const directElements = node => elements(node).flatMap(child => tag(child) === "template" ? directElements(child) : [child]);
const children = (node, name) => directElements(node).filter(child => tag(child) === name);
const prop = (node, name) => node?.startTag.attributes.find(a => a.directive
  ? a.key.name.name === "bind" && a.key.argument?.name === name : a.key.name === name);
const value = (node, name) => prop(node, name)?.value?.value;
const expression = (node, name) => prop(node, name)?.value?.expression?.name;

function descendants(node) {
  return elements(node).flatMap(child => tag(child) === "ionmodal" ? [] : [child, ...descendants(child)]);
}

const layout = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      frame: "Use a bare ion-header and ion-content for the modal, with an ion-title inside the first ion-toolbar.",
      close: "Start the title toolbar with ion-buttons slot=\"start\" and an accessible icon-only Close button using closeOutline.",
      primary: "Put the modal's primary action in an ion-fab-button inside a fixed bottom-end ion-fab in ion-content.",
      fab: "Put the modal FAB directly in ion-content with slot=\"fixed\", vertical=\"bottom\" and horizontal=\"end\".",
    },
  },
  create(context) {
    const report = (node, messageId) => context.report({ node: node.startTag, messageId });
    function check(frame) {
      const nodes = descendants(frame);
      const header = children(frame, "ionheader")[0];
      const content = children(frame, "ioncontent")[0];
      const toolbar = children(header, "iontoolbar")[0];
      // Ionic provides the complete frame and actions for a native datetime picker.
      const body = directElements(content || frame);
      if(!header && body.length === 1 && tag(body[0]) === "iondatetime") {return;}
      if(!header || !content || !children(toolbar, "iontitle").length) {
        report(frame, "frame");

        return;
      }
      const start = children(toolbar, "ionbuttons").find(group => value(group, "slot") === "start");
      const close = children(start, "ionbutton")[0];
      const icon = children(close, "ionicon")[0];
      const label = prop(close, "aria-label")?.value;
      const click = close?.startTag.attributes.some(a => a.directive && a.key.name.name === "on" && a.key.argument?.name === "click");
      if(!click || !(label?.value?.trim() || label?.expression) || value(icon, "slot") !== "icon-only" || expression(icon, "icon") !== "closeOutline" ||
          close.children.some(n => n.type === "VExpressionContainer" || (n.type === "VText" && n.value.trim()))) {
        report(close || toolbar, "close");
      }
      for(const node of nodes) {
        if(tag(node) === "ionfab" && (!children(content, "ionfab").includes(node) || value(node, "slot") !== "fixed" ||
            value(node, "vertical") !== "bottom" || value(node, "horizontal") !== "end")) {report(node, "fab");}
        if(tag(node) === "ionfabbutton" && tag(node.parent) !== "ionfab" && tag(node.parent) !== "ionfablist") {report(node, "fab");}
        if(tag(node) !== "ionbutton") {continue;}
        // Secondary list actions (e.g. a line-level save) don't confirm the modal.
        const inToolbar = tag(node.parent) === "ionbuttons" && tag(node.parent.parent) === "iontoolbar";
        if(!inToolbar && value(node, "expand") !== "block" && value(node, "type") !== "submit") {continue;}
        const click = node.startTag.attributes.find(a => a.directive && a.key.name.name === "on" && a.key.argument?.name === "click");
        const handler = click?.value?.expression;
        const name = handler?.name || handler?.callee?.name || "";
        const label = node.children.map(n => context.sourceCode.getText(n)).join("").trim();
        if(value(node, "type") === "submit" || /^(?:apply|save|submit|confirm)(?:$|[A-Z])/.test(name) ||
            /^(?:\{\{\s*translate\(\s*["'])?(?:Save|Apply|Confirm|Submit)(?:["']|$)/i.test(label)) {report(node, "primary");}
      }
    }

    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        if(tag(node) === "ionmodal") {check(node);}
        if(node.parent.type !== "VDocumentFragment" || children(node, "ionmodal").length) {return;}
        // Controller components may have a domain name such as ProductInventoryEdit.
        if(/modal\.vue$/i.test(context.filename) || (children(node, "ionheader").length && /\bmodalController\s*\.\s*dismiss\b/.test(context.sourceCode.text))) {check(node);}
      },
    });
  },
};

const owner = {
  meta: { type: "problem", schema: [], messages: { inline: "Open this modal with modalController in its owning view. Inline pickers may use an Ionic trigger or a linked ion-datetime-button." } },
  create(context) {
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      "VElement[parent.type='VDocumentFragment']"(root) {
        const all = [];
        function targetKey(node, name) {
          const a = prop(node, name);
          if(!a?.directive) {return a?.value?.value;}
          const expr = a.value?.expression;

          return expr?.type === "Literal" ? expr.value : expr && context.sourceCode.getText(expr);
        }
        function collect(node) {
          all.push(node);
          elements(node).forEach(collect);
        }
        collect(root);
        const dateIds = new Set(all.filter(n => tag(n) === "iondatetimebutton").map(n => targetKey(n, "datetime")).filter(Boolean));
        for(const node of all.filter(n => tag(n) === "ionmodal")) {
          if(targetKey(node, "trigger")) {continue;}
          if(descendants(node).some(n => tag(n) === "iondatetime" && dateIds.has(targetKey(n, "id")))) {continue;}
          context.report({ node: node.startTag, messageId: "inline" });
        }
      },
    });
  },
};

export const modalLayout = {
  files: ["**/*.vue"],
  languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  plugins: { modal: { rules: { layout, ownership: owner } } },
  rules: { "modal/layout": "error" },
};

// Existing apps can audit presentation changes separately from the visual contract.
export default [modalLayout, { files: ["**/*.vue"], rules: { "modal/ownership": "warn" } }];
