const palette = ["#294569", "#426fab", "#7eafe4", "#ffb270", "#ff6429"];
const dateLabel = (ms) =>
  new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

export function render(
  { repos, commits, merged, total, start, end, counts },
  mobile,
) {
  const width = mobile ? 520 : 860;
  const first = Date.parse(start);
  const offset = new Date(first).getUTCDay();
  const weeks = Math.ceil((offset + counts.length) / 7);
  const columns = mobile ? Math.ceil(weeks / 2) : weeks;
  const unit = (width - 52) / columns;
  const band = 7 * unit + 46;
  const top = mobile ? 288 : 268;
  const height = Math.ceil(top + band * (mobile ? 2 : 1) + 34);
  const max = Math.max(...counts, 1);
  const cells = counts
    .map((n, i) => {
      const week = Math.floor((i + offset) / 7);
      const col = week % columns;
      const x = 26 + col * unit;
      const y = top + Math.floor(week / columns) * band;
      const date = new Date(first + i * 86400000);
      const level =
        n === 0
          ? 0
          : Math.min(4, Math.ceil((4 * Math.log1p(n)) / Math.log1p(max)));
      const month =
        date.getUTCDate() <= 7 && !date.getUTCDay() && col < columns - 2
          ? '<text class="month" x="' +
            x.toFixed(1) +
            '" y="' +
            (y - 10).toFixed(1) +
            '">' +
            date.toLocaleDateString("en", { month: "short", timeZone: "UTC" }) +
            "</text>"
          : "";
      return (
        month +
        "<rect " +
        (n
          ? 'class="lit" style="animation-delay:' +
            (week * 0.042).toFixed(2) +
            's" '
          : "") +
        'x="' +
        x.toFixed(1) +
        '" y="' +
        (y + date.getUTCDay() * unit).toFixed(1) +
        '" fill="' +
        palette[level] +
        '"><title>' +
        dateLabel(date) +
        " · " +
        n +
        "</title></rect>"
      );
    })
    .join("\n");
  const metrics = [
    [repos, "Public repos"],
    [commits, "Own commits"],
    [merged, "Merged PRs"],
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<title>GitHub contributions · ${start} to ${end}</title>
<style>
text{font:21px Arial,sans-serif;fill:#d4e6ff}
.month{font-size:${mobile ? 19 : 16}px}
.big{font:bold 46px Arial,sans-serif;fill:#fff3d7}
.grid rect{width:${(unit - 2.6).toFixed(1)}px;height:${(unit - 2.6).toFixed(1)}px;rx:3px}
@media(prefers-reduced-motion:no-preference){
 .branch{animation:merge 2.5s ease both}
 .lit{animation:light .65s ease-out backwards;transform-box:fill-box;transform-origin:center}
}
@keyframes merge{from{stroke-dashoffset:1}}
@keyframes light{from{transform:scale(.65);fill:#294569}70%{transform:scale(1.08)}}
</style>
<rect width="100%" height="100%" rx="21" fill="#10294e"/>
<svg width="100%" height="70" viewBox="0 0 720 70" preserveAspectRatio="none">
 <path d="M0 56L105 15 160 35 255 5 335 53 395 30 468 59 597 8 720 46V70H0Z" fill="#1b406f"/>
 <path stroke="#9cc7fd" stroke-width="3" d="M0 54H720"/>
 <path class="branch" pathLength="1" stroke-dasharray="1" stroke="#ff8048" stroke-width="4" fill="none" d="M120 54C205 54 187 20 250 20H462C530 20 513 54 600 54"/>
</svg>
${metrics
  .map(
    (
      [n, label],
      i,
    ) => `<g text-anchor="middle" transform="translate(${(width * (i + 0.5)) / 3} 0)">
<circle cy="${i === 1 ? 20 : 54}" r="7" fill="#ff743d" stroke="#fff1d5" stroke-width="3"/>
<text class="big" y="119">${n}</text><text y="147">${label}</text></g>`,
  )
  .join("\n")}
<text x="26" y="197" style="font-weight:bold;fill:#fff3d7">${total.toLocaleString("en-US")} contributions</text>
<text x="${mobile ? 26 : width - 26}" y="${mobile ? 226 : 197}" text-anchor="${mobile ? "start" : "end"}">${dateLabel(first)} – ${dateLabel(end)}</text>
<g class="grid">
${cells}
</g>
<g transform="translate(${width - 224} ${height - 21})"><text>Less</text>
${palette.map((color, i) => '<rect x="' + (54 + i * 21) + '" y="-15" width="16" height="16" rx="3" fill="' + color + '"/>').join("")}
<text x="166">More</text></g>
</svg>`;
}
