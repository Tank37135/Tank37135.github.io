/* Reusable long-form content blocks.
   Any page can import `renderBlocks` and hand it an array of block objects:
   paragraphs, headings, lists, quotes, code, tables, callouts, steps and links. */

import { el, icon } from "../core/dom.js";
import { copyText } from "../core/clipboard.js";
import { spring, prefersReducedMotion } from "../core/motion.js";
import { siteUrl } from "../core/paths.js";

const HEADING_TYPES = new Set(["h2", "h3", "h4"]);

const HIGHLIGHT_ALIASES = {
  bat: "dos",
  cmd: "dos",
  text: "plaintext",
  html: "xml",
};

const KEY_LABELS = {
  ctrl: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  win: "Win",
  esc: "Esc",
  enter: "Enter",
  space: "Space",
  tab: "Tab",
  delete: "Delete",
  del: "Del",
  insert: "Insert",
  ins: "Ins",
  backspace: "Backspace",
  home: "Home",
  end: "End",
  "page up": "Page Up",
  "page down": "Page Down",
  "num lock": "Num Lock",
  prtscn: "PrtScn",
  pause: "Pause",
  "caps lock": "Caps Lock",
};

function normalizeKey(label) {
  const match = KEY_LABELS[label.toLowerCase()];
  return match || label;
}

function appendRichText(node, block) {
  if (typeof block === "string") {
    node.textContent = block;
    return node;
  }

  if (block && block.html != null) {
    node.innerHTML = block.html;
  } else if (block && block.text != null) {
    node.textContent = block.text;
  }

  return node;
}

export function externalize(root, label) {
  root.querySelectorAll('a[href^="http"]').forEach((anchor) => {
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";

    if (label && !anchor.hasAttribute("aria-label")) {
      anchor.setAttribute("aria-label", `${anchor.textContent}（${label}）`);
    }
  });

  return root;
}

function prepareHeadings(blocks) {
  const ids = new Map();
  const headings = [];
  let count = 0;

  blocks.forEach((block) => {
    if (!HEADING_TYPES.has(block.type)) return;

    const id = block.id || `section-${++count}`;
    ids.set(block, id);
    headings.push({ id, text: block.text || "", level: Number(block.type[1]) });
  });

  return { ids, headings };
}

/* ------------------------------------------------------------------ */
/* Components                                                          */
/* ------------------------------------------------------------------ */

export function keycap(label) {
  return el("kbd", "keycap", normalizeKey(label));
}

export function keycapGroup(text) {
  const group = el("span", "keycap-group");

  String(text || "")
    .replace(/\s+与\s*/g, " + ")
    .split(/\s*\+\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part, index) => {
      if (index) group.append(el("span", "keycap-plus", "+"));
      group.append(keycap(part));
    });

  return group;
}

export function keycapCell(text) {
  const cell = el("span", "keycap-cell");
  const parts = String(text || "").split(/（或|\(或/);
  cell.append(keycapGroup(parts[0]));

  if (parts[1]) {
    cell.append(el("span", "keycap-alt", "或"), keycapGroup(parts[1].replace(/）|\)$/g, "")));
  }

  return cell;
}

export function heading(block, { level = block.type, id = "" } = {}) {
  const node = el(level, "rich-heading", "");
  appendRichText(node, block);

  if (id) {
    node.id = id;
    const anchor = el("a", "rich-heading__anchor", "#");
    anchor.href = `#${id}`;
    anchor.setAttribute("aria-label", `链接到「${block.text || "本节"}」`);
    node.append(anchor);
  }

  return node;
}

export function paragraph(block) {
  return appendRichText(el("p"), block);
}

export function list(block) {
  const node = el(block.ordered ? "ol" : "ul", "rich-list");
  (block.items || []).forEach((item) => {
    node.append(appendRichText(el("li"), item));
  });
  return node;
}

export function quote(block) {
  const node = el("blockquote", "rich-quote");
  return appendRichText(node, block);
}

