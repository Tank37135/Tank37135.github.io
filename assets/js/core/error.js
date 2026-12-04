import { el } from "./dom.js";

/* Last-resort fallback. Technical fetch/HTTP details stay in the console. */
export function renderBootError() {
  const main = document.getElementById("main");
  if (!main) return;

  const box = el("div", "boot-error");
  box.setAttribute("role", "alert");

  box.append(
    el("p", "boot-error__detail", "404"),
    el("h1", "boot-error__title", "请联系网站管理员")
  );

  const actions = el("div", "boot-error__actions");
  const retry = el("button", "btn btn--primary", "重新加载");
  retry.type = "button";
  retry.addEventListener("click", () => window.location.reload());
  actions.append(retry);
  box.append(actions);

  main.replaceChildren(box);
}
