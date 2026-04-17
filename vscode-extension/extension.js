const vscode = require('vscode');
const http = require('http');
const https = require('https');

let outputChannel;

function postOutput(serverUrl, pin, text) {
  const url = new URL('/api/output', serverUrl);
  const body = JSON.stringify({ text });
  const mod = url.protocol === 'https:' ? https : http;

  const req = mod.request({
    hostname: url.hostname,
    port: url.port,
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
      'x-pin': pin,
    },
  });
  req.on('error', () => {});
  req.write(body);
  req.end();
}

function activate(context) {
  outputChannel = vscode.window.createOutputChannel('Claude Remote Bridge');

  const config = vscode.workspace.getConfiguration('claudeRemote');
  const serverUrl = config.get('serverUrl');
  const pin = config.get('pin');

  const disposable = vscode.window.onDidWriteTerminalData((e) => {
    const text = e.data;
    if (text && text.trim()) {
      postOutput(serverUrl, pin, text);
    }
  });

  context.subscriptions.push(disposable);
  outputChannel.appendLine(`[claude-remote-bridge] 已啟動，轉發到 ${serverUrl}`);
}

function deactivate() {}

module.exports = { activate, deactivate };
