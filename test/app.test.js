const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createJanRajServer } = require('../server');

test('Server serves JanRaj assets, health check, and blocks private files', async () => {
  const srv = createJanRajServer({ env: { PORT: '0' } });
  await new Promise(resolve => srv.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const rRoot = await fetch(`${base}/`);
    assert.equal(rRoot.status, 200);
    assert.equal(rRoot.headers.get('x-frame-options'), 'DENY');
    const html = await rRoot.text();
    assert.ok(!html.includes('accounts.google.com/gsi/client'));
    assert.ok(!html.includes('digilocker'));

    const rHealth = await fetch(`${base}/api/health`);
    assert.equal(rHealth.status, 200);
    assert.deepEqual(await rHealth.json(), { ok: true, mode: 'local' });

    const rSecret = await fetch(`${base}/.env`);
    assert.equal(rSecret.status, 404);
    const rSrv = await fetch(`${base}/server.js`);
    assert.equal(rSrv.status, 404);
  } finally {
    await new Promise(resolve => srv.close(resolve));
  }
});

test('JanRaj E2E: separate chats, read notification removal, 2-way negotiation, and done removal', () => {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'app.js'), 'utf8');
  const noop = () => {};
  const elMap = {};
  const mkEl = (id) => ({
    id, value: '', innerHTML: '', textContent: '', dataset: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    addEventListener: noop, scrollIntoView: noop
  });
  const getEl = (id) => (elMap[id] = elMap[id] || mkEl(id));
  const store = {};
  const ctx = {
    document: { getElementById: getEl, querySelectorAll: () => [], createElement: () => mkEl('tmp') },
    navigator: {},
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
    console, setTimeout, clearTimeout
  };
  const app = new Function('document', 'navigator', 'localStorage', 'console', 'setTimeout', 'clearTimeout', code + '\nreturn app;')(
    ctx.document, ctx.navigator, ctx.localStorage, ctx.console, ctx.setTimeout, ctx.clearTimeout
  );

  // Enter app & post two separate tasks
  getEl('entry-name').value = 'Dharun';
  app.enterApp({ preventDefault: noop });

  getEl('work-title').value = 'Home Cleaning';
  getEl('work-desc').value = 'Clean 2 BHK';
  getEl('work-budget').value = '500';
  getEl('work-radius').value = '500';
  getEl('work-time').value = '2 hrs';
  app.submitWork({ preventDefault: noop });

  getEl('work-title').value = 'Assignment Help';
  getEl('work-desc').value = 'Format lab report';
  getEl('work-budget').value = '300';
  getEl('work-radius').value = '500';
  getEl('work-time').value = '1-2 hours';
  app.submitWork({ preventDefault: noop });

  assert.equal(app.state.works.length, 2);
  const w2 = app.state.works[0].id; // Assignment Help
  const w1 = app.state.works[1].id; // Home Cleaning

  // 1. 2-way Price Negotiation on w1: Worker asks 550 -> Giver counters 525 -> Worker accepts 525
  app.toggleRole(); // Work Taker
  getEl('neg-amount').value = '550';
  getEl('neg-note').value = 'Bringing own supplies';
  app.requestAcceptWork(w1, true);
  assert.equal(app.state.works.find(w => w.id === w1).status, 'pending_approval');
  assert.equal(app.state.notificationsList.length, 1);

  app.toggleRole(); // Work Giver
  getEl('giver-counter-amount').value = '525';
  app.counterFromGiver(w1);
  assert.equal(app.state.works.find(w => w.id === w1).pendingOffer.amount, 525);
  assert.equal(app.state.notificationsList.length, 1);

  app.toggleRole(); // Work Taker accepts counter 525
  app.approveRequest(w1, true);
  assert.equal(app.state.works.find(w => w.id === w1).agreedBudget, 525);
  assert.equal(app.state.works.find(w => w.id === w1).chatEnabled, true);
  // Approval notification was removed
  assert.equal(app.state.notificationsList.length, 0);

  // Approve w2 as well to test separate chats
  app.requestAcceptWork(w2, false);
  app.toggleRole(); // Work Giver
  app.approveRequest(w2, true);

  // 2. Separate chat threads per work
  app.openChatForWork(w1);
  getEl('chat-input').value = 'Cleaning message only';
  app.sendChatMessage();

  app.openChatForWork(w2);
  getEl('chat-input').value = 'Assignment message only';
  app.sendChatMessage();

  assert.equal(app.state.messagesByWork[w1].length, 2); // system + 1 message
  assert.equal(app.state.messagesByWork[w2].length, 2); // system + 1 message
  assert.ok(!app.state.messagesByWork[w1].some(m => m.text.includes('Assignment message only')));

  // 3. Read info notification auto-removes on closeNotifications
  app.state.notificationsList.push({
    id: 'n_read_test',
    workId: w2,
    type: 'info',
    title: 'Test info notice',
    subtitle: 'Read to dismiss'
  });
  app.openNotifications();
  app.closeNotifications();
  assert.equal(app.state.notificationsList.some(n => n.id === 'n_read_test'), false);

  // 4. Marking w1 done removes it from active works & deletes its chat thread
  app.completeWork(w1);
  assert.equal(app.state.works.some(w => w.id === w1), false);
  assert.equal(app.state.messagesByWork[w1], undefined);
  assert.equal(app.state.earnings, Math.round(525 * 0.9));
  assert.equal(app.state.completedWorks.length, 1);
});

test('Cloudflare build and Worker fetch handler work cleanly', async () => {
  const { buildStatic } = require('../scripts/build-static');
  const tmpDist = fs.mkdtempSync(path.join(require('os').tmpdir(), 'janraj-dist-'));
  try {
    const count = buildStatic(tmpDist);
    assert.equal(count, 3);
    assert.ok(fs.existsSync(path.join(tmpDist, 'index.html')));
    assert.ok(fs.existsSync(path.join(tmpDist, 'css', 'style.css')));
    assert.ok(fs.existsSync(path.join(tmpDist, 'js', 'app.js')));
    assert.equal(fs.existsSync(path.join(tmpDist, '.env')), false);
    assert.equal(fs.existsSync(path.join(tmpDist, 'server.js')), false);
  } finally {
    fs.rmSync(tmpDist, { recursive: true, force: true });
  }

  const worker = (await import('../src/worker.mjs')).default;
  const fakeAssets = {
    async fetch(req) {
      const p = new URL(req.url).pathname;
      if (p === '/' || p === '/index.html') {
        return new Response('<!DOCTYPE html><title>JanRaj</title>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' }
        });
      }
      return new Response('Not found', { status: 404 });
    }
  };

  const rHealth = await worker.fetch(new Request('https://janraj.example/api/health'), { ASSETS: fakeAssets });
  assert.equal(rHealth.status, 200);
  assert.equal(rHealth.headers.get('x-frame-options'), 'DENY');
  assert.deepEqual(await rHealth.json(), { ok: true, mode: 'cloudflare-worker' });

  const rApiMissing = await worker.fetch(new Request('https://janraj.example/api/missing'), { ASSETS: fakeAssets });
  assert.equal(rApiMissing.status, 404);

  const rRoot = await worker.fetch(new Request('https://janraj.example/'), { ASSETS: fakeAssets });
  assert.equal(rRoot.status, 200);
  assert.equal(rRoot.headers.get('x-frame-options'), 'DENY');
  assert.equal(rRoot.headers.get('x-content-type-options'), 'nosniff');

  const rDotEnv = await worker.fetch(new Request('https://janraj.example/.env'), { ASSETS: fakeAssets });
  assert.equal(rDotEnv.status, 404);
});
