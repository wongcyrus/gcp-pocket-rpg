export const GCP_SERVICE_CATALOG = Object.freeze({
  run: {
    label: "Cloud Run",
    domain: "Serverless",
    color: "#4285f4",
    consolePath: "run",
    inspectCmds: [
      "gcloud run services list --project={project} --region={region}",
      "gcloud run revisions list --project={project} --region={region}",
    ],
    buddyMove: "OIDC Token Strike",
    enemyMove: "Cold Start Surge",
  },
  scheduler: {
    label: "Cloud Scheduler",
    domain: "Serverless",
    color: "#60a5fa",
    consolePath: "cloudscheduler",
    inspectCmds: [
      "gcloud scheduler jobs list --project={project} --location={region}",
    ],
    buddyMove: "Cron Pulse",
    enemyMove: "Missed Trigger Drift",
  },
  iam: {
    label: "IAM",
    domain: "Security",
    color: "#ea4335",
    consolePath: "iam-admin/iam",
    inspectCmds: [
      "gcloud projects get-iam-policy {project}",
      "gcloud iam service-accounts list --project={project}",
    ],
    buddyMove: "Least-Privilege Audit",
    enemyMove: "Over-Permissive Binding",
  },
  storage: {
    label: "Cloud Storage",
    domain: "Storage",
    color: "#34a853",
    consolePath: "storage/browser",
    inspectCmds: [
      "gcloud storage buckets list --project={project}",
      "gcloud storage ls --project={project}",
    ],
    buddyMove: "Uniform Bucket Lock",
    enemyMove: "Public ACL Leak",
  },
  pubsub: {
    label: "Pub/Sub",
    domain: "Serverless",
    color: "#a855f7",
    consolePath: "cloudpubsub/topic/list",
    inspectCmds: [
      "gcloud pubsub topics list --project={project}",
      "gcloud pubsub subscriptions list --project={project}",
    ],
    buddyMove: "Ack Deadline Sync",
    enemyMove: "Dead-Letter Flood",
  },
  vpc: {
    label: "VPC Network",
    domain: "Networking",
    color: "#06b6d4",
    consolePath: "networking/networks/list",
    inspectCmds: [
      "gcloud compute networks list --project={project}",
      "gcloud compute firewall-rules list --project={project}",
    ],
    buddyMove: "Firewall Rule Deny",
    enemyMove: "Open Ingress 0.0.0.0/0",
  },
  compute: {
    label: "Compute Engine",
    domain: "Compute",
    color: "#3b82f6",
    consolePath: "compute/instances",
    inspectCmds: [
      "gcloud compute instances list --project={project}",
      "gcloud compute zones list --filter=\"region:{region}\"",
    ],
    buddyMove: "Shielded VM Guard",
    enemyMove: "Metadata Leak",
  },
  bigquery: {
    label: "BigQuery",
    domain: "Data",
    color: "#38bdf8",
    consolePath: "bigquery",
    inspectCmds: [
      "bq ls --project_id={project}",
      "gcloud alpha bq datasets list --project={project}",
    ],
    buddyMove: "Partition Pruning Beam",
    enemyMove: "Full Table Scan",
  },
  firestore: {
    label: "Firestore",
    domain: "Data",
    color: "#f59e0b",
    consolePath: "firestore",
    inspectCmds: [
      "gcloud firestore databases list --project={project}",
      "gcloud firestore indexes composite list --project={project}",
    ],
    buddyMove: "Composite Index Lock",
    enemyMove: "Unindexed Query",
  },
  secretmanager: {
    label: "Secret Manager",
    domain: "Security",
    color: "#ef4444",
    consolePath: "security/secret-manager",
    inspectCmds: [
      "gcloud secrets list --project={project}",
    ],
    buddyMove: "Version Pinning",
    enemyMove: "Plaintext Env Exposure",
  },
  monitoring: {
    label: "Cloud Monitoring",
    domain: "Observability",
    color: "#10b981",
    consolePath: "monitoring",
    inspectCmds: [
      "gcloud alpha monitoring policies list --project={project}",
      "gcloud monitoring dashboards list --project={project}",
    ],
    buddyMove: "SLO Alert Trigger",
    enemyMove: "Silent Metric Drop",
  },
  logging: {
    label: "Cloud Logging",
    domain: "Observability",
    color: "#14b8a6",
    consolePath: "logs/query",
    inspectCmds: [
      "gcloud logging sinks list --project={project}",
      "gcloud logging read \"severity>=ERROR\" --project={project} --limit=10",
    ],
    buddyMove: "Sink Filter Trace",
    enemyMove: "Unlogged Exception",
  },
  workflows: {
    label: "Workflows",
    domain: "Serverless",
    color: "#8b5cf6",
    consolePath: "workflows",
    inspectCmds: [
      "gcloud workflows list --project={project} --location={region}",
    ],
    buddyMove: "State Step Retry",
    enemyMove: "Orchestration Deadlock",
  },
  gke: {
    label: "GKE",
    domain: "Compute",
    color: "#2563eb",
    consolePath: "kubernetes/list",
    inspectCmds: [
      "gcloud container clusters list --project={project}",
    ],
    buddyMove: "Workload Identity Bind",
    enemyMove: "Privileged Pod Escape",
  },
  kms: {
    label: "Cloud KMS",
    domain: "Security",
    color: "#dc2626",
    consolePath: "security/kms",
    inspectCmds: [
      "gcloud kms keyrings list --project={project} --location={region}",
    ],
    buddyMove: "CMEK Rotation",
    enemyMove: "Key Ring Mismatch",
  },
  cloudbuild: {
    label: "Cloud Build",
    domain: "Compute",
    color: "#f97316",
    consolePath: "cloud-build/builds",
    inspectCmds: [
      "gcloud builds list --project={project} --limit=10",
    ],
    buddyMove: "Trigger Digest Pin",
    enemyMove: "Broken Build Step",
  },
  artifactregistry: {
    label: "Artifact Registry",
    domain: "Storage",
    color: "#22c55e",
    consolePath: "artifacts",
    inspectCmds: [
      "gcloud artifacts repositories list --project={project} --location={region}",
    ],
    buddyMove: "Vulnerability Scan",
    enemyMove: "Untagged Image Pull",
  },
  sql: {
    label: "Cloud SQL",
    domain: "Data",
    color: "#0ea5e9",
    consolePath: "sql/instances",
    inspectCmds: [
      "gcloud sql instances list --project={project}",
    ],
    buddyMove: "Private IP SSL",
    enemyMove: "Authorized Network Leak",
  },
  spanner: {
    label: "Cloud Spanner",
    domain: "Data",
    color: "#0284c7",
    consolePath: "spanner/instances",
    inspectCmds: [
      "gcloud spanner instances list --project={project}",
    ],
    buddyMove: "TrueTime Commit",
    enemyMove: "Hotspot Split",
  },
  functions: {
    label: "Cloud Functions",
    domain: "Serverless",
    color: "#6366f1",
    consolePath: "functions/list",
    inspectCmds: [
      "gcloud functions list --project={project} --regions={region}",
    ],
    buddyMove: "Event Trigger Guard",
    enemyMove: "Timeout Overflow",
  },
  eventarc: {
    label: "Eventarc",
    domain: "Serverless",
    color: "#ec4899",
    consolePath: "eventarc/triggers",
    inspectCmds: [
      "gcloud eventarc triggers list --project={project} --location={region}",
    ],
    buddyMove: "CloudEvent Route",
    enemyMove: "Unmatched Filter",
  },
  agentplatform: {
    label: "Gemini Agent Platform",
    domain: "AI/ML",
    color: "#a855f7",
    consolePath: "vertex-ai",
    inspectCmds: [
      "gcloud ai endpoints list --project={project} --region={region}",
    ],
    buddyMove: "Gemma Grounding",
    enemyMove: "Drift Spike",
  },
  project: {
    label: "GCP Project",
    domain: "Security",
    color: "#64748b",
    consolePath: "home/dashboard",
    inspectCmds: [
      "gcloud services list --enabled --project={project}",
      "gcloud projects describe {project}",
    ],
    buddyMove: "API Enablement",
    enemyMove: "Disabled Service Error",
  },
  dns: {
    label: "Cloud DNS",
    domain: "Networking",
    color: "#0891b2",
    consolePath: "net-services/dns/zones",
    inspectCmds: [
      "gcloud dns managed-zones list --project={project}",
    ],
    buddyMove: "DNSSEC Sign",
    enemyMove: "NXDOMAIN Drift",
  },
  loadbalancing: {
    label: "Load Balancing",
    domain: "Networking",
    color: "#0284c7",
    consolePath: "net-services/loadbalancing/list/loadBalancers",
    inspectCmds: [
      "gcloud compute url-maps list --project={project}",
      "gcloud compute backend-services list --project={project}",
    ],
    buddyMove: "Health Check Probe",
    enemyMove: "502 Backend Unhealthy",
  },
  cdn: {
    label: "Cloud CDN",
    domain: "Networking",
    color: "#4285f4",
    consolePath: "net-services/cdn/list",
    inspectCmds: [
      "gcloud compute backend-services list --project={project}",
    ],
    buddyMove: "Edge Cache Hit",
    enemyMove: "Origin Stampede",
  },
  nat: {
    label: "Cloud NAT",
    domain: "Networking",
    color: "#06b6d4",
    consolePath: "net-services/nat/list",
    inspectCmds: [
      "gcloud compute routers nats list --router-region={region} --project={project}",
    ],
    buddyMove: "Egress Gateway",
    enemyMove: "Dropped Outbound Packet",
  },
  armor: {
    label: "Cloud Armor",
    domain: "Security",
    color: "#ea4335",
    consolePath: "net-security/securitypolicies/list",
    inspectCmds: [
      "gcloud compute security-policies list --project={project}",
    ],
    buddyMove: "WAF Rule Shield",
    enemyMove: "DDoS Flood",
  },
  dataflow: {
    label: "Dataflow",
    domain: "Data",
    color: "#4285f4",
    consolePath: "dataflow/jobs",
    inspectCmds: [
      "gcloud dataflow jobs list --project={project} --region={region}",
    ],
    buddyMove: "Streaming Window",
    enemyMove: "Watermark Lag",
  },
  dataproc: {
    label: "Dataproc",
    domain: "Data",
    color: "#fbbc04",
    consolePath: "dataproc/clusters",
    inspectCmds: [
      "gcloud dataproc clusters list --project={project} --region={region}",
    ],
    buddyMove: "Spark Shuffle",
    enemyMove: "Executor OOM",
  },
  apigee: {
    label: "Apigee",
    domain: "Networking",
    color: "#ea4335",
    consolePath: "apigee/overview",
    inspectCmds: [
      "gcloud apigee organizations list",
    ],
    buddyMove: "API Quota Guard",
    enemyMove: "429 Spike",
  },
  trace: {
    label: "Cloud Trace",
    domain: "Observability",
    color: "#34a853",
    consolePath: "traces/list",
    inspectCmds: [
      "gcloud services list --enabled --project={project} --filter=cloudtrace",
    ],
    buddyMove: "Span Latency Probe",
    enemyMove: "Tail Latency Spike",
  },
  composer: {
    label: "Cloud Composer",
    domain: "Data",
    color: "#a855f7",
    consolePath: "composer/environments",
    inspectCmds: [
      "gcloud composer environments list --project={project} --locations={region}",
    ],
    buddyMove: "DAG Task Trigger",
    enemyMove: "Zombie Worker",
  },
});

