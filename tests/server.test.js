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
