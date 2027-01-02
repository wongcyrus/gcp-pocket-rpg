# Online campus design: a shared map, individual labs

Two students can meet outside the Cloud Innovation Centre, talk through what *uniform bucket-level access* means, then switch to Cloud Console and configure their own buckets. Seeing the other student is useful; seeing their project, sharing a catch, or earning marks for meeting them is not part of the game. That distinction determines what the server shares and what it saves.

## Running a class

1. Sign in with an instructor-provisioned Firebase account and select the same game as your classmates. A newly configured campus is open by default. Under **Games & Settings → Campus room**, an instructor can choose **Pause campus**, **Resume always-open campus**, or **Open for 45 minutes**. A paused or expired class stays closed until reopened. Exam Mode disables campus exploration.
2. Choose **Create trainer** and describe a look, such as “IT support with a navy jacket.” Follow up with “keep the jacket, add glasses” to edit the same walking preview. You can also change individual controls. Gemma runs in a dedicated worker; while it loads, or if it cannot return a usable edit, the **Built-in stylist** supplies a local draft. Neither sends your conversation to a server. **Review trainer** lets you go back with **Keep editing**. **Lock in trainer** saves the appearance permanently across devices and connects you to the shared map automatically. Classmates see your design and campus nickname, never your account name or email.
3. To talk to a particular classmate, first meet in **the same game and campus room**. Each scene's corridors and open spaces count as one common area, separate from its rooms. Both open **Private chat**. One chooses **Create invite code** and shares the 10-character code *outside the game*, for example by showing their screen to their partner. The partner enters it and chooses **Request chat**. Only after the creator chooses **Accept request** can they exchange text. The code is single-use and expires after two minutes or when class ends, whichever comes first. Accept only a request you expect; the code is not proof of someone's identity.
4. Either person can decline or end the chat. **Minimize** keeps the conversation without blocking the map. Crossing a room or scene boundary ends the chat and invalidates outstanding invites. Switching games automatically connects you to the new world. Switching to Cloud Console does not intentionally leave campus or cancel a lab; if the connection drops, the map waits and reconnects when you return.

**Finding an assignment.** With a linked project, check **Run to selected monster**. Nothing moves until you click a monster on the map or radar, or choose **Run to this monster** on its CloudDex card. Your trainer travels to that monster's floor if needed, then runs to it and opens the encounter. If it isn't eligible or reachable, the game tells you instead of choosing another monster. Uncheck the box or move manually to stop. Running never prepares a lab, spends a Deploy Token, or awards a catch. It is unavailable in Exam Mode or during an active lab.

**Ignore interruptions** is optional and saved in this browser. It lets you pass NPCs without starting a conversation, whether running to a monster or walking yourself. You can still choose to talk. Classmate avatars never block tiles; private chat stays available, but minimized chat requests and messages no longer notify you.

**Set or change your name.** Open **Trainer → Trainer name**, type a nickname or choose a suggestion, then click **Save name**. This works before or after locking in your look, without Gemma or an open class. Your name follows your account across devices. Use a pseudonym, not your real name or contact information.

**What classmates see.** Suggested names such as *Jade Otter* work in every room. Other names need the room moderator’s approval each visit, even if already saved in your profile. If the room declines a name, it keeps your previous public name. Without a moderator, it uses a suggestion or a random alias such as *Jade Otter 057*. Check **Trainer** to see exactly which name is visible. Private chat always supports fixed quick messages; typing a custom message requires Gemma on the device and approval from the room. Nicknames are not verified identities and may repeat.

**What a classmate sees during a fight.** If Alice and Bob are nearby in the same game, scene and room, Bob sees **In a lab** above Alice's trainer while her encounter screen is open. From the corridor outside her room, or the identical room in another game, he sees neither Alice nor her badge. He cannot spectate or see her task, attempts or marks. He can start his own encounter with the same monster if it is eligible for him; only passing his own GCP lab earns his catch. A monster's assignment is identified by **game and task ID**, never by sprite, nickname or room. Returning to the map clears Alice's badge. A disconnect removes her avatar without ending the lab.

## Two network paths

```mermaid
flowchart LR
    A[Instructor] -->|Open or close class| P[Platform API]
    B[Student browser] -->|Firebase ID token over HTTPS| P
    P -->|Short-lived room ticket| B
    B <-->|WSS: nearby avatars and paired chat| R[Campus room on Cloud Run]
    R -->|Check class window| P
    P <-->|Class settings and assessed records| D[(Firestore)]
    P -->|Start practical| W[Cloud Workflows]
    W --> G[Grader on Cloud Run]
    G -->|Check actual resources| S[Student GCP project]
```