const SERVICE_ALIASES = {
  cloudrun: "run",
  cloudscheduler: "scheduler",
  cloudstorage: "storage",
  gcs: "storage",
  cloudsql: "sql",
  secret: "secretmanager",
  secrets: "secretmanager",
  cloudmonitoring: "monitoring",
  cloudlogging: "logging",
  network: "vpc",
  networking: "vpc",
  computeengine: "compute",
  gce: "compute",
  cloudfunctions: "functions",
  cloudbuild: "cloudbuild",
  artifact: "artifactregistry",
  vertex: "agentplatform",
  vertexai: "agentplatform",
  gemini: "agentplatform",
  lb: "loadbalancing",
};

const SERVICE_ICON_MAP = {
  run: "run",
  scheduler: "scheduler",
  iam: "iam",
  storage: "storage",
  pubsub: "pubsub",
  vpc: "vpc",
  compute: "compute",
  bigquery: "bigquery",
  firestore: "firestore",
  secretmanager: "secretmanager",
  monitoring: "monitoring",
  logging: "logging",
  workflows: "workflows",
  gke: "gke",
  kms: "kms",
  cloudbuild: "cloudbuild",
  artifactregistry: "artifactregistry",
  sql: "sql",
  spanner: "spanner",
  functions: "functions",
  eventarc: "eventarc",
  agentplatform: "gemma",
  project: "gcp-cloud",
  dns: "dns",
  loadbalancing: "loadbalancing",
  cdn: "cdn",
  nat: "nat",
  armor: "armor",
  dataflow: "dataflow",
  dataproc: "dataproc",
  apigee: "apigee",
  trace: "trace",
  composer: "composer",
  gemma: "gemma",
  cloudshell: "cloudshell",
  terraform: "terraform",
};

