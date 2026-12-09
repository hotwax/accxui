import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const insideMenu = "VElement:matches([name=/^ion-?menu$/], [name=/^ion-?menu-?toggle$/])";
const tag = node => node.name.replaceAll("-", "").toLowerCase();
const attribute = (node, key) => node.startTag.attributes.find(a => {
  if(a.directive && a.key.name.name !== "bind") {return false;}
  const name = a.directive ? a.key.argument?.name : a.key.name;
  return name?.replaceAll("-", "").toLowerCase() === key;
});
const absent = expr => expr?.type === "Identifier" && expr.name === "undefined" || expr?.type === "Literal" && expr.value === null;

const rule = {
  meta: {
    type: "problem", schema: [],
    messages: { link: "Use an ion-item that omits its router-link on the exact current route. Keep the link active on detail pages." },
  },
  create(context) {
    const source = context.sourceCode;
    const keyOf = expr => expr?.type === "Literal" ? expr.value : source.getText(expr);
    function guarded(item, expr) {
      if(tag(item) !== "ionitem" || expr?.type !== "ConditionalExpression" || !absent(expr.consequent)) {return false;}
      const test = expr.test, to = keyOf(expr.alternate);
      // Match the destination to the same route whose exact-active flag controls the link.
      for(let p = item.parent; p?.type === "VElement"; p = p.parent) {
        if(tag(p) !== "routerlink" || !attribute(p, "custom")) {continue;}
        const dest = attribute(p, "to");
        const slot = p.startTag.attributes.find(a => a.directive && a.key.name.name === "slot");
        const pattern = slot?.value?.expression?.params?.[0];
        const exact = pattern?.properties?.find(k => k.key?.name === "isExactActive")?.value;
        return test.type === "Identifier" && test.name === exact?.name && dest?.value &&
          (dest.directive ? keyOf(dest.value.expression) : dest.value.value) === to;
      }
      const routePath = n => n.type === "MemberExpression" && n.property.name === "path" && ["$route","route"].includes(n.object.name);
      return test.type === "BinaryExpression" && test.operator === "===" &&
        ((routePath(test.left) && keyOf(test.right) === to) || (routePath(test.right) && keyOf(test.left) === to));
    }
    return source.parserServices.defineTemplateBodyVisitor({
      [`${insideMenu} VElement`](node) {
        const link = attribute(node, "routerlink"), href = attribute(node, "href");
        const expr = href?.value?.expression;
        const url = href?.directive ? (expr?.type === "TemplateLiteral" ? expr.quasis[0].value.cooked : expr?.value) : href?.value?.value;
        if(tag(node) === "menurouteitem" || (tag(node) === "routerlink" && !attribute(node, "custom")) ||
          (link && !guarded(node, link.value?.expression)) || (typeof url === "string" && /^\/(?!\/)/.test(url))) {
          context.report({ node: node.startTag, messageId: "link" });
        }
      },
      [`${insideMenu} VAttribute[directive=true][key.name.name='on'][key.argument.name='click'] CallExpression[callee.object.name=/^\\$?router$/][callee.property.name=/^(push|replace)$/]`](node) {
        context.report({ node, messageId: "link" });
      },
    });
  },
};
export const menuNavigation = {
  files: ["**/*.vue"],
  languageOptions: { parser: vueParser, parserOptions: { parser: tsParser } },
  plugins: { "ionic-menu": { rules: { "preserve-active-route": rule } } },
  rules: { "ionic-menu/preserve-active-route": "error" },
};
export default menuNavigation;
