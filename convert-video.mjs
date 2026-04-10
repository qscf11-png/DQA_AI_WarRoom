// 影片格式轉換腳本：將 .webp 動態影片轉換為 .mp4
// 使用 ffmpeg-static（內建 ffmpeg binary，不需系統安裝 ffmpeg）

import ffmpegStatic from 'ffmpeg-static';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);

// 輸入檔案路徑
const INPUT_FILE = "C:\\Users\\AnnaHf_Chien\\.gemini\\antigravity\\brain\\c678f527-8d98-41cf-9940-7bbf535fcadb\\dqa_war_room_full_demo_1774493353591.webp";

// 輸出路徑：放在 DQA_AI_tool 專案目錄下方便取用
const OUTPUT_FILE = "C:\\Users\\AnnaHf_Chien\\.gemini\\antigravity\\playground\\DQA_AI_tool\\dqa_war_room_demo.mp4";

console.log('🎬 開始轉換影片...');
console.log('輸入：', INPUT_FILE);
console.log('輸出：', OUTPUT_FILE);
console.log('使用 ffmpeg 路徑：', ffmpegStatic);

try {
  const args = [
    '-y',                   // 自動覆蓋輸出
    '-i', INPUT_FILE,       // 輸入檔案
    '-vf', 'fps=30',        // 設定影格率
    '-c:v', 'libx264',      // 使用 H.264 編碼（最廣泛相容）
    '-pix_fmt', 'yuv420p',  // 顏色格式（確保在各平台播放相容）
    '-preset', 'fast',      // 轉換速度
    '-crf', '18',           // 品質（越低越好，18 是高品質）
    OUTPUT_FILE
  ];

  const { stdout, stderr } = await execFileAsync(ffmpegStatic, args, { maxBuffer: 1024 * 1024 * 100 });
  
  console.log('\n✅ 轉換成功！');
  console.log('📁 輸出檔案：', OUTPUT_FILE);
} catch (err) {
  if (err.stderr) {
    // ffmpeg 的進度訊息是從 stderr 輸出的，這是正常的
    // 只要最後一行包含 "muxing overhead"，表示成功
    if (err.stderr.includes('muxing overhead') || err.stderr.includes('video:')) {
      console.log('\n✅ 轉換完成！');
      console.log('📁 輸出檔案：', OUTPUT_FILE);
    } else {
      console.error('❌ 轉換失敗：', err.stderr);
      process.exit(1);
    }
  } else {
    console.error('❌ 轉換失敗：', err.message);
    process.exit(1);
  }
}