export function getServiceIconPath(svcKey) {
  const raw = String(svcKey || "").trim();
  const normalized = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  const resolved = SERVICE_ALIASES[normalized] || normalized;
  const iconName = SERVICE_ICON_MAP[resolved] || "gcp-cloud";
  return `./assets/gcp-icons/${iconName}.svg`;
}

export const SCENE_GCP_META = Object.freeze({
  cloudstarter: { icon: "./assets/gcp-icons/gcp-cloud.svg", gcpZone: "HKDI · G/F 地下廣場 (無天橋)", gcpServicesLabel: "A004 綜藝館 · B002 Pacific Coffee · B004 多媒體娛樂 · D001 展館" },
  ive_gf: { icon: "./assets/gcp-icons/iam.svg", gcpZone: "IVE (LWL) · G/F 地下 (獨立大樓)", gcpServicesLabel: "LW001–003 演講廳 · LW004/4b/4c 秘書處 · LW007 Food+" },
  floor_mf_b: { icon: "./assets/gcp-icons/run.svg", gcpZone: "HKDI Tower B · M/F 閣樓 (A座無閣樓)", gcpServicesLabel: "BM06 多媒體製作 1 · BM07 策劃 · BM08 檔案 · BM09 會議" },
  floor_mf_cd: { icon: "./assets/gcp-icons/compute.svg", gcpZone: "HKDI South C/D · M/F 閣樓", gcpServicesLabel: "DM11 Enterprise Centre 企業中心 (C/D座升降機直達)" },
  floor_mf_ive: { icon: "./assets/gcp-icons/iam.svg", gcpZone: "IVE (LWL) · M/F 閣樓 (無天橋)", gcpServicesLabel: "LWM08 會議室 · LWM09 校務/院長室 · LWM09g FSO" },
  route1: { icon: "./assets/gcp-icons/run.svg", gcpZone: "HKDI · 1/F 一樓平台及天梯橋", gcpServicesLabel: "南北天梯橋 · A112 Apple · C112 籃球場 · D114 泳池 · 1/F 天橋" },
  ive_1f: { icon: "./assets/gcp-icons/scheduler.svg", gcpZone: "IVE (LWL) · 1/F 一樓 (獨立大樓)", gcpServicesLabel: "LW110 基礎設計 · LW111–112 設計室 · LW113 發展中心" },
  floor_2f: { icon: "./assets/gcp-icons/pubsub.svg", gcpZone: "HKDI 2A·2B · 二樓北平台", gcpServicesLabel: "A216–220 音訊 · B217–218 特效放映 · 2/F 天橋往 IVE" },
  f2_c: { icon: "./assets/gcp-icons/artifactregistry.svg", gcpZone: "HKDI Tower C · 2/F (獨立四方柱)", gcpServicesLabel: "C213 木工工場 Wood Workshop" },
  f2_d: { icon: "./assets/gcp-icons/secretmanager.svg", gcpZone: "HKDI Tower D · 2/F (獨立四方柱)", gcpServicesLabel: "D215 針織工場 Knitwear Workshop" },
  ive_2f: { icon: "./assets/gcp-icons/scheduler.svg", gcpZone: "IVE (LWL) · 2/F 二樓 (獨立大樓)", gcpServicesLabel: "LW214 光學 · LW216 陶藝 · LW216a 窯房 · 旋轉樓梯大堂" },
  f3_a: { icon: "./assets/gcp-icons/pubsub.svg", gcpZone: "HKDI Tower A · 3/F (獨立塔樓)", gcpServicesLabel: "A321–329 音訊 · A327 互動媒體室" },
  f3_b: { icon: "./assets/gcp-icons/vpc.svg", gcpZone: "HKDI Tower B · 3/F (獨立塔樓)", gcpServicesLabel: "B319 數碼娛樂 · B320 多媒體網頁室" },
  f3_c: { icon: "./assets/gcp-icons/artifactregistry.svg", gcpZone: "HKDI Tower C · 3/F (獨立塔樓)", gcpServicesLabel: "C316 快速原型 · C317 塑膠工場" },
  f3_d: { icon: "./assets/gcp-icons/secretmanager.svg", gcpZone: "HKDI Tower D · 3/F (獨立塔樓)", gcpServicesLabel: "D317 紙樣工場 · D318 時裝科技 1" },
  harbor: { icon: "./assets/gcp-icons/gcp-cloud.svg", gcpZone: "IVE (LWL) / HKIIT · 3/F (獨立大樓)", gcpServicesLabel: "LW332 雲端創新應用中心 · LW322–331 電腦室 · LW333 MIT · LW334 LC" },
  f4_a: { icon: "./assets/gcp-icons/compute.svg", gcpZone: "HKDI Tower A · 4/F (獨立塔樓)", gcpServicesLabel: "A430–432 音訊/定格 · A433 電腦室" },
  f4_b: { icon: "./assets/gcp-icons/vpc.svg", gcpZone: "HKDI Tower B · 4/F (獨立塔樓)", gcpServicesLabel: "B421 多媒體廣告製作室" },
  f4_c: { icon: "./assets/gcp-icons/artifactregistry.svg", gcpZone: "HKDI Tower C · 4/F (獨立塔樓)", gcpServicesLabel: "C418 噴漆工場" },
  f4_d: { icon: "./assets/gcp-icons/run.svg", gcpZone: "HKDI Tower D · 4/F (獨立塔樓)", gcpServicesLabel: "D419 時裝專題 · D420 時裝科技 2" },
  lw4: { icon: "./assets/gcp-icons/vpc.svg", gcpZone: "IVE (LWL) · 4/F (獨立大樓)", gcpServicesLabel: "LW436 應用力學 · LW438 市場 · LW441 BA 系" },
  f5_a: { icon: "./assets/gcp-icons/pubsub.svg", gcpZone: "HKDI Tower A · 5/F (獨立塔樓)", gcpServicesLabel: "A535–A536 設計室" },
  f5_b: { icon: "./assets/gcp-icons/vpc.svg", gcpZone: "HKDI Tower B · 5/F (獨立塔樓)", gcpServicesLabel: "B523, B525 教室及工作室" },
  f5_c: { icon: "./assets/gcp-icons/bigquery.svg", gcpZone: "HKDI Tower C · 5/F (獨立塔樓)", gcpServicesLabel: "C520, C522 設計室" },
  f5_d: { icon: "./assets/gcp-icons/secretmanager.svg", gcpZone: "HKDI Tower D · 5/F (獨立塔樓)", gcpServicesLabel: "D521, D523 設計室" },
  lw5: { icon: "./assets/gcp-icons/artifactregistry.svg", gcpZone: "IVE (LWL) · 5/F (獨立大樓)", gcpServicesLabel: "LW543–545 機械/CAE · LW552 版畫 · LC" },
  f6_a: { icon: "./assets/gcp-icons/compute.svg", gcpZone: "HKDI Tower A · 6/F (獨立塔樓)", gcpServicesLabel: "A638–A641 設計室" },
  f6_b: { icon: "./assets/gcp-icons/vpc.svg", gcpZone: "HKDI Tower B · 6/F (獨立塔樓)", gcpServicesLabel: "B626–B627 設計室" },
  f6_c: { icon: "./assets/gcp-icons/bigquery.svg", gcpZone: "HKDI Tower C · 6/F (獨立塔樓)", gcpServicesLabel: "C623 設計室" },
  f6_d: { icon: "./assets/gcp-icons/run.svg", gcpZone: "HKDI Tower D · 6/F (獨立塔樓)", gcpServicesLabel: "D624–D625 設計室" },
  lw6: { icon: "./assets/gcp-icons/nat.svg", gcpZone: "IVE (LWL) · 6/F (獨立大樓)", gcpServicesLabel: "LW654 CAD/CAM · LW663 應用光學 · LC" },
  lw6m: { icon: "./assets/gcp-icons/firestore.svg", gcpZone: "IVE (LWL) · 6M/F (獨立閣樓)", gcpServicesLabel: "LW6M66 鐘錶技術 · LW6M74–75 EMT" },
  forest: { icon: "./assets/gcp-icons/iam.svg", gcpZone: "HKDI · 7/F Tabletop 七樓空中平台", gcpServicesLabel: "D724 LRC 學習資源中心 · 天梯頂 · 7/F 天橋往 IVE" },
  ive_7f: { icon: "./assets/gcp-icons/firestore.svg", gcpZone: "IVE (LWL) · 7/F 七樓珠寶翼 (獨立大樓)", gcpServicesLabel: "LW776–781 珠寶鑄造工場 · LW782/782a Pro-Act 珠寶中心" },
  ridge: { icon: "./assets/gcp-icons/gke.svg", gcpZone: "HKDI · 8/F Tabletop 八樓空中平台", gcpServicesLabel: "B817 中央伺服器房 · C822 互動媒體 · D829 檔案庫 · 8/F 天橋" },
  ive_8f: { icon: "./assets/gcp-icons/gke.svg", gcpZone: "IVE (LWL) · 8/F 八樓 MIT (獨立大樓)", gcpServicesLabel: "LW883–888 導修室 · LW891–895 · LW896/a/b MIT 系" },
  sanctuary: { icon: "./assets/gcp-icons/gemma.svg", gcpZone: "HKDI · 9/F Roof 九樓天台", gcpServicesLabel: "A9F/B940/C936/D938 四座天台大樓 · 9/F 天橋往 IVE" },
  ive_9f: { icon: "./assets/gcp-icons/vertexai.svg", gcpZone: "IVE (LWL) · 9/F 九樓天台 (IVE 頂層)", gcpServicesLabel: "LW998 網球場 (實體球網) · BBQ 燒烤場 · LW999" },
  f10_a: { icon: "./assets/gcp-icons/compute.svg", gcpZone: "HKDI Tower A · 10/F (獨立頂層)", gcpServicesLabel: "A10F Tower A Top Pavilion (IVE 止於 9/F)" },
  f10_b: { icon: "./assets/gcp-icons/monitoring.svg", gcpZone: "HKDI Tower B · 10/F (獨立頂層)", gcpServicesLabel: "B1041 DFS 設計基礎學系 · B1041b/c" },
  f10_c: { icon: "./assets/gcp-icons/logging.svg", gcpZone: "HKDI Tower C · 10/F (獨立頂層)", gcpServicesLabel: "C1038 CDM 傳意及數碼媒體系 · C1038a/b/c" },
  f10_d: { icon: "./assets/gcp-icons/vertexai.svg", gcpZone: "HKDI Tower D · 10/F (獨立頂層)", gcpServicesLabel: "D1039 HKDI 會議室 · D1039e–f 會議室" },
});

