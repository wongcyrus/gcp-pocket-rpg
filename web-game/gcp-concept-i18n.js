// ===========================================================================
// Trilingual GCP Concept Flashcard Summaries (`web-game/gcp-concept-i18n.js`)
//   - Keyed by concept `id` (1-to-1 with all 101 entries in `gcp-world-data.js`).
//   - `zh-HK`: Natural spoken Hong Kong Cantonese with standard English GCP terms.
//   - `zh-CN`: Clean Simplified Chinese Mandarin (zero Traditional-only or Cantonese-only chars).
// ===========================================================================

export const CONCEPT_SUMMARIES_I18N = Object.freeze({
  // G/F cloudstarter (12) — Ingress & Edge
  "cloudstarter-item-1": Object.freeze({
    "zh-HK": "Cloud DNS 透過全球 Anycast 邊緣節點提供權威 DNS 記錄，仲有 100% SLA 可用性保障。",
    "zh-CN": "Cloud DNS 通过全球 Anycast 边缘节点提供权威 DNS 记录，并具备 100% SLA 可用性保障。",
  }),
  "cloudstarter-item-2": Object.freeze({
    "zh-HK": "一個 Anycast IP 會經 Google 全球網絡，將 HTTP(S) 流量自動路由去最近而且健康嘅區域後端。",
    "zh-CN": "单一 Anycast IP 会通过 Google 全球网络，将 HTTP(S) 流量自动路由至最近且健康的区域后端。",
  }),
  "cloudstarter-item-3": Object.freeze({
    "zh-HK": "Cloud Armor 會喺 Google 邊緣直接擋住 Layer 7 DDoS、SQLi 同 XSS 攻擊，唔畀惡意請求接觸到你嘅後端。",
    "zh-CN": "Cloud Armor 会在 Google 边缘直接拦截 Layer 7 DDoS、SQLi 与 XSS 攻击，防止恶意请求触及后端服务。",
  }),
  "cloudstarter-item-4": Object.freeze({
    "zh-HK": "Cloud CDN 會將靜態資源同可快取嘅 API 回應存喺全球邊緣 PoP 節點，大幅減低延遲同源站出口成本。",
    "zh-CN": "Cloud CDN 会将静态资源与可缓存的 API 回应缓存于全球边缘 PoP 节点，有效降低延迟并减少源站出口费用。",
  }),
  "cloudstarter-item-5": Object.freeze({
    "zh-HK": "按照 IAM 最小權限原則，應該喺最細嘅資源範圍（例如 project、bucket 或 service）授權預定義或自訂角色，避免亂畀 Owner 或 Editor 權限。",
    "zh-CN": "依据 IAM 最小权限原则，应在最小资源范围（项目、存储桶或服务）授予预先定义或自定义角色，而非使用 Owner 或 Editor 基本角色。",
  }),
  "cloudstarter-item-6": Object.freeze({
    "zh-HK": "Apigee 透過 OAuth2 驗證、Spike Arrest 流量限速同開發者門戶分析，全方位保護企業級 API。",
    "zh-CN": "Apigee 通过 OAuth2 验证、突发流量限制（Spike Arrest）以及开发者门户网站分析，全面保护企业级 API。",
  }),
  "cloudstarter-item-7": Object.freeze({
    "zh-HK": "區域級 Cloud SQL HA 會喺另一個可用區維持同步備援節點，一旦主節點故障就會自動切換。",
    "zh-CN": "区域级 Cloud SQL 高可用性（HA）会在次要可用区维护同步待命副本，于主节点故障时自动进行故障转移。",
  }),
  "cloudstarter-item-8": Object.freeze({
    "zh-HK": "Load Balancer 健康檢查探針會自動排空唔健康嘅實例，並將流量轉移去健康嘅可用區。",
    "zh-CN": "负载均衡器的健康状态检查探针会自动排除异常实例，并将流量转移至健康的可用区。",
  }),
  "cloudstarter-item-9": Object.freeze({
    "zh-HK": "有時限嘅加密權杖（Signed URLs 同 Signed Cookies）可以授權存取 Cloud CDN 嘅私人快取媒體，唔使公開成個 bucket。",
    "zh-CN": "具备时效性的加密令牌（Signed URLs 与 Signed Cookies）可授予 Cloud CDN 私有缓存媒体的访问权限，无需公开整个存储桶。",
  }),
  "cloudstarter-item-10": Object.freeze({
    "zh-HK": "DNSSEC 會用加密金鑰為 Cloud DNS 區域記錄數碼簽署，防止 DNS 欺騙同快取投毒攻擊。",
    "zh-CN": "DNSSEC 会使用加密密钥签署 Cloud DNS 区域记录，有效防范 DNS 伪造与缓存投毒攻击。",
  }),
  "cloudstarter-item-11": Object.freeze({
    "zh-HK": "使用短期模擬憑證（Service Account Impersonation）代替下載長期有效嘅 JSON Service Account 金鑰，大幅減低洩漏風險。",
    "zh-CN": "使用短期模拟凭证（Service Account Impersonation）取代下载长期有效的 JSON 服务账号密钥，以降低密钥泄露风险。",
  }),
  "cloudstarter-item-12": Object.freeze({
    "zh-HK": "Cloud SQL Auth Proxy 會用 IAM 驗證連線權限並以 TLS 加密流量；資料庫登入係分開處理，可以用密碼或者設定 IAM 資料庫驗證。",
    "zh-CN": "Cloud SQL Auth Proxy 使用 IAM 授权连线并通过 TLS 加密传输；数据库登录则分开处理，可使用数据库密码或设置 IAM 数据库验证。",
  }),

  // M/F B (3)
  "floor_mf_b-item-1": Object.freeze({
    "zh-HK": "Cloud Run 可以將實時流量按 10%、50% 到 100% 逐步分配去唔同嘅不可變容器版本，安全進行金絲雀發佈。",
    "zh-CN": "Cloud Run 可将即时流量依 10%、50% 至 100% 逐步分配至不可变容器修订版本，安全执行金丝雀发布。",
  }),
  "floor_mf_b-item-2": Object.freeze({
    "zh-HK": "Cloud Storage 物件版本控制會自動保留舊版本，就算唔小心覆寫或者刪除檔案都可以即時還原。",
    "zh-CN": "Cloud Storage 物件版本控制会自动保留非现行版本，即使误覆写或误删除文件也能轻松还原。",
  }),
  "floor_mf_b-item-3": Object.freeze({
    "zh-HK": "Cloud Scheduler 係全託管企業排程服務，可以定時觸發 Cloud Run、Pub/Sub 或 HTTP 目標，仲內建自動重試。",
    "zh-CN": "Cloud Scheduler 是全托管企业级排程服务，可定时呼叫 Cloud Run、Pub/Sub 或 HTTP 目标并具备自动重试机制。",
  }),

  // M/F C/D (3)
  "floor_mf_cd-item-1": Object.freeze({
    "zh-HK": "Managed Instance Groups (MIG) 會根據實例範本，喺多個可用區之間自動擴縮同自動修復相同設定嘅 Compute Engine VM。",
    "zh-CN": "托管实例群组（MIG）会依据实例范本，在多个可用区自动扩缩并自动修复相同规格的 Compute Engine 虚拟机。",
  }),
  "floor_mf_cd-item-2": Object.freeze({
    "zh-HK": "Cloud Workflows 係無伺服器狀態機，可以串連 HTTP API、Cloud Run 同 BigQuery 工作，仲內建重試同錯誤處理。",
    "zh-CN": "Cloud Workflows 是无服务器状态机，能串接 HTTP API、Cloud Run 与 BigQuery 作业，并内建重试与错误处理机制。",
  }),
  "floor_mf_cd-item-3": Object.freeze({
    "zh-HK": "Cloud SQL Read Replicas 可以將大量讀取報表查詢分流去跨區域非同步唯讀副本，唔會拖慢主資料庫效能。",
    "zh-CN": "Cloud SQL 只读副本可将大量读取的报表查询分流至跨区域异步只读副本，避免拖慢主数据库效能。",
  }),

  // M/F IVE (4)
  "floor_mf_ive-item-1": Object.freeze({
    "zh-HK": "Organization Policy Constraints 可以集中強制執行安全護欄，例如喺全機構所有專案禁止 VM 使用外部 IP 或限制允許嘅 GCP 區域。",
    "zh-CN": "组织政策限制（Organization Policy Constraints）可集中强制执行治理规范，例如在所有项目中禁用 VM 外部 IP 或限制允许部署的 GCP 区域。",
  }),
  "floor_mf_ive-item-2": Object.freeze({
    "zh-HK": "Uniform Bucket-Level Access 會停用舊式物件 ACL，令成個 Cloud Storage bucket 嘅權限全部由 IAM 統一管理。",
    "zh-CN": "统一存储桶层级访问（Uniform Bucket-Level Access）会禁用传统物件 ACL，使整个 Cloud Storage 存储桶权限统一由 IAM 管理。",
  }),
  "floor_mf_ive-item-3": Object.freeze({
    "zh-HK": "IAM 政策會由 Organization、Folders、Projects 到 Resources 向下繼承，而且權限係嚴格累加嘅。",
    "zh-CN": "IAM 政策会从组织、文件夹、项目一路向下继承至个别资源，且允许权限采严格累加原则。",
  }),
  "floor_mf_ive-item-4": Object.freeze({
    "zh-HK": "IAM Deny Policies 可以明確禁止主體執行敏感操作（例如刪除 KMS 金鑰），就算佢哋原本擁有較大嘅允許角色都會被擋住。",
    "zh-CN": "IAM 拒绝政策（Deny Policies）可明确禁止主体执行敏感操作（如删除 KMS 密钥），即使该主体拥有较广泛的允许角色亦然。",
  }),

  // 1/F route1 (12) — Serverless & Event-Driven
  "route1-item-1": Object.freeze({
    "zh-HK": "Cloud Run 喺閒置時會自動將無狀態容器縮減到零實例，你只需要為實際處理請求嘅 CPU 同記憶體付費。",
    "zh-CN": "Cloud Run 在闲置时会自动将无状态容器缩减至零个实例，您仅需为实际处理请求的 CPU 与内存资源付费。",
  }),
  "route1-item-2": Object.freeze({
    "zh-HK": "Pub/Sub 透過持久化訊息儲存喺全球範圍解耦發佈者同訂閱者，提供至少一次送達，所以消費者應該設計成具冪等性。",
    "zh-CN": "Pub/Sub 通过持久化讯息储存于全球范围解耦发布者与订阅者，提供至少一次传递保证，因此消费者应设计为具幂等性。",
  }),
  "route1-item-3": Object.freeze({
    "zh-HK": "Pub/Sub Dead-Letter Topics 會喺訊息達到最大重試次數後，自動將屢次失敗嘅訊息轉發去另一個主題方便排查。",
    "zh-CN": "Pub/Sub 死信主题（Dead-Letter Topics）会在讯息达到最大传递次数后，自动将持续失败的讯息转送至独立主题供检查分析。",
  }),
  "route1-item-4": Object.freeze({
    "zh-HK": "Eventarc 會用標準 CloudEvents 格式，將 Cloud Audit Logs、Cloud Storage 上載事件同 Pub/Sub 觸發器直接路由去 Cloud Run。",
    "zh-CN": "Eventarc 采用标准 CloudEvents 格式，将 Cloud Audit Logs、Cloud Storage 上传事件及 Pub/Sub 触发条件直接路由至 Cloud Run。",
  }),
  "route1-item-5": Object.freeze({
    "zh-HK": "每個 Cloud Run 容器實例最多可以同時處理 1,000 個並發請求，大幅減少冷啟動次數同帳單成本。",
    "zh-CN": "每个 Cloud Run 容器实例最多可同时处理 1,000 个并发请求，能显著减少冷启动次数并降低费用。",
  }),
  "route1-item-6": Object.freeze({
    "zh-HK": "Cloud Run Functions (2nd Gen) 底層由 Cloud Run 驅動，支援更長逾時時間、更高並發量同原生 Eventarc 整合。",
    "zh-CN": "Cloud Run Functions（第 2 代）以 Cloud Run 为底层架构，提供更长的逾时时间、更高的并发处理能力以及原生 Eventarc 整合。",
  }),
  "route1-item-7": Object.freeze({
    "zh-HK": "Cloud Storage 生命週期規則可以自動將舊物件由 Standard 轉移到 Nearline、Coldline 或 Archive 儲存層，幫手慳錢。",
    "zh-CN": "Cloud Storage 生命周期规则可自动将随时间老化的物件从 Standard 转换至 Nearline、Coldline 或 Archive 储存类别，以优化成本。",
  }),
  "route1-item-8": Object.freeze({
    "zh-HK": "為對延遲敏感嘅 API 設定 Cloud Run Minimum Instances，可以長駐預熱實例，避免流量突增時出現冷啟動延遲。",
    "zh-CN": "为对延迟敏感的 API 设置 Cloud Run 最小实例数（Minimum Instances），可维持预热实例以消除流量突增时的冷启动延迟。",
  }),
  "route1-item-9": Object.freeze({
    "zh-HK": "Cloud Run Jobs 可以按排程執行容器化批次任務，跑完即停，完全唔使管理長期運行嘅背景 VM。",
    "zh-CN": "Cloud Run Jobs 可依排程执行执行完毕即结束的容器化批次任务，无需管理常驻的背景虚拟机。",
  }),
  "route1-item-10": Object.freeze({
    "zh-HK": "Pub/Sub 支援 Ordering Keys 保證同一鍵值嘅訊息順序，亦可以喺訂閱層過濾訊息，避免喚醒唔相關嘅服務。",
    "zh-CN": "Pub/Sub 通过排序密钥（Ordering Keys）保证单一密钥的讯息顺序，并在订阅层级过滤讯息，避免唤醒不必要的服务。",
  }),
  "route1-item-11": Object.freeze({
    "zh-HK": "Dual-Region 配合 Turbo Replication 可以將 Cloud Storage bucket 跨兩個指定區域複製，達到 15 分鐘 RPO，保障關鍵資料持久性。",
    "zh-CN": "双区域（Dual-Region）搭配加速复制（Turbo Replication）可将 Cloud Storage 存储桶跨两个指定区域复制，提供 15 分钟 RPO 以确保关键数据持久性。",
  }),
  "route1-item-12": Object.freeze({
    "zh-HK": "當 Cloud Audit Logs 出現特定 GCP IAM 或 BigQuery API 呼叫時，Eventarc 可以自動觸發修復流程或者發出通知。",
    "zh-CN": "每当 Cloud Audit Logs 日志到特定的 GCP IAM 或 BigQuery API 呼叫时，即可通过事件触发自动化修复作业或即时通知。",
  }),

  // 2/F floor_2f (11) — VPC & Hybrid Networking
  "floor_2f-item-1": Object.freeze({
    "zh-HK": "單一個 GCP VPC 可以橫跨全球，而每個子網（subnet）屬於單一區域，並且自動涵蓋該區域入面所有可用區。",
    "zh-CN": "单一 GCP VPC 可横跨全球，而每个子网络（subnet）归属于单一区域，并涵盖该区域内的所有可用区。",
  }),
  "floor_2f-item-2": Object.freeze({
    "zh-HK": "VPC Network Peering 用私人 RFC 1918 IP 直接連接兩個 VPC（例如 hkdi-vpc 同 ive-lwl-vpc），完全唔經公網，但對等連線唔具傳遞性。",
    "zh-CN": "VPC 网络对等互连（VPC Network Peering）通过私有 RFC 1918 IP 连接两个 VPC（如 hkdi-vpc 与 ive-lwl-vpc），不经过公共网际网络，且对等互连不具传递性。",
  }),
  "floor_2f-item-3": Object.freeze({
    "zh-HK": "Cloud NAT 令冇外部 IP 嘅 VM 都可以安全對外下載更新或者呼叫外部 API，同時擋住所有未經請求嘅入站流量。",
    "zh-CN": "Cloud NAT 让没有外部 IP 位址的虚拟机能安全对外下载补丁并访问外部 API，同时封锁所有未经请求的入站流量。",
  }),
  "floor_2f-item-4": Object.freeze({
    "zh-HK": "Shared VPC 畀中央網絡團隊喺單一 Host Project 統一管理子網同防火牆，而應用團隊就喺 Service Projects 部署工作負載。",
    "zh-CN": "共享 VPC（Shared VPC）让中央网络团队在单一主项目（Host Project）统一管理子网络与防火墙，应用程式团队则在服务项目（Service Projects）中部署工作负载。",
  }),
  "floor_2f-item-5": Object.freeze({
    "zh-HK": "Internal Application Load Balancer 基於 Envoy，喺 VPC 入面私密分發內部微服務嘅 HTTP(S) 流量，完全唔會暴露喺公網。",
    "zh-CN": "内部应用程式负载均衡器以 Envoy 为基础，在 VPC 内部私密分发微服务之间的 HTTP(S) 流量，不会对公共网际网络暴露。",
  }),
  "floor_2f-item-6": Object.freeze({
    "zh-HK": "VPC 防火牆規則具狀態性，按優先級數字由細到大評估，而且可以用 Service Account 或網絡標籤指定套用嘅 VM。",
    "zh-CN": "VPC 防火墙规则具备状态感知能力，依优先权数字由小到大套用，并可通过服务账号或网络标签指定目标虚拟机。",
  }),
  "floor_2f-item-7": Object.freeze({
    "zh-HK": "Private Cloud DNS Zones 只會喺獲得授權嘅 VPC 網絡入面解析內部服務主機名（例如 api.lwl.internal）。",
    "zh-CN": "私有 Cloud DNS 区域仅在获得授权的 VPC 网络内部解析内部服务主机名（例如 api.lwl.internal）。",
  }),
  "floor_2f-item-8": Object.freeze({
    "zh-HK": "Private Google Access 令只有內部 IP 嘅 VM 可以經 Google 私人骨幹網絡存取 Storage、BigQuery 同 Artifact Registry 等 Google Cloud API。",
    "zh-CN": "私有 Google 访问权限（Private Google Access）让仅具内部 IP 的虚拟机能通过 Google 私有骨干网络访问 Storage、BigQuery 与 Artifact Registry 等 Google Cloud API。",
  }),
  "floor_2f-item-9": Object.freeze({
    "zh-HK": "HA VPN 提供 99.99% SLA，透過雙介面備援 IPsec 隧道配合 Cloud Router BGP 動態路由，將地端校園網絡連接到 GCP。",
    "zh-CN": "高可用性 VPN（HA VPN）提供 99.99% SLA，通过双界面备援 IPsec 通道搭配 Cloud Router BGP 动态路由，将本地校园网络安全连接至 GCP。",
  }),
  "floor_2f-item-10": Object.freeze({
    "zh-HK": "Direct VPC Egress 可以將無伺服器 Cloud Run 嘅出站流量直接送入 VPC 子網，唔需要再額外維護 VPC Access Connector。",
    "zh-CN": "Direct VPC Egress 可将无服务器 Cloud Run 的出站流量直接送入 VPC 子网络，无需额外部署 VPC 访问连接器。",
  }),
  "floor_2f-item-11": Object.freeze({
    "zh-HK": "VPC Flow Logs 每 5 秒抽樣記錄 VM 網絡流量，幫你審計跨子網延遲、防火牆攔截同異常對外傳輸。",
    "zh-CN": "VPC 流量日志（VPC Flow Logs）每 5 秒取样一次虚拟机网络流量，协助审计跨子网络延迟、防火墙丢弃封包与异常出站流量。",
  }),

  // 3/F harbor LW3 (4) — Compute, Containers & Cloud Innovation
  "harbor-item-1": Object.freeze({
    "zh-HK": "GKE Autopilot 由 Google 全權負責節點佈建、安全修補同資源排程，你只需要為實際運行嘅 Pod CPU 同記憶體付費。",
    "zh-CN": "GKE Autopilot 由 Google 全权管理节点布建、安全性修补与资源优化配置，您只需为实际执行的 Pod CPU 与内存付费。",
  }),
  "harbor-item-2": Object.freeze({
    "zh-HK": "Cloud Build 係無伺服器 CI/CD 服務，可以根據宣告式 cloudbuild.yaml 流程建置容器映像、跑測試同自動部署到 GKE 或 Cloud Run。",
    "zh-CN": "Cloud Build 是无服务器 CI/CD 服务，能依据宣告式 cloudbuild.yaml 流水线建置容器映像、执行测试并自动部署至 GKE 或 Cloud Run。",
  }),
  "harbor-item-3": Object.freeze({
    "zh-HK": "GKE Workload Identity Federation 會直接將 Kubernetes ServiceAccount 綁定去 IAM Service Account，完全唔使匯出 JSON 金鑰。",
    "zh-CN": "GKE Workload Identity Federation 直接将 Kubernetes ServiceAccount 绑定至 IAM 服务账号，完全无需汇出 JSON 密钥档。",
  }),
  "harbor-item-4": Object.freeze({
    "zh-HK": "Artifact Registry 漏洞掃描會喺部署之前自動檢查 Docker 容器映像同程式語言套件有冇作業系統 CVE 安全漏洞。",
    "zh-CN": "Artifact Registry 漏洞扫描会在部署前自动检查 Docker 容器映像与语言套件是否含有操作系统 CVE 安全漏洞。",
  }),

  // 4/F lw4 (4)
  "lw4-item-1": Object.freeze({
    "zh-HK": "Spot VMs 可以為容錯批次任務同無狀態工作節點慳返 60% 至 91% 嘅 Compute Engine 費用，只要程式能優雅處理短時間搶佔通知就得。",
    "zh-CN": "Spot VM 可为具容错能力的批次作业与无状态工作负载节省 60% 至 91% 的 Compute Engine 费用，仅需优雅处理短暂的抢占通知即可。",
  }),
  "lw4-item-2": Object.freeze({
    "zh-HK": "Shielded VMs 利用 Secure Boot 同 vTPM 度量完整性驗證，保護 Compute Engine 實例免受 Rootkit 同開機層級惡意程式入侵。",
    "zh-CN": "受保护的虚拟机（Shielded VMs）通过安全开机（Secure Boot）与 vTPM 完整性量测，保护 Compute Engine 实例免于 Rootkit 与开机层级恶意软件攻击。",
  }),
  "lw4-item-3": Object.freeze({
    "zh-HK": "Cloud Shell 係瀏覽器即時開啟嘅 Debian 開發環境，預載咗 gcloud、kubectl 同 terraform，仲附帶 5 GB 持久化 $HOME 空間。",
    "zh-CN": "Cloud Shell 是可通过浏览器访问的 Debian 开发环境，预先安装了 gcloud、kubectl 与 terraform，并提供 5 GB 持久化 $HOME 储存空间。",
  }),
  "lw4-item-4": Object.freeze({
    "zh-HK": "Compute Engine 支援即時遷移（Live Migration），喺實體主機維護更新期間無縫搬遷運行緊嘅 VM，完全唔需要重啟。",
    "zh-CN": "Compute Engine 支援即时迁移（Live Migration），在基础设施主机维护期间可无缝迁移执行中的虚拟机，无需重新开机。",
  }),

  // 5/F lw5 (4)
  "lw5-item-1": Object.freeze({
    "zh-HK": "Binary Authorization 係部署閘道，會強制要求容器映像具備加密建置證明，先至准許部署到 GKE 或 Cloud Run 生產環境。",
    "zh-CN": "Binary Authorization 部署闸道要求容器映像必须具备加密建置证明，才允许部署至 GKE 或 Cloud Run 生产环境。",
  }),
  "lw5-item-2": Object.freeze({
    "zh-HK": "HPA 會根據 CPU 或自訂指標自動調整 Pod 副本數量，而 VPA 就會自動微調容器嘅 CPU 同記憶體資源請求量。",
    "zh-CN": "水平 Pod 自动调度器（HPA）会依据 CPU 或自定义指标调整副本数量，而垂直 Pod 自动调度器（VPA）则自动优化容器的 CPU 与内存请求值。",
  }),
  "lw5-item-3": Object.freeze({
    "zh-HK": "Cloud Deploy 提供宣告式漸進發佈管線，管理由 dev、staging 到 prod 嘅升級流程，支援審批關卡同一鍵回滾。",
    "zh-CN": "Cloud Deploy 管理从 dev、staging 到 prod 的宣告式渐进交付流水线，并提供审批关卡与一键回滚功能。",
  }),
  "lw5-item-4": Object.freeze({
    "zh-HK": "GKE Gateway API 係 Kubernetes 原生嘅 Ingress 繼任方案，支援多叢集路由、標頭比對同權重金絲雀分流。",
    "zh-CN": "GKE Gateway API 是 Kubernetes 原生的 Ingress 继任标准，支援多集群路由、标头比对以及权重式金丝雀流量分配。",
  }),

  // 6/F lw6 (4)
  "lw6-item-1": Object.freeze({
    "zh-HK": "啟用 Cloud NAT 動態連接埠分配同 NAT 轉換日誌，可以喺突發大量出站流量下避免 SNAT 連接埠耗盡。",
    "zh-CN": "启用 Cloud NAT 动态端口配置与 NAT 转译日志，可在突发大量出站流量时避免 SNAT 端口耗尽。",
  }),
  "lw6-item-2": Object.freeze({
    "zh-HK": "承諾使用折扣（CUD）畀你承諾 1 年或 3 年穩定嘅 Compute、GKE 或 Cloud Run 用量，換取高達 57% 嘅可預測成本優惠。",
    "zh-CN": "承诺使用折扣（CUD）让您承诺 1 年或 3 年稳定的 Compute、GKE 或 Cloud Run 支出，以换取最高达 57% 的可预测成本节省。",
  }),
  "lw6-item-3": Object.freeze({
    "zh-HK": "Packet Mirroring 會將 VPC 子網流量複製去內部安全收集設備做 IDS/IPS 深度檢測，而且唔會增加原本網絡延遲。",
    "zh-CN": "数据包镜像（Packet Mirroring）会将 VPC 子网络流量复制至内部安全收集设备进行 IDS/IPS 深度检测，且不会增加既有连线延迟。",
  }),
  "lw6-item-4": Object.freeze({
    "zh-HK": "Cloud Storage Autoclass 會根據每個物件嘅實際存取頻率，自動喺熱儲存同冷儲存類別之間搬移資料。",
    "zh-CN": "Cloud Storage Autoclass 会依据个别物件的访问模式，自动在热储存与冷储存类别之间迁移数据。",
  }),

  // 6M/F lw6m (4)
  "lw6m-item-1": Object.freeze({
    "zh-HK": "Cloud Spanner 結合 GPS 同原子鐘（TrueTime）嚴格限制全球時間誤差，實現跨洲級別嘅外部強一致性。",
    "zh-CN": "Cloud Spanner 结合 GPS 与原子钟（TrueTime）严格界定全球时间误差上限，实现跨洲际的外部强一致性。",
  }),
  "lw6m-item-2": Object.freeze({
    "zh-HK": "Firestore 係無伺服器文件資料庫，可以即時推送快照更新去手機同網頁客戶端，仲支援離線排隊寫入。",
    "zh-CN": "Firestore 是无服务器文件数据库，可向移动和网页客户端即时推送快照更新，并支援离线写入队列同步。",
  }),
  "lw6m-item-3": Object.freeze({
    "zh-HK": "Dataflow 係無伺服器 Apache Beam 執行引擎，統一處理串流同批次資料，支援自動擴縮、事件時間視窗同遲到資料水位線。",
    "zh-CN": "Dataflow 是无服务器 Apache Beam 执行平台，统一支援流式与批次处理，具备自动扩缩、事件时间窗口与延迟数据水印机制。",
  }),
  "lw6m-item-4": Object.freeze({
    "zh-HK": "Cloud Composer 係全託管 Apache Airflow 服務，可以用 Python 定義複雜嘅多步驟 DAG，編排 BigQuery、Dataproc 同 Dataflow 工作。",
    "zh-CN": "Cloud Composer 是全托管 Apache Airflow 服务，可通过 Python 任务定义编排横跨 BigQuery、Dataproc 与 Dataflow 的复杂多步骤 DAG。",
  }),

  // 7/F forest (12) — Data, Analytics & Security
  "forest-item-1": Object.freeze({
    "zh-HK": "BigQuery 採用欄式儲存（Capacitor），只會讀取 SQL 查詢真正用到嘅欄位，大幅減少掃描位元組數同查詢延遲。",
    "zh-CN": "BigQuery 采用栏式储存（Capacitor），仅读取 SQL 查询所引用的栏位，大幅降低扫描数据量与查询延迟。",
  }),
  "forest-item-2": Object.freeze({
    "zh-HK": "BigQuery 透過日期分區（Partitioning）同高基數篩選鍵叢集化（Clustering），可以將 PB 級資料表修剪到只掃描幾 MB。",
    "zh-CN": "BigQuery 通过依日期分区（Partitioning）与依高基数筛选键集群化（Clustering），可将 PB 级数据表裁剪至仅扫描数 MB。",
  }),
  "forest-item-3": Object.freeze({
    "zh-HK": "BigQuery Authorized Views 同資料列層級安全性，可以安全咁向各部門分享篩選後嘅分析數據，同時隱藏底層原始 PII 資料表。",
    "zh-CN": "BigQuery 授权查看表（Authorized Views）与数据行层级安全性可跨部门安全分享筛选后的分析结果，无需暴露底层原始个人身份信息（PII）数据表。",
  }),
  "forest-item-4": Object.freeze({
    "zh-HK": "Secret Manager 會靜態加密儲存 API 金鑰同資料庫密碼，並提供版本化存取審計日誌同 Pub/Sub 自動輪換掛鉤。",
    "zh-CN": "Secret Manager 会以静态加密方式储存 API 密钥与数据库密码，并具备版本化访问审计日志与 Pub/Sub 自动轮换通知。",
  }),
  "forest-item-5": Object.freeze({
    "zh-HK": "客戶自管加密金鑰（CMEK）畀你喺 Cloud KMS 自主掌控 BigQuery、Storage 同 Cloud SQL 資料嘅金鑰生命週期、輪換同即時撤銷。",
    "zh-CN": "客户自管加密密钥（CMEK）让您在 Cloud KMS 中自主控制 BigQuery、Storage 与 Cloud SQL 数据的密钥生命周期、轮换排程与即时撤销。",
  }),
  "forest-item-6": Object.freeze({
    "zh-HK": "VPC Service Controls 會喺 BigQuery 同 Cloud Storage 外圍建立防資料外洩邊界，就算憑證被盜都無法將資料複製出去。",
    "zh-CN": "VPC Service Controls 会在 BigQuery 与 Cloud Storage 周围建立数据泄露防护边界，即使凭证遭窃也无法将数据复制到边界之外。",
  }),
  "forest-item-7": Object.freeze({
    "zh-HK": "將資料集存喺 Cloud Storage 而唔係 HDFS，Dataproc 臨時 Spark 同 Hadoop 叢集就可以 90 秒內啟動，跑完即關機慳錢。",
    "zh-CN": "将数据集存放于 Cloud Storage 而非 HDFS，可让 Dataproc 临时 Spark 与 Hadoop 集群在 90 秒内启动，作业完成后立即关闭以节省成本。",
  }),
  "forest-item-8": Object.freeze({
    "zh-HK": "BigQuery ML 畀你直接喺 BigQuery 入面用標準 SQL 訓練預測、分類同 LLM 推論模型，唔使搬移大量資料。",
    "zh-CN": "BigQuery ML 让您直接使用标准 SQL 在 BigQuery 数据库内训练预测、分类与大型语言模型（LLM）推论模型。",
  }),
  "forest-item-9": Object.freeze({
    "zh-HK": "Firestore 可以用複合索引加速多欄位查詢，同時配合 TTL 政策自動清除過期嘅工作階段文件。",
    "zh-CN": "Firestore 可通过复合索引加速多栏位查询，并搭配生存时间（TTL）政策自动清除过期的会话文件。",
  }),
  "forest-item-10": Object.freeze({
    "zh-HK": "Cloud HSM 會喺 Google 管理嘅專用硬體安全模組入面產生同儲存符合 FIPS 140-2 Level 3 認證嘅加密金鑰。",
    "zh-CN": "Cloud HSM 会在 Google 托管的专属硬件安全模组中产生并储存通过 FIPS 140-2 Level 3 验证的加密密钥。",
  }),
  "forest-item-11": Object.freeze({
    "zh-HK": "BigQuery Storage Write API 支援高吞吐量串流寫入，具備精確一次（exactly-once）語意同結構驗證，直接寫入 BigQuery 資料表。",
    "zh-CN": "BigQuery Storage Write API 提供高吞吐量流式摄取能力，具备精确一次语意与架构验证，可直接写入 BigQuery 数据表。",
  }),
  "forest-item-12": Object.freeze({
    "zh-HK": "Sensitive Data Protection (DLP) 會喺資料寫入共享分析資料湖之前，自動偵測同遮罩信用卡號、香港身份證號碼同電郵地址。",
    "zh-CN": "敏感数据保护服务（DLP）会在数据进入共享分析数据湖之前，自动侦测并脱敏信用卡号、身份证号与电子邮件地址。",
  }),

  // 8/F ridge (13) — Observability & SRE
  "ridge-item-1": Object.freeze({
    "zh-HK": "Cloud Monitoring SLO 消耗率警報會喺錯誤預算快耗盡、威脅到 99.9% SLO 時先通知 SRE，而唔係因為零碎嘅 CPU 飆升狂響。",
    "zh-CN": "Cloud Monitoring SLO 消耗率警报会在错误预算消耗速度威胁 99.9% SLO 时才通知 SRE，避免因杂讯般的 CPU 峰值而疲劳告警。",
  }),
  "ridge-item-2": Object.freeze({
    "zh-HK": "Cloud Logging 日誌指標可以將結構化 JSON 應用程式日誌，即時轉換成 Cloud Monitoring 儀表板同警報政策。",
    "zh-CN": "Cloud Logging 基于日志的指标可将结构化 JSON 应用程式日志即时转换为 Cloud Monitoring 信息中心与警报政策。",
  }),
  "ridge-item-3": Object.freeze({
    "zh-HK": "Cloud Trace 會追蹤單一用戶請求橫跨 Load Balancer、Cloud Run 到 Firestore 嘅完整路徑，精準搵出尾端延遲樽頸。",
    "zh-CN": "Cloud Trace 会追踪单一使用者请求横跨负载均衡器、Cloud Run 至 Firestore 的完整时间跨度，精准找出尾端延迟瓶颈。",
  }),
  "ridge-item-4": Object.freeze({
    "zh-HK": "Cloud Logging Sinks 可以低成本將長期安全同審計日誌路由去 BigQuery 做 SQL 調查，或者存入 Cloud Storage 符合合規要求。",
    "zh-CN": "Cloud Logging 接收器（Sinks）能以低成本将长期安全与审计日志路由至 BigQuery 进行 SQL 分析，或存入 Cloud Storage 以满足合规保存需求。",
  }),
  "ridge-item-5": Object.freeze({
    "zh-HK": "全球正常運作時間檢查會從多個全球區域持續探測 HTTPS 端點，一旦發生跨區域故障就會即時發出警報。",
    "zh-CN": "全球正常运作时间检查会从多个全球区域持续验证 HTTPS 端点状态，并在发生多区域故障时立即发出告警。",
  }),
  "ridge-item-6": Object.freeze({
    "zh-HK": "Cloud Audit Logs 入面，管理員活動日誌預設永遠開啟而且免費；資料存取日誌就應該按需要針對敏感嘅 Storage 或 BigQuery 資源選擇性開啟。",
    "zh-CN": "在 Cloud Audit Logs 中，管理员活动日志默认永远启用且免费；数据访问日志则应选择性针对敏感的 Storage 或 BigQuery 资源启用。",
  }),
  "ridge-item-7": Object.freeze({
    "zh-HK": "GKE 多可用區區域叢集會將 Kubernetes 控制平面複製到 3 個可用區，就算單一可用區中斷都唔會影響叢集 API 運作。",
    "zh-CN": "GKE 多可用区区域集群会将 Kubernetes 控制平面复制至 3 个可用区，即使单一可用区发生中断，集群 API 仍可持续运作。",
  }),
  "ridge-item-8": Object.freeze({
    "zh-HK": "Google Cloud Managed Service for Prometheus 支援即插即用 PromQL 指標收集，覆蓋 GKE 同 Cloud Run，唔使自己維護 Prometheus 伺服器。",
    "zh-CN": "Google Cloud Managed Service for Prometheus 提供即插即用的 PromQL 指标收集，涵盖 GKE 与 Cloud Run，无需自行运维 Prometheus 服务器。",
  }),
  "ridge-item-9": Object.freeze({
    "zh-HK": "OpenTelemetry 係中立嘅開源 SDK，可以統一將應用程式嘅追蹤、指標同日誌直接匯出到 Cloud Trace 同 Cloud Monitoring。",
    "zh-CN": "OpenTelemetry 是供应商中立的统一检测 SDK，可将追踪、指标与日志直接汇出至 Cloud Trace 与 Cloud Monitoring。",
  }),
  "ridge-item-10": Object.freeze({
    "zh-HK": "Error Reporting 會自動聚合 Cloud Run、GKE 同 Cloud Functions 嘅錯誤堆疊追蹤，一出現新異常就會即時通知你。",
    "zh-CN": "Error Reporting 会自动汇总 Cloud Run、GKE 与 Cloud Functions 的堆叠追踪错误，并在出现新例外状况时立即发出通知。",
  }),
  "ridge-item-11": Object.freeze({
    "zh-HK": "Pod Disruption Budgets 確保節點升級期間保持最少可用副本數量，並配合優雅處理 SIGTERM 訊號先排空流量再關停。",
    "zh-CN": "Pod 中断预算（Pod Disruption Budgets）可确保节点升级期间维持最低可用副本数，并妥善处理 SIGTERM 讯号以在排空流量后优雅关闭。",
  }),
  "ridge-item-12": Object.freeze({
    "zh-HK": "透過 Cloud Logging Log Analytics，你可以直接用熟悉嘅 BigQuery SQL 語法查詢 TB 級嘅結構化日誌儲存桶。",
    "zh-CN": "通过 Cloud Logging 日志分析（Log Analytics），您可以直接使用熟悉的 BigQuery SQL 语法查询 TB 级的结构化日志存储桶。",
  }),
  "ridge-item-13": Object.freeze({
    "zh-HK": "Gemini Cloud Assist 可以喺事故排查期間自動摘要相關日誌異常、追蹤資料同設定變更，加快 SRE 搵出根本原因。",
    "zh-CN": "Gemini Cloud Assist 可于事件处理期间自动汇总关联的日志异常、追踪信息与设置差异，加速 SRE 团队定位根本原因。",
  }),

  // 9/F sanctuary (11) — AI & Multi-Region Summit
  "sanctuary-item-1": Object.freeze({
    "zh-HK": "Vertex AI Grounding 會將 LLM 輸出錨定喺已驗證嘅企業文件同 Google Search 結果，大幅減少 AI 產生幻覺。",
    "zh-CN": "Vertex AI 基础知识整合（Grounding）会将大型语言模型的输出锚定于经验证的企业文件与 Google 搜寻结果，大幅降低幻觉发生率。",
  }),
  "sanctuary-item-2": Object.freeze({
    "zh-HK": "Gemma 係 Google 輕量級開放權重模型，既可以經 WebGPU 或 LiteRT-LM 喺本機裝置運行，亦可以喺 Vertex AI GPU 同 TPU 上彈性擴展。",
    "zh-CN": "Gemma 是 Google 轻量级开放权重模型，既可通过 WebGPU 或 LiteRT-LM 在设备端执行，也能于 Vertex AI 的 GPU 与 TPU 上弹性扩展。",
  }),
  "sanctuary-item-3": Object.freeze({
    "zh-HK": "Cloud Spanner 多區域雙活架構提供 99.999% 可用性，支援跨洲強一致 SQL 寫入同水平節點擴展。",
    "zh-CN": "Cloud Spanner 多区域双活架构提供 99.999% 可用性，支援跨洲强一致性 SQL 写入与水平节点扩展。",
  }),
  "sanctuary-item-4": Object.freeze({
    "zh-HK": "Terraform 畀你用受版本控制嘅 HCL 程式碼宣告 VPC、GKE 叢集、IAM 權限同 Cloud Run 服務，並將狀態檔安全存喺遠端 GCS。",
    "zh-CN": "Terraform 让您以受版本控制的 HCL 代码宣告 VPC、GKE 集群、IAM 绑定与 Cloud Run 服务，并将远端状态档存放于 GCS。",
  }),
  "sanctuary-item-5": Object.freeze({
    "zh-HK": "Vertex AI Vector Search 可以喺數十億條多模態向量嵌入之中，以低於一毫秒嘅延遲完成近似最近鄰檢索，支援生產級 RAG。",
    "zh-CN": "Vertex AI Vector Search 能在数十亿笔多模态向量嵌入中执行亚毫秒级近似最近邻检索，支援生产环境的检索增强生成（RAG）。",
  }),
  "sanctuary-item-6": Object.freeze({
    "zh-HK": "Vertex AI Model Registry 同 Endpoints 支援微調模型版本管理、實時預測流量分流，以及持續監控特徵漂移。",
    "zh-CN": "Vertex AI 模型登录（Model Registry）与端点支援微调模型的版本控制、即时预测流量分配，并能持续监控特征漂移。",
  }),
  "sanctuary-item-7": Object.freeze({
    "zh-HK": "Vertex AI Pipelines 基於 Kubeflow，係可重現嘅無伺服器機器學習管線，自動化處理資料準備、訓練、評估關卡同模型部署。",
    "zh-CN": "Vertex AI Pipelines 以 Kubeflow 为基础，提供可重现的无服务器机器学习流水线，自动化执行数据集准备、模型训练、评估关卡与部署流程。",
  }),
  "sanctuary-item-8": Object.freeze({
    "zh-HK": "透過 INT4 4 位元量化技術，可以將 Gemma 模型權重壓縮入瀏覽器 OPFS 同 WebGPU 記憶體，實現零延遲嘅私密 NPC 對話。",
    "zh-CN": "4 位量化（INT4）技术能将 Gemma 模型权重缩减并载入浏览器 OPFS 与 WebGPU 内存，实现零延迟且具隐私性的本地 NPC 对话。",
  }),
  "sanctuary-item-9": Object.freeze({
    "zh-HK": "喺 Spanner 設計主鍵要避免單調遞增序號，改用 UUIDv4 或位元反轉序列，先可以將寫入均勻分散到各個分片，避免熱點問題。",
    "zh-CN": "在 Spanner 中应避免使用单调递增序号作为主键，改采 UUIDv4 或位反转序列以将写入平均分散至各分片，防止热点效应。",
  }),
  "sanctuary-item-10": Object.freeze({
    "zh-HK": "Infrastructure Manager 係 Google 託管嘅 Terraform 執行服務，會持續審計線上 GCP 資源有冇偏離你嘅 Git 原始設定。",
    "zh-CN": "Infrastructure Manager 是 Google 托管的 Terraform 执行服务，能持续审计在线 GCP 资源是否偏离您的 Git 单一真实来源设置。",
  }),
  "sanctuary-item-11": Object.freeze({
    "zh-HK": "Vertex AI Feature Store 為離線 BigQuery 模型訓練同實時線上推論提供一致而且低延遲嘅機器學習特徵。",
    "zh-CN": "Vertex AI Feature Store 能在离线 BigQuery 训练与即时在线推论之间，稳定提供一致且低延迟的机器学习特征。",
  }),
});
