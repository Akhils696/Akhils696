// Run from the repository root with Node 24. GH_TOKEN is optional for local previews.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { render } from "./calendar.mjs";

const owner = "Akhils696";
const token = process.env.GH_TOKEN;
const today = new Date().toISOString().slice(0, 10);
async function request(url, init = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(25000), ...init });
  if (!res.ok) throw Error(url + " returned " + res.status);
  return res;
}
async function api(path, body) {
  const headers = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await request("https://api.github.com/" + path, {
    headers,
    ...(body && { method: "POST", body: JSON.stringify(body) }),
  });
  return response.json();
}
async function search(kind, query) {
  const result = await api(
    "search/" + kind + "?per_page=1&q=" + encodeURIComponent(query),
  );
  assert.equal(result.incomplete_results, false);
  assert(Number.isSafeInteger(result.total_count));
  return result.total_count;
}

async function calendar() {
  if (token) {
    try {
      const response = await api("graphql", {
        query:
          '{user(login:"Akhils696"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}',
      });
      if (response.errors) throw Error("Contribution query unavailable");
      const { totalContributions, weeks } =
        response.data.user.contributionsCollection.contributionCalendar;
      return {
        total: totalContributions,
        days: weeks.flatMap((w) =>
          w.contributionDays.map((d) => [d.date, d.contributionCount]),
        ),
      };
    } catch {
      console.warn("Using the public GitHub contribution calendar");
    }
  }
  // Join cells and accessible descriptions by ID. GitHub renders rows by weekday.
  const html = await (
    await request("https://github.com/users/" + owner + "/contributions", {
      headers: { "Accept-Language": "en" },
    })
  ).text();
  const total = Number(
    html
      .match(/id="js-contribution-activity-description"[^>]*>\s*([\d,]+)/)?.[1]
      .replaceAll(",", ""),
  );
  const tips = new Map(
    [
      ...html.matchAll(
        /<tool-tip [^>]*for="([^"]+)"[^>]*>(No|[\d,]+) contributions? on/g,
      ),
    ].map(([, id, n]) => [id, n === "No" ? 0 : Number(n.replaceAll(",", ""))]),
  );
  const days = [
    ...html.matchAll(/<td [^>]*data-date="([\d-]+)"[^>]*id="([^"]+)"/g),
  ]
    .map(([, date, id]) => [date, tips.get(id)])
    .sort(([a], [b]) => a.localeCompare(b));
  return { total, days };
}

const { total, days } = await calendar();
assert(days.length >= 365 && days.length <= 372);
for (const [i, [date, count]] of days.entries()) {
  assert(Number.isSafeInteger(count) && count >= 0);
  assert.equal(Date.parse(date), Date.parse(days[0][0]) + i * 86400000);
}
assert.equal(
  days.reduce((sum, d) => sum + d[1], 0),
  total,
);
const end = days.at(-1)[0];
assert(Math.abs(Date.parse(today) - Date.parse(end)) <= 86400000);
const repos = [];
for (let page = 1; ; page++) {
  const list = await api(
    "users/" + owner + "/repos?type=owner&per_page=100&page=" + page,
  );
  repos.push(...list.filter((r) => !r.private));
  if (list.length < 100) break;
}
assert(repos.length > 0);
const commits = await search(
  "commits",
  "author:" + owner + " user:" + owner + " is:public",
);
const merged = await search(
  "issues",
  "author:" + owner + " is:pr is:merged is:public",
);
assert(commits > 0 && merged > 0);
const data = {
  updated: today,
  repos: repos.length,
  commits,
  merged,
  total,
  start: days[0][0],
  end,
  counts: days.map((d) => d[1]),
};
const forks = repos.filter((r) => r.fork).length;
const languages = Object.entries(
  Object.groupBy(
    repos.filter((r) => r.language),
    (r) => r.language,
  ),
)
  .sort((a, b) => b[1].length - a[1].length)
  .slice(0, 2)
  .map(([lang, rs]) => lang + " (" + rs.length + ")")
  .join(" and ");
const old = await readFile("README.md", "utf8");
const start = "<!-- activity:start -->",
  finish = "<!-- activity:end -->";
assert(old.includes(start) && old.indexOf(finish) > old.indexOf(start));
const stats = `<a href="https://github.com/${owner}?tab=repositories"><picture>
  <source media="(max-width: 600px)" srcset="./assets/activity-mobile.svg">
  <img src="./assets/activity.svg" width="100%" alt="${total} contributions from ${data.start} to ${end}. ${repos.length} public repositories, ${commits} indexed commits and ${merged} merged pull requests.">
</picture></a>

Updated **${today} UTC** · [${repos.length} public repositories](https://github.com/${owner}?tab=repositories) including ${forks} fork${forks === 1 ? "" : "s"}. The most common primary languages are ${languages}.

GitHub has indexed [${commits} commits I authored in my public repositories](https://github.com/search?q=author%3AAkhils696+user%3AAkhils696+is%3Apublic&type=commits). I’ve also had [${merged} public pull requests merged](https://github.com/search?q=is%3Apr+is%3Amerged+author%3AAkhils696+is%3Apublic&type=pullrequests). The calendar covers the past year of GitHub contributions across repositories.`;
const next =
  old.slice(0, old.indexOf(start) + start.length) +
  "\n" +
  stats +
  "\n" +
  old.slice(old.indexOf(finish));
const outputs = {
  "README.md": next,
  "assets/activity.json": JSON.stringify(data),
  "assets/activity.svg": render(data, false),
  "assets/activity-mobile.svg": render(data, true),
};
for (const [name, value] of Object.entries(outputs))
  await writeFile(name, value.trimEnd() + "\n");
console.log({ ...data, counts: data.counts.length });
