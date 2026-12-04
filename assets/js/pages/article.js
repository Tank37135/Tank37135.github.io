import { el } from "../core/dom.js";
import { siteUrl } from "../core/paths.js";
import { flattenCopy } from "../core/copy.js";
import {
  tableOfContents,
  watchToc,
  collectDomHeadings,
  appendCopyButton,
  initTableFilter,
  highlightCode,
  externalize,
} from "../components/rich-content.js";

function postUrl(slug) {
  return siteUrl(`category/blog/${encodeURIComponent(slug)}/`);
}

function navLink(post, label) {
  const link = el("a", "article__nav-link");
  link.href = postUrl(post.slug);
  link.append(
    el("span", "article__nav-label", label),
    el("span", "article__nav-title", post.title)
  );
  return link;
}

function renderPostNav(article, posts, slug, copy) {
  if (!posts || !Array.isArray(posts.items)) return;

  const sorted = [...posts.items].sort(
    (a, b) => new Date(b.publishedAt) - new Date(a.publishedAt)
  );
  const index = sorted.findIndex((item) => item.slug === slug);
  if (index < 0) return;

  const newer = sorted[index - 1];
  const older = sorted[index + 1];
  if (!newer && !older) return;

  const footer = article.querySelector(".article__footer");
  if (!footer) return;

  const nav = el("div", "article__nav");
  if (newer) nav.append(navLink(newer, copy["blog.prev"]));
  if (older) nav.append(navLink(older, copy["blog.next"]));
  footer.append(nav);
}

/* The article body is already in the HTML. This module only adds the
   behaviours that need the DOM: outline, copy buttons, table filters,
   syntax colours, and previous/next links. */
export function renderArticle({ content, posts }) {
  const root = document.getElementById("article-root");
  const article = root?.querySelector(".article");
  const body = article?.querySelector(".article__body");
  if (!root || !article || !body) return;

  const copy = content.copy || {};
  const flatCopy = flattenCopy(copy);
  const slug =
    document.body.dataset.slug ||
    new URLSearchParams(window.location.search).get("post");

  body.querySelectorAll(".code-block").forEach((block) => {
    const bar = block.querySelector(".code-block__bar");
    const code = block.querySelector("pre code");
    if (!bar || !code) return;
    if (block.hasAttribute("data-no-copy") || bar.querySelector(".code-block__copy")) return;

    const text = code.textContent;
    appendCopyButton(bar, () => text, flatCopy);
  });

  body.querySelectorAll("pre code").forEach((code) => highlightCode(code));

  body.querySelectorAll(".data-table[data-filter]").forEach((wrap) => {
    initTableFilter(wrap, {
      label: wrap.dataset.filterLabel,
      placeholder: wrap.dataset.filterPlaceholder,
      copy: flatCopy,
    });
  });

  externalize(body, flatCopy["common.external"] || "在新标签页打开");

  const headings = collectDomHeadings(body, { levels: [2, 3, 4] });
  if (headings.length) {
    const toc = tableOfContents(headings, copy["common.toc"] || "本页目录");
    article.classList.add("article--with-toc");
    article.insertBefore(toc, body);
    watchToc(toc, headings);
  }

  renderPostNav(article, posts, slug, copy);
  root.removeAttribute("aria-busy");
}
