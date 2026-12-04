/* Single script entry point.
   Loads data, renders shared chrome and copy, then mounts the page module. */

import { initTheme } from "./core/theme.js";
import { loadSiteData } from "./core/data.js";
import { renderChrome } from "./core/chrome.js";
import { applyCopy } from "./core/copy.js";
import { initNav } from "./core/nav.js";
import { initTagline } from "./core/tagline.js";
import { renderBootError } from "./core/error.js";
import { renderSkeletons } from "./core/skeleton.js";
import { getPageModule } from "./pages/index.js";

document.documentElement.classList.add("js");
initTheme();
renderSkeletons();

async function boot() {
  const page = document.body.dataset.page || "home";
  let data;

  try {
    data = await loadSiteData();
  } catch (error) {
    console.error("[Tank37135]", error);

    if (!document.body.hasAttribute("data-static")) {
      renderBootError();
    }
    return;
  }

  /* Chrome, copy and the page module are isolated so one failure does not
     take the rest of the page down with it. */
  try {
    renderChrome(data);
  } catch (error) {
    console.error("[Tank37135] chrome", error);
  }

  try {
    applyCopy(data);
  } catch (error) {
    console.error("[Tank37135] copy", error);
  }

  try {
    const renderPage = getPageModule(page);
    if (renderPage) {
      await renderPage(data);
    }
  } catch (error) {
    console.error("[Tank37135] page", error);
  }

  try {
    initNav();
  } catch (error) {
    console.error("[Tank37135] nav", error);
  }

  try {
    initTagline();
  } catch (error) {
    console.error("[Tank37135] tagline", error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
