// Деплой на GitHub Pages: статическая сборка с basePath = /<имя репозитория> → ветка gh-pages.
//   npm run deploy
// Сайт: https://lilbonner.github.io/D-D-dice/
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const REPO = "https://github.com/Lilbonner/D-D-dice.git";
const BASE_PATH = "/D-D-dice";

const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", ...opts });

run("npm run build", { env: { ...process.env, NEXT_PUBLIC_BASE_PATH: BASE_PATH } });
// Без .nojekyll GitHub Pages прогонит сайт через Jekyll, а он игнорирует папки на «_» — то есть _next/.
writeFileSync("out/.nojekyll", "");

// В out/ — одноразовый репозиторий с одним коммитом: история gh-pages не нужна, это только артефакт сборки.
const git = (args) => run(`git ${args}`, { cwd: "out" });
git("init -q -b gh-pages");
git("add -A");
git('commit -q -m "Deploy to GitHub Pages"');
git(`push -f ${REPO} gh-pages`);
console.log(`\nГотово: https://lilbonner.github.io${BASE_PATH}/`);
