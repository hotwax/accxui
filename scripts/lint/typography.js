import scss from "postcss-scss";
import vue from "vue-eslint-parser";
import ts from "@typescript-eslint/parser";

const typeProperty = /^(?:font(?:-.*)?|color|line-height|letter-spacing|word-spacing|text-(?:transform|shadow|decoration(?:-.*)?)|(?:-webkit-)?text-(?:fill|stroke)-color|--(?:color(?:-(?:checked|focused|activated|hover|selected))?|placeholder-color|ion-(?:text-color(?:-rgb)?|font-family)))$/i;

// A viewBox maps user units (including glyphs) to viewport pixels. An outer SVG
// can scale the contents of a nested SVG even when the inner one has fixed dimensions.
const fixedPixels = /^\d+(?:\.\d+)?(?:px)?$/i;
function hasScalingViewport(label) {
  for(let el = label.parent; el; el = el.parent) {
    if(el.type !== "VElement" || el.name !== "svg") {continue;}
    const attrs = el.startTag.attributes;
    const attribute = name => attrs.find(a => (a.directive
      ? a.key.name.name === "bind" && a.key.argument?.name?.toLowerCase()
      : a.key.name.toLowerCase()) === name);
    if(!attribute("viewbox")) {continue;}
    const fixed = ["width", "height"].every(name => {
      const a = attribute(name);
      return a && !a.directive && fixedPixels.test(a.value?.value?.trim());
    });
    // Bound or inline styles may override presentation attributes.
    if(!fixed || attribute("style")) {return true;}
  }
}

export function typography(source, file) {
  const found = [];
  function declaration(key, value, line, scope) {
    const prop = key.startsWith("--") ? key : key.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    if(typeProperty.test(prop)) {found.push({ prop, line, key: JSON.stringify([scope, prop, value]) });}
  }
  function styles(css, line, owner) {
    scss.parse(css, { from: file }).walkDecls(d => {
      const scope = [owner];
      for(let p = d.parent; p && p.type !== "root"; p = p.parent) {scope.push(p.selector ?? `@${p.name} ${p.params}`);}
      declaration(d.prop, d.value + (d.important ? " !important" : ""), line + d.source.start.line - 1, scope);
    });
  }
  if(!file.endsWith(".vue")) {
    styles(source, 1, "sheet");
    return found;
  }

  const { ast, services } = vue.parseForESLint(source, { parser: ts, sourceType: "module", ecmaVersion: "latest" });
  const bindings = new Map();
  for(const statement of ast.body) {
    for(const d of statement.declarations ?? []) {if(d.id.type === "Identifier") {bindings.set(d.id.name, d.init);}}
  }
  function bound(expr, owner, seen = new Set()) {
    if(!expr || seen.has(expr)) {return;}
    seen.add(expr);
    const recurse = child => bound(child, owner, seen);
    switch(expr.type) {
      case "ObjectExpression":
        for(const p of expr.properties) {
          if(p.type === "SpreadElement") {recurse(p.argument); continue;}
          const key = p.key.value ?? (!p.computed && p.key.name);
          if(typeof key === "string") {declaration(key, source.slice(...p.value.range), p.loc.start.line, owner);}
        }
        break;
      case "Literal": if(typeof expr.value === "string") {styles(expr.value, expr.loc.start.line, owner);} break;
      case "TemplateLiteral": styles(expr.quasis.map(q => q.value.raw).join("var(--value)"), expr.loc.start.line, owner); break;
      case "ArrayExpression": expr.elements.forEach(recurse); break;
      case "ConditionalExpression": recurse(expr.consequent); recurse(expr.alternate); break;
      case "LogicalExpression": if(expr.operator !== "&&") {recurse(expr.left);} recurse(expr.right); break;
      case "Identifier": recurse(bindings.get(expr.name)); break;
      case "TSAsExpression": case "TSSatisfiesExpression": recurse(expr.expression); break;
      case "CallExpression": if(["computed", "ref", "reactive"].includes(expr.callee.name)) {recurse(expr.arguments[0]);} break;
      case "ArrowFunctionExpression": recurse(expr.body); break;
    }
  }
  const doc = services.getDocumentFragment();
  for(const node of doc.children) {
    if(node.name === "style") {
      for(const child of node.children) {if(child.type === "VText") {styles(child.value, child.loc.start.line, "sheet");}}
    }
  }
  if(ast.templateBody) {
    vue.AST.traverseNodes(ast.templateBody, { enterNode(node) {
      if(node.type === "VElement" && node.name === "text" && hasScalingViewport(node)) {
        found.push({ prop: "SVG text", line: node.loc.start.line,
          key: JSON.stringify(["svg-label", source.slice(...node.range)]) });
      }
      if(node.type !== "VAttribute") {return;}
      const owner = node.parent.parent.name;
      if(!node.directive && node.key.name === "style" && node.value) {styles(node.value.value, node.value.loc.start.line, owner);}
      if(node.directive && node.key.name.name === "bind" && node.key.argument?.name === "style") {bound(node.value?.expression, owner);}
    }, leaveNode() {} });
  }
  return found;
}

// Compare declarations, not line counts. An unrelated markup or layout edit may share a line with old typography.
export function newTypography(before, after) {
  const existing = new Map();
  for(const { key } of before) {existing.set(key, (existing.get(key) ?? 0) + 1);}
  return after.filter(({ key }) => {
    if(!existing.get(key)) {return true;}
    existing.set(key, existing.get(key) - 1);
    return false;
  });
}
