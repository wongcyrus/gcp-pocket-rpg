import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const script = readFileSync(new URL("../scripts/disconnect_lab.sh", import.meta.url), "utf8");
const windows = process.platform === "win32";
const bash = windows ? path.join(process.env.ProgramFiles, "Git", "bin", "bash.exe") : "bash";
const host = "gcp-pocket-hk-63721756", lab = "student-lab-23";
const member = `serviceAccount:gcp-pocket-grader@${host}.iam.gserviceaccount.com`;
const admin = "roles/resourcemanager.projectIamAdmin", editor = "roles/editor";
const grant = role => ({ role, members: [member] });
const unrelated = [
  { ...grant(admin), condition: { title: "temporary", expression: "true" } },
  { role: editor, members: ["user:teacher@example.invalid"] }, grant("roles/viewer"),
];
const stubs = `
changed=no
gcloud() {
  case "$1 $2" in
    "config get-value") echo "$SELECTED" ;;
    "projects describe")
      [[ "$3" == "$SELECTED" && "$4" == '--format=value(projectId,labels.cloud-guardians-trainer)' ]] || return 2
      printf '%s\\t%s\\n' "$CANONICAL" "$LABEL" ;;
    "projects get-iam-policy")
      [[ "$3" == "$CANONICAL" && "$4" == '--format=json' && "$FAIL_READ" != "$changed" ]] || return 2
      if [[ "$changed" == yes ]]; then echo "$AFTER"; else echo "$BEFORE"; fi ;;
    "projects remove-iam-policy-binding")
      echo "REMOVE $*"
      [[ "$5" != "--role=$FAIL_ROLE" ]] || return 1
      changed=yes ;;
    *) return 2 ;;
  esac
}
`;

function run({ before = [grant(admin), grant(editor)], after = [], answer = "DISCONNECT\n", env } = {}) {
  const r = spawnSync(bash, ["--noprofile", "--norc", "-c",
    (windows ? `python3() { python "$@" | tr -d '\\r'; }\n` : "") + stubs + script], {
    encoding: "utf8", timeout: 10000, input: answer,
    env: { ...process.env, BASH_ENV: "", SELECTED: "123456789012", CANONICAL: lab,
      LABEL: "t" + "a".repeat(32), BEFORE: JSON.stringify({ bindings: before }),
      AFTER: JSON.stringify({ bindings: after }), FAIL_READ: "", FAIL_ROLE: "", ...env },
  });
  if (r.error) throw r.error;
  return { ...r, writes: r.stdout.split(/\r?\n/).filter(line => line.startsWith("REMOVE ")) };
}

test("removes only the grader's present, unconditional setup grants on the canonical lab project", () => {
  for (const roles of [[admin, editor], [editor], []]) {
    const r = run({ before: [...unrelated, ...roles.map(grant)], after: unrelated });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(r.writes, roles.map(role =>
      `REMOVE projects remove-iam-policy-binding ${lab} --member=${member} --role=${role} --condition=None --quiet --format=none`));
    assert.match(r.stdout, roles.length ? /Verified: neither setup role remains/ : /No changes needed/);
  }
});

test("an unset, host, unlabelled, unreadable or unconfirmed project gets no IAM writes", () => {
  for (const options of [
    { env: { SELECTED: "(unset)" } }, { env: { CANONICAL: host } }, { env: { LABEL: "" } },
    { env: { FAIL_READ: "no" } }, { answer: "" }, { answer: "no\n" },
  ]) {
    const r = run(options);
    assert.notEqual(r.status, 0);
    assert.deepEqual(r.writes, []);
    assert.doesNotMatch(r.stdout, /Verified:|No changes needed/);
  }
});

test("partial removal and failed or nonempty verification never report success", () => {
  for (const [options, reason] of [
    [{ env: { FAIL_ROLE: editor } }, /Some grants may remain/],
    [{ env: { FAIL_READ: "yes" } }, /Could not verify/],
    [{ after: [grant(editor)] }, /role is still present/],
  ]) {
    const r = run(options);
    assert.equal(r.writes.length, 2);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, reason);
    assert.doesNotMatch(r.stdout, /Verified:/);
  }
});