**Getting in.** For an open campus, the browser checks `GET /api/multiplayer/status`, then sends its Firebase ID token to `POST /api/multiplayer/join?game=game01` for the selected, enabled pack. The signed ticket is valid for at most 30 seconds and binds the campus lease, game, pseudonymous participant and saved appearance. The browser sends it in the **first message** on `wss://…/room`, not in the URL. A movement frame cannot select another game. Joining another world requires a fresh admission; a client without a game scope cannot enter the map.

**What gets shared.** The browser renders movement locally. It sends starts, stops, turns, room/scene changes and roughly one correction per second during continuous walking, with at least 150 ms between sends. The server derives the physical room from the tile and canonical scene bounds; it rejects an inconsistent room claim. Every 250 ms when something changes it selects at most the **nearest eight classmates in the same signed game, scene and physical room**. A stationary group with no status changes generates no repeated position snapshots. Private messages go only to the accepted pair; each browser displays up to 30 messages, with no saved transcript. After editing room geometry in `web-game/scenes.js`, run `node scripts/export_presence_rooms.mjs`; CI checks that the room service's bounds match the browser map.

**Bandwidth.** A current client negotiates a full initial presence view, then deltas against its last delivered view: changed fields, new peers and departed IDs. Changing rooms or reconnecting starts a fresh view. Large presence frames (at least 512 UTF-8 bytes) can use independent binary gzip if the client supports it and it saves more than 32 bytes. Small deltas stay plain JSON. Admitted clients that do not negotiate deltas receive full JSON snapshots; clients without gzip can still use deltas. Admission, chat and grading never enter the presence compressor.

**Trainer privacy.** Gemma suggests editable traits on-device, not uploaded images. The description and generated pixels are not sent to the API or room. The profile stores the editable nickname separately from the permanent design: an unchanged base ID, or a bounded recipe for outfit, two RGB colors, skin tone, pattern, hairstyle and optional accessory. The room reads the design from the admission ticket, not a client outfit change. Each browser composes the same walking sprite locally; appearance has no effect on marks.

**What survives a disconnect.** Positions, invites and chats exist only in room memory. The room checks policy through the API about every five seconds while occupied. A negotiated heartbeat keeps a stationary trainer present. If a tab is suspended or the network drops, the browser clears stale peers and retries with backoff and fresh admission. Always-open leases renew; instructor pauses and timed deadlines do not. When another device takes over the same trainer, the old tab waits for **Use this tab**, rather than repeatedly disconnecting the other device. None of this cancels a lab.

**What gets graded.** The browser submits and polls lab status over HTTPS, even if the student never joins a room. Cloud Workflows and the grader check the student's own resources, record the result and clean up. Neither a WebSocket message nor local exploration Bonus XP can award assessed marks.

## Classroom release edge cases

This checklist covers the multiplayer, detector and private-lab flows. **Live** means the opt-in deployed fixture exercises the case; **local** means a deterministic browser, API or loopback test exercises it without deliberately disrupting the hosted class. Running a short load test is not proof of capacity under every workload.

