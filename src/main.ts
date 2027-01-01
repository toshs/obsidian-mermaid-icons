import {
  App,
  Plugin,
  PluginSettingTab,
  Setting,
  loadMermaid,
  FuzzySuggestModal,
  Editor,
  MarkdownView,
  FuzzyMatch,
  prepareFuzzySearch,
  requireApiVersion,
  type SettingDefinitionItem,
} from "obsidian";
import "./styles.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { icons as logos } from "@iconify-json/logos";
import { icons as lucide } from "@iconify-json/lucide";
import { icons as clarity } from "@iconify-json/clarity";

// This global variable is defined by Vite. We declare it here for TypeScript.
declare const __LICENSE_TEXT__: string;

interface IconifyIcon {
  body: string;
  width?: number;
  height?: number;
  left?: number;
  top?: number;
}

interface IconifyJSON {
  prefix: string;
  icons: Record<string, IconifyIcon>;
  width?: number;
  height?: number;
}

interface Mermaid {
  // Removed in Obsidian 1.15, which renders Mermaid diagrams with Pele.
  registerIconPacks?: (packs: { name: string; icons: unknown }[]) => void;
}

const IconPacks: Array<{ name: string; icons: IconifyJSON }> = [
  {
    name: logos.prefix,
    icons: logos as unknown as IconifyJSON,
  },
  {
    name: lucide.prefix,
    icons: lucide as unknown as IconifyJSON,
  },
  {
    name: clarity.prefix,
    icons: clarity as unknown as IconifyJSON,
  },
];

function setSvg(el: HTMLElement, svgString: string) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, "image/svg+xml");
  if (doc.documentElement && !doc.querySelector("parsererror")) {
    el.empty();
    el.appendChild(doc.documentElement);
  }
}

// --- Main Plugin Class ---
export default class MermaidIconsPlugin extends Plugin {
  private peleObserver: MutationObserver | null = null;

