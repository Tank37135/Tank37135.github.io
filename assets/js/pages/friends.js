import { el, icon, chip } from "../core/dom.js";
import { siteUrl } from "../core/paths.js";
import { copyText } from "../core/clipboard.js";
import { showToast } from "../core/toast.js";
import { spring, prefersReducedMotion } from "../core/motion.js";
import { emptyState } from "../components/cards.js";

const cardMotion = new WeakMap();

function lift(card, target) {
  if (prefersReducedMotion()) return;

  const state = cardMotion.get(card) || {
    value: 0,
    animation: null,
    pending: 0,
  };

  if (state.pending) {
    window.clearTimeout(state.pending);
    state.pending = 0;
  }

  card.style.opacity = "";
  const velocity = state.animation?.getVelocity?.() || 0;
  state.animation?.cancel();
  card.style.willChange = "translate";

  state.animation = spring({
    from: state.value,
    to: target,
    velocity,
    response: 0.3,
    damping: 1,
    onUpdate: (value) => {
      state.value = value;
      card.style.translate = `0 ${value}px`;
    },
    onComplete: () => {
      state.animation = null;
      state.value = target;
      card.style.willChange = "";
      if (Math.abs(target) < 0.01) card.style.translate = "";
    },
  });

  if (!cardMotion.has(card)) cardMotion.set(card, state);
}

function reveal(card, index) {
  if (prefersReducedMotion()) return;

  const state = cardMotion.get(card) || {
    value: 12,
    animation: null,
    pending: 0,
  };

  state.value = 12;
  card.style.opacity = "0";
  card.style.translate = "0 12px";

  state.pending = window.setTimeout(() => {
    state.pending = 0;
    card.style.willChange = "translate, opacity";

    state.animation = spring({
      from: 12,
      to: 0,
      response: 0.42,
      damping: 1,
      onUpdate: (value) => {
        state.value = value;
        card.style.translate = `0 ${value}px`;
        card.style.opacity = String(1 - Math.min(1, Math.max(0, value / 12)));
      },
      onComplete: () => {
        state.animation = null;
        state.value = 0;
        card.style.translate = "";
        card.style.opacity = "";
        card.style.willChange = "";
      },
    });
  }, index * 45);

  cardMotion.set(card, state);
}

function wireMotion(cards) {
  if (prefersReducedMotion()) return;

  cards.forEach((card, index) => {
    reveal(card, index);

    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") lift(card, -3);
    });
    card.addEventListener("pointerleave", () => lift(card, 0));
    card.addEventListener("focus", () => {
      if (card.matches(":focus-visible")) lift(card, -3);
    });
    card.addEventListener("blur", () => lift(card, 0));
  });
}

function friendCard(item, index, copy) {
  const external = /^https?:/i.test(item.url || "");
  const node = el("a", "friend-card");
  node.href = external ? item.url : siteUrl(item.url || "#");

  if (external) {
    node.target = "_blank";
    node.rel = "noopener noreferrer";
    node.setAttribute(
      "aria-label",
      `${item.name}（${copy["common.external"] || "在新标签页打开"}）`
    );
  }

  const head = el("div", "friend-card__head");
  const mark = el("span", "friend-card__mark", item.mark || (item.name || "").slice(0, 2));
  mark.dataset.tone = String(item.tone || (index % 4) + 1);
  mark.setAttribute("aria-hidden", "true");

  const names = el("div", "friend-card__names");
  const host =
    item.host ||
    (external
      ? new URL(node.href).hostname.replace(/^www\./, "")
      : copy["friends.internalLabel"] || "本站");

  names.append(
    el("span", "friend-card__name", item.name || ""),
    el("span", "friend-card__host", host)
  );
  head.append(mark, names);

  const description = el("p", "friend-card__desc", item.description || "");

  const foot = el("div", "friend-card__foot");
  const tags = el("div", "friend-card__tags");
  (item.tags || []).forEach((tag) => tags.append(chip(tag)));
  foot.append(
    tags,
    icon(external ? "arrow-up-right" : "arrow-right", {
      className: "friend-card__arrow",
    })
  );

  node.append(head, description, foot);
  return node;
}

export function renderFriends({ content }) {
  const grid = document.getElementById("friends-grid");
  if (!grid) return;

  const copy = content.copy;
  const friends = content.friends || {};
  const items = [...(friends.items || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  if (items.length) {
    grid.replaceChildren(
      ...items.map((item, index) => friendCard(item, index, copy))
    );
    wireMotion([...grid.querySelectorAll(".friend-card")]);
  } else {
    grid.replaceChildren(emptyState(copy["common.empty"], copy["friends.empty"]));
  }

  grid.removeAttribute("aria-busy");

  const requirements = document.getElementById("friends-requirements");
  if (requirements) {
    requirements.replaceChildren(
      ...(friends.requirements || []).map((text) => el("li", "", text))
    );
  }

  const applyLink = document.getElementById("friends-apply-link");
  if (applyLink) {
    const email = friends.contactEmail || "Tank37135@outlook.com";
    const subject = copy["friends.apply.subject"] || "友链申请";
    applyLink.href = `mailto:${email}?subject=${encodeURIComponent(subject)}`;
  }

  const siteHost = document.getElementById("friends-site");
  if (!siteHost) return;

  const site = friends.site || {};
  const logo = el("img", "friends-site__logo");
  logo.src = siteUrl(site.logo || content.site.logo);
  logo.alt = "";
  logo.width = 64;
  logo.height = 64;
  logo.decoding = "async";

  const body = el("div", "friends-site__body");
  const name = el("h2", "friends-site__name", site.name || content.site.title);
  name.id = "friends-site-title";

  const url = site.url || content.site.url;
  const urlRow = el("div", "friends-site__url");
  const code = el("code", "", url);

  const copyButton = el("button", "btn btn--small btn--secondary friends-site__copy");
  copyButton.type = "button";
  copyButton.append(
    icon("copy", { size: "icon--sm" }),
    el("span", "", copy["friends.copyUrl"] || "复制网址")
  );
  copyButton.addEventListener("click", async () => {
    try {
      await copyText(url);
      showToast(copy["common.copied"] || "已复制到剪贴板");
    } catch (error) {
      showToast(copy["common.copyFailed"] || "复制失败，请手动选择");
    }
  });

  urlRow.append(code, copyButton);
  body.append(
    el("p", "label", copy["friends.site.title"] || "本站信息"),
    name,
    el("p", "friends-site__desc", site.description || content.site.description),
    el("p", "friends-site__note", copy["friends.site.body"] || ""),
    urlRow
  );

  siteHost.append(logo, body);
}