export function getServiceInfo(svcKey) {
  const raw = String(svcKey || "").trim();
  const normalized = raw.toLowerCase().replace(/[^a-z0-9]/g, "");
  const resolvedKey = SERVICE_ALIASES[normalized] || normalized;
  if (GCP_SERVICE_CATALOG[resolvedKey]) {
    return { key: resolvedKey, ...GCP_SERVICE_CATALOG[resolvedKey] };
  }
  const fallbackLabel = raw
    ? raw.replace(/[-_]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase())
    : "GCP Service";
  return {
    key: resolvedKey || "gcp",
    label: fallbackLabel,
    domain: "Cloud",
    color: "#38bdf8",
    consolePath: "home/dashboard",
    inspectCmds: [
      `gcloud services list --enabled --project={project}`,
    ],
    buddyMove: "Cloud Audit Strike",
    enemyMove: "Config Drift",
  };
}

function isAllowedConsoleUrl(url) {
  return (
    typeof url === "string" &&
    (url.startsWith("https://console.cloud.google.com/") ||
      url.startsWith("https://shell.cloud.google.com/"))
  );
}

export function buildConsoleLinks(services = [], projectId = "") {
  const pid = String(projectId || "").trim();
  const query = pid ? `?project=${encodeURIComponent(pid)}` : "";
  const seenPaths = new Set();
  const links = [];

  const list = Array.isArray(services) && services.length ? services : ["project"];
  for (const svc of list) {
    const info = getServiceInfo(svc);
    if (seenPaths.has(info.consolePath)) continue;
    seenPaths.add(info.consolePath);
    const url = `https://console.cloud.google.com/${info.consolePath}${query}`;
    if (isAllowedConsoleUrl(url)) {
      links.push({
        label: `${info.label} ↗`,
        url,
        color: info.color,
        icon: getServiceIconPath(info.key),
      });
    }
    if (links.length >= 4) break;
  }
  return links;
}

