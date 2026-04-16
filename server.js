/**
 * Claude Code 遠端控制伺服器
 * 手機 → 本機伺服器 → 剪貼板 → 自動輸入到 VS Code Claude Code 對話框
 *
 * 需求：Node.js 18+
 * 安裝：npm install express cors robotjs
 *   注意：robotjs 在 Windows 需要先裝 windows-build-tools
 *   替代方案（更簡單）：npm install express cors
 *   使用 PowerShell 自動化取代 robotjs（見下方說明）
 */

const express = require('express');
const cors = require('cors');
const { execSync, exec } = require('child_process');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3799;

// ─── 設定區 ────────────────────────────────────────────────────────────────
const CONFIG = {
  // 是否啟用 PIN 碼保護（強烈建議開啟）
  USE_PIN: true,
  PIN: process.env.PIN || '1234',  // ← 從環境變數讀取，默認為 1234

  // 自動貼上延遲（毫秒）
  PASTE_DELAY: 300,

  // 是否自動按 Enter 送出
  AUTO_ENTER: true,
};
// ─── 設定區結束 ──────────────────────────────────────────────────────────

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── 工具函式：寫入剪貼板（Windows）
function writeClipboard(text) {
  const escaped = text.replace(/"/g, '\\"');
  const ps = `Set-Clipboard -Value "${escaped}"`;
  execSync(`powershell -command "${ps}"`);
}

// ── 工具函式：模擬 Ctrl+V 貼到前景視窗，可選擇性按 Enter
function pasteToForeground(pressEnter = true) {
  let script = `
Add-Type -AssemblyName System.Windows.Forms
Start-Sleep -Milliseconds ${CONFIG.PASTE_DELAY}
[System.Windows.Forms.SendKeys]::SendWait("^v")
`;
  if (pressEnter) {
    script += `
Start-Sleep -Milliseconds 200
[System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
`;
  }
  exec(`powershell -command "${script.replace(/\n/g, ';')}"`);
}

// ── 工具函式：聚焦 VS Code 窗口
function activateVSCode() {
  const ps = `
Add-Type -AssemblyName Microsoft.VisualBasic
$proc = Get-Process | Where-Object { $_.MainWindowTitle -match 'Visual Studio Code' } | Select-Object -First 1
if ($proc) {
  [Microsoft.VisualBasic.Interaction]::AppActivate($proc.Id)
  Start-Sleep -Milliseconds 300
}
`;
  try {
    execSync(`powershell -command "${ps.replace(/\n/g, ';')}"`);
  } catch (e) {
    // 聚焦失敗不中斷流程
  }
}

// ── PIN 驗證 middleware
function requirePin(req, res, next) {
  if (!CONFIG.USE_PIN) return next();
  const pin = req.headers['x-pin'] || req.body?.pin;
  if (pin !== CONFIG.PIN) {
    return res.status(401).json({ ok: false, error: '驗證失敗，PIN 碼錯誤' });
  }
  next();
}

// ── SSE 連線管理
const sseClients = new Set();

function sseBroadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try { client.write(payload); } catch {}
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// API 路由
// ─────────────────────────────────────────────────────────────────────────────

// 健康檢查
app.get('/api/ping', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

// SSE 連線端點
app.get('/api/events', requirePin, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`event: connected\ndata: ${JSON.stringify({ time: new Date().toISOString() })}\n\n`);

  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

// 送出一般指令
app.post('/api/send', requirePin, (req, res) => {
  const { text, autoEnter = CONFIG.AUTO_ENTER } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ ok: false, error: '指令不能為空' });
  }

  try {
    activateVSCode();
    writeClipboard(text.trim());
    pasteToForeground(autoEnter);
    console.log(`[送出] ${text.trim().slice(0, 80)}`);
    res.json({ ok: true, message: '已送出指令' });
  } catch (err) {
    console.error('[錯誤]', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 快速回覆 yes/no
app.post('/api/confirm', requirePin, (req, res) => {
  const { answer } = req.body; // 'yes' | 'no' | 'y' | 'n'
  if (!['yes', 'no', 'y', 'n'].includes(answer?.toLowerCase())) {
    return res.status(400).json({ ok: false, error: '只接受 yes / no' });
  }

  try {
    writeClipboard(answer.toLowerCase());
    pasteToForeground(true);
    console.log(`[確認] ${answer}`);
    res.json({ ok: true, message: `已回覆 ${answer}` });
  } catch (err) {
    console.error('[錯誤]', err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// 取得常用指令清單（可自訂）
app.get('/api/shortcuts', requirePin, (req, res) => {
  const shortcutsFile = path.join(__dirname, 'shortcuts.json');
  if (fs.existsSync(shortcutsFile)) {
    const data = JSON.parse(fs.readFileSync(shortcutsFile, 'utf-8'));
    return res.json({ ok: true, shortcuts: data });
  }
  // 預設捷徑
  res.json({
    ok: true,
    shortcuts: [
      { label: '繼續', text: 'continue' },
      { label: '完成後提交', text: 'commit and push when done' },
      { label: '解釋這段', text: 'explain this code' },
      { label: '寫測試', text: 'write tests for this' },
      { label: '修 bug', text: 'fix the bug' },
      { label: '優化效能', text: 'optimize for performance' },
    ]
  });
});

// 儲存自訂捷徑
app.post('/api/shortcuts', requirePin, (req, res) => {
  const { shortcuts } = req.body;
  if (!Array.isArray(shortcuts)) {
    return res.status(400).json({ ok: false, error: '格式錯誤' });
  }
  fs.writeFileSync(
    path.join(__dirname, 'shortcuts.json'),
    JSON.stringify(shortcuts, null, 2)
  );
  res.json({ ok: true });
});

// ─────────────────────────────────────────────────────────────────────────────
// 啟動
// ─────────────────────────────────────────────────────────────────────────────
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    const { networkInterfaces } = require('os');
    const nets = networkInterfaces();
    const ips = [];
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          ips.push(net.address);
        }
      }
    }

    console.log('\n╔══════════════════════════════════════════╗');
    console.log('║   Claude Code 遠端控制伺服器已啟動       ║');
    console.log('╠══════════════════════════════════════════╣');
    ips.forEach(ip => {
      console.log(`║  手機請開：http://${ip}:${PORT}  ║`);
    });
    console.log(`║  PIN 碼：${CONFIG.PIN}                              ║`);
    console.log('╚══════════════════════════════════════════╝\n');
    console.log('使用說明：');
    console.log('1. 確保手機與電腦在同一個 WiFi');
    console.log('2. 點擊 VS Code 的 Claude Code 對話框');
    console.log('3. 在手機上輸入指令後按送出\n');
  });
}

module.exports = app;
