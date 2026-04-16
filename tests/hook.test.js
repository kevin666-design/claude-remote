const request = require('supertest');

let app;
beforeAll(() => {
  // 清除 require 快取確保使用最新的 server
  delete require.cache[require.resolve('../server')];
  app = require('../server');
});

describe('POST /api/hook/notify + /api/hook/respond', () => {

  test('notify 阻塊直到 respond 解除', async () => {
    const id = 'test-' + Date.now();

    // 先發 notify（不 await，讓它阻塊）
    // 使用 then() 確保請求立即發送
    const notifyPromise = request(app)
      .post('/api/hook/notify')
      .set('x-pin', '1234')
      .send({ id, tool: 'Bash', content: 'echo hello' })
      .then(res => res);

    // 等 100ms 確保 notify 已經開始處理
    await new Promise(r => setTimeout(r, 100));

    const respondRes = await request(app)
      .post('/api/hook/respond')
      .set('x-pin', '1234')
      .send({ id, answer: 'yes' });

    expect(respondRes.status).toBe(200);
    expect(respondRes.body.ok).toBe(true);

    const notifyRes = await notifyPromise;
    expect(notifyRes.status).toBe(200);
    expect(notifyRes.body.answer).toBe('yes');
  }, 10000);

  test('respond 接受 no', async () => {
    const id = 'test-no-' + Date.now();
    const notifyPromise = request(app)
      .post('/api/hook/notify')
      .set('x-pin', '1234')
      .send({ id, tool: 'Write', content: 'some file content' })
      .then(res => res);

    await new Promise(r => setTimeout(r, 100));

    await request(app)
      .post('/api/hook/respond')
      .set('x-pin', '1234')
      .send({ id, answer: 'no' });

    const notifyRes = await notifyPromise;
    expect(notifyRes.body.answer).toBe('no');
  }, 10000);

  test('respond 無效 answer 回傳 400', async () => {
    const res = await request(app)
      .post('/api/hook/respond')
      .set('x-pin', '1234')
      .send({ id: 'x', answer: 'maybe' });
    expect(res.status).toBe(400);
  }, 10000);
});
