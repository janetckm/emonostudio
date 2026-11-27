import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required',
  '--remote-debugging-port=9376', '--remote-allow-origins=*',
  `--user-data-dir=${process.cwd()}/.screenshots/archive-verify-${Date.now()}`,
  'http://127.0.0.1:5173',
], { stdio: 'ignore' });
let ws, next = 0;
const pending = new Map(), errors = [], downloads = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const assert = (value, message) => { if (!value) throw Error(message); };
try {
  let tabs;
  for (let i = 0; i < 60; i++) {
    try {
      tabs = await (await fetch('http://127.0.0.1:9376/json/list')).json();
      if (tabs.some(tab => tab.type === 'page')) break;
    } catch {}
    await delay(250);
  }
  ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise(resolve => ws.onopen = resolve);
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id); pending.delete(message.id);
      message.error ? task.reject(message.error) : task.resolve(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description);
    if (message.method?.startsWith('Browser.download')) downloads.push(message);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++next; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  };
  const wait = async expression => {
    for (let i = 0; i < 150; i++) { if (await evaluate(expression)) return; await delay(200); }
    throw Error(`Timeout: ${expression}`);
  };
  await send('Runtime.enable'); await send('Page.enable');
  await wait("!!document.querySelector('.empty-library') && !document.querySelector('#record').disabled");
  await evaluate("document.querySelector('[data-section=library]').click()");
  assert(await evaluate("document.querySelector('.empty-library h2').textContent==='What does today sound like?'"), 'empty archive');
  await evaluate("document.querySelector('#back-to-studio').click();const p=document.querySelector('#progress');p.value=80;p.dispatchEvent(new Event('input'));document.querySelector('#record').click()");
  await wait("document.querySelector('#record').classList.contains('recording')");
  await delay(1500);
  await evaluate("document.querySelector('#record').click()");
  await wait("!!document.querySelector('.archive-entry') && !document.querySelector('#record').disabled");
  await evaluate("document.querySelector('[data-section=library]').click()");
  const original = await evaluate("({date:document.querySelector('time').dateTime,status:document.querySelector('.archive-status').textContent,name:document.querySelector('.archive-entry h3').textContent})");
  assert(original.status === 'Saved on this device', 'recording saved');
  const note = 'Today I felt lighter.\nMusic gave me room to breathe. <script>hello</script>';
  await evaluate(`const tag=document.querySelector('.archive-reflection input');tag.value='Hopeful / 平靜';tag.dispatchEvent(new Event('input'));const note=document.querySelector('textarea');note.value=${JSON.stringify(note)};note.dispatchEvent(new Event('input'));document.querySelector('.archive-reflection').requestSubmit()`);
  await wait("document.querySelector('.archive-status').textContent==='Saved on this device'");
  await evaluate("window.archiveReloadMarker=true");
  await send('Page.reload');
  await wait("!window.archiveReloadMarker && document.querySelector('#take-count')?.textContent==='1' && !!document.querySelector('time') && !document.querySelector('#record').disabled");
  await evaluate("document.querySelector('[data-section=library]').click()");
  const restored = await evaluate("({date:document.querySelector('time').dateTime,emotion:document.querySelector('.archive-reflection input').value,note:document.querySelector('textarea').value})");
  assert(restored.date === original.date && restored.emotion === 'Hopeful / 平靜' && restored.note === note, 'reload persistence');
  const audio = await evaluate("(async()=>{const a=document.querySelector('.archive-entry audio');await a.play();return {bytes:(await(await fetch(a.src)).blob()).size,paused:a.paused,duration:a.duration}})()");
  assert(audio.bytes > 1000 && !audio.paused && audio.duration > 1, 'restored playback');
  await evaluate("document.querySelector('.archive-entry audio').pause()");
  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve('.screenshots'), eventsEnabled: true });
  await evaluate("document.querySelector('.archive-download').click()");
  await evaluate(`window.originalTransaction=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(){throw new Error('test storage failure')};const n=document.querySelector('textarea');n.value+=${JSON.stringify('\nA second thought.')};n.dispatchEvent(new Event('input'));document.querySelector('form.archive-reflection').requestSubmit()`);
  await wait("document.querySelector('.archive-status').textContent.includes('Could not save')");
  await evaluate("IDBDatabase.prototype.transaction=window.originalTransaction;document.querySelector('form.archive-reflection').requestSubmit()");
  await wait("document.querySelector('.archive-status').textContent==='Saved on this device'");
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await evaluate("document.documentElement.dataset.theme='light'");
  const geometry = await evaluate("({overflow:document.querySelector('#workspace-dialog').scrollWidth>document.querySelector('#workspace-dialog').clientWidth,textareaWidth:document.querySelector('textarea').getBoundingClientRect().width,dialogWidth:document.querySelector('#workspace-dialog').getBoundingClientRect().width})");
  assert(!geometry.overflow, 'mobile overflow');
  let shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('.screenshots/emotion-archive-mobile.png', Buffer.from(shot.data, 'base64'));
  await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.documentElement.dataset.theme='night'");
  shot = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('.screenshots/emotion-archive-desktop.png', Buffer.from(shot.data, 'base64'));
  const download = original.name.replace(/[^\w\s-]/g, '').trim() + '.mp3';
  for (let i = 0; i < 40 && !existsSync('.screenshots/' + download); i++) await delay(200);
  console.log(JSON.stringify({downloads,download}));
  assert(existsSync('.screenshots/' + download), 'MP3 download');
  assert(!errors.length, errors.join('\n'));
  console.log(JSON.stringify({ result: 'PASS: recording, saved date/tag/multiline reflection, reload, MP3 playback/download, storage retry, mobile layout', restored, audio, geometry, errors }, null, 2));
} finally { ws?.close(); chrome.kill(); }
