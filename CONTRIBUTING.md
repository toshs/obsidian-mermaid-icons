# Contributing

Thanks for your interest in contributing to Mermaid Icons!

## Development setup

Requirements: Node.js 22+ and [pnpm](https://pnpm.io/) (via `corepack enable pnpm`).

```bash
git clone https://github.com/toshs/obsidian-mermaid-icons.git
cd obsidian-mermaid-icons
pnpm install
pnpm run build
```

This produces `dist/main.js`, `dist/styles.css`, and `dist/manifest.json`.
Copy (or symlink) the `dist` directory into a test vault as
`<vault>/.obsidian/plugins/mermaid-icons/`, then enable the plugin in
Obsidian's Community plugins settings. For iterative development,
`pnpm run dev` rebuilds on change; reload the plugin in Obsidian to pick
up new builds.

### About the npm registry settings

This repository intentionally uses the [Flatt](https://flatt.tech/)
registry mirror (`https://npm.flatt.tech/`) with a minimum release age,
configured in `.npmrc` and `pnpm-workspace.yaml`, for supply-chain safety.
Please keep these settings as they are. Note that `pnpm-lock.yaml`
therefore contains `npm.flatt.tech` tarball URLs — that is expected, not
a mistake. If a dependency was published very recently, installation may
fail until it is older than the minimum release age; please mention that
in your pull request instead of removing the setting.

## Checks before opening a pull request

```bash
pnpm run lint
pnpm run typecheck
pnpm run build
```

`typecheck` runs `tsc --noEmit --skipLibCheck`. Plain `tsc --noEmit`
currently reports errors inside Obsidian's own type declarations, so use
the script instead of running `tsc` directly.

Please also test in a real Obsidian vault when your change affects
rendering, and mention the Obsidian version you tested with in the pull
request. Useful test diagrams:

````markdown
```mermaid
flowchart LR
    A@{ icon: "lucide:heart", form: "square", label: "Heart" }
    B@{ icon: "logos:github", form: "square", label: "GitHub" }
    C@{ icon: "clarity:add-line", form: "square", label: "Clarity" }
    A --> B --> C
```
````

Note that Obsidian 1.15+ renders Mermaid diagrams with Pele, which does
not expose Mermaid's `registerIconPacks()` API; the plugin fills Pele's
icon placeholders from the bundled icon packs instead. Changes in this
area should be checked on Obsidian 1.15+ if possible.

## Adding an icon set

New icon sets from [Iconify](https://iconify.design/) are welcome:

1. Add the dependency, e.g. `pnpm add @iconify-json/<set>`.
2. Import it in `src/main.ts` next to the existing icon pack imports and
   add it to the `IconPacks` array.
3. Mention the new prefix in `README.md` (and `README_ja.md` if you can),
   including the icon set's license in the credits section.
4. Check the built `main.js` size — icon packs are bundled, so very large
   sets may need discussion first.

## Releasing (maintainers)

1. Run `pnpm run bump-version <x.y.z>` to update `manifest.json`,
   `package.json`, and `versions.json`, and add a `CHANGELOG.md` entry.
2. Commit and push to `main`.
3. Push a tag matching the manifest version, e.g. `git tag 1.3.0 &&
   git push origin 1.3.0`. GitHub Actions builds the plugin and creates
   a draft release with the assets attached.
4. Review the draft release and publish it.

If you instead publish a release from the GitHub web UI (which creates
the tag as well), the workflow attaches the assets to that existing
release rather than creating a duplicate draft.