/* Copy button used by both the JSON block renderer and static article pages. */
export function appendCopyButton(bar, getText, copy = {}) {
  const button = el("button", "code-block__copy");
  const buttonIcon = icon("copy", { size: "icon--sm" });
  const buttonLabel = el("span", "", copy["common.copyCode"] || "复制代码");
  const status = el("span", "visually-hidden");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  button.type = "button";
  button.append(buttonIcon, buttonLabel);

  let resetTimer = 0;
  let iconSpring = null;

  const reset = () => {
    button.classList.remove("is-copied", "is-error");
    buttonIcon.className = "icon icon--sm icon--copy";
    buttonIcon.style.transform = "";
    buttonLabel.textContent = copy["common.copyCode"] || "复制代码";
  };

  const popIcon = () => {
    iconSpring?.cancel();
    buttonIcon.style.transform = "scale(0.7)";
    iconSpring = spring({
      from: 0.7,
      to: 1,
      response: 0.28,
      damping: 1,
      onUpdate: (value) => {
        buttonIcon.style.transform = `scale(${value})`;
      },
      onComplete: () => {
        buttonIcon.style.transform = "";
      },
    });
  };

  button.addEventListener("click", async () => {
    try {
      await copyText(getText() || "");
      window.clearTimeout(resetTimer);
      button.classList.remove("is-error");
      button.classList.add("is-copied");
      buttonIcon.className = "icon icon--sm icon--check";
      buttonLabel.textContent = copy["common.copiedShort"] || "已复制";
      status.textContent = copy["common.copied"] || "已复制到剪贴板";
      popIcon();
      resetTimer = window.setTimeout(reset, 1800);
    } catch (error) {
      window.clearTimeout(resetTimer);
      button.classList.remove("is-copied");
      button.classList.add("is-error");
      buttonIcon.className = "icon icon--sm icon--warning";
      buttonLabel.textContent = copy["common.copyFailedShort"] || "复制失败";
      status.textContent = copy["common.copyCodeFailed"] || "复制失败，请手动选择代码";
      resetTimer = window.setTimeout(reset, 2200);
    }
  });

  bar.append(button, status);
  return button;
}

/* highlight.js is optional: pages that load it get syntax colours,
   everything else keeps the plain text. */
export function highlightCode(code) {
  if (!code) return;

  const raw =
    code.dataset.lang || (code.className.match(/language-([\w-]+)/) || [])[1];
  if (!raw) return;

  const language = HIGHLIGHT_ALIASES[raw] || raw;
  if (language === "plaintext" || !window.hljs) return;

  try {
    window.hljs.highlightElement(code);
  } catch (error) {
    /* Leave the code as plain text if the language is not registered. */
  }
}

export function codeBlock(block, options = {}) {
  const copy = options.copy || {};
  const wrap = el("div", "code-block");
  const bar = el("div", "code-block__bar");

  bar.append(el("span", "code-block__label", block.label || block.lang || "code"));

  if (block.copy !== false) {
    appendCopyButton(bar, () => block.text || "", copy);
  }

  const pre = el("pre", "code-block__pre");
  const code = el("code", "", block.text || "");
  const language = HIGHLIGHT_ALIASES[block.lang] || block.lang;

  if (block.lang) code.dataset.lang = block.lang;
  if (language) code.classList.add(`language-${language}`);

  highlightCode(code);

  pre.append(code);
  wrap.append(bar, pre);

  return wrap;
}

