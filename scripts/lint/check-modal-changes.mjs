import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ESLint } from "eslint";
import { menuNavigation } from "./menu-navigation.js";
import { inputOutline } from "./input-outline.js";
import { resultsUi } from "./results-ui.js";
import config from "./modal-layout.js";
import { singleSelectList } from "./single-select-list.js";

const [checkout, base, source] = process.argv.slice(2);
const cwd = path.resolve(checkout);
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8" });
const ancestor = git("merge-base", base, "HEAD").trim();
const diff = git("diff", "--name-status", "-z", "--find-renames", "--diff-filter=AMR", ancestor, "HEAD", "--", ...["vue","ts","js"].map(ext => `:(glob)${source}/**/*.${ext}`), `:(glob)${source}/**/locales/**/*.json`);
const entries = diff.split("\0");
entries.pop();
const lint = new ESLint({ cwd, allowInlineConfig: false, overrideConfigFile: true, overrideConfig: [...config, singleSelectList, ...resultsUi, inputOutline, menuNavigation] });
const formatter = await lint.loadFormatter("stylish");
const isInline = message => message.ruleId === "modal/ownership";

for(let i = 0; i < entries.length;) {
  const status = entries[i++];
  const previousPath = entries[i++];
  const filePath = status.startsWith("R") ? entries[i++] : previousPath;
  const [current] = await lint.lintText(await readFile(path.join(cwd, filePath), "utf8"), { filePath });
  const inlineCount = current.messages.filter(isInline).length;
  if(inlineCount) {
    const previous = status === "A" ? "" : git("show", `${ancestor}:${previousPath}`);
    const [before] = await lint.lintText(previous, { filePath });
    if(inlineCount > before.messages.filter(isInline).length) {
      console.error(`${filePath} introduces an inline modal without a picker trigger.`);
      process.exitCode = 1;
    }
  }
  if(current.messages.length) {console.log(formatter.format([current]));}
  if(current.errorCount) {process.exitCode = 1;}
}
