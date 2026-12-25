import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const id = 'c9bd83ee-9c36-46ba-89a2-e7743ff23a5c';
const now = '2026-01-01T01:00:00Z';
const token = 'dashboard-fixture-owner-token-123';
const code = 'a'.repeat(64);
const agentToken = 'fixture-agent-bearer-not-for-the-browser';
const flightTool = 'mcp/servers/flight-demo/tools/simulate-booking';

async function bind(server) {
  const ready = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await ready;
  return server.address().port;
}

async function close(server) {
  await new Promise((resolve) => server.close(resolve));
}

function nativeForm(html, button) {
  const form = [...html.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/g)].find(([, body]) => body.includes(`>${button}</button>`));
  assert.ok(form, `Form for ${button} is missing`);
  const data = new FormData();
  for (const [tag] of form[1].matchAll(/<input\b[^>]*>/g)) {
    if (!tag.includes('type="hidden"')) continue;
    const name = tag.match(/\bname="([^"]+)"/)?.[1];
    const value = tag.match(/\bvalue="([^"]*)"/)?.[1] ?? '';
    if (name) data.set(name, value.replace(/&quot;|&#x27;|&amp;|&lt;|&gt;/g, (entity) => ({'&quot;': '"', '&#x27;': "'", '&amp;': '&', '&lt;': '<', '&gt;': '>'})[entity]));
  }
  assert.ok([...data.keys()].some((name) => name.startsWith('$ACTION_')));
  return data;
}

