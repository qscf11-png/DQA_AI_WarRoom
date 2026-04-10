import { spawn } from 'child_process';

console.log('\x1b[36m%s\x1b[0m', '>> 啟動戰情室後端伺服器 (Port 3001)...');
const backend = spawn('node', ['server.js'], { stdio: 'inherit', shell: true });

console.log('\x1b[33m%s\x1b[0m', '>> 啟動戰情室前端介面 (Port 3000)...');
const frontend = spawn('npm', ['run', 'dev'], { stdio: 'inherit', shell: true });

process.on('SIGINT', () => {
  console.log('\n>> 正在關閉所有伺服器程序...');
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit();
});
