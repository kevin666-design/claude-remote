# Claude Code 遠端控制工具

手機 → WiFi → 電腦，直接在 VS Code Claude Code 對話框送出指令。

## 項目說明

**claude-remote** 是一個完整的遠端開發工具套件，讓你可以用手機或其他設備遠端控制在 VS Code 中運行的 Claude Code。包括：

- **主伺服器**：Express.js 後端，管理連接與命令轉發
- **前端頁面**：簡單的 PIN 驗證 Web UI
- **VS Code Extension**：轉發終端輸出到伺服器
- **Cloudflare Tunnel**：安全的公網隧道支持

## 架構說明

```
手機瀏覽器 → HTTPS（Cloudflare Tunnel）→ Node.js 伺服器 → PowerShell 剪貼板 → VS Code
```

## 環境需求

- **Node.js**：v18+ （使用 nvm 或 Volta 管理）
- **npm**：7+
- **Windows 10/11**：PowerShell 5.1+
- **npm test**：需要 Jest 與 Supertest

## 快速開始

### 1. 安裝依賴

```bash
npm install
```

### 2. 配置環境變數

複製 `.env.example` 為 `.env`：

```bash
cp .env.example .env
```

編輯 `.env`，設定以下重要變數：

```env
PORT=3799
PIN=1234              # 改成你自己的 PIN 碼
LOG_LEVEL=info
CLOUDFLARE_TUNNEL_TOKEN=  # 可選，用於永久隧道
```

### 3. 啟動伺服器

開發模式：
```bash
npm run dev
```

生產模式：
```bash
npm start
```

伺服器啟動後會顯示本機 IP，例如：
```
> 伺服器運行在 http://192.168.1.100:3799
> 請在手機瀏覽器開啟
```

### 4. 手機操作

1. 確保手機和電腦連接同一個 WiFi
2. 用手機瀏覽器開啟伺服器地址（上面的 IP）
3. 輸入 PIN 碼登入
4. **在 VS Code 點一下 Claude Code 對話框**（讓它獲得焦點）
5. 在手機上輸入指令 → 按送出

## 進階配置

### VS Code Extension 設定

1. 在 VS Code 中打開設定（Ctrl+,）
2. 搜尋 `claudeRemote`
3. 設定 `claudeRemote.serverUrl` 和 `claudeRemote.pin`

### 使用 Cloudflare Tunnel

快速隧道（臨時 URL，每次啟動都不同）：
```bash
npm run tunnel
```

永久隧道（需要 CLOUDFLARE_TUNNEL_TOKEN）：
```powershell
powershell -File scripts/start-tunnel.ps1
```

## 運作原理

1. 手機透過 HTTP 送出指令
2. 伺服器驗證 PIN 碼
3. 使用 PowerShell 把文字寫入剪貼板
4. 模擬 Ctrl+V 貼入 VS Code 的 Claude Code 對話框
5. 可選擇自動按 Enter 送出指令

**重點：送出前必須先點擊 VS Code 的 Claude Code 對話框，確保它有焦點**

## Yes/No 確認

當 Claude Code 提示需要確認時：
- 畫面頂部會顯示黃色確認橫幅
- 點 Yes 或 No 即可回覆

## 自訂捷徑

首次執行後會自動生成 `shortcuts.json`，可以自訂快速指令：

```json
[
  { "label": "繼續", "text": "continue" },
  { "label": "提交", "text": "commit and push" },
  { "label": "執行測試", "text": "npm test" }
]
```

修改後重啟伺服器即可生效。

## 測試

執行完整測試套件：
```bash
npm test
```

包括：
- API 端點驗證
- PIN 碼驗證
- 命令執行邏輯
- 預授權與批准機制

## 目錄結構

```
claude-remote/
├── server.js                 # 主伺服器程式
├── public/
│   ├── index.html           # 前端頁面
│   └── style.css            # 樣式
├── tests/
│   ├── server.test.js       # 伺服器測試
│   └── hook.test.js         # Hook 機制測試
├── vscode-extension/         # VS Code Extension
│   ├── package.json
│   └── extension.js
├── scripts/
│   └── start-tunnel.ps1     # Cloudflare Tunnel 啟動腳本
├── .env.example             # 環境變數範本
└── package.json
```

## 重要注意事項

- **安全性**：僅在信任的家用 WiFi 中使用，不要暴露到公網
- **PIN 碼**：務必改掉預設的 1234，設定強力 PIN 碼
- **焦點**：送出指令前確保 Claude Code 對話框有焦點
- **隱私**：所有命令紀錄存放在本地，不會上傳到雲端

## 故障排除

### 連接失敗
- 確認手機和電腦在同一個 WiFi 網路
- 檢查防火牆是否允許 3799 通訊埠

### 指令未送出
- 確認已在 VS Code 點擊 Claude Code 對話框
- 檢查 PIN 碼是否正確
- 查看伺服器日誌（設定 `LOG_LEVEL=debug`）

### Cloudflare Tunnel 無法連接
- 確認 `cloudflared` 已安裝：`scoop install cloudflared`
- 檢查 CLOUDFLARE_TUNNEL_TOKEN 是否正確
- 查看隧道日誌診斷問題

## 授權與貢獻

本專案為個人開發工具，開源供參考。
歡迎透過 GitHub Issues 回報問題或提出建議。