export function buildInspectCommands(services = [], projectId = "", region = "us-central1") {
  const pid = String(projectId || "").trim() || "<PROJECT_ID>";
  const reg = String(region || "").trim() || "us-central1";
  const seen = new Set();
  const cmds = [];

  const list = Array.isArray(services) && services.length ? services : ["project"];
  for (const svc of list) {
    const info = getServiceInfo(svc);
    for (const tpl of info.inspectCmds || []) {
      const cmd = tpl.replace(/\{project\}/g, pid).replace(/\{region\}/g, reg);
      if (!seen.has(cmd)) {
        seen.add(cmd);
        cmds.push(cmd);
      }
    }
  }
  return cmds.slice(0, 6);
}

export function buildFallbackBattleCallout({
  event = "encounter",
  monName = "Wild CloudMon",
  services = [],
  trial = 0,
  maxTrials = 4,
} = {}) {
  const primary = getServiceInfo((services && services[0]) || "gcp");
  if (event === "setup_ready") {
    return `Lab READY! Inspect ${primary.label} (${primary.domain}), fix the drift, and unleash ${primary.buddyMove}!`;
  }
  if (event === "attack_pass") {
    return `Direct hit! Pikachu's ${primary.buddyMove} broke ${monName}'s shield and secured the ${primary.label} catch!`;
  }
  if (event === "attack_fail") {
    return `${monName} countered with ${primary.enemyMove} (Trial ${trial}/${maxTrials})! Check ${primary.label} & the Pytest log.`;
  }
  return `A wild ${monName} (${primary.label} · ${primary.domain}) appeared! Prepare the GCP Lab to battle.`;
}

