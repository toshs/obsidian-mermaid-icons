#!/usr/bin/env node
// Bump the plugin version in manifest.json, package.json, and versions.json,
// and prepend a CHANGELOG.md entry skeleton.
//
// Usage: pnpm run bump-version <x.y.z>
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version ?? "")) {
  console.error("Usage: pnpm run bump-version <x.y.z>");
  process.exit(1);
}

function updateJson(path, indent, mutate) {
  const data = JSON.parse(readFileSync(path, "utf8"));
  mutate(data);
  writeFileSync(path, JSON.stringify(data, null, indent) + "\n");
  console.log(`updated ${path}`);
}

let minAppVersion;
updateJson("manifest.json", 4, (manifest) => {
  manifest.version = version;
  minAppVersion = manifest.minAppVersion;
});
updateJson("package.json", 2, (pkg) => {
  pkg.version = version;
});
updateJson("versions.json", 2, (versions) => {
  versions[version] = minAppVersion;
});

const changelog = readFileSync("CHANGELOG.md", "utf8");
if (changelog.includes(`## [${version}]`)) {
  console.log(`CHANGELOG.md already has a ${version} entry, skipping`);
} else {
  const today = new Date().toISOString().slice(0, 10);
  const entry = `## [${version}] - ${today}\n\n### Changed\n- TODO: describe the changes in this release.\n\n`;
  const firstEntry = changelog.indexOf("## [");
  const updated =
    firstEntry === -1
      ? changelog + "\n" + entry
      : changelog.slice(0, firstEntry) + entry + changelog.slice(firstEntry);
  writeFileSync("CHANGELOG.md", updated);
  console.log("updated CHANGELOG.md (please fill in the entry)");
}

console.log(
  `\nNext: review the diff, commit, then tag and push:\n  git tag ${version} && git push origin ${version}`,
);
