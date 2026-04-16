#!/usr/bin/env node
/**
 * Claude Code PreToolUse Hook
 * 攔截所有工具呼叫，推播到手機等待授權
 *
 * stdin 格式（Claude Code 傳入）：
 * { "tool_name": "Bash", "tool_input": { "command": "..." } }
 */

const http = require('http');

const PIN = process.env.CLAUDE_REMOTE_PIN || '1234';
const PORT = process.env.CLAUDE_REMOTE_PORT || '3799';
const HOST = process.env.CLAUDE_REMOTE_HOST || 'localhost';

function post(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = http.request({
      hostname: HOST,
      port: PORT,
      path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
        'x-pin': PIN,
      },
    }, (res) => {
      let raw = '';
      res.on('data', chunk => raw += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch { resolve({ ok: false }); }
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function main() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;

  let toolName = 'Unknown';
  let content = '';

  try {
    const parsed = JSON.parse(input);
    toolName = parsed.tool_name || 'Unknown';
    const ti = parsed.tool_input || {};
    // 組合可讀的內容
    if (ti.command) content = ti.command;
    else if (ti.path) content = `${ti.path}${ti.content ? '\n' + ti.content.slice(0, 200) : ''}`;
    else content = JSON.stringify(ti).slice(0, 300);
  } catch {
    content = input.slice(0, 300);
  }

  const id = `hook-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  try {
    const result = await post('/api/hook/notify', { id, tool: toolName, content });
    if (result.answer === 'no') {
      process.stderr.write(`[claude-remote] 使用者拒絕執行 ${toolName}\n`);
      process.exit(1);
    }
    process.exit(0);
  } catch (err) {
    // 伺服器無回應時放行（不阻斷工作流）
    process.stderr.write(`[claude-remote] 無法連線到伺服器，自動放行：${err.message}\n`);
    process.exit(0);
  }
}

main();
