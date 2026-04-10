import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import multer from 'multer';
import { fileURLToPath } from 'url';
import * as xlsx from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 8511;
const DATA_FILE = path.join(__dirname, 'data.json');

// 確保上傳目錄存在
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    // 解碼中文檔名（multer 預設 latin1 編碼）
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(originalName);
    const base = path.basename(originalName, ext).replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]/g, '_');
    const finalName = `${timestamp}_${base}${ext}`;
    console.log(`[Multer] 真實檔名: ${originalName} -> 儲存檔名: ${finalName}`);
    cb(null, finalName);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 放寬到 100MB
});

// 為 Excel 匯入建立專用記憶體上傳物件，不落硬碟
const uploadMemory = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }
});

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());
// 提供前端編譯後的靜態檔案 (dist 目錄)
app.use(express.static(path.join(__dirname, 'dist')));
// 提供 public 目錄靜態存取（/uploads/...）
app.use(express.static(path.join(__dirname, 'public')));

// 健康檢查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '2.0-upload-ready', time: new Date().toISOString() });
});

// GET /api/data：讀取 data.json
app.get('/api/data', (req, res) => {
  try {
    const rawData = fs.readFileSync(DATA_FILE, 'utf8');
    res.json(JSON.parse(rawData));
  } catch (error) {
    console.error('讀取資料失敗:', error);
    res.status(500).json({ error: 'Failed to read data' });
  }
});

// POST /api/data：寫入 data.json
app.post('/api/data', (req, res) => {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(req.body, null, 2), 'utf8');
    res.json({ message: 'Data saved successfully' });
  } catch (error) {
    console.error('寫入資料失敗:', error);
    res.status(500).json({ error: 'Failed to save data' });
  }
});

