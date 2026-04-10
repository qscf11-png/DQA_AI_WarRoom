import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as xlsx from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataFile = path.join(__dirname, 'data.json');
const rawData = fs.readFileSync(dataFile, 'utf8');
const data = JSON.parse(rawData);

const rows = [];

Object.keys(data).forEach(deptId => {
  const dept = data[deptId];
  dept.tasks.forEach(task => {
    
    // 如果有工具，逐列印出工具；如果沒有，單獨印出任務
    const toolList = task.tools && task.tools.length > 0 ? task.tools : [null];
    
    toolList.forEach(tool => {
       const row = {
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
       };
       rows.push(row);
    });
  });
});

const wb = xlsx.utils.book_new();
const ws = xlsx.utils.json_to_sheet(rows);

// 設定欄寬使之美觀
ws['!cols'] = [
  { wch: 15 }, // 部門
  { wch: 25 }, // 分類
  { wch: 40 }, // 任務名稱
  { wch: 15 }, // 評估等級
  { wch: 50 }, // 評估原因
  { wch: 10 }, // 目前狀態
  { wch: 15 }, // 投入資源
  { wch: 15 }, // 預期人力效益
  { wch: 15 }, // 預期時間效益
  { wch: 15 }, // 預期成本效益
  { wch: 20 }, // 錯誤率
  { wch: 30 }, // 工具名稱
  { wch: 40 }, // 工具描述
  { wch: 10 }  // 工具狀態
];

xlsx.utils.book_append_sheet(wb, ws, "Automation Tasks");

const outputPath = path.join(__dirname, 'DQA_Automation_List.xlsx');
xlsx.writeFile(wb, outputPath);
console.log('匯出成功：', outputPath);
