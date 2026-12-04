const FILES = {
  content: "content.json",
  works: "works.json",
  tools: "tools.json",
  posts: "posts.json",
  history: "history.json",
};

/* Minimal shapes so one failed file cannot stop the rest of the page. */
const FALLBACKS = {
  content: () => ({
    site: {
      title: "Tank37135",
      tagline: "",
      description: "",
      logo: "assets/img/LOGO/logo-128x128.png",
    },
    navigation: [],
    footer: {
      blurb: "",
      columns: [],
      note: "",
      server: "",
      copyright: "",
    },
    copy: {
      "common.mainNav": "主导航",
      "home.hero.cta": "查看作品",
      "common.openMenu": "打开菜单",
      "common.closeMenu": "关闭菜单",
      "common.menuTitle": "菜单",
      "common.mobileNav": "移动端导航",
      "common.themeLight": "切换到浅色主题",
      "common.themeDark": "切换到深色主题",
      "common.copyServer": "复制服务器地址",
      "common.copied": "已复制",
      "common.copyFailed": "复制失败",
      "common.empty": "这里还是空的",
      "common.backToTop": "回到顶部",
      "common.footerNav": "页脚导航",
      "blog.empty": "还没有文章。",
      "blog.prev": "上一篇",
      "blog.next": "下一篇",
      "archive.empty": "还没有记录。",
      "archive.countUnit": "条",
    },
    skills: [],
    friends: { items: [] },
  }),
  works: () => ({ items: [] }),
  tools: () => ({ items: [] }),
  posts: () => ({ items: [] }),
  history: () => ({ items: [] }),
};

const cache = new Map();

async function fetchJson(name) {
  if (cache.has(name)) {
    return cache.get(name);
  }

  const file = FILES[name];
  const url = new URL(`../../data/${file}`, import.meta.url);
  const response = await fetch(url, { cache: "no-cache" });

  if (!response.ok) {
    throw new Error(`assets/data/${file} 加载失败（HTTP ${response.status}）`);
  }

  const json = await response.json();
  cache.set(name, json);
  return json;
}

/* Each file loads independently: a missing or malformed JSON only removes
   that file's content instead of blanking the whole site. */
export async function loadSiteData() {
  const names = Object.keys(FILES);
  const results = await Promise.allSettled(names.map((name) => fetchJson(name)));
  const data = {};

  results.forEach((result, index) => {
    const name = names[index];

    if (result.status === "fulfilled") {
      data[name] = result.value;
      return;
    }

    console.warn(`[Tank37135] ${FILES[name]} 加载失败，已跳过。`, result.reason);
    data[name] = FALLBACKS[name]();
  });

  return data;
}
