#!/usr/bin/env bash
(
set -euo pipefail
stop() { printf '%s\n' "$1" >&2; exit 1; }

host=gcp-pocket-hk-63721756
member="serviceAccount:gcp-pocket-grader@${host}.iam.gserviceaccount.com"
roles=(roles/resourcemanager.projectIamAdmin roles/editor)
id_pattern='^[a-z][a-z0-9-]{4,28}[a-z0-9]$'

selected=$(gcloud config get-value project) || stop "Cannot read the active Cloud Shell project."
[[ $selected =~ $id_pattern || $selected =~ ^[0-9]+$ ]] || stop "Select your disposable lab project in Cloud Console and reopen Cloud Shell."
record=$(gcloud projects describe "$selected" --format='value(projectId,labels.cloud-guardians-trainer)') || stop "Cannot read the selected project."
IFS=$'\t' read -r project label <<< "$record"
[[ $project =~ $id_pattern ]] || stop "Google Cloud did not return a valid Project ID."
printf 'Selected Project ID: %s\nGrader: %s\n' "$project" "${member#serviceAccount:}"
[[ $project != "$host" ]] || stop "This is the classroom host, not a student lab. No changes made."
[[ $label =~ ^t[a-f0-9]{32}$ ]] || stop "No Cloud Guardians trainer label found. No changes made; review the project and its IAM in Cloud Console."

setup_grants() {
  gcloud projects get-iam-policy "$project" --format=json |
    python3 -c 'import json, sys
bindings = json.load(sys.stdin).get("bindings", [])
for role in sys.argv[2:]:
    if any(b["role"] == role and "condition" not in b and sys.argv[1] in b["members"] for b in bindings):
        print(role)' "$member" "${roles[@]}"
}

grants=$(setup_grants) || stop "Cannot read the project's IAM policy. No changes made."
if [[ -z $grants ]]; then
  echo "Neither of the grader's setup roles is present. No changes needed."
  exit 0
fi
printf 'Direct setup roles to remove:\n%s\n' "$grants"
echo "Finish your lab or use Give Up & Clean Up, then wait for successful cleanup. This script cannot check lab status."
read -r -p "If this is your disposable project and cleanup is complete, type DISCONNECT: " answer &&
  [[ $answer == DISCONNECT ]] || stop "Cancelled. No changes made."

while IFS= read -r role; do
  gcloud projects remove-iam-policy-binding "$project" --member="$member" --role="$role" --condition=None --quiet --format=none ||
    stop "Could not remove $role. Some grants may remain; check IAM and rerun this script."
done <<< "$grants"

remaining=$(setup_grants) || stop "Could not verify the result. Check IAM before assuming access was removed."
[[ -z $remaining ]] || stop "A setup role is still present. Check IAM and rerun this script."
echo "Verified: neither setup role remains on $project. Game marks and project history were not changed."
)