const CONCEPT_SUMMARIES = {
  run: "Cloud Run runs stateless containers on HTTPS endpoints with configurable IAM invoker permissions, ingress rules, and environment/secret bindings.",
  scheduler: "Cloud Scheduler manages recurring cron jobs that trigger Cloud Run or Pub/Sub targets using OIDC or OAuth service accounts.",
  iam: "Cloud IAM controls who (principals) has what access (roles) on which resources — always prefer least-privilege resource-level bindings.",
  storage: "Cloud Storage stores objects in buckets with uniform bucket-level access, public access prevention, IAM policies, and lifecycle rules.",
  pubsub: "Pub/Sub decouples publishers and subscribers via topics and subscriptions with configurable ack deadlines, retries, and dead-letter topics.",
  vpc: "VPC Networks isolate resources into regional subnets with custom IP ranges, firewall rules, and Private Google Access.",
  compute: "Compute Engine provisions VMs with attached service accounts, metadata, shielded VM settings, and firewall tags.",
  bigquery: "BigQuery is a serverless analytics warehouse supporting partitioned/clustered tables, datasets, and dataset/view IAM access.",
  firestore: "Cloud Firestore is a serverless NoSQL document database using collections, documents, security rules, and composite indexes.",
  secretmanager: "Secret Manager securely stores sensitive values in versioned secrets with IAM secretAccessor permissions.",
  monitoring: "Cloud Monitoring tracks metrics, uptime checks, and alerting policies to detect availability or latency issues.",
  logging: "Cloud Logging collects audit and application logs and routes matching entries via log sinks.",
  workflows: "Cloud Workflows orchestrates multi-step GCP and HTTP API calls with retries and state.",
  gke: "GKE manages Kubernetes clusters using Autopilot/Standard nodes and Workload Identity.",
  kms: "Cloud KMS manages cryptographic keys in key rings for Customer-Managed Encryption Keys (CMEK) and rotation.",
  cloudbuild: "Cloud Build runs serverless CI/CD builds and pushes images using dedicated build service accounts.",
  artifactregistry: "Artifact Registry hosts private container and package repositories with IAM permissions.",
  sql: "Cloud SQL runs managed PostgreSQL/MySQL with private IP networking, SSL enforcement, and IAM auth.",
  spanner: "Cloud Spanner provides globally distributed strongly consistent relational databases.",
  functions: "Cloud Functions runs event-driven serverless functions triggered by HTTP, Pub/Sub, or Cloud Storage.",
  eventarc: "Eventarc routes CloudEvents from audit logs and Pub/Sub to Cloud Run targets.",
  agentplatform: "Gemini Enterprise Agent Platform (formerly Vertex AI) builds, scales, and governs Gemini/Gemma AI agents, Model Garden, and custom ML workloads.",
  project: "GCP Projects group APIs, IAM policies, billing, and resources in an isolated boundary.",
  dns: "Cloud DNS manages public and private DNS zones and record sets.",
  loadbalancing: "Cloud Load Balancing distributes traffic across backend services using URL maps and health checks.",
  cdn: "Cloud CDN caches HTTP(S) responses at Google's global edge.",
  nat: "Cloud NAT lets private VMs without external IPs make outbound internet requests.",
  armor: "Cloud Armor attaches WAF and DDoS security policies to external Load Balancers.",
};

