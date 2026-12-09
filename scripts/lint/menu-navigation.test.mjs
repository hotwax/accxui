import assert from "node:assert/strict";
import test from "node:test";
import { ESLint } from "eslint";
import config from "./menu-navigation.js";

const engine = new ESLint({ overrideConfigFile: true, overrideConfig: [config] });
async function messages(markup) {
  const [result] = await engine.lintText('<template><ion-menu><ion-menu-toggle>' + markup + '</ion-menu-toggle></ion-menu></template>', { filePath: "src/Menu.vue" });
  assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
  return result.messages.map(m => m.messageId);
}
const item = '<RouterLink :to="page.url" custom v-slot="{ isExactActive: here }"><ion-item button :router-link="here ? undefined : page.url"/></RouterLink>';
test("accepts exact-active native menu links and external links", async () => {
  for(const example of [item, '<ion-item :router-link="$route.path === page.url ? null : page.url" />', '<ion-item href="https://example.com"/>', '<ion-item button @click="logout"/>']) {
    assert.deepEqual(await messages(example), [], example);
  }
});
test("rejects links that reset query filters or suppress navigation from details", async () => {
  for(const example of [item.replace("isExactActive", "isActive"), item.replace(':to="page.url"', ':to="other"'), item.replace("here ?", "!here ?"), '<ion-item :router-link="page.url"/>', '<ion-item href="/orders"/>', '<RouterLink to="/orders"/>', '<MenuRouteItem to="/orders"/>', '<ion-item @click="router.push(page.url)"/>']) {
    assert.ok((await messages(example)).includes("link"), example);
  }
});
