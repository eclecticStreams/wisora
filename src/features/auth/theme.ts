export type ThemePref = "system" | "light" | "dark";
export function applyTheme(pref: ThemePref) {
  const root = document.documentElement;
  try {
    if (pref === "system") { root.removeAttribute("data-theme"); localStorage.removeItem("wisora-theme"); }
    else { root.setAttribute("data-theme", pref); localStorage.setItem("wisora-theme", pref); }
  } catch { /* storage may be unavailable; theme still applies for this session */ }
}