test('dashboard renders backend data, reviews requests, and resumes an approved flight simulation', { timeout: 60000 }, async (t) => {
  const calls = [];
  const flightCalls = [];
  let flightState = 'PENDING';
  let acceptFlightApproval = false;
  let state = 'PENDING';
  let sessions = 7;
  let acceptOwner = true;
  const backend = createServer(async (req, res) => {
    calls.push(`${req.method} ${req.url}`);
    res.setHeader('Content-Type', 'application/json');
    const send = (status, payload) => { res.statusCode = status; res.end(JSON.stringify(payload)); };
    const path = new URL(req.url, 'http://localhost').pathname.replace('/api/v1/', '');
    if (path === flightTool) {
      if (req.method !== 'POST' || req.headers.authorization !== `Bearer ${agentToken}`) return send(401, {});
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const request = JSON.parse(Buffer.concat(chunks));
      flightCalls.push(request);
      return flightState === 'APPROVED'
        ? send(200, {decision: {outcome: 'ALLOW'}, executed: true, result: {status: 'simulated', flight: 'PX 172', origin: 'KUL', destination: 'NRT', fare_myr: 1290}})
        : send(200, {decision: {outcome: 'HOLD'}, executed: false, approval_id: request.request_id, result: null});
    }
    req.resume();
    if (!acceptOwner || req.headers.authorization !== `Bearer ${token}`) return send(401, {});
    if (path === `agents/${id}/sessions/${id}/credentials` && req.method === 'POST') return send(201, {token: agentToken});
    const flight = flightCalls[0];
    if (flight && path === `approvals/${flight.request_id}`) {
      return send(200, {id: flight.request_id, status: flightState, consumed_at: null, reason: 'approval_required', expires_at: now, policy_version_ids: [],
        request: {...flight, action: 'mcp.flight.simulate_booking'}});
    }
    if (flight && path === `approvals/${flight.request_id}/approve` && req.method === 'POST') {
      if (!acceptFlightApproval) return send(409, {});
      flightState = 'APPROVED';
      return send(200, {status: flightState});
    }
    const trust = { score: 80, score_persisted: true, band: 'trusted' };
    const approval = { id, status: state, reason: 'Fixture review reason', expires_at: now, policy_version_ids: [],
      request: { agent_id: id, session_id: id, action: 'browser.read', resource: 'https://example.org/fares', task_id: id } };
    switch (path) {
      case 'agents': return send(200, [{ id, name: 'Fixture agent', type: 'local', status: 'active', created_at: now }]);
      case `agents/${id}`: return send(200, { id, name: 'Fixture agent', type: 'local', status: 'active', created_at: now });
      case 'dashboard/overview': return send(200, { active_sessions: sessions, pending_approvals: Number(state === 'PENDING') });
      case `dashboard/agents/${id}`: return send(200, { sessions: [], tasks: [], capabilities: [], trust: { ...trust, history: [], restrictions: {mode: 'none', allowed_actions: []} } });
      case 'dashboard/trust': return send(200, [{ ...trust, agent_id: id, active_sessions: sessions }]);
      case 'dashboard/integrations': return send(200, [{ id: 'fixture', name: 'Fixture adapter', status: 'enabled', connection_status: 'unknown', operations: ['catalog.lookup'], detail: 'Test adapter' }]);
      case 'audit-logs': case 'security-events': case 'policies': return send(200, []);
      case 'approvals': return send(200, state === 'PENDING' ? [approval] : []);
      case `approvals/${id}`: return send(200, approval);
      case `approvals/${id}/reject`: return send(409, {});
      case `approvals/${id}/approve`:
        if (req.method !== 'POST') return send(405, {});
        state = 'APPROVED';
        return send(200, { ...approval, status: state });
      default: return send(404, {});
    }
  });
  const apiPort = await bind(backend);
  t.after(() => close(backend));
  const probe = createServer();
  const port = await bind(probe);
  await close(probe);
  const origin = `http://127.0.0.1:${port}`;
  const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, PROXI_API_BASE_URL: `http://127.0.0.1:${apiPort}/api/v1`, PROXI_DEV_IDENTITY_TOKEN: token, PROXI_LOCAL_SIGN_IN_CODE: code,
      PROXI_FLIGHT_DEMO_BINDING: [id, id, id, id].join(','), PROXI_SECURE_COOKIES: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  next.stdout.on('data', (chunk) => { output += chunk; });
  next.stderr.on('data', (chunk) => { output += chunk; });
  t.after(async () => { if (next.exitCode === null && next.signalCode === null) { const exited = once(next, 'exit'); next.kill(); await exited; } });
  let home;
  for (let i = 0; i < 50 && next.exitCode === null; i++) {
    try { home = await fetch(origin); break; } catch { await delay(200); }
  }
  assert.ok(home, output);
  const get = async (path, cookie) => {
    const response = await fetch(`${origin}${path}`, { headers: { cookie }, redirect: 'manual' });
    assert.equal(response.status, 200, path);
    return response.text();
  };
  const homeHtml = await home.text();
  const signIn = nativeForm(homeHtml, 'Sign in locally');
  signIn.set('code', code);
  assert.doesNotMatch(homeHtml, /name="token"/);
  assert.ok(!homeHtml.includes(token));
  assert.ok(!homeHtml.includes(code));
  const guest = await fetch(`${origin}/agents`, {redirect: 'manual'});
  if (guest.status === 307) assert.equal(guest.headers.get('location'), '/');
  else assert.match(await guest.text(), /NEXT_REDIRECT;replace;\/;307/);
  const post = async (path, body, cookie = '') => {
    try {
      const response = await fetch(`${origin}${path}`, { method: 'POST', body, headers: { origin, cookie }, redirect: 'manual', signal: AbortSignal.timeout(5000) });
      return {status: response.status, headers: response.headers, html: await response.text()};
    } catch (error) {
      throw new Error(`POST ${path} failed: ${output}\n${calls.slice(-8).join('\n')}`, {cause: error});
    }
  };
  const beforeBlocked = calls.length;
  const blocked = await fetch(origin, { method: 'POST', body: signIn, redirect: 'manual' });
  assert.match(await blocked.text(), /Open the dashboard directly/);
  assert.equal(blocked.headers.get('set-cookie'), null);
  assert.equal(calls.length, beforeBlocked);
  signIn.set('code', 'b'.repeat(64));
  const wrongCode = await post('/', signIn);
  assert.match(wrongCode.html, /Local sign-in code was not accepted/);
  assert.equal(wrongCode.headers.get('set-cookie'), null);
  assert.equal(calls.length, beforeBlocked);
  signIn.set('code', code);
  acceptOwner = false;
  const denied = await post('/', signIn);
  assert.match(denied.html, /Owner access was not accepted/);
  assert.equal(denied.headers.get('set-cookie'), null);
  acceptOwner = true;
  const signedIn = await post('/', signIn);
  assert.equal(signedIn.status, 303);
  const setCookie = signedIn.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.ok(!setCookie.includes(token));
  const cookie = setCookie.split(';')[0];
  const tampered = `${cookie.slice(0, -1)}${cookie.endsWith('a') ? 'b' : 'a'}`;
  assert.match(await get('/', tampered), /Owner sign-in/);
  for (const [path, label] of Object.entries({ '/': 'Security overview', '/agents': 'Fixture agent',
    [`/agents/${id}`]: 'Fixture agent', '/policies': 'Policies', '/approvals': 'Fixture review reason',
    '/monitor': 'Recently blocked actions', '/trust': 'Trust &amp; risk', '/audit': 'Owner audit trail',
    '/integrations': 'Fixture adapter', '/settings': 'Color theme' })) {
    assert.ok((await get(path, cookie)).includes(label), path);
  }
  assert.match(await get('/', cookie), />7<\/p>/);
  sessions = 9;
  assert.match(await get('/', cookie), />9<\/p>/);
  const beforeFilter = calls.length;
  await get(`/audit?agent_id=${id}&decision=BLOCK&since=2026-01-01&field=action&find=catalog.lookup`, cookie);
  const filtered = calls.slice(beforeFilter).find((call) => call.startsWith('GET /api/v1/audit-logs?'));
  assert.ok(filtered);
  const params = new URLSearchParams(filtered.split('?')[1]);
  assert.equal(params.get('agent_id'), id);
  assert.equal(params.get('decision'), 'BLOCK');
  assert.equal(params.get('action'), 'catalog.lookup');
  assert.ok(params.get('since')?.startsWith('2026-01-01'));
  const path = `/approvals/${id}`;
  const browser = await chromium.launch({ channel: process.env.PROXI_TEST_BROWSER_CHANNEL || undefined });
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(origin);
  await page.getByLabel('Local sign-in code').fill(code);
  await page.getByRole('button', {name: 'Sign in locally'}).click();
  const workspace = page.getByRole('region', {name: 'Where should we start?'});
  await workspace.getByRole('textbox', {name: 'Ask PROXI'}).waitFor();
  assert.equal(await workspace.getByRole('list', {name: 'Workspace shortcuts'}).getByRole('link').count(), 3);
  const dither = await workspace.evaluate(async (element) => {
    const image = new Image();
    image.src = getComputedStyle(element).backgroundImage.match(/url\("(.*)"\)/)[1];
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, 800, 480);
    return [0, 80, 240, 398].map((x) => {
      const pixels = ctx.getImageData(x, 240, 4, 4).data;
      return [...pixels].filter((value, index) => index % 4 === 0 && value === 28).length;
    });
  });
  assert.ok(dither[0] === 0 && dither.every((count, i) => i === 0 || count > dither[i - 1]) && dither[3] === 16, dither.join(', '));
  const sidebar = page.getByRole('navigation', {name: 'Control plane'});
  const agentsLink = sidebar.getByRole('link', {name: 'Agents', exact: true});
  const agentsTip = agentsLink.getByText('Agents', {exact: true});
  assert.equal(await sidebar.getByRole('link', {name: 'Overview'}).getAttribute('aria-current'), 'page');
  assert.equal(await agentsTip.isVisible(), false);
  await agentsLink.hover();
  await agentsTip.waitFor();
  await page.mouse.move(600, 400);
  await agentsTip.waitFor({state: 'hidden'});
  await sidebar.getByRole('link', {name: 'Overview'}).focus();
  await page.keyboard.press('Tab');
  await agentsTip.waitFor();

  const expandSidebar = page.getByRole('button', {name: 'PROXI: Expand sidebar', exact: true});
  const collapseSidebar = page.getByRole('button', {name: 'PROXI: Collapse sidebar', exact: true});
  const checkBrand = async (toggle, glyph) => {
    assert.equal(await page.locator('button[aria-controls="control-plane-nav"]').count(), 1);
    const logo = toggle.getByText(glyph, {exact: true});
    const mark = await logo.boundingBox();
    const wordmark = await toggle.getByText('PROXI', {exact: true}).boundingBox();
    assert.ok(Math.abs(mark.y + mark.height / 2 - wordmark.y - wordmark.height / 2) <= 1);
    assert.ok(wordmark.x >= mark.x + mark.width && wordmark.x - mark.x - mark.width <= 8);
    assert.ok(await logo.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)) >
      await agentsLink.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)));
  };
  assert.match(await workspace.getByRole('link', {name: 'Settings'}).textContent(), /\[\*\]/);
  assert.match(await sidebar.getByRole('link', {name: 'Settings'}).textContent(), /\[\*\]/);
  await checkBrand(expandSidebar, '|<|');
  const compactWidth = (await sidebar.boundingBox()).width;
  assert.equal(await expandSidebar.getAttribute('aria-expanded'), 'false');
  await expandSidebar.focus();
  await page.keyboard.press('Enter');
  assert.equal(await collapseSidebar.getAttribute('aria-expanded'), 'true');
  assert.ok((await sidebar.boundingBox()).width > compactWidth);
  await agentsTip.waitFor();
  await checkBrand(collapseSidebar, '|>|');

  await workspace.getByRole('link', {name: 'Settings'}).click();
  await page.getByRole('radio', {name: 'light'}).check();
  await sidebar.getByRole('link', {name: 'Overview'}).click();
  const composer = workspace.locator('form');
  await composer.waitFor();
  assert.equal(await collapseSidebar.getAttribute('aria-expanded'), 'true');
  await collapseSidebar.click();
  await agentsTip.waitFor({state: 'hidden'});
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  assert.deepEqual(await composer.evaluate((element) => {
    return [getComputedStyle(element).backgroundColor, getComputedStyle(element.querySelector('input')).color];
  }), ['rgb(245, 245, 245)', 'rgb(10, 10, 10)']);

  await page.setViewportSize({width: 390, height: 844});
  await expandSidebar.click();
  await agentsTip.waitFor();
  await checkBrand(collapseSidebar, '|>|');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await collapseSidebar.click();
  await checkBrand(expandSidebar, '|<|');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await workspace.getByRole('link', {name: 'Manage agents and sessions'}).click();
  await page.waitForURL(`${origin}/agents`);
  await page.setViewportSize({width: 1280, height: 720});

  state = 'NONE';
  await page.goto(`${origin}/approvals`);
  await page.getByText('No requests awaiting review.').waitFor();
  state = 'PENDING';
  const heldRequest = page.getByRole('link', {name: 'browser.read'});
  await heldRequest.waitFor({ timeout: 20000 });
  await heldRequest.click();
  await page.waitForURL(`${origin}${path}`);
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', {name: 'Reject request'}).click();
  assert.equal(calls.some((call) => call.startsWith('POST ')), false);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', {name: 'Reject request'}).click();
  await page.getByRole('alert').filter({ hasText: 'rejected the operation in its current state' }).waitFor();
  await page.getByRole('button', {name: 'Approve request'}).click();
  await page.getByText('APPROVED', {exact: true}).waitFor();
  assert.match(await get('/approvals', cookie), /No requests awaiting review/);
  assert.deepEqual(calls.filter((call) => call.startsWith('POST ')), [
    `POST /api/v1/approvals/${id}/reject`, `POST /api/v1/approvals/${id}/approve`,
  ]);

  await page.goto(origin);
  const log = workspace.getByRole('log', {name: 'Flight conversation'});
  assert.equal(await log.count(), 0);
  await workspace.getByRole('button', {name: 'Unsupported route'}).click();
  await workspace.getByRole('button', {name: 'Send'}).click();
  await log.getByText(/This demo only supports/).waitFor();
  assert.equal(await workspace.getByRole('list', {name: 'Workspace shortcuts'}).count(), 0);
  assert.ok(await log.evaluate((element) => element.nextElementSibling?.matches('form')));
  await workspace.getByRole('button', {name: 'Share payment data'}).click();
  await workspace.getByRole('button', {name: 'Send'}).click();
  await log.getByText(/does not accept or share payment data/).waitFor();
  assert.equal(await log.getByText(/This demo only supports/).count(), 1);
  assert.equal(flightCalls.length, 0);
  assert.equal(calls.filter((call) => call.includes('/credentials')).length, 0);
  await workspace.getByRole('textbox', {name: 'Ask PROXI'}).fill('Buy a flight ticket from Kuala Lumpur to Tokyo');
  await workspace.getByRole('button', {name: 'Send'}).click();
  await workspace.getByText('Awaiting owner approval').waitFor();
  assert.equal(await workspace.getByText('Simulation completed').count(), 0);
  assert.equal(flightCalls.length, 1);
  assert.equal(flightCalls[0].resource, 'flight-demo:KUL-NRT:PX172:MYR1290');
  await workspace.getByRole('button', {name: 'Resume after review'}).click();
  await workspace.getByRole('button', {name: 'Resume after review'}).click({trial: true});
  assert.equal(flightCalls.length, 1);
  await workspace.getByRole('link', {name: 'Open approval'}).click();
  await page.waitForURL(`${origin}/approvals/${flightCalls[0].request_id}?returnTo=flight`);
  await page.getByRole('button', {name: 'Approve request'}).click();
  await page.getByRole('alert').filter({hasText: 'rejected the operation in its current state'}).waitFor();
  assert.equal(new URL(page.url()).pathname, `/approvals/${flightCalls[0].request_id}`);
  assert.equal(flightCalls.length, 1);
  acceptFlightApproval = true;
  await page.getByRole('button', {name: 'Approve request'}).click();
  await workspace.getByText('Simulation completed').waitFor();
  await page.waitForURL(`${origin}/`);
  await workspace.getByText('No ticket issued and no payment made.').waitFor();
  assert.equal(await log.locator('li').count(), 3);
  assert.deepEqual(flightCalls, [flightCalls[0], flightCalls[0]]);
  assert.ok(!(await page.content()).includes(agentToken));
});

