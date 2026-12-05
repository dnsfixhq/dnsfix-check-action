// DNSFix DNS check action: no dependencies, Node 20 built-ins only. The API key is read from the input and sent only
// to the DNSFix API in the Authorization header; it is never printed (it is masked first).
import { readFileSync, appendFileSync } from "node:fs";
const input = (n) => (process.env[`INPUT_${n.replace(/ /g, "_").toUpperCase()}`] ?? "").trim();
const out = (k, v) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const fail = (m) => { console.log(`::error::${m}`); process.exitCode = 1; };
async function main() {
  const key = input("api-key"), domain = input("domain"), file = input("file");
  if (!key || !domain || !file) return fail("api-key, domain and file are required.");
  console.log(`::add-mask::${key}`);
  const api = (input("api-url") || "https://app.dnsfix.com").replace(/\/+$/, "");
  if (!/^https:\/\//.test(api) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(api)) return fail("api-url must be https.");
  let config;
  try { config = readFileSync(file, "utf8"); } catch { return fail(`Can't read ${file}.`); }
  const res = await fetch(`${api}/api/v1/ci/check`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "user-agent": "dnsfix-action/1" },
    body: JSON.stringify({ domain, config, format: input("format") || undefined, save: input("save") === "true" }) });
  if (!res.ok) return fail(`DNSFix answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const r = await res.json();
  const n = (r.checks ?? []).filter((c) => c.result === "fail").length;
  out("failed", n);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${r.markdown}\n`);
  console.log(r.markdown);
  if (input("comment") !== "false") await comment(r.markdown).catch((e) => console.log(`::warning::Couldn't post the comment: ${e.message}`));
  if (r.failed && input("fail-on-error") !== "false") fail(`${n || "A"} DNS check${n === 1 ? "" : "s"} failed for ${domain}.`);
}
/** One comment per pull request, updated on each run (found by its hidden marker). Needs GITHUB_TOKEN with pull-requests: write. */
async function comment(md) {
  const token = process.env.GITHUB_TOKEN, repo = process.env.GITHUB_REPOSITORY, evPath = process.env.GITHUB_EVENT_PATH;
  if (!token || !repo || !evPath) return;
  const pr = JSON.parse(readFileSync(evPath, "utf8")).pull_request?.number;
  if (!pr) return;
  const gh = (p, o = {}) => fetch(`https://api.github.com/repos/${repo}${p}`, { ...o, headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "dnsfix-action/1" } });
  const mark = "<!-- dnsfix-dns-check -->", body = JSON.stringify({ body: `${mark}\n${md}` });
  const list = await (await gh(`/issues/${pr}/comments?per_page=100`)).json();
  const mine = Array.isArray(list) ? list.find((c) => c.body?.startsWith(mark)) : null;
  await (mine ? gh(`/issues/comments/${mine.id}`, { method: "PATCH", body }) : gh(`/issues/${pr}/comments`, { method: "POST", body }));
}
main().catch((e) => fail(e.message));
