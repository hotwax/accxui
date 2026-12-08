import jsonParser from "jsonc-eslint-parser";
import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const tag = n => n?.name?.toLowerCase().replaceAll("-", "");
const attrs = n => n.startTag.attributes;
const named = (a, name) => (a.directive ? a.key.argument?.name : a.key.name)?.replaceAll("-", "").toLowerCase() === name;
const has = (n, name) => attrs(n).some(a => named(a, name));
const ancestors = function* (n) { for(let p = n.parent; p?.type === "VElement"; p = p.parent) {yield p;} };
const field = /sort|orderBy/i;
const isFind = /search-?filter-?card|find-?filter-?card|uniform-?filter-?layout|workflow-?order-?filter-?card|class=["'][^"']*find-(?:results|filters)/i;
const elements = n => (n?.children ?? []).filter(c => c.type === "VElement");
const contains = (node, predicate) => node?.type === "VElement" && (predicate(node) || elements(node).some(child => contains(child, predicate)));
const directive = (node, name) => attrs(node).some(a => a.directive && a.key.name.name === name);
const on = (node, event) => attrs(node).some(a => a.directive && a.key.name.name === "on" && named(a, event));

const headerRule = {
  meta: { type: "problem", schema: [], messages: {
    header: "Use an ion-list-header with a labeled result count before sorting and selection controls.",
    sort: "Open sort choices in a radio popover from the results header.",
    bulk: "Use a leading labeled tri-state checkbox and a trailing Select/Done button in the results header.",
    footer: "Place selected-row actions in an Ionic footer toolbar.",
  } },
  create(context) {
    const source = context.sourceCode;
    const body = source.ast.templateBody;
    if(!body) {return {};}
    const page = isFind.test(source.getText(body)) || (contains(body, n => tag(n) === "ionsearchbar" && [...ancestors(n)].some(p => tag(p) === "ioncard")) &&
      contains(body, n => tag(n) === "ionlist" && ![...ancestors(n)].some(p => tag(p) === "ioncard")));
    const report = (n, messageId) => context.report({ node: n.startTag, messageId });
    const attrText = n => attrs(n).map(a => source.getText(a)).join(" ");
    // A local picker may have any name. Recognize its bound sort field or popover role.
    const isPicker = n => !tag(n).startsWith("ion") && (/sort.*popover/i.test(tag(n)) ||
      attrs(n).some(a => a.directive && (a.key.name.name === "model" || (a.key.name.name === "bind" && named(a, "modelvalue"))) && a.value?.expression && field.test(source.getText(a.value.expression))));
    const isSelectAll = n => tag(n) === "ioncheckbox" && /(?:selectAll|all(?:CurrentPage|Loaded|Rows|Page)?Selected|select.all)/i.test(attrText(n));
    const isMode = n => ["button", "ionbutton"].includes(tag(n)) && /toggleSelectMode|selectMode\s*=|['"]Done['"]/.test(source.getText(n));
    function checkHeader(n) {
      // Order Manager groups controls in a span on some queues. Pagination may follow sorting.
      const children = elements(n).flatMap(c => ["span","template"].includes(tag(c)) ? elements(c) : [c]);
      const box = children.find(c => tag(c) === "ioncheckbox");
      const toggle = children.find(isMode);
      const label = children[box ? 1 : 0];
      if(tag(label) !== "ionlabel" || !label.children.some(c => c.type === "VExpressionContainer")) {report(n, "header");}
      if(!box && !toggle) {return;}
      if(!box || children[0] !== box || !directive(box, "if") ||
        !["checked","indeterminate","arialabel"].every(a => has(box, a)) || !on(box, "ionchange") ||
        !toggle || children.at(-1) !== toggle || tag(toggle) !== "ionbutton" || !on(toggle, "click") ||
        !/Select/.test(source.getText(toggle)) || !/Done/.test(source.getText(toggle))) {report(n, "bulk");}
    }
    function hasRadioPopover(header, button) {
      const id = attrs(button).find(a => named(a, "id"));
      if(!id?.value) {return false;}
      const value = a => a.directive ? a.value.expression && source.getText(a.value.expression) : a.value.value;
      return elements(header).some(p => tag(p) === "ionpopover" && attrs(p).some(a => named(a, "trigger") && a.value && value(a) === value(id)) &&
        contains(p, group => tag(group) === "ionradiogroup" && contains(group, opt => tag(opt) === "ionradio")));
    }
    const sortComponent = /(?:sort[^/]*popover|sort[^/]*picker)\.vue$/i.test(context.filename);
    const bulkComponent = /bulk[^/]*footer\.vue$/i.test(context.filename);
    return source.parserServices.defineTemplateBodyVisitor({
      VElement(n) {
        if(n === body) {
          if(sortComponent && !contains(body, button => tag(button) === "ionbutton" && hasRadioPopover(button.parent, button))) {report(body, "sort");}
          if(bulkComponent && !contains(body, footer => tag(footer) === "ionfooter" && elements(footer).some(c => tag(c) === "iontoolbar" && contains(c, action => tag(action) === "ionbutton")))) {report(body, "footer");}
        }
        const name = tag(n), parents = [...ancestors(n)];
        if(parents.some(p => ["ionmodal", "ionpopover"].includes(tag(p)))) {return;}
        const header = parents.find(p => tag(p) === "ionlistheader");
        if(!page && !header && name !== "ionlistheader" && !isPicker(n)) {return;}
        if(name === "findresultsheader") {report(n, "header");}
        if(name === "ionlistheader" && (/find-results-header/.test(attrText(n)) ||
          elements(n).some(c => isPicker(c) || isSelectAll(c) || isMode(c)) ||
          contains(n, c => isSelectAll(c) || isPicker(c) || (tag(c) === "ionbutton" && field.test(attrText(c)))))) {checkHeader(n);}
        if(isPicker(n) && !header) {report(n, "header");}
        if((isSelectAll(n) || isMode(n)) && !header) {report(n, "bulk");}
        if(["ionselect","select","ionbutton","button","ionradiogroup","ionsegment","ionicon"].includes(name) &&
          (field.test(attrText(n)) || /^(sort|sort by)$/i.test(n.children.filter(c => c.type === "VText").map(c => c.value).join("").trim())) &&
          !(name === "ionbutton" && header && hasRadioPopover(header, n))) {report(n, "sort");}
        if(name === "ionfooter" && /selectMode/.test(attrText(n)) && !elements(n).some(c => tag(c) === "iontoolbar" && contains(c, action => tag(action) === "ionbutton"))) {report(n, "footer");}
      },
    });
  },
};

// Match presentation punctuation, including HTML entities decoded by the Vue parser.
// A decimal, a bullet at the start of a sentence, a masked value and multiplication are distinct.
const bullet = /[·•]/u;
function separator(text, adjacent = false) {
  if(typeof text !== "string" || !bullet.test(text) || /^\s*\d+(?:\.\d+)?\s*·\s*\d+(?:\.\d+)?\s*$/.test(text)) {return false;}
  return /\S\s+[·•]\s+\S/u.test(text) || (adjacent && /(?:\s[·•]\s|^\s*[·•]\s|\s[·•]\s*$|^\s*[·•]\s*$)/u.test(text));
}
const dotsRule = {
  meta: { type: "suggestion", schema: [], messages: {
    fields: "Present separate facts as labeled values, columns or secondary text. Do not join UI fields with decorative dots.",
  } },
  create(context) {
    function check(n, value, adjacent) {
      if(separator(value, adjacent)) {context.report({ node: n, messageId: "fields" });}
    }
    const expressions = {
      JSONLiteral(n) {if(n.parent?.key !== n) {check(n, n.value, false);}},
      Literal(n) {
        const p = n.parent;
        check(n, n.value, p?.callee?.property?.name === "join" || p?.type === "BinaryExpression" && p.operator === "+");
      },
      TemplateElement(n) {check(n, n.value.cooked, n.parent.expressions.length > 0);},
    };
    const vue = context.sourceCode.parserServices?.defineTemplateBodyVisitor;
    if(vue) {
      const fragment = context.sourceCode.parserServices.getDocumentFragment?.();
      for(const style of fragment?.children || []) {
        if(tag(style) !== "style") {continue;}
        for(const text of style.children.filter(n => n.type === "VText")) {
          const css = text.value.replace(/\/\*[\s\S]*?\*\//g, m => " ".repeat(m.length));
          for(const m of css.matchAll(/\bcontent\s*:\s*["']\s*(?:[·•]|\\(?:00b7|b7|2022)\s?)\s*["']/gi)) {
            const start = context.sourceCode.getLocFromIndex(text.range[0] + m.index);
            context.report({ loc: { start, end: start }, messageId: "fields" });
          }
        }
      }
    }
    return vue ? vue({
      ...expressions,
      VText(n) {
        const siblings = n.parent.children || [];
        check(n, n.value, siblings.some(x => x !== n && ["VExpressionContainer","VElement"].includes(x.type)) ||
          (["template", "span", "small", "ionnote"].includes(tag(n.parent)) && n.parent.parent?.children?.length > 1 && /^\s*[·•]\s*$/.test(n.value)));
      },
      "VAttribute[directive=false]"(a) {
        if(["title","label","aria-label","placeholder","description","subtitle"].includes(a.key.name)) {check(a, a.value?.value, false);}
      },
    }, expressions) : expressions;
  },
};

const plugins = { "accxui-ui": { rules: { "find-results-controls": headerRule, "no-dot-separator": dotsRule } } };
export const resultsUi = [
  { files: ["**/locales/**/*.json"], languageOptions: { parser: jsonParser }, plugins,
    rules: { "accxui-ui/no-dot-separator": "error" } },
  { files: ["**/*.vue"], languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } }, plugins,
    rules: { "accxui-ui/find-results-controls": "error", "accxui-ui/no-dot-separator": "error" } },
  { files: ["**/{src,common}/**/*.{ts,js}"], ignores: ["**/*.spec.*","**/*.test.*"], languageOptions: { parser: tsParser }, plugins,
    rules: { "accxui-ui/no-dot-separator": "error" } },
];
export default resultsUi;