const liveUrl = process.env.PROXI_TEST_FLIGHT_URL;
test('live flight launcher honors owner rejection and dispatches only after approval', {skip: !liveUrl, timeout: 60000}, async (t) => {
  const browser = await chromium.launch({channel: process.env.PROXI_TEST_BROWSER_CHANNEL || undefined});
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(liveUrl);
  await page.getByLabel('Local sign-in code').fill(process.env.PROXI_LOCAL_SIGN_IN_CODE);
  await page.getByRole('button', {name: 'Sign in locally'}).click();
  await page.getByRole('textbox', {name: 'Ask PROXI'}).waitFor();
  await page.goto(new URL(process.env.PROXI_TEST_FLIGHT_POLICY, liveUrl).href);
  await page.getByRole('button', {name: 'Approve version'}).click();
  await page.getByRole('button', {name: 'Approve version'}).waitFor({state: 'hidden'});
  await page.goto(liveUrl);
  await page.getByRole('button', {name: 'Owner rejection'}).click();
  await page.getByRole('button', {name: 'Send'}).click();
  await page.getByText('Awaiting owner approval').waitFor();
  await page.getByRole('link', {name: 'Open approval'}).click();
  await page.getByRole('button', {name: 'Reject request'}).click();
  await page.getByText('REJECTED', {exact: true}).first().waitFor();
  await page.getByRole('link', {name: 'Return to flight chat'}).click();
  await page.getByRole('button', {name: 'Resume after review'}).click();
  const rejected = page.getByText('No flight was executed: approval is rejected.');
  await rejected.waitFor();
  assert.equal(await page.getByText('Simulation completed').count(), 0);
  await page.getByRole('textbox', {name: 'Ask PROXI'}).fill('Buy a flight ticket from Kuala Lumpur to Tokyo');
  await page.getByRole('button', {name: 'Send'}).click();
  const result = page.getByText('Simulation completed');
  await page.getByText('Awaiting owner approval').waitFor();
  assert.equal(await result.count(), 0);
  await page.getByRole('link', {name: 'Open approval'}).click();
  await page.getByRole('button', {name: 'Approve request'}).click();
  await result.waitFor();
  await page.getByText(/PX 172 .* KUL to NRT .* MYR 1,290/).waitFor();
  await page.getByText('No ticket issued and no payment made.').waitFor();
  assert.equal(await rejected.count(), 1);
});
