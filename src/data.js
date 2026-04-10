export const INITIAL_DATA = {
  DQPM: {
    color: "#00f2ff",
    tasks: [
      {
        id: "dqpm_1", category: "1. 主要工作項目", title: "專案測試計畫擬定、評估環境測項與治具需求",
        evaluation: "半自動", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 2 人月", time_saved: "每案節省 4 小時", error_rate: "降低 10% 遺漏率" },
        reason: "1.初步測試計畫可透過工具提供\n2.涉及跨部門溝通討論、經驗判斷與市場解讀，無法用程式取代。",
        tools: [{ name: "DQA簡易時程評估(Gino)", benefit: "提高初步規劃效率" }]
      },
      {
        id: "dqpm_2", category: "1. 主要工作項目", title: "專案會議與客戶溝通",
        evaluation: "維持人工", status: "manual", roi_score: "low",
        roi_analysis: { cost: "N/A", time_saved: "N/A", error_rate: "N/A" },
        reason: "需要深厚的工程專業判斷、風險評估與溝通技巧。", tools: []
      },
      {
        id: "dqpm_3", category: "1. 主要工作項目", title: "資源與時程管理、DVT 覆驗時程掌控",
        evaluation: "低效益", status: "manual", roi_score: "low",
        roi_analysis: { cost: "高 (整合困難)", time_saved: "極低", error_rate: "N/A" },
        reason: "研發階段變數極大，需動態協調。系統全自動排程易失效，建議維持模板化輔助即可。", tools: []
      },
      {
        id: "dqpm_4", category: "2. 文件與報告產出", title: "產出 DVT Result、正式 QA Report、Lesson Learnt 等",
        evaluation: "高效益可開發", status: "manual", roi_score: "high",
        roi_analysis: { cost: "約 1.5 人月", time_saved: "單份報告節省 2 小時", error_rate: "降低 50% 誤植" },
        reason: "佔用極大時間之低效文書。開發自動套版腳本直讀資料庫生成草稿。", tools: []
      },
      {
        id: "dqpm_5", category: "2. 文件與報告產出", title: "產出 MTBF 報告、DFMEA 支援",
        evaluation: "高效益可開發", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 3 人月", time_saved: "節省 80% 製作時間", error_rate: "零計算錯誤" },
        reason: "具備固定數學模型與查表標準。匯入 BOM 表即可一鍵產出預估結果。",
        tools: [
          { name: "BOM tool(TK)", benefit: "快速匯入物料清單" },
          { name: "MTBF 報告合併及制定版面(TK)", benefit: "自動化報告產出" }
        ]
      },
      {
        id: "dqpm_6", category: "2. 文件與報告產出", title: "產出 DVT Plan",
        evaluation: "高效益可開發", status: "manual", roi_score: "high",
        roi_analysis: { cost: "約 2 人月", time_saved: "每案節省 3 小時", error_rate: "降低 20%" },
        reason: "可採半自動化策略。由 DQPM 彈性勾選測項產出 Excel 後，透過 API 串接自動於 Jira 批次建立 Test Plan。", tools: []
      },
      {
        id: "dqpm_7", category: "3. 異常與風險管理", title: "更新異常追蹤資訊",
        evaluation: "高效益可開發", status: "manual", roi_score: "high",
        roi_analysis: { cost: "約 1 人月", time_saved: "每週節省 4 小時", error_rate: "N/A" },
        reason: "資料跨系統搬運。可透過 API 建立自動化戰情看板 (Dashboard)，免除人工撈取。", tools: []
      }
    ]
  },
  LAB_ENG: {
    color: "#ffbb00",
    tasks: [
      {
        id: "eng_1", category: "1. 主要工作項目", title: "DVT 測試執行與技轉",
        evaluation: "維持人工", status: "manual", roi_score: "low",
        roi_analysis: { cost: "N/A", time_saved: "N/A", error_rate: "N/A" },
        reason: "涉及硬體實體搬運、接線、機台操作與初步 debug。", tools: []
      },
      {
        id: "eng_5", category: "2. 文件與報告產出", title: "測試文件審核 (DVT Plan/QA Report)",
        evaluation: "高效益可開發", status: "manual", roi_score: "high",
        roi_analysis: { cost: "約 2 人月", time_saved: "單次審核節省 1 小時", error_rate: "降低 90% 漏看風險" },
        reason: "人工比對海量 Log 易疲勞漏看。開發腳本交叉比對達完美防呆。", tools: []
      },
      {
        id: "eng_6", category: "2. 文件與報告產出", title: "法規更新&測試 SOP (新增或修改)",
        evaluation: "半自動", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 4 人月", time_saved: "每月節省 10 小時檢索", error_rate: "無" },
        reason: "1.確認法規是否有新版可以透過自動化\n2.法規研讀可藉由爬蟲工具加快理解\n3.SOP 邏輯撰寫，無法自動化。",
        tools: [
          { name: "DQA法規Checker(Gino)", benefit: "自動檢索法規變更" },
          { name: "文章爬蟲工具(TK)", benefit: "快速收集法規資訊" }
        ]
      },
      {
        id: "eng_7", category: "2. 文件與報告產出", title: "Jira測試資料整理",
        evaluation: "高效益可開發", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 2.5 人月", time_saved: "單案節省 8 小時", error_rate: "降低 40% 命名錯誤" },
        reason: "建立自動化工具以利這些需重複的取出圖片、重新命名以及將Excel檔拉成圖表的作業。",
        tools: [
          { name: "BatchRenameTool", benefit: "照片批次命名(Anna)" },
          { name: "WordImageExtractor", benefit: "批次取出Profile圖片(Anna)" },
          { name: "ChamberCurvePlotter", benefit: "數據轉圖表(Anna)" }
        ]
      },
      {
        id: "eng_8", category: "2. 文件與報告產出", title: "Jira測試資料上傳",
        evaluation: "高效益可開發", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 1 人月", time_saved: "單案節省 2 小時", error_rate: "避免上傳遺漏" },
        reason: "繁瑣的 log 打包上傳與系統狀態更新動作。可開發測試機台腳本自動更新 Ticket。",
        tools: [{ name: "jira_uploadfile", benefit: "自動依順序上傳(Anna)" }]
      }
    ]
  },
  LAB_TA: {
    color: "#ff00ff",
    tasks: [
      {
        id: "ta_4", category: "2. 文件與報告產出", title: "測試證據整理與提供 (For Lab Eng.)",
        evaluation: "高效益可開發", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 1.5 人月", time_saved: "每日節省 1.5 小時", error_rate: "避免錯置" },
        reason: "高度枯燥的資料搬運。完全可開發 RPA 或 Python 腳本，從機台自動撈取 Raw Data 進行重新命名、打包與共享提供。",
        tools: [{ name: "Folder_create_S&V", benefit: "自動化資料夾結構生成(Anna)" }]
      },
      {
        id: "ta_6", category: "4. 維運與管制", title: "設備：保養維修統計管制",
        evaluation: "高效益可開發", status: "automated", roi_score: "high",
        roi_analysis: { cost: "約 3 人月", time_saved: "免除人工盤點", error_rate: "降低無預警停機率 20%" },
        reason: "已導入自動化儀表板控管，可即時追蹤設備健康度。",
        tools: [{ name: "設備儀錶板(Kevin)", benefit: "實時監控設備狀態" }]
      },
      {
        id: "ta_7", category: "4. 維運與管制", title: "治具：治具盤點整合管制",
        evaluation: "高效益可開發", status: "manual", roi_score: "high",
        roi_analysis: { cost: "約 2 人月", time_saved: "每月節省 5 小時", error_rate: "盤點準確率提升至 99%" },
        reason: "強烈建議系統化。可透過數據自動推算治具耗損率，作為次年採購預算的精準評估依據。", tools: []
      }
    ]
  }
};
