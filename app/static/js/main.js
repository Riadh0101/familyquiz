// Start of the app, and the way from page to page.
import { applyLang } from "./i18n.js";
import { current } from "./api.js";
import { homePage, whoPage, newPage, rankingPage } from "./home.js";
import { livePage } from "./live.js";
import { soloPage, dailyPage } from "./solo.js";
import { adminPage } from "./admin.js";

const PAGES = { who: whoPage, new: newPage, ranking: rankingPage, solo: soloPage, daily: dailyPage };

/** go("/j/1234") changes the address; go("ranking") opens an inner page. The back button always works. */
export function go(where, options) {
  const path = where.startsWith("/") ? where : location.pathname.startsWith("/j/") || location.pathname.startsWith("/tv/") || location.pathname === "/admin" ? "/" : location.pathname;
  history.pushState({ page: where.startsWith("/") ? null : where }, "", path);
  open(where.startsWith("/") ? null : where, options);
}
function open(page, options) {
  if (page && PAGES[page]) return void PAGES[page](options);
  const [, kind, code] = location.pathname.split("/");
  if (kind === "j" && /^\d{4}$/.test(code)) return current() ? livePage(code, false) : whoPage({ then: `/j/${code}` });
  if (kind === "tv" && /^\d{4}$/.test(code)) return livePage(code, true);
  if (kind === "admin") return adminPage();
  if (location.pathname !== "/") history.replaceState(null, "", "/");
  homePage();
}
addEventListener("popstate", (e) => open(e.state?.page));
applyLang();
open(history.state?.page);