| Case | Expected result | Coverage |
| --- | --- | --- |
| Same game, scene and room; both students on the same tile | Avatars can overlap without blocking movement. Only the nearest eight *other* trainers are sent, even in a crowded room. | Live load; local browser and 100-socket loopback |
| Same coordinates and room name in two different games | Neither world receives the other's avatar, name, movement or lab badge. | Live load; local WebSocket and browser |
| Classroom interior versus the corridor, same floor | The interior is separate from the scene's common area. Crossing the doorway removes old peers; a room claim inconsistent with the tile is refused. | Live room transition and load; local map-boundary tests |
| Same room key on different scenes; open areas on different floors | No peers cross scene boundaries. Open areas on **one** scene share `common`, not a global lobby. | Local WebSocket and browser |
| Player leaves a crowded room, changes floor or returns between broadcast ticks | Recompute the nearest eight and start a fresh view; never apply an old-room badge to a new classmate. | Local protocol and browser; ordinary doorway change live |
| Switch worlds while online, joining or retrying | Drop the old connection and chat, clear nearby trainers, and automatically obtain a new game-bound admission. | Local browser and client |
| Disabled/missing/unknown game or ticket bound to the wrong world | No fallback to a generic world. A movement frame cannot change the admitted game. | Local API and client |
| Campus paused, timed window expired, reopened with the same end time, Exam Mode or policy unavailable | New joins fail closed. Existing sockets leave on deadline or policy recheck. Reopening requires a fresh ticket. | Local API, client and loopback |
| Signed out, local development identity, insecure endpoint or no configured room | Keep the shared map gated; there is no solo map. | Local browser and client |
| Sign-out during an in-flight token refresh | Discard the late token and do not retry a player or instructor request under the former identity. | Local browser, both dashboards |
| Stale, replayed, oversized or invalid admission; unexpected origin or initial frame | Deny admission without exposing Firebase credentials, task details or private frames. | Local API and loopback, not live adversarial traffic |
| Duplicate connection for one student; stationary or disconnected trainer | Replacement retires the old avatar and chat. A connected trainer stays present with heartbeats; a disconnected one disappears. | Local client and loopback |
| Reconnect during outage, pending join or expired window | Keep the map gated, retry with backoff and obtain fresh admission and a new baseline. Reject late callbacks from the former socket. | Local client |
| No delta or gzip support, patch without a baseline, or compressed view followed immediately by a delta | Scoped clients can use full JSON. Negotiated patches are applied in order; invalid/oversized views are not rendered. Chat and admission are never compressed with presence. | Live mixed-capability load; local codec and client |
| Short tap, stationary group, continuous walk, turn, stop or badge-only change | Preserve input edges, rate-limit corrections, skip unchanged views, and send badge-only changes without lab details. | Local client, wire-size and loopback; movement/badge waves live |
| Chat before placement, between games/rooms, or after crossing a doorway | No cross-scope pairing. Crossing invalidates invites and ends the accepted chat, including its local history. | Live active-chat teardown; local negative pairing cases |
| Invite expired, already used, self-redeemed, wrong, or claimed by another student | A code grants no chat access by itself. Only the intended same-space flow with creator consent can connect. Attempts are bounded. | Local pairing tests; live browser decline and re-pair |
| Pending request, either participant declines/leaves, or both leave simultaneously | End the pending pair or chat, clear messages/codes and require a new invitation. A third party receives no private content. | Live browser and private-pair flow; local race cases |
| Missing Gemma, rejected nickname/text, moderation outage or unavailable device | Profile names remain editable. Suggested nicknames, a random alias and fixed phrases remain usable in the room. Only approved custom text is published. | Local moderation integration and browser; live quick-message flow |
| Chat minimized, quiet mode enabled, incoming text while moving, or small phone screen | Do not steal map focus or block navigation. Quiet mode suppresses notifications; at most 30 messages are retained in the panel. | Local browser viewport, keyboard and consent checks |
| First trainer choice races across devices, later edit, stale browser preset or unknown sprite | First server-confirmed appearance wins; joining uses the saved look. Unknown remote sprites have a display fallback. | Local API/browser and live saved appearance |
| Alice fights while Bob is nearby, on another floor, in a different world or disconnected | Only eligible nearby peers can see **In a lab**. No spectator, combat data or shared grading credit. A disconnect does not cancel the lab. | Local multi-browser private fights and WebSocket; live scoped badge updates |
| Both students need the same monster; two packs reuse one task ID or sprite | Catches are per student and pack. Neither another student's catch nor another pack's marks/report replaces the current assignment. | Local detector API and browser |
| Auto Hunt has no eligible target, no clear route, an NPC blocks the path, or the player takes over | Report why the hunt stopped; ignoring interruptions is optional. Manual input cancels pending navigation. Hunting does not prepare or pass a lab. | Local browser and scene tests |
| Reload with an active lab, failed/ungraded trial, locked difficulty, or switching tabs for Cloud Console | Restore the server session and its pack; failed/ungraded work does not become a catch. Only the practical grader awards assessed marks. | Local mission lifecycle; optional live GCS practical |
| Room busy, sender too fast, socket slow, or class reaches its admission limit | Bound input, queues and connections instead of degrading grading or writing positions to Firestore. Do not intentionally saturate the live service. | Local loopback limits; live load stays below the configured 120 concurrent requests |
| Disposable test project already bound, labels edited concurrently, or label map merged instead of replaced | Never replace another trainer's ownership. Preserve unrelated labels and verify that the fixture ownership value is removed or empty before reuse. | Local fixture tests; merge behavior and reuse verified on GCP |

