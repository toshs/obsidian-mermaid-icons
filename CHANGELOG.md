# Changelog

All notable changes to this project will be documented in this file.

## [1.3.0] - 2027-01-01

### Fixed
- **Obsidian 1.15+ Compatibility**: The plugin no longer fails to load when Mermaid's `registerIconPacks()` API is unavailable (Pele renderer). Icon placeholders emitted by Pele are now filled from the bundled icon packs. (#6)

### Changed
- **Settings Tab**: Migrated the settings tab to the Obsidian 1.13 settings API, keeping the legacy renderer for older versions. (#4)

## [1.2.0] - 2026-04-10

### Added
- **New Icon Set Support**: Added support for `@iconify-json/clarity` icons.
- **Documentation**: Added exemplar images and detailed instructions for using the fuzzy search modal.

### Changed
- **Build System**: Migrated package manager from npm to pnpm and updated GitHub Actions release workflow.

## [1.1.0] - 2025-12-14

### Added

- **Icon Insertion Dialog**: Added a new command `Insert Mermaid Icon` (Hotkeys: `Cmd+Shift+i`) to easily search and insert icons into the editor.
- **Icon Browser in Settings**: Added a "Supported icons" section in the plugin settings to browse and filter available icons.
- **New Icon Set Support**: Added support for `lucide` icons in addition to `logos`.
- **Linting & Formatting**: Added ESLint and Prettier configuration for code quality and consistency.