export function dataTable(block, options = {}) {
  const copy = options.copy || {};
  const wrap = el("div", "data-table");
  const scroller = el("div", "data-table__scroll");
  const table = el("table", "data-table__table");

  if (block.caption) {
    const caption = el("caption", "data-table__caption", block.caption);
    table.append(caption);
  }

  if (block.head && block.head.length) {
    const thead = el("thead");
    const row = el("tr");
    block.head.forEach((cell, index) => {
      const th = el("th", "", "");
      th.scope = "col";
      if (block.variant === "keys" && index === 0) th.classList.add("data-table__keys");
      if (block.variant === "mono" && index === 0) th.classList.add("data-table__mono");
      appendRichText(th, cell);
      row.append(th);
    });
    thead.append(row);
    table.append(thead);
  }

  const tbody = el("tbody");

  (block.rows || []).forEach((cells) => {
    const row = el("tr");
    cells.forEach((cell, index) => {
      const td = el("td", "");
      if (block.variant === "keys" && index === 0 && typeof cell === "string") {
        td.append(keycapCell(cell));
      } else {
        if (block.variant === "mono" && index === 0) td.classList.add("data-table__mono");
        appendRichText(td, cell);
      }
      row.append(td);
    });
    tbody.append(row);
  });

  table.append(tbody);
  scroller.append(table);
  wrap.append(scroller);

  if (block.filter) {
    initTableFilter(wrap, {
      label: block.filterLabel,
      placeholder: block.filterPlaceholder,
      copy,
    });
  }

  return wrap;
}

/* Filter UI for both the JSON block renderer and static article pages. */
export function initTableFilter(wrap, { label = "", placeholder = "", copy = {} } = {}) {
  if (!wrap || wrap.querySelector(".data-table__input")) return null;

  const rows = [...wrap.querySelectorAll("tbody tr")];
  const field = el("label", "data-table__filter");
  field.append(
    el("span", "visually-hidden", label || copy["common.filterTable"] || "筛选表格")
  );

  const input = el("input", "data-table__input");
  input.type = "search";
  input.placeholder =
    placeholder || copy["common.filterPlaceholder"] || "输入关键词筛选…";
  input.autocomplete = "off";
  field.append(input);

  const status = el("p", "data-table__status");
  status.setAttribute("role", "status");

  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase();
    let visible = 0;

    rows.forEach((row) => {
      const match = !query || row.textContent.toLowerCase().includes(query);
      row.hidden = !match;
      if (match) visible += 1;
    });

    status.textContent = visible ? "" : copy["common.noResults"] || "没有匹配的行。";
  });

  wrap.prepend(field);
  wrap.append(status);

  return { field, input, status };
}

export function callout(block) {
  const tone = block.tone || "note";
  const box = el("div", `callout callout--${tone}`);

  const glyph = el("span", "callout__icon");
  glyph.append(icon(tone === "note" ? "info" : tone === "tip" ? "check" : "warning"));
  glyph.setAttribute("aria-hidden", "true");

  const body = el("div", "callout__body");
  if (block.title) body.append(el("p", "callout__title", block.title));
  body.append(appendRichText(el("div", "callout__text"), block));

  box.append(glyph, body);
  return box;
}

export function steps(block) {
  const list = el("ol", "steps");

  (block.items || []).forEach((item) => {
    const node = el("li", "steps__item");
    const marker = el("span", "steps__marker", "");
    marker.setAttribute("aria-hidden", "true");

    const body = el("div", "steps__body");
    if (item.title) body.append(el("p", "steps__title", item.title));
    body.append(appendRichText(el("div", "steps__text"), item));

    node.append(marker, body);
    list.append(node);
  });

  return list;
}

export function linkList(block, options = {}) {
  const copy = options.copy || {};
  const box = el("div", "link-list");
  if (block.title) box.append(el("p", "link-list__title", block.title));

  const list = el("ul", "link-list__items");

  (block.items || []).forEach((item) => {
    const row = el("li", "link-list__item");
    const anchor = el("a", "link-list__link");
    const href = item.href || "#";
    const isExternal = /^https?:/i.test(href);
    anchor.href = isExternal || href.startsWith("#") ? href : siteUrl(href);
    anchor.append(el("span", "link-list__label", item.label || href));

    if (item.note) anchor.append(el("span", "link-list__note", item.note));
    if (isExternal) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.append(icon("arrow-up-right", { className: "link-list__arrow icon--sm" }));
      anchor.setAttribute("aria-label", `${item.label || href}（${copy["common.external"] || "在新标签页打开"}）`);
    } else {
      anchor.append(icon("arrow-right", { className: "link-list__arrow icon--sm" }));
    }

    row.append(anchor);
    list.append(row);
  });

  box.append(list);
  return box;
}

