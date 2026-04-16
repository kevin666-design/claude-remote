const request = require('supertest');

// 伺服器在測試時不啟動 listen，改用 export
let app;
beforeAll(() => {
  process.env.PIN = 'testpin';
  process.env.PORT = '3799';
  app = require('../server');
});

describe('GET /api/ping', () => {
  test('回傳 ok:true', async () => {
    const res = await request(app).get('/api/ping');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });
});

describe('POST /api/send PIN 驗證', () => {
  test('無 PIN 回傳 401', async () => {
    const res = await request(app).post('/api/send').send({ text: 'hello' });
    expect(res.status).toBe(401);
  });

  test('錯誤 PIN 回傳 401', async () => {
    const res = await request(app)
      .post('/api/send')
      .set('x-pin', 'wrongpin')
      .send({ text: 'hello' });
    expect(res.status).toBe(401);
  });
});

describe('環境變數', () => {
  test('PIN 從環境變數讀取', async () => {
    const res = await request(app)
      .post('/api/send')
      .set('x-pin', 'testpin')
      .send({ text: 'test' });
    // 會呼叫 PowerShell，在測試環境可能失敗，只確認不是 401
    expect(res.status).not.toBe(401);
  });
});

describe('GET /api/events SSE', () => {
  test('回傳正確的 SSE headers', (done) => {
    const req = request(app)
      .get('/api/events')
      .set('x-pin', 'testpin')
      .buffer(false)
      .parse((res, callback) => {
        res.on('data', (chunk) => {
          const text = chunk.toString();
          if (text.includes('connected')) {
            callback(null, text);
          }
        });
        res.on('end', () => callback(null, ''));
        setTimeout(() => res.destroy(), 500);
      });

    req.then((res) => {
      expect(res.headers['content-type']).toMatch(/text\/event-stream/);
      done();
    }).catch(done);
  });
});
