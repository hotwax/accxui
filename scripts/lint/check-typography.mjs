import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { newTypography, typography } from "./typography.js";

const args = process.argv.slice(2);
const staged = args.includes("--staged");
const [checkout = ".", ref = process.env.ACCXUI_LINT_BASE || "HEAD", source] = args.filter(a => a !== "--staged");
const cwd = path.resolve(checkout);
const git = (...args) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const base = git("merge-base", "HEAD", ref).trim();
const dir = source ?? (existsSync(path.join(cwd, "src")) ? "src" : "common");
const paths = ["vue", "css", "scss"].map(ext => `:(glob)${dir}/**/*.${ext}`);
const names = s => s.split("\0").filter(Boolean);
const entries = names(git("diff", ...(staged ? ["--cached"] : []), "--name-status", "-z", "-M", "--diff-filter=AMR", base, "--", ...paths));
if(!staged) {
  for(const p of names(git("ls-files", "-z", "--others", "--exclude-standard", "--", ...paths))) {entries.push("A", p);}
}
for(let i = 0; i < entries.length;) {
  const status = entries[i++], oldPath = entries[i++], file = status.startsWith("R") ? entries[i++] : oldPath;
  const before = status === "A" ? [] : typography(git("show", `${base}:${oldPath}`), oldPath);
  const current = staged ? git("show", `:${file}`) : readFileSync(path.join(cwd, file), "utf8");
  for(const { prop, line } of newTypography(before, typography(current, file))) {
    const message = prop === "SVG text"
      ? "Chart labels scale inside a responsive SVG viewBox. Put the text in HTML or in an unscaled SVG layer."
      : `Remove the "${prop}" override. Use Ionic labels, notes or a component's color prop.`;
    console.error(`${file}:${line}  ionic-ui/native-typography  ${message}`);
    process.exitCode = 1;
  }
}