function buildTocTree(headings) {
  const roots = [];
  const stack = [];

  headings.forEach((heading) => {
    const node = { ...heading, children: [] };

    while (stack.length && stack[stack.length - 1].level >= node.level) {
      stack.pop();
    }

    if (stack.length) {
      stack[stack.length - 1].children.push(node);
    } else {
      roots.push(node);
    }

    stack.push(node);
  });

  return roots;
}

function createTocGroup(item, toggle, panel, label) {
  const state = {
    open: false,
    auto: false,
    manualClosed: false,
    animation: null,
  };

  const sync = (open) => {
    item.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", `${open ? "折叠" : "展开"}「${label}」的子目录`);
    panel.inert = !open;

    if (open) {
      panel.removeAttribute("aria-hidden");
    } else {
      panel.setAttribute("aria-hidden", "true");
    }
  };

  const openGroup = (auto = false) => {
    if (state.open) return;

    const velocity = state.animation?.getVelocity() || 0;
    state.animation?.cancel();
    state.open = true;
    state.auto = auto;
    sync(true);

    if (prefersReducedMotion()) {
      panel.style.height = "";
      state.animation = null;
      return;
    }

    panel.style.height = "0px";
    const end = panel.scrollHeight;
    panel.style.willChange = "height";
    state.animation = spring({
      from: 0,
      to: end,
      velocity,
      response: 0.3,
      damping: 1,
      onUpdate: (value) => {
        panel.style.height = `${Math.max(0, value)}px`;
      },
      onComplete: () => {
        panel.style.height = "";
        panel.style.willChange = "";
        state.animation = null;
      },
    });
  };

  const closeGroup = () => {
    if (!state.open) return;

    const start = panel.getBoundingClientRect().height;
    const velocity = state.animation?.getVelocity() || 0;
    state.animation?.cancel();
    state.open = false;
    state.auto = false;
    sync(false);

    if (prefersReducedMotion()) {
      panel.style.height = "0px";
      state.animation = null;
      return;
    }

    panel.style.height = `${start}px`;
    panel.style.willChange = "height";
    state.animation = spring({
      from: start,
      to: 0,
      velocity,
      response: 0.3,
      damping: 1,
      onUpdate: (value) => {
        panel.style.height = `${Math.max(0, value)}px`;
      },
      onComplete: () => {
        panel.style.height = "0px";
        panel.style.willChange = "";
        state.animation = null;
      },
    });
  };

  const controller = {
    item,
    get isOpen() {
      return state.open;
    },
    get isAuto() {
      return state.auto;
    },
    get manualClosed() {
      return state.manualClosed;
    },
    open({ auto = false } = {}) {
      openGroup(auto);
    },
    close() {
      closeGroup();
    },
    toggle() {
      if (state.open) {
        state.manualClosed = true;
        state.auto = false;
        closeGroup();
      } else {
        state.manualClosed = false;
        state.auto = false;
        openGroup(false);
      }
    },
  };

  toggle.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    controller.toggle();
  });

  sync(false);
  panel.style.height = "0px";
  panel.inert = true;

  return controller;
}

