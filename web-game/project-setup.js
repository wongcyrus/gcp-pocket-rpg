const EMAIL = /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

export function projectFromReturnHash(hash) {
  return /^#connect-project=([a-z][a-z0-9-]{4,28}[a-z0-9])$/.exec(hash)?.[1] || "";
}

export function buildProjectSetup({ graderSa, ownerLabel, local, policy }, gamePage = import.meta.url) {
  if (typeof graderSa !== "string" || !EMAIL.test(graderSa) || (!local && !/^t[a-f0-9]{32}$/.test(ownerLabel))) {
    return { error: "Your personal setup script is unavailable. Sign in and reload your project settings." };
  }
  if (!Array.isArray(policy?.blocked_project_ids) ||
      !policy.blocked_project_ids.every((id) => typeof id === "string" && PROJECT_ID.test(id))) {
    return { error: "Cannot load a valid classroom setup policy. Reload the game or contact your instructor." };
  }

  const owner = local ? "" : ownerLabel;
  const member = `serviceAccount:${graderSa}`;
  const blocked = new Set(policy.blocked_project_ids);
  const graderProject = graderSa.toLowerCase().match(/@([a-z0-9-]+)\.iam\.gserviceaccount\.com$/)?.[1];
  if (graderProject) blocked.add(graderProject);
  const game = new URL(".", gamePage);
  if (!/^https?:$/.test(game.protocol)) {
    return { error: "Open the game at its web address to get a setup script with a return link." };
  }
  const link = `${game.origin}${game.pathname}#connect-project=`.replaceAll("'", "%27");
  const script = `(
set -Ee
export CLOUDSDK_CORE_DISABLE_PROMPTS=1
stop() { echo "$1" >&2; exit 1; }
selected=$(gcloud config get-value project) || stop "Could not read the Cloud Shell project."
[[ "$selected" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ || "$selected" =~ ^[0-9]+$ ]] || stop "Select your disposable lab project in Google Cloud Console, reopen Cloud Shell and rerun this script."
record=$(gcloud projects describe "$selected" --format='value(projectId,labels.cloud-guardians-trainer)') || stop "Cannot read the selected project. Check your Google account and project selection."
IFS=$'\\t' read -r project_id current_owner <<< "$record"
[[ "$project_id" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || stop "Google Cloud did not return a valid Project ID."
echo "Selected Project ID: $project_id"
${blocked.size ? `case "$project_id" in\n  ${[...blocked].join("|")}) stop "This project is blocked for lab setup. No changes made." ;;\nesac\n` : ""}[[ -z "$current_owner" || "$current_owner" == "${owner}" ]] || stop "This project is labelled for another trainer. No changes made."
echo "Granting Editor and Project IAM Admin to the grader (${graderSa}) on $project_id."
trap 'echo "Setup did not finish. Check the error above before retrying." >&2' ERR
${owner ? `gcloud alpha projects update "$project_id" --update-labels=cloud-guardians-trainer=${owner}\n` : ""}gcloud projects add-iam-policy-binding "$project_id" --member="${member}" --role="roles/editor" --condition=None
gcloud projects add-iam-policy-binding "$project_id" --member="${member}" --role="roles/resourcemanager.projectIamAdmin" --condition=None
echo "Setup complete. Open this link in desktop Chrome to connect your lab:"
printf '%s%s\\n' '${link}' "$project_id"
)`;
  return { script };
}