function extractFailureHint(failureDetail) {
  const lines = String(failureDetail || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^[=_\-\s]{4,}$/.test(l));
  const eLines = lines
    .filter((l) => /^E\s{1,}/.test(l))
    .map((l) => l.replace(/^E\s+/, "").trim())
    .filter(Boolean);
  if (eLines.length > 0) {
    return eLines.slice(-2).join(" | ").slice(0, 320);
  }
  const keyLine =
    lines.find((l) => /^(FAILED|ERROR)\s+|AssertionError|NotFound|Forbidden|PermissionDenied|BadRequest|mismatch|expected/i.test(l)) ||
    lines[lines.length - 1] ||
    "";
  return keyLine.replace(/^E\s+/, "").slice(0, 320);
}

export function buildOfflineGcpCoachReply({
  services = [],
  taskTitle = "",
  challengeMd = "",
  instructionMd = "",
  guideUnlocked = false,
  failureDetail = "",
  question = "",
  kind = "",
} = {}) {
  const infos = (Array.isArray(services) && services.length ? services : ["gcp"]).map(getServiceInfo);
  const labels = infos.map((i) => `${i.label} (${i.domain})`).join(", ");
  const q = String(question || "").toLowerCase();
  const isFailureQuery =
    kind === "failure" || q.includes("fail") || q.includes("error") || q.includes("decode") || q.includes("check");

  const briefSummary = String(challengeMd || "")
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);

    if (isFailureQuery) {
      if (!String(failureDetail || "").trim()) {
        return "Attack with your partner's move first — if a check fails, I'll decode the exact error log right here.";
      }
    const hint = extractFailureHint(failureDetail);
    const guideNote =
      guideUnlocked && instructionMd
        ? " Compare your Console settings against the Unlocked Detailed Guide tab."
        : " Compare your Console settings against the Challenge Brief target values.";
    return `Your last check failed on ${labels}: "${hint}".${guideNote}`;
  }

  const summaries = infos
    .map((i) => CONCEPT_SUMMARIES[i.key] || `${i.label} (${i.domain}) manages cloud resources for this mission.`)
    .slice(0, 2)
    .join(" ");
  const briefCtx = briefSummary ? ` Mission focus: ${briefSummary}${briefSummary.length >= 220 ? "..." : ""}` : "";
  const unlockedCtx =
    guideUnlocked && instructionMd
      ? " (Detailed Guide is unlocked — open the Detailed Guide tab or ask Gemma 4 about any specific Console step.)"
      : "";
  return `${taskTitle ? `${taskTitle} — ` : ""}${summaries}${briefCtx}${unlockedCtx}`;
}