export function tableOfContents(headings, label = "本页目录") {
  if (!headings.length) return null;

  const nav = el("nav", "toc");
  nav.setAttribute("aria-label", label);

  const details = el("details", "toc__details");
  /* Long guides start collapsed on phones; desktop keeps the full outline. */
  details.open =
    typeof window === "undefined" ||
    !window.matchMedia ||
    window.matchMedia("(min-width: 640px)").matches;

  const summary = el("summary", "toc__title", label);
  const body = el("div", "toc__body");
  const list = el("ol", "toc__list");
  const groups = new Map();
  let groupCount = 0;

  const renderNodes = (nodes, target) => {
    nodes.forEach((node) => {
      const item = el("li", `toc__item toc__item--h${node.level}`);
      item.dataset.headingId = node.id;

      const row = el("div", "toc__row");
      const link = el("a", "toc__link", node.text);
      link.href = `#${node.id}`;
      link.dataset.headingId = node.id;
      row.append(link);

      if (node.children.length) {
        const groupId = `toc-group-${++groupCount}`;
        const toggle = el("button", "toc__toggle");
        toggle.type = "button";
        toggle.setAttribute("aria-controls", groupId);
        toggle.append(icon("caret-right", { size: "icon--sm" }));

        const sublist = el("ol", "toc__sublist");
        sublist.id = groupId;
        renderNodes(node.children, sublist);

        row.append(toggle);
        item.append(row, sublist);
        groups.set(item, createTocGroup(item, toggle, sublist, node.text));
      } else {
        item.append(row);
      }

      target.append(item);
    });
  };

  renderNodes(buildTocTree(headings), list);

  body.append(list);
  details.append(summary, body);
  nav.append(details);
  nav.tocGroups = groups;

  /* Outer disclosure uses the same height spring, so it can be reversed
     mid-flight. Reduced motion falls back to the native <details> toggle. */
  let animation = null;

  summary.addEventListener("click", (event) => {
    if (prefersReducedMotion()) return;
    event.preventDefault();

    const start = body.getBoundingClientRect().height;
    const velocity = animation?.getVelocity() || 0;
    animation?.cancel();
    body.style.willChange = "height";

    if (details.open) {
      body.style.height = `${start}px`;
      animation = spring({
        from: start,
        to: 0,
        velocity,
        response: 0.3,
        damping: 1,
        onUpdate: (value) => {
          body.style.height = `${Math.max(0, value)}px`;
        },
        onComplete: () => {
          details.open = false;
          body.style.height = "";
          body.style.willChange = "";
          animation = null;
        },
      });
    } else {
      details.open = true;
      body.style.height = "0px";
      const end = body.scrollHeight;
      animation = spring({
        from: 0,
        to: end,
        velocity,
        response: 0.34,
        damping: 1,
        onUpdate: (value) => {
          body.style.height = `${Math.max(0, value)}px`;
        },
        onComplete: () => {
          body.style.height = "";
          body.style.willChange = "";
          animation = null;
        },
      });
    }
  });

  return nav;
}

/* Scroll spy + accordion behaviour for the outline. Called after the article
   body is in the document, because it needs to measure the real headings. */
