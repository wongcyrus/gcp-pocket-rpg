# Disconnect your lab project

There is no student **Disconnect** button. To stop the Hong Kong game's grader from using your lab, revoke the access you granted in Google Cloud. This does **not** delete the project, erase your marks, or remove the saved Project ID from the game.

1. **Finish cleanup first.** Finish your current lab, or choose **Give Up & Clean Up** when the lab is ready. Wait until cleanup succeeds before changing IAM. If cleanup fails, contact your instructor first: removing access too early can leave billable resources behind.
2. In desktop Chrome, select **your disposable lab project** in [Google Cloud Console](https://console.cloud.google.com/), then open Cloud Shell with an account allowed to manage that project's IAM.
3. Open the [Cloud Shell disconnect script](../scripts/disconnect_lab.sh), review it, and paste its **entire contents** into the terminal. If you uploaded the file to Cloud Shell instead, run `bash disconnect_lab.sh`. You do not need to type a Project ID.
4. Check the **Selected Project ID**, grader email, and roles it shows. Type `DISCONNECT` only if they match your lab and cleanup has finished. The script reads IAM again to verify the result. If a role removal failed, you can safely run it again.

**What it removes:** only the Hong Kong grader's direct, unconditional `roles/editor` and `roles/resourcemanager.projectIamAdmin` grants on the selected project. It leaves other users, roles, conditional or inherited grants, and the trainer label alone. If you use a different classroom, or the script refuses an unlabelled project, go to [IAM & Admin → IAM](https://console.cloud.google.com/iam-admin/iam), confirm the project and the grader email from your original setup script, and remove only those two setup grants. Don't add a label just to run this script.

**What the game remembers:** the project can still appear connected after revocation. New labs need the grader's access; signing out does not revoke it. To switch projects, ask your instructor to choose **Admin → Students & Recovery → Unlock Project**, then run **Connect GCP** for the new lab. Unlocking does not revoke access to the old project or free it for another trainer.
