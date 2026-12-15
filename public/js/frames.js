function renderLevelAvatarFrame(level = 1, avatarUrl = "", size = 52) {
  const lvl = Math.max(1, Number(level) || 1);
  let tier = 1;
  let title = "ROOKIE";

  if (lvl >= 75) { tier = 6; title = "OVERLORD"; }
  else if (lvl >= 50) { tier = 5; title = "INFERNO"; }
  else if (lvl >= 35) { tier = 4; title = "ROYAL"; }
  else if (lvl >= 20) { tier = 3; title = "VOLT"; }
  else if (lvl >= 10) { tier = 2; title = "STRIKER"; }

  const fallbackSvg =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1e293b"/><circle cx="50" cy="38" r="18" fill="#94a3b8"/><path d="M18 88c4-18 18-26 32-26s28 8 32 26" fill="#94a3b8"/></svg>`
    );

  const safeSrc = avatarUrl && avatarUrl.trim() ? avatarUrl : fallbackSvg;

  return `
    <div class="uno-frame-wrap frame-tier-${tier}" style="--frame-size:${Number(size) || 52}px;">
      <span class="uno-frame-ring"></span>
      <img class="uno-frame-avatar" src="${safeSrc}" alt="Lv.${lvl}" onerror="this.src='${fallbackSvg}'" />
      <span class="uno-frame-badge">LV.${lvl} · ${title}</span>
    </div>
  `;
}