  async onload() {
    this.addSettingTab(new MermaidIconsSettingTab(this.app, this));

    // Obsidian < 1.15: register the icon packs with Mermaid directly.
    // Obsidian >= 1.15 uses Pele, which no longer exposes registerIconPacks().
    // In that case we fill Pele's empty icon placeholders in the rendered SVG.
    try {
      const mermaid = (await loadMermaid()) as Mermaid | undefined;
      if (typeof mermaid?.registerIconPacks === "function") {
        mermaid.registerIconPacks(IconPacks);
      } else {
        this.registerPeleIconFallback();
      }
    } catch (error) {
      console.warn("Mermaid Icons: could not register icon packs.", error);
      this.registerPeleIconFallback();
    }

    // Register markdown post processor for icon preview
    this.registerMarkdownPostProcessor((element, _context) => {
      const codeBlocks = element.querySelectorAll("code");
      codeBlocks.forEach((code) => {
        const text = code.textContent || "";
        const matches = text.matchAll(/(logos|lucide|clarity):([\w-]+)/g);
        for (const match of matches) {
          const prefix = match[1];
          const name = match[2];
          const iconData = this.getIconData(prefix, name);
          if (iconData && iconData.body) {
            let w = iconData.width;
            let h = iconData.height;

            if (!w && !h) {
              w = 32;
              h = 32;
            } else if (!w) {
              w = h;
            } else if (!h) {
              h = w;
            }

            const left = iconData.left ?? 0;
            const top = iconData.top ?? 0;
            const viewBox = `${left} ${top} ${w} ${h}`;

            const iconSpan = document.createElement("span");
            iconSpan.addClass("mermaid-icon-preview-inline");

            const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="16" height="16" preserveAspectRatio="xMidYMid meet" style="width:16px; height:16px; display:block;">${iconData.body}</svg>`;
            setSvg(iconSpan, svg);

            code.parentNode?.insertBefore(iconSpan, code);
          }
        }
      });
    });

    this.addCommand({
      id: "insert-mermaid-icon",
      name: "Insert Mermaid icon",
      editorCallback: (editor: Editor, _view: MarkdownView) => {
        new IconModal(this.app, this, (iconStr) => {
          editor.replaceSelection(iconStr);
        }).open();
      },
    });
  }

  onunload() {
    this.peleObserver?.disconnect();
    this.peleObserver = null;
  }

  /**
   * Pele (Obsidian >= 1.15) renders unsupported icon names as an empty
   * <svg class="pele-icon" data-icon="prefix:name"> element. Fill those
   * placeholders from the icon packs bundled with this plugin.
   */
  private registerPeleIconFallback() {
    if (!document.body || this.peleObserver) return;

    this.processPeleIcons(document.body);

    this.peleObserver = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((node) => this.processPeleNode(node));
      }
    });
    this.peleObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
    this.register(() => {
      this.peleObserver?.disconnect();
      this.peleObserver = null;
    });
  }

  private processPeleNode(node: Node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as Element;
    if (
      element.matches(
        "svg.pele-icon[data-icon]:not([data-mermaid-icons-filled])",
      )
    ) {
      const name = element.getAttribute("data-icon");
      if (name) this.fillPeleIcon(element as SVGElement, name);
    }
    this.processPeleIcons(element);
  }

  private processPeleIcons(root: ParentNode) {
    const placeholders = root.querySelectorAll<SVGElement>(
      "svg.pele-icon[data-icon]:not([data-mermaid-icons-filled])",
    );
    placeholders.forEach((svg) => {
      const name = svg.getAttribute("data-icon");
      if (name) this.fillPeleIcon(svg, name);
    });
  }

  private fillPeleIcon(svg: SVGElement, name: string) {
    const separator = name.indexOf(":");
    if (separator < 1) return;

    const icon = this.getIconData(
      name.slice(0, separator),
      name.slice(separator + 1),
    );
    if (!icon?.body) return;

    const width = icon.width || 24;
    const height = icon.height || 24;
    const viewBox = `${icon.left ?? 0} ${icon.top ?? 0} ${width} ${height}`;
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${icon.body}</svg>`,
      "image/svg+xml",
    );
    if (doc.querySelector("parsererror") || !doc.documentElement) return;

    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("fill", "currentColor");
    svg.removeAttribute("stroke");
    svg.removeAttribute("stroke-width");
    svg.removeAttribute("stroke-linecap");
    svg.removeAttribute("stroke-linejoin");
    svg.empty();
    Array.from(doc.documentElement.childNodes).forEach((child) => {
      svg.appendChild(document.importNode(child, true));
    });
    svg.setAttribute("data-mermaid-icons-filled", "true");
  }

  getAllIcons() {
    const allIcons: Array<{ prefix: string; name: string }> = [];
    IconPacks.forEach((pack) => {
      Object.keys(pack.icons.icons).forEach((iconName) => {
        allIcons.push({ prefix: pack.name, name: iconName });
      });
    });
    return allIcons;
  }

  // Find the raw icon data (body/width/height) from the IconPacks by prefix/name
  getIconData(prefix: string, name: string) {
    const pack = IconPacks.find((p) => p.name === prefix);
    if (!pack) return null;
    // The Iconify JSON packs store icons under `icons` property
    const icon = pack.icons.icons?.[name];
    if (!icon) return null;

    // Resolve dimensions: Icon > Pack Default > Fallback (shouldn't happen if packs are well-formed)
    const packIcons = pack.icons;
    const width = icon.width ?? packIcons.width ?? 0;
    const height = icon.height ?? packIcons.height ?? 0;

    return {
      ...icon,
      width,
      height,
    };
  }
}

// --- Icon Modal Class ---
class IconModal extends FuzzySuggestModal<{ prefix: string; name: string }> {
  plugin: MermaidIconsPlugin;
  onChoose: (result: string) => void;

  constructor(
    app: App,
    plugin: MermaidIconsPlugin,
    onChoose: (result: string) => void,
  ) {
    super(app);
    this.plugin = plugin;
    this.onChoose = onChoose;
    this.setPlaceholder("Search icons...");
  }

  getItems(): { prefix: string; name: string }[] {
    return this.plugin.getAllIcons();
  }

  getItemText(item: { prefix: string; name: string }): string {
    return `${item.prefix}:${item.name}`;
  }

  renderSuggestion(
    item: FuzzyMatch<{ prefix: string; name: string }>,
    el: HTMLElement,
  ) {
    super.renderSuggestion(item, el);

    // Extract the text/highlight elements created by super.renderSuggestion
    const textContent = [];
    while (el.firstChild) {
      textContent.push(el.firstChild);
      el.removeChild(el.firstChild);
    }

    el.addClass("mermaid-icon-suggestion");

    // Create a container for the icon preview
    const iconContainer = el.createDiv("mermaid-icon-suggestion-icon");

    // Create a container for the text
    const textContainer = el.createDiv("mermaid-icon-suggestion-text");

    // Re-append text nodes
    textContent.forEach((node) => textContainer.appendChild(node));

    const iconData = this.plugin.getIconData(item.item.prefix, item.item.name);
    if (iconData && iconData.body) {
      let w = iconData.width;
      let h = iconData.height;

      // Fallback logic if still 0 (though pack defaults should cover this)
      if (!w && !h) {
        w = 32;
        h = 32;
      } else if (!w) {
        w = h;
      } else if (!h) {
        h = w;
      }

      const left = iconData.left ?? 0;
      const top = iconData.top ?? 0;
      const viewBox = `${left} ${top} ${w} ${h}`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="32" height="32" preserveAspectRatio="xMidYMid meet" style="width:32px; height:32px; display:block;">${iconData.body}</svg>`;
      setSvg(iconContainer, svg);
    }
  }

  onChooseItem(
    item: { prefix: string; name: string },
    _evt: MouseEvent | KeyboardEvent,
  ): void {
    this.onChoose(`${item.prefix}:${item.name}`);
  }
}

// --- Setting Tab Class ---
class MermaidIconsSettingTab extends PluginSettingTab {
  plugin: MermaidIconsPlugin;
  private allIcons: Array<{ prefix: string; name: string }> = [];
  private filteredIcons: Array<{ prefix: string; name: string }> = [];
  private batchSize = 50;
  private currentLimit = 50;
  private iconsContainer: HTMLElement | null = null;
  private loadMoreButton: HTMLButtonElement | null = null;
  private searchDebounceTimer: number | null = null;

  private searchInput: HTMLInputElement | null = null; // Keep track of search input
  private selectedPack = "all";

  constructor(app: App, plugin: MermaidIconsPlugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.refreshIconList();
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    if (!requireApiVersion("1.13.0")) {
      return [];
    }

    return [
      {
        name: "Supported icons",
        desc: "Browse and filter the icon packs available to Mermaid diagrams.",
        render: (setting) => {
          setting.settingEl.addClass("mermaid-icons-settings-container");
          this.renderSettings(setting.settingEl);
          return () => {
            if (this.searchDebounceTimer) {
              window.clearTimeout(this.searchDebounceTimer);
            }
            this.searchDebounceTimer = null;
            this.searchInput = null;
            this.iconsContainer = null;
            this.loadMoreButton = null;
          };
        },
      },
    ];
  }

  refreshIconList() {
    this.allIcons = this.plugin.getAllIcons();
    this.filteredIcons = this.allIcons;
    this.filteredIcons = this.allIcons;
    // Re-apply search if exists
    if (this.searchInput && this.searchInput.value) {
      this.handleSearch(this.searchInput.value);
    } else {
      this.filteredIcons = this.allIcons;
      this.currentLimit = this.batchSize;
      this.renderIcons(true);
    }
  }

  display(): void {
    this.renderSettings(this.containerEl);
  }

  private renderSettings(containerEl: HTMLElement): void {
    containerEl.empty();

    new Setting(containerEl)
      .setName("Supported icons")
      .setHeading()
      .addDropdown((dropdown) => {
        dropdown.addOption("all", "All");
        // eslint-disable-next-line @typescript-eslint/no-misused-promises -- Dropdown.onChange callback can be async but here it's simple synchronous logic
        IconPacks.forEach((pack) => dropdown.addOption(pack.name, pack.name));
        dropdown.setValue(this.selectedPack);
        dropdown.onChange((value) => {
          this.selectedPack = value;
          this.handleSearch(this.searchInput?.value || "");
        });
      })
      .addText((text) => {
        this.searchInput = text.inputEl;
        text.setPlaceholder("Filter icons...").onChange((value) => {
          if (this.searchDebounceTimer) {
            window.clearTimeout(this.searchDebounceTimer);
          }
          this.searchDebounceTimer = window.setTimeout(() => {
            this.handleSearch(value);
          }, 300);
        });
      });

    // Container for the grid
    this.iconsContainer = containerEl.createDiv("icons-grid-container");

    // Load More Button
    const btnContainer = containerEl.createDiv(
      "mermaid-icon-load-more-container",
    );

    this.loadMoreButton = btnContainer.createEl("button", {
      text: "Load more",
    });
    this.loadMoreButton.onclick = () => {
      this.currentLimit += this.batchSize;
      this.renderIcons(false);
    };

    // Initial Render
    this.currentLimit = this.batchSize;
    this.renderIcons(true);

    // --- License Information ---
    new Setting(containerEl).setName("Licenses").setHeading();
    containerEl.createEl("p", {
      text: "This plugin uses the following third-party libraries:",
    });

    const licensesEl = containerEl.createEl("textarea", {
      cls: "license-area",
      attr: {
        readonly: true,
        rows: 15,
      },
    });
    licensesEl.setText(__LICENSE_TEXT__);
  }

  handleSearch(filter: string) {
    let results = this.allIcons;

    if (filter) {
      const searchFn = prepareFuzzySearch(filter);
      results = this.allIcons
        .map((icon) => {
          const match = searchFn(`${icon.prefix} ${icon.name}`);
          return { icon, match };
        })
        .filter((r) => r.match)
        .sort((a, b) => (b.match?.score || 0) - (a.match?.score || 0))
        .map((r) => r.icon);
    }

    if (this.selectedPack !== "all") {
      results = results.filter((icon) => icon.prefix === this.selectedPack);
    }

    this.filteredIcons = results;
    this.currentLimit = this.batchSize;
    this.renderIcons(true);
  }

  renderIcons(reset: boolean) {
    if (!this.iconsContainer) return;

    if (reset) {
      this.iconsContainer.empty();
    }

    const iconsToShow = this.filteredIcons.slice(
      reset ? 0 : this.iconsContainer.childElementCount,
      this.currentLimit,
    );

    iconsToShow.forEach((icon) => {
      const card = this.iconsContainer!.createDiv("mermaid-icon-card");

      // Icon Wrapper
      const iconWrapper = card.createDiv("mermaid-icon-wrapper");

      const iconData = this.plugin.getIconData(icon.prefix, icon.name);
      if (iconData && iconData.body) {
        let w = iconData.width;
        let h = iconData.height;

        if (!w && !h) {
          w = 32;
          h = 32;
        } else if (!w) {
          w = h;
        } else if (!h) {
          h = w;
        }

        const left = iconData.left ?? 0;
        const top = iconData.top ?? 0;
        const viewBox = `${left} ${top} ${w} ${h}`;
        // Force 32x32 display size
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="32" height="32" preserveAspectRatio="xMidYMid meet" style="width:32px; height:32px; display:block;">${iconData.body}</svg>`;
        setSvg(iconWrapper, svg);
      } else {
        iconWrapper.setText("?");
      }

      // Name
      const nameSpan = card.createSpan("mermaid-icon-name");
      nameSpan.setText(icon.name);

      // Prefix
      const prefixSpan = card.createSpan("mermaid-icon-prefix");
      prefixSpan.setText(icon.prefix);

      card.title = `${icon.prefix}:${icon.name}`;
    });

    // Update Load More Button visibility
    if (this.loadMoreButton) {
      if (this.currentLimit >= this.filteredIcons.length) {
        this.loadMoreButton.setCssProps({ display: "none" });
      } else {
        this.loadMoreButton.setCssProps({ display: "inline-block" });
      }
    }
  }
}