**Operating limits, not release guarantees:** sustained full-length classes, 100 simultaneous *graded* labs, a fleet-wide reconnect during an outage, regional failover, deployments during active classes, real device/WebGPU combinations, and long-running moderated free text need separate exercises. A single room instance is intentional: a restart loses social state, not lab records.

### Live release exercise — 2027-01-01, Hong Kong

Cloud Build `5830eedd-9e2c-46f9-9b7c-0c7f39e0e1ec` produced the API and room images. Cloud Run served `platform-api-00006-vhw` and `campus-room-00005-c8f` at 100% traffic. Firebase Hosting version `a1f11eec61148e80` served the matching client. The grader revision and game packs were not redeployed.

| Live exercise | Observed result |
| --- | --- |
| Two Chromium sessions using the hosted site | Signed in with disposable Firebase accounts, met online, declined a chat, re-paired, exchanged a fixed message and ended the conversation. |
| Three real WebSocket clients | Same-room peers visible, other-game spectator isolated; walking into a classroom ended the chat. Marks unchanged. |
| 100 simultaneous authenticated students | Four cohorts of 25: `game01` / `game02`, each split between the plaza common area and A004. All clients converged on their nearest eight same-space classmates through eight movement/badge waves at two-second intervals. |
| Time observed at the test client | Admission p95 **531 ms** (saved appearance request, ticket and socket readiness; excludes account provisioning). From issuing each movement wave until a client's entire view matched: p95 **234 ms**, maximum **265 ms**, across 800 client-wave observations. |
| Presence transport | **900** application frames, **685,004** payload bytes; **297** gzip frames and **528** delta frames. Gzip and delta are independent categories. Counts exclude handshake, TLS and other transport overhead; they are not a network bill. |
| One actual GCS practical | Connected a separately provisioned project, completed the storage task, received server-assessed marks, downloaded the signed HTML grading report, and verified bucket cleanup. **Not** a 100-student grader benchmark. |
| Teardown | Fixture users cleaned up, instructor window closed, API and room healthy. Verified no remaining buckets and confirmed the disposable project's GCP state was `DELETE_REQUESTED`. |

## Deployment and cost

The active host is in Hong Kong (`asia-east2`); the US host is retired. Cloud Run, Workflows, Firestore, the pack and report buckets, build staging, application logs and the encounter-secret replica are regional. Firebase Hosting uses a global CDN, Firebase Authentication is project-wide, and the built-in `_Required` audit bucket is global on this project. Students choose the region of their own labs.

The room is optional in Terraform (`enable_multiplayer`, default `false`). When enabled, it uses one process, `min=0`, `max=1`, concurrency `120` and a one-hour request timeout. The single-instance limit keeps everyone in the same in-memory room; simply raising it would split the class. Opening a class window does not itself start a socket. An open socket **is** a billable active Cloud Run request, even when nobody moves. [Model room time and bandwidth separately from grading](./RUNNING_COST_100_STUDENTS.md#budgeting-for-online-classes-in-hong-kong).

**Optional room moderator:** The default deployment has no inference service or extra model cost. To enable custom text, set `multiplayer_moderator_image` to your own Ollama image with the exact `multiplayer_moderator_model` Gemma 4 tag preloaded. The extra container serves only on loopback port 11434; it has no public endpoint. Allow for model memory, startup time and extra Cloud Run CPU costs. For local development, serve that tagged model on loopback and set `CAMPUS_GEMMA_MODEL` on the room process. Only candidate text and its moderation instructions go to that service, not identities, tickets or chat history. Keep prompt logging off. No client verdict authorizes publication.

**Implementation and checks:** [admission API](../src/platform_api/routes/multiplayer.py), [room](../src/multiplayer/app.py), [pairing](../src/multiplayer/chat.py), [browser](../web-game/campus-room.js), and [Terraform](../terraform/multiplayer.tf). The [three-client browser test](../tests/e2e_campus_room.mjs) covers automatic admission, chat consent, spectator isolation and closed-campus gating. The [opt-in deployed test](../tests/e2e_deployed_classroom.py) checks real Firebase sign-in and WebSockets, compares marks before and after chat, and can run a real GCS practical through cleanup and signed-report download.