export function watchToc(nav, headings) {
  if (!nav || !headings || !headings.length) return;

  const links = new Map(
    [...nav.querySelectorAll(".toc__link")].map((link) => [link.dataset.headingId, link])
  );
  const groups = nav.tocGroups || new Map();
  const elements = headings
    .map((heading) => ({ id: heading.id, el: document.getElementById(heading.id) }))
    .filter((entry) => entry.el);

  if (!links.size || !elements.length) return;

  let activeId = null;
  let frame = 0;
  let revealTimers = [];

  const scroller = () => {
    const body = nav.querySelector(".toc__body");
    const toc = nav.querySelector(".toc");
    if (body && body.scrollHeight > body.clientHeight + 1) return body;
    if (toc && toc.scrollHeight > toc.clientHeight + 1) return toc;
    return null;
  };

  const reveal = (link) => {
    const details = nav.querySelector(".toc__details");
    if (!link || !details || !details.open) return;

    const box = scroller();
    if (!box || !box.clientHeight) return;

    const boxRect = box.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const padding = 12;
    let delta = 0;

    if (linkRect.top < boxRect.top + padding) {
      delta = linkRect.top - boxRect.top - padding;
    } else if (linkRect.bottom > boxRect.bottom - padding) {
      delta = linkRect.bottom - boxRect.bottom + padding;
    }

    if (!delta) return;
    box.scrollTo({
      top: box.scrollTop + delta,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };

  const scheduleReveal = (link) => {
    revealTimers.forEach((timer) => window.clearTimeout(timer));
    revealTimers = [
      window.setTimeout(() => reveal(link), 60),
      window.setTimeout(() => reveal(link), 440),
    ];
  };

  const setActive = (id) => {
    if (!id || id === activeId) return;

    const previous = activeId ? links.get(activeId) : null;
    if (previous) {
      previous.classList.remove("is-active");
      previous.removeAttribute("aria-current");
      previous.closest(".toc__item")?.classList.remove("is-current");
    }

    activeId = id;
    const link = links.get(id);
    if (!link) return;

    link.classList.add("is-active");
    link.setAttribute("aria-current", "location");
    const item = link.closest(".toc__item");
    item?.classList.add("is-current");

    nav.querySelectorAll(".toc__item.is-ancestor").forEach((ancestor) => {
      ancestor.classList.remove("is-ancestor");
    });

    const needed = new Set();
    let parent = item?.parentElement?.closest(".toc__item");

    while (parent) {
      parent.classList.add("is-ancestor");
      const group = groups.get(parent);

      if (group) {
        needed.add(group);
        if (!group.isOpen && !group.manualClosed) group.open({ auto: true });
      }

      parent = parent.parentElement?.closest(".toc__item");
    }

    const own = groups.get(item);
    if (own) {
      needed.add(own);
      if (!own.isOpen && !own.manualClosed) own.open({ auto: true });
    }

    groups.forEach((group) => {
      if (group.isAuto && !needed.has(group) && group.isOpen) {
        group.close();
      }
    });

    scheduleReveal(link);
  };

  const update = () => {
    frame = 0;

    const header = document.querySelector(".site-header");
    const offset = (header?.getBoundingClientRect().height || 72) + 28;
    let current = elements[0];

    for (const entry of elements) {
      if (entry.el.getBoundingClientRect().top <= offset) {
        current = entry;
      } else {
        break;
      }
    }

    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

    if (atBottom) current = elements[elements.length - 1];
    if (current) setActive(current.id);
  };

  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  const summary = nav.querySelector(".toc__title");
  if (summary) {
    summary.addEventListener("click", () => {
      window.setTimeout(() => {
        const details = nav.querySelector(".toc__details");
        const link = activeId ? links.get(activeId) : null;
        if (details?.open && link) reveal(link);
      }, 440);
    });
  }

  update();
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function renderBlocks(blocks, options = {}) {
  const fragment = document.createDocumentFragment();
  const { ids } = prepareHeadings(blocks || []);
  const copy = options.copy || {};
  const externalLabel = copy["common.external"] || "在新标签页打开";

  (blocks || []).forEach((block) => {
    if (!block || typeof block !== "object") return;

    let node;

    switch (block.type) {
      case "h2":
      case "h3":
      case "h4":
        node = heading(block, { id: ids.get(block) });
        break;

      case "list":
        node = list(block);
        break;

      case "quote":
        node = quote(block);
        break;

      case "code":
        node = codeBlock(block, { copy });
        break;

      case "table":
        node = dataTable(block, { copy });
        break;

      case "callout":
        node = callout(block);
        break;

      case "steps":
        node = steps(block);
        break;

      case "linkList":
        node = linkList(block, { copy });
        break;

      case "toc":
        node = tableOfContents(options.headings || [], block.title || copy["common.toc"] || "本页目录");
        break;

      default:
        node = paragraph(block);
    }

    fragment.append(externalize(node, externalLabel));
  });

  return fragment;
}

export function collectHeadings(blocks, { levels = null } = {}) {
  const headings = prepareHeadings(blocks || []).headings;
  return levels ? headings.filter((item) => levels.includes(item.level)) : headings;
}

/* Read headings from static article HTML instead of a JSON block array. */
export function collectDomHeadings(root, { levels = null } = {}) {
  if (!root) return [];

  return [...root.querySelectorAll("h2.rich-heading, h3.rich-heading, h4.rich-heading")]
    .map((node, index) => {
      if (!node.id) node.id = `section-${index + 1}`;

      const level = Number(node.tagName[1]);
      if (levels && !levels.includes(level)) return null;

      const clone = node.cloneNode(true);
      clone.querySelector(".rich-heading__anchor")?.remove();

      return { id: node.id, text: clone.textContent.trim(), level };
    })
    .filter(Boolean);
}
