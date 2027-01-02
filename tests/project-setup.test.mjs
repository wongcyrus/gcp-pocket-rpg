import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { buildProjectSetup, projectFromReturnHash } from "../web-game/project-setup.js";

const graderSa = "grader@classroom-host.iam.gserviceaccount.com";
const ownerLabel = "t" + "a".repeat(32);
const game = "https://game.example/campus/";
const policy = { blocked_project_ids: ["managed-sandbox", "internal-ops"] };
const base = { graderSa, ownerLabel, policy };
const { script } = buildProjectSetup(base, game + "index.html?old=1#unrelated");
const bash = process.platform === "win32" ? path.join(process.env.ProgramFiles, "Git", "bin", "bash.exe") : "bash";
const stubs = `
gcloud() {
  case "$1 $2" in
    "config get-value") [[ "$3" == project ]] && echo "$CONFIG_PROJECT" ;;
    "projects describe")
      [[ "$3" == "$CONFIG_PROJECT" && "$4" == "--format=value(projectId,labels.cloud-guardians-trainer)" ]] || return 2
      [[ "$DENY_DESCRIBE" != yes ]] && printf '%s\\t%s\\n' "$CANONICAL" "$OWNER" ;;
    "alpha projects"|"projects add-iam-policy-binding")
      echo "WRITE $*"
      [[ -z "$FAIL_ROLE" || "$*" != *"--role=$FAIL_ROLE"* ]] ;;
    *) return 2 ;;
  esac
}
`;

function run(code, { env } = {}) {
  const r = spawnSync(bash, ["--noprofile", "--norc", "-c", stubs + code], {
    input: "", encoding: "utf8", timeout: 10000,
    env: { ...process.env, BASH_ENV: "", CONFIG_PROJECT: "123456789012", CANONICAL: "student-lab-23", OWNER: "", ...env },
  });
  if (r.error) throw r.error;
  return r;
}

test("setup grants direct access without stdin and ends with the canonical project's return link", () => {
  const r = run(script);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Selected Project ID: student-lab-23[\s\S]*WRITE /);
  assert.deepEqual(r.stdout.split(/\r?\n/).filter((s) => s.startsWith("WRITE ")), [
    `WRITE alpha projects update student-lab-23 --update-labels=cloud-guardians-trainer=${ownerLabel}`,
    ...["roles/editor", "roles/resourcemanager.projectIamAdmin"].map((role) =>
      `WRITE projects add-iam-policy-binding student-lab-23 --member=serviceAccount:${graderSa} --role=${role} --condition=None`),
  ]);
  const links = r.stdout.match(/https:\/\/\S+/g);
  assert.deepEqual(links, [game + "#connect-project=student-lab-23"]);
  assert.equal(projectFromReturnHash(new URL(links[0]).hash), "student-lab-23");
  assert.equal(r.stdout.trimEnd().split(/\r?\n/).pop(), links[0]);
});

test("an unset, inaccessible, protected or differently labelled project gets no changes", () => {
  for (const [options, reason] of [
    [{ env: { CONFIG_PROJECT: "(unset)" } }, /Select your disposable/],
    [{ env: { DENY_DESCRIBE: "yes" } }, /Cannot read/],
    [{ env: { CANONICAL: "My Lab Name" } }, /valid Project ID/],
    [{ env: { CANONICAL: "classroom-host" } }, /blocked for lab setup/],
    ...policy.blocked_project_ids.map((CANONICAL) => [{ env: { CANONICAL } }, /blocked for lab setup/]),
    [{ env: { OWNER: "t" + "b".repeat(32) } }, /another trainer/],
  ]) {
    const r = run(script, options);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, reason);
    assert.doesNotMatch(r.stdout, /WRITE |Setup complete|#connect-project=/);
  }
});

test("a partial IAM failure never prints a return link or attempts the next grant", () => {
  const r = run(script, { env: { FAIL_ROLE: "roles/editor" } });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Setup did not finish/);
  assert.doesNotMatch(r.stdout, /WRITE .*roles\/(resourcemanager|iam\.)|Setup complete|#connect-project=/);
});

test("hosted scripts require the trainer label and validated emails; local mode needs no label", () => {
  for (const options of [{ graderSa, policy }, { ownerLabel, policy }, { ...base, graderSa: "not an email" },
    { ...base, policy: undefined }, { ...base, policy: { blocked_project_ids: null } }]) {
    assert.ok(buildProjectSetup(options, game).error);
  }
  assert.ok(buildProjectSetup(base, "file:///game/index.html").error, "do not grant access without a usable return link");
  const local = run(buildProjectSetup({ graderSa, local: true, policy }, "http://localhost:8080/").script);
  assert.equal(local.status, 0, local.stderr);
  assert.doesNotMatch(local.stdout, /WRITE alpha|TokenCreator/);
  assert.match(local.stdout.trimEnd(), /http:\/\/localhost:8080\/#connect-project=student-lab-23$/);
});
