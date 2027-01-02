// ===========================================================================
// Trilingual GCP Concept Flashcard Summaries (`web-game/gcp-concept-i18n.js`)
//   - Keyed by concept `id` (1-to-1 with all 101 entries in `gcp-world-data.js`).
//   - `zh-HK`: Natural spoken Hong Kong Cantonese with standard English GCP terms.
//   - `zh-TW`: Clean Standard Traditional Chinese Mandarin (zero Cantonese-only chars).
// ===========================================================================

export const CONCEPT_SUMMARIES_I18N = Object.freeze({
  // G/F cloudstarter (12) — Ingress & Edge
  "cloudstarter-item-1": Object.freeze({
    "zh-HK": "Cloud DNS 透過全球 Anycast 邊緣節點提供權威 DNS 記錄，仲有 100% SLA 可用性保障。",
    "zh-TW": "Cloud DNS 透過全球 Anycast 邊緣節點提供權威 DNS 記錄，並具備 100% SLA 可用性保障。",
  }),
  "cloudstarter-item-2": Object.freeze({
    "zh-HK": "一個 Anycast IP 會經 Google 全球網絡，將 HTTP(S) 流量自動路由去最近而且健康嘅區域後端。",
    "zh-TW": "單一 Anycast IP 會透過 Google 全球網路，將 HTTP(S) 流量自動路由至最近且健康的區域後端。",
  }),
  "cloudstarter-item-3": Object.freeze({
    "zh-HK": "Cloud Armor 會喺 Google 邊緣直接擋住 Layer 7 DDoS、SQLi 同 XSS 攻擊，唔畀惡意請求接觸到你嘅後端。",
    "zh-TW": "Cloud Armor 會在 Google 邊緣直接攔截 Layer 7 DDoS、SQLi 與 XSS 攻擊，防止惡意請求觸及後端服務。",
  }),
  "cloudstarter-item-4": Object.freeze({
    "zh-HK": "Cloud CDN 會將靜態資源同可快取嘅 API 回應存喺全球邊緣 PoP 節點，大幅減低延遲同源站出口成本。",
    "zh-TW": "Cloud CDN 會將靜態資源與可快取的 API 回應快取於全球邊緣 PoP 節點，有效降低延遲並減少源站出口費用。",
  }),
  "cloudstarter-item-5": Object.freeze({
    "zh-HK": "按照 IAM 最小權限原則，應該喺最細嘅資源範圍（例如 project、bucket 或 service）授權預定義或自訂角色，避免亂畀 Owner 或 Editor 權限。",
    "zh-TW": "依據 IAM 最小權限原則，應在最小資源範圍（專案、儲存桶或服務）授予預先定義或自訂角色，而非使用 Owner 或 Editor 基本角色。",
  }),
  "cloudstarter-item-6": Object.freeze({
    "zh-HK": "Apigee 透過 OAuth2 驗證、Spike Arrest 流量限速同開發者門戶分析，全方位保護企業級 API。",
    "zh-TW": "Apigee 透過 OAuth2 驗證、突發流量限制（Spike Arrest）以及開發者入口網站分析，全面保護企業級 API。",
  }),
  "cloudstarter-item-7": Object.freeze({
    "zh-HK": "區域級 Cloud SQL HA 會喺另一個可用區維持同步備援節點，一旦主節點故障就會自動切換。",
    "zh-TW": "區域級 Cloud SQL 高可用性（HA）會在次要可用區維護同步待命副本，於主節點故障時自動進行容錯移轉。",
  }),
  "cloudstarter-item-8": Object.freeze({
    "zh-HK": "Load Balancer 健康檢查探針會自動排空唔健康嘅實例，並將流量轉移去健康嘅可用區。",
    "zh-TW": "負載平衡器的健康狀態檢查探針會自動排除異常實例，並將流量轉移至健康的可用區。",
  }),
  "cloudstarter-item-9": Object.freeze({
    "zh-HK": "有時限嘅加密權杖（Signed URLs 同 Signed Cookies）可以授權存取 Cloud CDN 嘅私人快取媒體，唔使公開成個 bucket。",
    "zh-TW": "具備時效性的加密權杖（Signed URLs 與 Signed Cookies）可授予 Cloud CDN 私人快取媒體的存取權，無須公開整個儲存桶。",
  }),
  "cloudstarter-item-10": Object.freeze({
    "zh-HK": "DNSSEC 會用加密金鑰為 Cloud DNS 區域記錄數碼簽署，防止 DNS 欺騙同快取投毒攻擊。",
    "zh-TW": "DNSSEC 會使用加密金鑰簽署 Cloud DNS 區域記錄，有效防範 DNS 偽造與快取投毒攻擊。",
  }),
  "cloudstarter-item-11": Object.freeze({
    "zh-HK": "使用短期模擬憑證（Service Account Impersonation）代替下載長期有效嘅 JSON Service Account 金鑰，大幅減低洩漏風險。",
    "zh-TW": "使用短期模擬憑證（Service Account Impersonation）取代下載長期有效的 JSON 服務帳戶金鑰，以降低金鑰外洩風險。",
  }),
  "cloudstarter-item-12": Object.freeze({
    "zh-HK": "Cloud SQL Auth Proxy 會用 IAM 驗證連線權限並以 TLS 加密流量；資料庫登入係分開處理，可以用密碼或者設定 IAM 資料庫驗證。",
    "zh-TW": "Cloud SQL Auth Proxy 使用 IAM 授權連線並透過 TLS 加密傳輸；資料庫登入則分開處理，可使用資料庫密碼或設定 IAM 資料庫驗證。",
  }),

  // M/F B (3)
  "floor_mf_b-item-1": Object.freeze({
    "zh-HK": "Cloud Run 可以將實時流量按 10%、50% 到 100% 逐步分配去唔同嘅不可變容器版本，安全進行金絲雀發佈。",
    "zh-TW": "Cloud Run 可將即時流量依 10%、50% 至 100% 逐步分配至不可變容器修訂版本，安全執行金絲雀發布。",
  }),
  "floor_mf_b-item-2": Object.freeze({
    "zh-HK": "Cloud Storage 物件版本控制會自動保留舊版本，就算唔小心覆寫或者刪除檔案都可以即時還原。",
    "zh-TW": "Cloud Storage 物件版本控制會自動保留非現行版本，即使誤覆寫或誤刪除檔案也能輕鬆還原。",
  }),
  "floor_mf_b-item-3": Object.freeze({
    "zh-HK": "Cloud Scheduler 係全託管企業排程服務，可以定時觸發 Cloud Run、Pub/Sub 或 HTTP 目標，仲內建自動重試。",
    "zh-TW": "Cloud Scheduler 是全託管企業級排程服務，可定時呼叫 Cloud Run、Pub/Sub 或 HTTP 目標並具備自動重試機制。",
  }),

  // M/F C/D (3)
  "floor_mf_cd-item-1": Object.freeze({
    "zh-HK": "Managed Instance Groups (MIG) 會根據實例範本，喺多個可用區之間自動擴縮同自動修復相同設定嘅 Compute Engine VM。",
    "zh-TW": "託管執行個體群組（MIG）會依據執行個體範本，在多個可用區自動擴縮並自動修復相同規格的 Compute Engine 虛擬機器。",
  }),
  "floor_mf_cd-item-2": Object.freeze({
    "zh-HK": "Cloud Workflows 係無伺服器狀態機，可以串連 HTTP API、Cloud Run 同 BigQuery 工作，仲內建重試同錯誤處理。",
    "zh-TW": "Cloud Workflows 是無伺服器狀態機，能串接 HTTP API、Cloud Run 與 BigQuery 作業，並內建重試與錯誤處理機制。",
  }),
  "floor_mf_cd-item-3": Object.freeze({
    "zh-HK": "Cloud SQL Read Replicas 可以將大量讀取報表查詢分流去跨區域非同步唯讀副本，唔會拖慢主資料庫效能。",
    "zh-TW": "Cloud SQL 唯讀副本可將大量讀取的報表查詢分流至跨區域非同步唯讀副本，避免拖慢主資料庫效能。",
  }),

  // M/F IVE (4)
  "floor_mf_ive-item-1": Object.freeze({
    "zh-HK": "Organization Policy Constraints 可以集中強制執行安全護欄，例如喺全機構所有專案禁止 VM 使用外部 IP 或限制允許嘅 GCP 區域。",
    "zh-TW": "組織政策限制（Organization Policy Constraints）可集中強制執行治理規範，例如在所有專案中停用 VM 外部 IP 或限制允許部署的 GCP 區域。",
  }),
  "floor_mf_ive-item-2": Object.freeze({
    "zh-HK": "Uniform Bucket-Level Access 會停用舊式物件 ACL，令成個 Cloud Storage bucket 嘅權限全部由 IAM 統一管理。",
    "zh-TW": "統一儲存桶層級存取（Uniform Bucket-Level Access）會停用傳統物件 ACL，使整個 Cloud Storage 儲存桶權限統一由 IAM 管理。",
  }),
  "floor_mf_ive-item-3": Object.freeze({
    "zh-HK": "IAM 政策會由 Organization、Folders、Projects 到 Resources 向下繼承，而且權限係嚴格累加嘅。",
    "zh-TW": "IAM 政策會從組織、資料夾、專案一路向下繼承至個別資源，且允許權限採嚴格累加原則。",
  }),
  "floor_mf_ive-item-4": Object.freeze({
    "zh-HK": "IAM Deny Policies 可以明確禁止主體執行敏感操作（例如刪除 KMS 金鑰），就算佢哋原本擁有較大嘅允許角色都會被擋住。",
    "zh-TW": "IAM 拒絕政策（Deny Policies）可明確禁止主體執行敏感操作（如刪除 KMS 金鑰），即使該主體擁有較廣泛的允許角色亦然。",
  }),

  // 1/F route1 (12) — Serverless & Event-Driven
  "route1-item-1": Object.freeze({
    "zh-HK": "Cloud Run 喺閒置時會自動將無狀態容器縮減到零實例，你只需要為實際處理請求嘅 CPU 同記憶體付費。",
    "zh-TW": "Cloud Run 在閒置時會自動將無狀態容器縮減至零個實例，您僅需為實際處理請求的 CPU 與記憶體資源付費。",
  }),
  "route1-item-2": Object.freeze({
    "zh-HK": "Pub/Sub 透過持久化訊息儲存喺全球範圍解耦發佈者同訂閱者，提供至少一次送達，所以消費者應該設計成具冪等性。",
    "zh-TW": "Pub/Sub 透過持久化訊息儲存於全球範圍解耦發布者與訂閱者，提供至少一次傳遞保證，因此消費者應設計為具冪等性。",
  }),
  "route1-item-3": Object.freeze({
    "zh-HK": "Pub/Sub Dead-Letter Topics 會喺訊息達到最大重試次數後，自動將屢次失敗嘅訊息轉發去另一個主題方便排查。",
    "zh-TW": "Pub/Sub 死信主題（Dead-Letter Topics）會在訊息達到最大傳遞次數後，自動將持續失敗的訊息轉送至獨立主題供檢查分析。",
  }),
  "route1-item-4": Object.freeze({
    "zh-HK": "Eventarc 會用標準 CloudEvents 格式，將 Cloud Audit Logs、Cloud Storage 上載事件同 Pub/Sub 觸發器直接路由去 Cloud Run。",
    "zh-TW": "Eventarc 採用標準 CloudEvents 格式，將 Cloud Audit Logs、Cloud Storage 上傳事件及 Pub/Sub 觸發條件直接路由至 Cloud Run。",
  }),
  "route1-item-5": Object.freeze({
    "zh-HK": "每個 Cloud Run 容器實例最多可以同時處理 1,000 個並發請求，大幅減少冷啟動次數同帳單成本。",
    "zh-TW": "每個 Cloud Run 容器實例最多可同時處理 1,000 個並行請求，能顯著減少冷啟動次數並降低費用。",
  }),
  "route1-item-6": Object.freeze({
    "zh-HK": "Cloud Run Functions (2nd Gen) 底層由 Cloud Run 驅動，支援更長逾時時間、更高並發量同原生 Eventarc 整合。",
    "zh-TW": "Cloud Run Functions（第 2 代）以 Cloud Run 為底層架構，提供更長的逾時時間、更高的並行處理能力以及原生 Eventarc 整合。",
  }),
  "route1-item-7": Object.freeze({
    "zh-HK": "Cloud Storage 生命週期規則可以自動將舊物件由 Standard 轉移到 Nearline、Coldline 或 Archive 儲存層，幫手慳錢。",
    "zh-TW": "Cloud Storage 生命週期規則可自動將隨時間老化的物件從 Standard 轉換至 Nearline、Coldline 或 Archive 儲存類別，以最佳化成本。",
  }),
  "route1-item-8": Object.freeze({
    "zh-HK": "為對延遲敏感嘅 API 設定 Cloud Run Minimum Instances，可以長駐預熱實例，避免流量突增時出現冷啟動延遲。",
    "zh-TW": "為對延遲敏感的 API 設定 Cloud Run 最小實例數（Minimum Instances），可維持預熱實例以消除流量突增時的冷啟動延遲。",
  }),
  "route1-item-9": Object.freeze({
    "zh-HK": "Cloud Run Jobs 可以按排程執行容器化批次任務，跑完即停，完全唔使管理長期運行嘅背景 VM。",
    "zh-TW": "Cloud Run Jobs 可依排程執行執行完畢即結束的容器化批次任務，無須管理常駐的背景虛擬機器。",
  }),
  "route1-item-10": Object.freeze({
    "zh-HK": "Pub/Sub 支援 Ordering Keys 保證同一鍵值嘅訊息順序，亦可以喺訂閱層過濾訊息，避免喚醒唔相關嘅服務。",
    "zh-TW": "Pub/Sub 透過排序金鑰（Ordering Keys）保證單一金鑰的訊息順序，並在訂閱層級過濾訊息，避免喚醒不必要的服務。",
  }),
  "route1-item-11": Object.freeze({
    "zh-HK": "Dual-Region 配合 Turbo Replication 可以將 Cloud Storage bucket 跨兩個指定區域複製，達到 15 分鐘 RPO，保障關鍵資料持久性。",
    "zh-TW": "雙區域（Dual-Region）搭配加速複製（Turbo Replication）可將 Cloud Storage 儲存桶跨兩個指定區域複寫，提供 15 分鐘 RPO 以確保關鍵資料持久性。",
  }),
  "route1-item-12": Object.freeze({
    "zh-HK": "當 Cloud Audit Logs 出現特定 GCP IAM 或 BigQuery API 呼叫時，Eventarc 可以自動觸發修復流程或者發出通知。",
    "zh-TW": "每當 Cloud Audit Logs 記錄到特定的 GCP IAM 或 BigQuery API 呼叫時，即可透過事件觸發自動化修復作業或即時通知。",
  }),

  // 2/F floor_2f (11) — VPC & Hybrid Networking
  "floor_2f-item-1": Object.freeze({
    "zh-HK": "單一個 GCP VPC 可以橫跨全球，而每個子網（subnet）屬於單一區域，並且自動涵蓋該區域入面所有可用區。",
    "zh-TW": "單一 GCP VPC 可橫跨全球，而每個子網路（subnet）歸屬於單一區域，並涵蓋該區域內的所有可用區。",
  }),
  "floor_2f-item-2": Object.freeze({
    "zh-HK": "VPC Network Peering 用私人 RFC 1918 IP 直接連接兩個 VPC（例如 hkdi-vpc 同 ive-lwl-vpc），完全唔經公網，但對等連線唔具傳遞性。",
    "zh-TW": "VPC 網路對等互連（VPC Network Peering）透過私有 RFC 1918 IP 連接兩個 VPC（如 hkdi-vpc 與 ive-lwl-vpc），不經過公用網際網路，且對等互連不具傳遞性。",
  }),
  "floor_2f-item-3": Object.freeze({
    "zh-HK": "Cloud NAT 令冇外部 IP 嘅 VM 都可以安全對外下載更新或者呼叫外部 API，同時擋住所有未經請求嘅入站流量。",
    "zh-TW": "Cloud NAT 讓沒有外部 IP 位址的虛擬機器能安全對外下載修補程式並存取外部 API，同時封鎖所有未經請求的傳入流量。",
  }),
  "floor_2f-item-4": Object.freeze({
    "zh-HK": "Shared VPC 畀中央網絡團隊喺單一 Host Project 統一管理子網同防火牆，而應用團隊就喺 Service Projects 部署工作負載。",
    "zh-TW": "共用 VPC（Shared VPC）讓中央網路團隊在單一主專案（Host Project）統一管理子網路與防火牆，應用程式團隊則在服務專案（Service Projects）中部署工作負載。",
  }),
  "floor_2f-item-5": Object.freeze({
    "zh-HK": "Internal Application Load Balancer 基於 Envoy，喺 VPC 入面私密分發內部微服務嘅 HTTP(S) 流量，完全唔會暴露喺公網。",
    "zh-TW": "內部應用程式負載平衡器以 Envoy 為基礎，在 VPC 內部私密分發微服務之間的 HTTP(S) 流量，不會對公用網際網路暴露。",
  }),
  "floor_2f-item-6": Object.freeze({
    "zh-HK": "VPC 防火牆規則具狀態性，按優先級數字由細到大評估，而且可以用 Service Account 或網絡標籤指定套用嘅 VM。",
    "zh-TW": "VPC 防火牆規則具備狀態感知能力，依優先權數字由小到大套用，並可透過服務帳戶或網路標記指定目標虛擬機器。",
  }),
  "floor_2f-item-7": Object.freeze({
    "zh-HK": "Private Cloud DNS Zones 只會喺獲得授權嘅 VPC 網絡入面解析內部服務主機名（例如 api.lwl.internal）。",
    "zh-TW": "私人 Cloud DNS 區域僅在獲得授權的 VPC 網路內部解析內部服務主機名稱（例如 api.lwl.internal）。",
  }),
  "floor_2f-item-8": Object.freeze({
    "zh-HK": "Private Google Access 令只有內部 IP 嘅 VM 可以經 Google 私人骨幹網絡存取 Storage、BigQuery 同 Artifact Registry 等 Google Cloud API。",
    "zh-TW": "私人 Google 存取權（Private Google Access）讓僅具內部 IP 的虛擬機器能透過 Google 私有骨幹網路存取 Storage、BigQuery 與 Artifact Registry 等 Google Cloud API。",
  }),
  "floor_2f-item-9": Object.freeze({
    "zh-HK": "HA VPN 提供 99.99% SLA，透過雙介面備援 IPsec 隧道配合 Cloud Router BGP 動態路由，將地端校園網絡連接到 GCP。",
    "zh-TW": "高可用性 VPN（HA VPN）提供 99.99% SLA，透過雙介面備援 IPsec 通道搭配 Cloud Router BGP 動態路由，將地端校園網路安全連接至 GCP。",
  }),
  "floor_2f-item-10": Object.freeze({
    "zh-HK": "Direct VPC Egress 可以將無伺服器 Cloud Run 嘅出站流量直接送入 VPC 子網，唔需要再額外維護 VPC Access Connector。",
    "zh-TW": "Direct VPC Egress 可將無伺服器 Cloud Run 的傳出流量直接送入 VPC 子網路，無須額外部署 VPC 存取連接器。",
  }),
  "floor_2f-item-11": Object.freeze({
    "zh-HK": "VPC Flow Logs 每 5 秒抽樣記錄 VM 網絡流量，幫你審計跨子網延遲、防火牆攔截同異常對外傳輸。",
    "zh-TW": "VPC 流量記錄（VPC Flow Logs）每 5 秒取樣一次虛擬機器網路流量，協助稽核跨子網路延遲、防火牆丟棄封包與異常傳出流量。",
  }),

  // 3/F harbor LW3 (4) — Compute, Containers & Cloud Innovation
  "harbor-item-1": Object.freeze({
    "zh-HK": "GKE Autopilot 由 Google 全權負責節點佈建、安全修補同資源排程，你只需要為實際運行嘅 Pod CPU 同記憶體付費。",
    "zh-TW": "GKE Autopilot 由 Google 全權管理節點佈建、安全性修補與資源最佳化配置，您只需為實際執行的 Pod CPU 與記憶體付費。",
  }),
  "harbor-item-2": Object.freeze({
    "zh-HK": "Cloud Build 係無伺服器 CI/CD 服務，可以根據宣告式 cloudbuild.yaml 流程建置容器映像、跑測試同自動部署到 GKE 或 Cloud Run。",
    "zh-TW": "Cloud Build 是無伺服器 CI/CD 服務，能依據宣告式 cloudbuild.yaml 管線建置容器映像、執行測試並自動部署至 GKE 或 Cloud Run。",
  }),
  "harbor-item-3": Object.freeze({
    "zh-HK": "GKE Workload Identity Federation 會直接將 Kubernetes ServiceAccount 綁定去 IAM Service Account，完全唔使匯出 JSON 金鑰。",
    "zh-TW": "GKE Workload Identity Federation 直接將 Kubernetes ServiceAccount 繫結至 IAM 服務帳戶，完全無須匯出 JSON 金鑰檔。",
  }),
  "harbor-item-4": Object.freeze({
    "zh-HK": "Artifact Registry 漏洞掃描會喺部署之前自動檢查 Docker 容器映像同程式語言套件有冇作業系統 CVE 安全漏洞。",
    "zh-TW": "Artifact Registry 弱點掃描會在部署前自動檢查 Docker 容器映像與語言套件是否含有作業系統 CVE 安全漏洞。",
  }),

  // 4/F lw4 (4)
  "lw4-item-1": Object.freeze({
    "zh-HK": "Spot VMs 可以為容錯批次任務同無狀態工作節點慳返 60% 至 91% 嘅 Compute Engine 費用，只要程式能優雅處理短時間搶佔通知就得。",
    "zh-TW": "Spot VM 可為具容錯能力的批次作業與無狀態工作負載節省 60% 至 91% 的 Compute Engine 費用，僅需優雅處理短暫的先佔通知即可。",
  }),
  "lw4-item-2": Object.freeze({
    "zh-HK": "Shielded VMs 利用 Secure Boot 同 vTPM 度量完整性驗證，保護 Compute Engine 實例免受 Rootkit 同開機層級惡意程式入侵。",
    "zh-TW": "受保護的虛擬機器（Shielded VMs）透過安全開機（Secure Boot）與 vTPM 完整性量測，保護 Compute Engine 實例免於 Rootkit 與開機層級惡意軟體攻擊。",
  }),
  "lw4-item-3": Object.freeze({
    "zh-HK": "Cloud Shell 係瀏覽器即時開啟嘅 Debian 開發環境，預載咗 gcloud、kubectl 同 terraform，仲附帶 5 GB 持久化 $HOME 空間。",
    "zh-TW": "Cloud Shell 是可透過瀏覽器存取的 Debian 開發環境，預先安裝了 gcloud、kubectl 與 terraform，並提供 5 GB 持久化 $HOME 儲存空間。",
  }),
  "lw4-item-4": Object.freeze({
    "zh-HK": "Compute Engine 支援即時遷移（Live Migration），喺實體主機維護更新期間無縫搬遷運行緊嘅 VM，完全唔需要重啟。",
    "zh-TW": "Compute Engine 支援即時遷移（Live Migration），在基礎架構主機維護期間可無縫遷移執行中的虛擬機器，無須重新開機。",
  }),

  // 5/F lw5 (4)
  "lw5-item-1": Object.freeze({
    "zh-HK": "Binary Authorization 係部署閘道，會強制要求容器映像具備加密建置證明，先至准許部署到 GKE 或 Cloud Run 生產環境。",
    "zh-TW": "Binary Authorization 部署閘道要求容器映像必須具備加密建置證明，才允許部署至 GKE 或 Cloud Run 正式環境。",
  }),
  "lw5-item-2": Object.freeze({
    "zh-HK": "HPA 會根據 CPU 或自訂指標自動調整 Pod 副本數量，而 VPA 就會自動微調容器嘅 CPU 同記憶體資源請求量。",
    "zh-TW": "水平 Pod 自動調度器（HPA）會依據 CPU 或自訂指標調整副本數量，而垂直 Pod 自動調度器（VPA）則自動最佳化容器的 CPU 與記憶體請求值。",
  }),
  "lw5-item-3": Object.freeze({
    "zh-HK": "Cloud Deploy 提供宣告式漸進發佈管線，管理由 dev、staging 到 prod 嘅升級流程，支援審批關卡同一鍵回滾。",
    "zh-TW": "Cloud Deploy 管理從 dev、staging 到 prod 的宣告式漸進交付管線，並提供核准關卡與一鍵復原功能。",
  }),
  "lw5-item-4": Object.freeze({
    "zh-HK": "GKE Gateway API 係 Kubernetes 原生嘅 Ingress 繼任方案，支援多叢集路由、標頭比對同權重金絲雀分流。",
    "zh-TW": "GKE Gateway API 是 Kubernetes 原生的 Ingress 繼任標準，支援多叢集路由、標頭比對以及權重式金絲雀流量分配。",
  }),

  // 6/F lw6 (4)
  "lw6-item-1": Object.freeze({
    "zh-HK": "啟用 Cloud NAT 動態連接埠分配同 NAT 轉換日誌，可以喺突發大量出站流量下避免 SNAT 連接埠耗盡。",
    "zh-TW": "啟用 Cloud NAT 動態連接埠配置與 NAT 轉譯記錄，可在突發大量傳出流量時避免 SNAT 連接埠耗盡。",
  }),
  "lw6-item-2": Object.freeze({
    "zh-HK": "承諾使用折扣（CUD）畀你承諾 1 年或 3 年穩定嘅 Compute、GKE 或 Cloud Run 用量，換取高達 57% 嘅可預測成本優惠。",
    "zh-TW": "承諾使用折扣（CUD）讓您承諾 1 年或 3 年穩定的 Compute、GKE 或 Cloud Run 支出，以換取最高達 57% 的可預測成本節省。",
  }),
  "lw6-item-3": Object.freeze({
    "zh-HK": "Packet Mirroring 會將 VPC 子網流量複製去內部安全收集設備做 IDS/IPS 深度檢測，而且唔會增加原本網絡延遲。",
    "zh-TW": "封包鏡像（Packet Mirroring）會將 VPC 子網路流量複製至內部安全收集設備進行 IDS/IPS 深度檢測，且不會增加既有連線延遲。",
  }),
  "lw6-item-4": Object.freeze({
    "zh-HK": "Cloud Storage Autoclass 會根據每個物件嘅實際存取頻率，自動喺熱儲存同冷儲存類別之間搬移資料。",
    "zh-TW": "Cloud Storage Autoclass 會依據個別物件的存取模式，自動在熱儲存與冷儲存類別之間遷移資料。",
  }),

  // 6M/F lw6m (4)
  "lw6m-item-1": Object.freeze({
    "zh-HK": "Cloud Spanner 結合 GPS 同原子鐘（TrueTime）嚴格限制全球時間誤差，實現跨洲級別嘅外部強一致性。",
    "zh-TW": "Cloud Spanner 結合 GPS 與原子鐘（TrueTime）嚴格界定全球時間誤差上限，實現跨洲際的外部強一致性。",
  }),
  "lw6m-item-2": Object.freeze({
    "zh-HK": "Firestore 係無伺服器文件資料庫，可以即時推送快照更新去手機同網頁客戶端，仲支援離線排隊寫入。",
    "zh-TW": "Firestore 是無伺服器文件資料庫，可向行動與網頁用戶端即時推送快照更新，並支援離線寫入佇列同步。",
  }),
  "lw6m-item-3": Object.freeze({
    "zh-HK": "Dataflow 係無伺服器 Apache Beam 執行引擎，統一處理串流同批次資料，支援自動擴縮、事件時間視窗同遲到資料水位線。",
    "zh-TW": "Dataflow 是無伺服器 Apache Beam 執行平台，統一支援串流與批次處理，具備自動擴縮、事件時間視窗與延遲資料浮水印機制。",
  }),
  "lw6m-item-4": Object.freeze({
    "zh-HK": "Cloud Composer 係全託管 Apache Airflow 服務，可以用 Python 定義複雜嘅多步驟 DAG，編排 BigQuery、Dataproc 同 Dataflow 工作。",
    "zh-TW": "Cloud Composer 是全託管 Apache Airflow 服務，可透過 Python 任務定義編排橫跨 BigQuery、Dataproc 與 Dataflow 的複雜多步驟 DAG。",
  }),

  // 7/F forest (12) — Data, Analytics & Security
  "forest-item-1": Object.freeze({
    "zh-HK": "BigQuery 採用欄式儲存（Capacitor），只會讀取 SQL 查詢真正用到嘅欄位，大幅減少掃描位元組數同查詢延遲。",
    "zh-TW": "BigQuery 採用欄式儲存（Capacitor），僅讀取 SQL 查詢所參照的欄位，大幅降低掃描資料量與查詢延遲。",
  }),
  "forest-item-2": Object.freeze({
    "zh-HK": "BigQuery 透過日期分區（Partitioning）同高基數篩選鍵叢集化（Clustering），可以將 PB 級資料表修剪到只掃描幾 MB。",
    "zh-TW": "BigQuery 透過依日期分區（Partitioning）與依高基數篩選鍵叢集化（Clustering），可將 PB 級資料表裁剪至僅掃描數 MB。",
  }),
  "forest-item-3": Object.freeze({
    "zh-HK": "BigQuery Authorized Views 同資料列層級安全性，可以安全咁向各部門分享篩選後嘅分析數據，同時隱藏底層原始 PII 資料表。",
    "zh-TW": "BigQuery 授權檢視表（Authorized Views）與資料列層級安全性可跨部門安全分享篩選後的分析結果，無須暴露底層原始個人識別資訊（PII）資料表。",
  }),
  "forest-item-4": Object.freeze({
    "zh-HK": "Secret Manager 會靜態加密儲存 API 金鑰同資料庫密碼，並提供版本化存取審計日誌同 Pub/Sub 自動輪換掛鉤。",
    "zh-TW": "Secret Manager 會以靜態加密方式儲存 API 金鑰與資料庫密碼，並具備版本化存取稽核記錄與 Pub/Sub 自動輪換通知。",
  }),
  "forest-item-5": Object.freeze({
    "zh-HK": "客戶自管加密金鑰（CMEK）畀你喺 Cloud KMS 自主掌控 BigQuery、Storage 同 Cloud SQL 資料嘅金鑰生命週期、輪換同即時撤銷。",
    "zh-TW": "客戶自管加密金鑰（CMEK）讓您在 Cloud KMS 中自主控制 BigQuery、Storage 與 Cloud SQL 資料的金鑰生命週期、輪換排程與即時撤銷。",
  }),
  "forest-item-6": Object.freeze({
    "zh-HK": "VPC Service Controls 會喺 BigQuery 同 Cloud Storage 外圍建立防資料外洩邊界，就算憑證被盜都無法將資料複製出去。",
    "zh-TW": "VPC Service Controls 會在 BigQuery 與 Cloud Storage 周圍建立資料外洩防護邊界，即使憑證遭竊也無法將資料複製到邊界之外。",
  }),
  "forest-item-7": Object.freeze({
    "zh-HK": "將資料集存喺 Cloud Storage 而唔係 HDFS，Dataproc 臨時 Spark 同 Hadoop 叢集就可以 90 秒內啟動，跑完即關機慳錢。",
    "zh-TW": "將資料集存放於 Cloud Storage 而非 HDFS，可讓 Dataproc 臨時 Spark 與 Hadoop 叢集在 90 秒內啟動，作業完成後立即關閉以節省成本。",
  }),
  "forest-item-8": Object.freeze({
    "zh-HK": "BigQuery ML 畀你直接喺 BigQuery 入面用標準 SQL 訓練預測、分類同 LLM 推論模型，唔使搬移大量資料。",
    "zh-TW": "BigQuery ML 讓您直接使用標準 SQL 在 BigQuery 資料庫內訓練預測、分類與大型語言模型（LLM）推論模型。",
  }),
  "forest-item-9": Object.freeze({
    "zh-HK": "Firestore 可以用複合索引加速多欄位查詢，同時配合 TTL 政策自動清除過期嘅工作階段文件。",
    "zh-TW": "Firestore 可透過複合索引加速多欄位查詢，並搭配存留時間（TTL）政策自動清除過期的工作階段文件。",
  }),
  "forest-item-10": Object.freeze({
    "zh-HK": "Cloud HSM 會喺 Google 管理嘅專用硬體安全模組入面產生同儲存符合 FIPS 140-2 Level 3 認證嘅加密金鑰。",
    "zh-TW": "Cloud HSM 會在 Google 託管的專屬硬體安全模組中產生並儲存通過 FIPS 140-2 Level 3 驗證的加密金鑰。",
  }),
  "forest-item-11": Object.freeze({
    "zh-HK": "BigQuery Storage Write API 支援高吞吐量串流寫入，具備精確一次（exactly-once）語意同結構驗證，直接寫入 BigQuery 資料表。",
    "zh-TW": "BigQuery Storage Write API 提供高吞吐量串流擷取能力，具備精確一次語意與結構描述驗證，可直接寫入 BigQuery 資料表。",
  }),
  "forest-item-12": Object.freeze({
    "zh-HK": "Sensitive Data Protection (DLP) 會喺資料寫入共享分析資料湖之前，自動偵測同遮罩信用卡號、香港身份證號碼同電郵地址。",
    "zh-TW": "敏感資料保護服務（DLP）會在資料進入共用分析資料湖之前，自動偵測並去識別化信用卡號、身份證字號與電子郵件地址。",
  }),

  // 8/F ridge (13) — Observability & SRE
  "ridge-item-1": Object.freeze({
    "zh-HK": "Cloud Monitoring SLO 消耗率警報會喺錯誤預算快耗盡、威脅到 99.9% SLO 時先通知 SRE，而唔係因為零碎嘅 CPU 飆升狂響。",
    "zh-TW": "Cloud Monitoring SLO 消耗率警報會在錯誤預算消耗速度威脅 99.9% SLO 時才通知 SRE，避免因雜訊般的 CPU 峰值而疲勞告警。",
  }),
  "ridge-item-2": Object.freeze({
    "zh-HK": "Cloud Logging 日誌指標可以將結構化 JSON 應用程式日誌，即時轉換成 Cloud Monitoring 儀表板同警報政策。",
    "zh-TW": "Cloud Logging 記錄型指標可將結構化 JSON 應用程式記錄即時轉換為 Cloud Monitoring 資訊主頁與警報政策。",
  }),
  "ridge-item-3": Object.freeze({
    "zh-HK": "Cloud Trace 會追蹤單一用戶請求橫跨 Load Balancer、Cloud Run 到 Firestore 嘅完整路徑，精準搵出尾端延遲樽頸。",
    "zh-TW": "Cloud Trace 會追蹤單一使用者請求橫跨負載平衡器、Cloud Run 至 Firestore 的完整時間區段，精準找出尾端延遲瓶頸。",
  }),
  "ridge-item-4": Object.freeze({
    "zh-HK": "Cloud Logging Sinks 可以低成本將長期安全同審計日誌路由去 BigQuery 做 SQL 調查，或者存入 Cloud Storage 符合合規要求。",
    "zh-TW": "Cloud Logging 接收器（Sinks）能以低成本將長期安全與稽核記錄路由至 BigQuery 進行 SQL 分析，或存入 Cloud Storage 以滿足合規保存需求。",
  }),
  "ridge-item-5": Object.freeze({
    "zh-HK": "全球正常運作時間檢查會從多個全球區域持續探測 HTTPS 端點，一旦發生跨區域故障就會即時發出警報。",
    "zh-TW": "全球正常運作時間檢查會從多個全球區域持續驗證 HTTPS 端點狀態，並在發生多區域故障時立即發出告警。",
  }),
  "ridge-item-6": Object.freeze({
    "zh-HK": "Cloud Audit Logs 入面，管理員活動日誌預設永遠開啟而且免費；資料存取日誌就應該按需要針對敏感嘅 Storage 或 BigQuery 資源選擇性開啟。",
    "zh-TW": "在 Cloud Audit Logs 中，管理員活動記錄預設永遠啟用且免費；資料存取記錄則應選擇性針對敏感的 Storage 或 BigQuery 資源啟用。",
  }),
  "ridge-item-7": Object.freeze({
    "zh-HK": "GKE 多可用區區域叢集會將 Kubernetes 控制平面複製到 3 個可用區，就算單一可用區中斷都唔會影響叢集 API 運作。",
    "zh-TW": "GKE 多可用區區域叢集會將 Kubernetes 控制平面複寫至 3 個可用區，即使單一可用區發生中斷，叢集 API 仍可持續運作。",
  }),
  "ridge-item-8": Object.freeze({
    "zh-HK": "Google Cloud Managed Service for Prometheus 支援即插即用 PromQL 指標收集，覆蓋 GKE 同 Cloud Run，唔使自己維護 Prometheus 伺服器。",
    "zh-TW": "Google Cloud Managed Service for Prometheus 提供隨插即用的 PromQL 指標收集，涵蓋 GKE 與 Cloud Run，無須自行維運 Prometheus 伺服器。",
  }),
  "ridge-item-9": Object.freeze({
    "zh-HK": "OpenTelemetry 係中立嘅開源 SDK，可以統一將應用程式嘅追蹤、指標同日誌直接匯出到 Cloud Trace 同 Cloud Monitoring。",
    "zh-TW": "OpenTelemetry 是供應商中立的統一檢測 SDK，可將追蹤、指標與記錄直接匯出至 Cloud Trace 與 Cloud Monitoring。",
  }),
  "ridge-item-10": Object.freeze({
    "zh-HK": "Error Reporting 會自動聚合 Cloud Run、GKE 同 Cloud Functions 嘅錯誤堆疊追蹤，一出現新異常就會即時通知你。",
    "zh-TW": "Error Reporting 會自動彙整 Cloud Run、GKE 與 Cloud Functions 的堆疊追蹤錯誤，並在出現新例外狀況時立即發出通知。",
  }),
  "ridge-item-11": Object.freeze({
    "zh-HK": "Pod Disruption Budgets 確保節點升級期間保持最少可用副本數量，並配合優雅處理 SIGTERM 訊號先排空流量再關停。",
    "zh-TW": "Pod 中斷預算（Pod Disruption Budgets）可確保節點升級期間維持最低可用副本數，並妥善處理 SIGTERM 訊號以在排空流量後優雅關閉。",
  }),
  "ridge-item-12": Object.freeze({
    "zh-HK": "透過 Cloud Logging Log Analytics，你可以直接用熟悉嘅 BigQuery SQL 語法查詢 TB 級嘅結構化日誌儲存桶。",
    "zh-TW": "透過 Cloud Logging 記錄分析（Log Analytics），您可以直接使用熟悉的 BigQuery SQL 語法查詢 TB 級的結構化記錄儲存桶。",
  }),
  "ridge-item-13": Object.freeze({
    "zh-HK": "Gemini Cloud Assist 可以喺事故排查期間自動摘要相關日誌異常、追蹤資料同設定變更，加快 SRE 搵出根本原因。",
    "zh-TW": "Gemini Cloud Assist 可於事件處理期間自動彙整關聯的記錄異常、追蹤資訊與設定差異，加速 SRE 團隊定位根本原因。",
  }),

  // 9/F sanctuary (11) — AI & Multi-Region Summit
  "sanctuary-item-1": Object.freeze({
    "zh-HK": "Vertex AI Grounding 會將 LLM 輸出錨定喺已驗證嘅企業文件同 Google Search 結果，大幅減少 AI 產生幻覺。",
    "zh-TW": "Vertex AI 基礎知識整合（Grounding）會將大型語言模型的輸出錨定於經驗證的企業文件與 Google 搜尋結果，大幅降低幻覺發生率。",
  }),
  "sanctuary-item-2": Object.freeze({
    "zh-HK": "Gemma 係 Google 輕量級開放權重模型，既可以經 WebGPU 或 LiteRT-LM 喺本機裝置運行，亦可以喺 Vertex AI GPU 同 TPU 上彈性擴展。",
    "zh-TW": "Gemma 是 Google 輕量級開放權重模型，既可透過 WebGPU 或 LiteRT-LM 在裝置端執行，也能於 Vertex AI 的 GPU 與 TPU 上彈性擴展。",
  }),
  "sanctuary-item-3": Object.freeze({
    "zh-HK": "Cloud Spanner 多區域雙活架構提供 99.999% 可用性，支援跨洲強一致 SQL 寫入同水平節點擴展。",
    "zh-TW": "Cloud Spanner 多區域雙活架構提供 99.999% 可用性，支援跨洲強一致性 SQL 寫入與水平節點擴展。",
  }),
  "sanctuary-item-4": Object.freeze({
    "zh-HK": "Terraform 畀你用受版本控制嘅 HCL 程式碼宣告 VPC、GKE 叢集、IAM 權限同 Cloud Run 服務，並將狀態檔安全存喺遠端 GCS。",
    "zh-TW": "Terraform 讓您以受版本控制的 HCL 程式碼宣告 VPC、GKE 叢集、IAM 繫結與 Cloud Run 服務，並將遠端狀態檔存放於 GCS。",
  }),
  "sanctuary-item-5": Object.freeze({
    "zh-HK": "Vertex AI Vector Search 可以喺數十億條多模態向量嵌入之中，以低於一毫秒嘅延遲完成近似最近鄰檢索，支援生產級 RAG。",
    "zh-TW": "Vertex AI Vector Search 能在數十億筆多模態向量嵌入中執行亞毫秒級近似最近鄰檢索，支援正式環境的檢索增強生成（RAG）。",
  }),
  "sanctuary-item-6": Object.freeze({
    "zh-HK": "Vertex AI Model Registry 同 Endpoints 支援微調模型版本管理、實時預測流量分流，以及持續監控特徵漂移。",
    "zh-TW": "Vertex AI 模型登錄（Model Registry）與端點支援微調模型的版本控制、即時預測流量分配，並能持續監控特徵漂移。",
  }),
  "sanctuary-item-7": Object.freeze({
    "zh-HK": "Vertex AI Pipelines 基於 Kubeflow，係可重現嘅無伺服器機器學習管線，自動化處理資料準備、訓練、評估關卡同模型部署。",
    "zh-TW": "Vertex AI Pipelines 以 Kubeflow 為基礎，提供可重現的無伺服器機器學習管線，自動化執行資料集準備、模型訓練、評估關卡與部署流程。",
  }),
  "sanctuary-item-8": Object.freeze({
    "zh-HK": "透過 INT4 4 位元量化技術，可以將 Gemma 模型權重壓縮入瀏覽器 OPFS 同 WebGPU 記憶體，實現零延遲嘅私密 NPC 對話。",
    "zh-TW": "4 位元量化（INT4）技術能將 Gemma 模型權重縮減並載入瀏覽器 OPFS 與 WebGPU 記憶體，實現零延遲且具隱私性的本機 NPC 對話。",
  }),
  "sanctuary-item-9": Object.freeze({
    "zh-HK": "喺 Spanner 設計主鍵要避免單調遞增序號，改用 UUIDv4 或位元反轉序列，先可以將寫入均勻分散到各個分片，避免熱點問題。",
    "zh-TW": "在 Spanner 中應避免使用單調遞增序號作為主鍵，改採 UUIDv4 或位元反轉序列以將寫入平均分散至各分片，防止熱點效應。",
  }),
  "sanctuary-item-10": Object.freeze({
    "zh-HK": "Infrastructure Manager 係 Google 託管嘅 Terraform 執行服務，會持續審計線上 GCP 資源有冇偏離你嘅 Git 原始設定。",
    "zh-TW": "Infrastructure Manager 是 Google 託管的 Terraform 執行服務，能持續稽核線上 GCP 資源是否偏離您的 Git 單一真實來源設定。",
  }),
  "sanctuary-item-11": Object.freeze({
    "zh-HK": "Vertex AI Feature Store 為離線 BigQuery 模型訓練同實時線上推論提供一致而且低延遲嘅機器學習特徵。",
    "zh-TW": "Vertex AI Feature Store 能在離線 BigQuery 訓練與即時線上推論之間，穩定提供一致且低延遲的機器學習特徵。",
  }),
});
