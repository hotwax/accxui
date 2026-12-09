import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const tag = node => node?.name?.toLowerCase().replaceAll("-", "");
const attr = (node, name) => node.startTag.attributes.find(a => !a.directive && a.key.name === name)?.value?.value;
const directive = (node, name, arg) => node.startTag.attributes.find(a => a.directive && a.key.name.name === name && (!arg || a.key.argument?.name === arg));
const bound = (node, name) => directive(node, "bind", name)?.value?.expression;
const field = node => node?.type === "MemberExpression" ? node.property?.name : node?.name;
const containsRadio = node => (node.children || []).some(n => n.type === "VElement" && (tag(n) === "ionradio" || (tag(n) !== "ionradiogroup" && containsRadio(n))));
const role = node => attr(node, "role") || bound(node, "role")?.value;
const repeat = node => directive(node, "for");
function ancestor(node, test) {
  for(let p = node.parent; p?.type === "VElement"; p = p.parent) {if(test(p)) {return p;}}
}
const list = n => ["ionlist", "ul", "ol"].includes(tag(n)) || ["listbox", "list", "radiogroup"].includes(role(n));
const choice = /^(?:select|choose|pick|onSelect|onChoose|onPick)(?!All|None|Mode|Multiple)(?:$|[A-Z_])/;
const scalar = /^(?:current|selected|chosen|picked|active)(?!.*(?:Ids|Items|Options|Values|Users)$)/i;

const rule = {
  meta: { type: "problem", schema: [], messages: {
    radio: "Build a single-select list with ion-list, ion-radio-group, and an ion-radio in each ion-item. Bind the selection to the group.",
  } },
  create(context) {
    const source = context.sourceCode;
    const handlers = new Map();
    const walk = (node, test) => node && (test(node) || (source.visitorKeys[node.type] || (node.type === "VOnExpression" ? ["body"] : [])).some(key =>
      [].concat(node[key] || []).some(child => walk(child, test))));
    function assignsChoice(expr) {
      if(expr.type !== "AssignmentExpression") {return false;}
      const target = field(expr.left) === "value" ? field(expr.left.object) : field(expr.left);

      return scalar.test(target || "") && ["Identifier", "MemberExpression", "Literal"].includes(expr.right.type);
    }
    function returnsChoice(expr) {
      if(expr.type !== "CallExpression") {return false;}
      const name = field(expr.callee);
      const [first, second] = expr.arguments;
      if(/^(?:emit|\$emit)$/.test(name)) {return /^(?:select|choose|pick|update:modelValue)$/.test(first?.value) && second && second.type !== "ArrayExpression";}
      if(name !== "dismiss" || !first || ["Literal", "ArrayExpression"].includes(first.type)) {return false;}

      return !first.properties?.some(p => /(?:Ids|Items|Values)$/.test(field(p.key)));
    }
    function isChoice(click) {
      function handler(name) {
        const fn = handlers.get(name);
        if(!fn) {return choice.test(name || "");}
        // A row may navigate or update a multi-selection. Only infer a scalar choice from a value it uses.
        const arg = fn.params[0]?.name;

        return walk(fn.body, expr => {
          if(choice.test(name || "") && assignsChoice(expr)) {return true;}
          if(!returnsChoice(expr)) {return false;}
          const value = expr.arguments[(/^(?:emit|\$emit)$/.test(field(expr.callee))) ? 1 : 0];

          return arg && walk(value, n => n.type === "Identifier" && n.name === arg);
        });
      }
      if(click.type === "Identifier") {return handler(click.name);}

      return walk(click, expr => assignsChoice(expr) || returnsChoice(expr) || expr.type === "CallExpression" && handler(field(expr.callee)));
    }
    const report = node => context.report({ node: node.startTag, messageId: "radio" });

    return source.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        const name = tag(node);
        const group = ancestor(node, n => tag(n) === "ionradiogroup");
        const container = ancestor(node, list);
        if(name === "ionradiogroup" && (repeat(node) || ancestor(node, n => tag(n) === "ionitem" && repeat(n)))) {
          // A group for every option cannot coordinate one scalar selection.
          const model = directive(node, "model")?.value?.expression || bound(node, "value");
          if(model?.type === "Identifier") {report(node);}
        }
        if(name === "ionradio") {
          if(!group || !ancestor(node, n => tag(n) === "ionitem") || !ancestor(node, n => tag(n) === "ionlist")) {report(node);}

          return;
        }
        if(name === "input" && (attr(node, "type") || bound(node, "type")?.value) === "radio" || role(node) === "radio") {
          report(node);

          return;
        }
        if(role(node) === "option" && container && role(container) === "listbox") {
          const multi = bound(container, "aria-multiselectable");
          if(attr(container, "aria-multiselectable") !== "true" && (!multi || multi.type === "Literal" && !multi.value)) {report(node);}

          return;
        }
        if(group && name === "ionitem" && containsRadio(node)) {return;}
        const repeated = repeat(node) || ancestor(node, n => repeat(n) && ["template", "li", "div", "ionitem"].includes(tag(n)));
        if(!container && !repeated) {return;}
        if(name === "ioncheckbox" || name === "input" && attr(node, "type") === "checkbox") {
          const checked = bound(node, "checked");
          if(checked?.type === "BinaryExpression" && ["==", "==="].includes(checked.operator)) {
            const value = expr => !expr.computed && scalar.test((field(expr) === "value" ? field(expr.object) : field(expr)) || "");
            if(value(checked.left) || value(checked.right)) {report(node);}
          }
        }
        const click = directive(node, "on", "click")?.value?.expression;
        const row = ["ionitem", "li", "button", "div", "label"].includes(name) || role(node) === "option";
        if(!click || !row) {return;}
        const options = container && (repeated || ["listbox", "radiogroup"].includes(role(container))) || repeat(node);
        // Fixed options may have no loop (for example, All users). Recognize direct scalar assignments too.
        if(options && isChoice(click) || container && walk(click, assignsChoice)) {report(node);}
      },
    }, {
      FunctionDeclaration(node) {if(node.id) {handlers.set(node.id.name, node);}},
      VariableDeclarator(node) {
        if(["ArrowFunctionExpression", "FunctionExpression"].includes(node.init?.type)) {handlers.set(node.id.name, node.init);}
      },
    });
  },
};

export const singleSelectList = {
  files: ["**/*.vue"],
  languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  plugins: { "ionic-list": { rules: { "single-select-radio": rule } } },
  rules: { "ionic-list/single-select-radio": "error" },
};
export default [singleSelectList];
