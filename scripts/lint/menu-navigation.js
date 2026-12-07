import tsParser from "@typescript-eslint/parser";
import vueParser from "vue-eslint-parser";

const insideMenu = "VElement:matches([name=/^ion-?menu$/], [name=/^ion-?menu-?toggle$/])";

const rule = {
  meta: {
    type: "problem", schema: [],
    messages: { link: "Use <MenuRouteItem :to=\"…\"> from @common for sidebar routes to preserve the current page on reselection." },
  },
  create(context) {
    return context.sourceCode.parserServices.defineTemplateBodyVisitor({
      [`${insideMenu} VElement`](node) {
        const isRoute = node.name.replaceAll("-", "") === "routerlink" || node.startTag.attributes.some(attr => {
          const name = attr.directive ? attr.key.argument?.name : attr.key.name;
          if(attr.directive && attr.key.name.name !== "bind") {return false;}
          if(name?.replaceAll("-", "").toLowerCase() === "routerlink") {return true;}
          const expr = attr.value?.expression;
          const href = !attr.directive ? attr.value?.value : expr?.type === "TemplateLiteral" ? expr.quasis[0].value.cooked : expr?.value;

          return name === "href" && typeof href === "string" && /^\/(?!\/)/.test(href);
        });
        if(isRoute) {context.report({ node: node.startTag, messageId: "link" });}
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
