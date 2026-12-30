// Releases a new version to GitHub: npm run release <patch|minor|major>
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

/** Runs a command and shows its output. */
const run = (/** @type {string} */ command, /** @type {string[]} */ ...args) =>
  execFileSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });

/** Runs a git command and returns its output. */
const git = (/** @type {string[]} */ ...args) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();

/** @param {string} message */
function fail(message) {
  console.error(message);
  process.exit(1);
}

const [bump = "", ...others] = process.argv.slice(2);
if (!["patch", "minor", "major"].includes(bump) || others.length > 0) {
  fail("Usage: npm run release <patch|minor|major>");
}
if (git("branch", "--show-current") !== "main") fail("Switch to the main branch first.");
if (git("status", "--porcelain")) fail("Commit or stash your changes first.");
git("fetch", "--quiet", "--tags", "origin", "main");
if (git("rev-list", "HEAD..origin/main")) fail("Pull the new commits from origin/main first.");

// The address in the install instructions. It has no version before the first release.
const installAddress = /github:rilexus\/uvp-verbund(#v\d+\.\d+\.\d+)?(?=[\n`])/g;
const readme = readFileSync("README.md", "utf8");
if (readme.match(installAddress)?.length !== 2) {
  fail("Expected two addresses in the README's install instructions. Update scripts/release.js.");
}

try {
  run("npm", "run", "verify");
} catch {
  fail("The checks failed, so nothing was released.");
}

run("npm", "version", bump, "--no-git-tag-version");
const tag = `v${JSON.parse(readFileSync("package.json", "utf8")).version}`;
const address = `github:rilexus/uvp-verbund#${tag}`;
writeFileSync("README.md", readme.replace(installAddress, address));
run("git", "commit", "--quiet", "--message", tag, "package.json", "package-lock.json", "README.md");
run("git", "tag", "--annotate", tag, "--message", tag);
try {
  // Atomic, so the remote never gets the commit without the tag.
  run("git", "push", "--atomic", "origin", "main", tag);
} catch {
  fail(`Couldn't push ${tag}. To try again, run: git push --atomic origin main ${tag}`);
}
console.log(`Released ${tag}. Install it with: npm install ${address}`);
