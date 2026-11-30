// Copies the level contracts next to the lessons that display them. When the
// contracts folder is not part of the build (a frontend-only checkout), the
// committed copies are used as they are.
import { cpSync, existsSync, readdirSync } from "node:fs";

const from = new URL("../../contracts/src/academy/levels/", import.meta.url);
const to = new URL("../src/levels/sources/", import.meta.url);

if (existsSync(from)) {
  for (const file of readdirSync(from)) cpSync(new URL(file, from), new URL(file, to));
}
