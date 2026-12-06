import jsonParser from "jsonc-eslint-parser";
import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const tag = n => n?.name?.toLowerCase().replaceAll("-", "");
const attrs = n => n.startTag.attributes;
const named = (a, name) => (a.directive ? a.key.argument?.name : a.key.name)?.replaceAll("-", "").toLowerCase() === name;
const has = (n, name) => attrs(n).some(a => named(a, name));
const ancestors = function* (n) { for(let p = n.parent; p?.type === "VElement"; p = p.parent) {yield p;} };
const sortControl = new Set(["ionselect", "select", "ionbutton", "button", "ionradiogroup", "ionsegment", "ionicon"]);
const sortPickers = new Set(["resultsortpopover", "ordersortpopover"]);
const field = /sort|orderBy/i;
const isFind = /(?:find-?results-?header|search-?filter-?card|find-?filter-?card|uniform-?filter-?layout|workflow-?order-?filter-?card|class=["'][^"']*find-(?:results|filters)|data-testid=["']inventory-list-header)/i;

const headerRule = {
  meta: { type: "problem", schema: [], messages: {
    header: "Put result counts, sorting and selection in FindResultsHeader. Use ResultSortPopover for sorting.",
    sort: "Use the Order Manager radio sort popover inside FindResultsHeader.",
    bulk: "Use the header's loaded-row checkbox and Select/Done control. Put selected-row actions in BulkSelectionFooter.",
    count: "Pass a results count label to FindResultsHeader.",
  } },
  create(context) {
    const source = context.sourceCode;
    if(/\/(?:common|src)\/components\/(?:common\/)?FindResultsHeader\.vue$/.test(context.filename)) {return {};}
    const template = source.ast.templateBody ? source.getText(source.ast.templateBody) : "";
    // A detail editor or a picker may also have a searchbar and a list.
    // Only treat a native search card followed by its results as a find surface.
    function contains(n, predicate) {
      return n?.type === "VElement" && (predicate(n) || n.children.some(child => contains(child, predicate)));
    }
    const body = source.ast.templateBody;
    const page = isFind.test(template) || (contains(body, n => tag(n) === "ionsearchbar" && [...ancestors(n)].some(p => tag(p) === "ioncard")) &&
      contains(body, n => tag(n) === "ionlist" && ![...ancestors(n)].some(p => tag(p) === "ioncard")));
    // Some Order Manager queues still render the same native header inline.
    // Validate that structure too, including the leading tri-state bulk checkbox.
    function equivalentHeader(h) {
      if(tag(h) !== "ionlistheader") {return false;}
      const children = h.children.filter(n => n.type === "VElement").flatMap(n =>
        tag(n) === "span" ? n.children.filter(c => c.type === "VElement") : [n]);
      const names = children.map(tag);
      const label = names.indexOf("ionlabel");
      const sort = names.findIndex(n => sortPickers.has(n));
      if(label < 0 || sort >= 0 && sort !== label + 1) {return false;}
      if(!/count|shown|loaded|total|length|summary|matching|found/i.test(source.getText(children[label]))) {return false;}
      const checkbox = names.indexOf("ioncheckbox"), button = names.indexOf("ionbutton");
      if(checkbox < 0 && button < 0) {return label === 0 && sort === 1 && names.length === 2;}
      if(checkbox !== 0 || label !== 1 || button !== names.length - 1 || names.length !== (sort >= 0 ? 4 : 3)) {return false;}
      const box = children[0], toggle = children[button];
      return ["checked", "indeterminate", "aria-label"].every(a => has(box, a.replaceAll("-", ""))) &&
        attrs(box).some(a => a.directive && a.key.name.name === "if") &&
        attrs(box).some(a => a.directive && a.key.name.name === "on") &&
        /Done/.test(source.getText(toggle)) && /Select/.test(source.getText(toggle));
    }
    const report = (n, messageId) => context.report({ node: n.startTag, messageId });
    return source.parserServices.defineTemplateBodyVisitor({
      VElement(n) {
        const name = tag(n), parents = [...ancestors(n)];
        if(parents.some(p => ["ionmodal", "ionpopover"].includes(tag(p)))) {return;}
        const canonical = parents.some(p => tag(p) === "findresultsheader");
        const native = parents.find(p => tag(p) === "ionlistheader");
        if(name === "findresultsheader") {
          if(!has(n, "countlabel")) {report(n, "count");}
          const readOnly = attrs(n).some(a => named(a, "selectable") && a.directive && a.value?.expression?.value === false);
          if(!readOnly && !["selectmode","allselected","someselected","selectalllabel","selectall","toggleselectmode"].every(a => has(n, a))) {report(n, "bulk");}
          return;
        }
        if(sortPickers.has(name)) {
          if(!canonical && !(native && equivalentHeader(native))) {report(n, "header");}
          return;
        }
        const header = parents.some(p => tag(p) === "ionlistheader");
        if(!page && !header && !canonical) {return;}
        const attrText = attrs(n).map(a => source.getText(a)).join(" ");
        if(sortControl.has(name) && (field.test(attrText) || /^(?:sort|sort by)$/i.test(n.children.filter(c => c.type === "VText").map(c => c.value).join("").trim()))) {
          report(n, "sort");
        } else if((name === "ioncheckbox" && /(?:selectAll|all(?:CurrentPage|Loaded|Rows|Page)?Selected|select.all)/i.test(attrText)) ||
          (["button","ionbutton"].includes(name) && /toggleSelectMode|selectMode\s*=/.test(attrText)) ||
          (name === "ionfooter" && /selectMode/.test(attrText))) {
          if(!native || !equivalentHeader(native)) {report(n, "bulk");}
        }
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