// POST /api/upload：接受任意格式檔案，儲存後回傳可存取的 URL
app.post('/api/upload', (req, res, next) => {
  console.log(`[Server] 收到上傳請求: ${req.headers['content-type']}, 大小: ${req.headers['content-length']} bytes`);
  next();
}, upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      console.error('[Server] 上傳失敗: req.file 為空');
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const originalName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    console.log(`[Server] 上傳成功: ${originalName} -> ${req.file.filename}`);
    const ext = path.extname(originalName).toLowerCase();
    const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp'];
    const type = imageExts.includes(ext) ? 'image' : 'file';
    res.json({
      url: `/uploads/${req.file.filename}`,
      filename: originalName,
      type
    });
  } catch (error) {
    console.error('[Server] 處理上傳過程發生錯誤:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// GET /api/export: 匯出 Excel
app.get('/api/export', (req, res) => {
  try {
    const rawData = fs.readFileSync(DATA_FILE, 'utf8');
    const data = JSON.parse(rawData);
    const rows = [];
    Object.keys(data).forEach(deptId => {
      const dept = data[deptId];
      dept.tasks.forEach(task => {
        const toolList = task.tools && task.tools.length > 0 ? task.tools : [null];
        toolList.forEach(tool => {
           rows.push({
             '部門': deptId === 'LAB_ENG' ? 'LAB ENGINEERING' : deptId.replace('_', ' '),
             '分類': task.category,
             '任務名稱': task.title,
             '評估等級': task.evaluation,
             '評估原因': task.reason,
             '目前狀態': task.status === 'automated' ? '已自動化' : '維持人工',
             '投入資源(成本)': task.roi_analysis?.cost || '',
             '預期人力效益': task.roi_analysis?.benefit_manpower || 'N/A',
             '預期時間效益': task.roi_analysis?.benefit_time || task.roi_analysis?.time_saved || 'N/A',
             '預期成本效益': task.roi_analysis?.benefit_cost || 'N/A',
             '防呆與錯誤率': task.roi_analysis?.error_rate || '',
             '工具名稱': tool ? tool.name : '',
             '工具描述': tool ? tool.benefit : '',
             '工具狀態': tool ? (tool.status || '') : ''
           });
        });
      });
    });

    const wb = xlsx.utils.book_new();
    const ws = xlsx.utils.json_to_sheet(rows);
    ws['!cols'] = [ { wch: 15 }, { wch: 25 }, { wch: 40 }, { wch: 15 }, { wch: 50 }, { wch: 10 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 30 }, { wch: 40 }, { wch: 10 } ];
    xlsx.utils.book_append_sheet(wb, ws, "Automation Tasks");
    
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="DQA_Automation_List.xlsx"');
    res.send(buffer);
  } catch (err) {
    console.error('Export failed:', err);
    res.status(500).send('Export failed');
  }
});

// POST /api/import: 匯入 Excel 並覆蓋/合併
app.post('/api/import', uploadMemory.single('file'), (req, res) => {
  try {
    // 權限驗證：確保只有授權管理員能進行數據覆蓋
    const authCode = req.headers['x-admin-password'];
    if (authCode !== 'DQA_ADMIN_2026') {
      return res.status(401).json({ error: 'Unauthorized: Incorrect Admin Password' });
    }
    
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    // 直接讀取 Buffer，不經過硬碟
    const wb = xlsx.read(req.file.buffer, { type: 'buffer' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = xlsx.utils.sheet_to_json(ws, { raw: false });

    // 載入舊資料（為了保留 Excel 沒有的 detail 欄位：Markdown, Attachments）
    const oldDataRaw = fs.readFileSync(DATA_FILE, 'utf8');
    const oldData = JSON.parse(oldDataRaw);
    const newData = {
      DQPM: { color: '#00f2ff', tasks: [] },
      LAB_ENG: { color: '#ffbb00', tasks: [] },
      LAB_TA: { color: '#ff00ff', tasks: [] }
    };

    rows.forEach(row => {
      let deptId = row['部門'];
      if (deptId === 'LAB ENGINEERING') deptId = 'LAB_ENG';
      else if (deptId === 'LAB TA') deptId = 'LAB_TA';
      else if (!deptId) return; // skip empty

      if (!newData[deptId]) newData[deptId] = { color: '#ffffff', tasks: [] };

      // 找尋是否有對應的任務
      let task = newData[deptId].tasks.find(t => t.title === row['任務名稱']);
      
      const oldDept = oldData[deptId] || { tasks: [] };
      const oldTask = oldDept.tasks.find(t => t.title === row['任務名稱']) || {};

      if (!task) {
        task = {
          id: oldTask.id || `task_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
          title: row['任務名稱'] || "未命名任務",
          category: row['分類'] || "未分類",
          evaluation: row['評估等級'] || "維持人工",
          reason: row['評估原因'] || "",
          status: row['目前狀態'] === '已自動化' ? 'automated' : 'manual',
          roi_score: 'low',
          type: 'new',
          roi_analysis: {
            cost: row['投入資源(成本)'] || "N/A",
            benefit_manpower: row['預期人力效益'] || "N/A",
            benefit_time: row['預期時間效益'] || "N/A",
            benefit_cost: row['預期成本效益'] || "N/A",
            error_rate: row['防呆與錯誤率'] || "N/A"
          },
          tools: []
        };
        newData[deptId].tasks.push(task);
      }

      if (row['工具名稱']) {
        const oldTool = (oldTask.tools || []).find(t => t.name === row['工具名稱']) || {};
        task.tools.push({
          name: row['工具名稱'],
          benefit: row['工具描述'] || '',
          status: row['工具狀態'] || '待開始',
          usage: oldTool.usage || '',
          progress: oldTool.progress || [],
          attachments: oldTool.attachments || []
        });
      }
    });

    fs.writeFileSync(DATA_FILE, JSON.stringify(newData, null, 2), 'utf8');
    res.json({ message: 'Import successful' });
  } catch (err) {
    console.error('Import failed:', err);
    res.status(500).json({ error: 'Import failed: ' + (err.message || 'Unknown error') });
  }
});

// SPA 路由支援：將非 API 的請求都導向 index.html
// SPA 路由支援：將非匹配的請求都導向 index.html (取代複雜的萬用路由語法)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`DQA War Room Backend running at Port ${PORT}`);
});
