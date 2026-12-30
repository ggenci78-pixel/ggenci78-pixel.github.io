'use strict';
// Run with the previous and current builds served on 5209 and 5210, respectively.
// node qa/parity50.cjs [baseline-port] [candidate-port]
// Compare the live stage, not the surrounding controls. No image files or devices.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const ports = [Number(process.argv[2] || 5209), Number(process.argv[3] || 5210)];
const samples = [0, 9, 18, 24, 30, 40, 46, 49, 53, 57, 62, 68, 73, 79, 83, 89, 94, 101, 111, 120, 127];
const scenarios = [
  ['warm ×5', 'voice', 5],
  ['warm ×10', 'voice', 10],
  ['warm still', 'still', 5],
  ['warm shoulder', 'shoulder', 5],
  ['warm tilt', 'tilt', 5],
  ['white wall ×5', 'voice', 5, '&light=day'],
  ['white wall close ×5', 'voice', 5, '&light=day&close=1']
];
async function capture(page, port, suffix, frames) {
  await page.goto('http://127.0.0.1:' + port + '/' + suffix);
  await page.waitForFunction(() => document.querySelector('#send:enabled') && window.scheduled(), null, {polling:40});
  return page.evaluate(async frames => {
    await document.fonts.ready;
    const screen = document.getElementById('screen'), pen = screen.getContext('2d');
    const hashes = [];
    let frame = 0;
    for (const sample of frames) {
      while (frame <= sample) window.paintAt(1000 + frame++ * 1000 / 30);
      const rgba = pen.getImageData(0, 0, screen.width, screen.height);
      const bytes = await crypto.subtle.digest('SHA-256', rgba.data);
      hashes.push(Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join(''));
    }
    return {size: [screen.width, screen.height], requests: window.deviceCalls, hashes};
  }, frames);
}
async function main() {
  ports.forEach(p => assert(Number.isInteger(p) && p >= 1024 && p <= 65535));
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_PATH ||
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args:['--mute-audio','--disable-accelerated-2d-canvas']});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}, permissions:[], serviceWorkers:'block'});
    const errors = [], failures = [], refs = new Map();
    page.on('pageerror', error => errors.push(error.message));
    const local = new Set(ports.map(port => 'http://127.0.0.1:' + port));
    await page.route(/^https?:/, route =>
      local.has(new URL(route.request().url()).origin) ? route.continue() : route.abort());
    await page.addInitScript(() => {
      window.deviceCalls = 0;
      const denied = () => { window.deviceCalls++; throw Error('No devices in this test'); };
      Object.defineProperty(navigator, 'mediaDevices', {value:{getUserMedia:denied, getDisplayMedia:denied}});
      let next = 0, pending = new Map();
      window.requestAnimationFrame = cb => {pending.set(++next, cb); return next;};
      window.cancelAnimationFrame = id => pending.delete(id);
      window.scheduled = () => pending.size > 0;
      window.paintAt = t => {
        const callbacks = pending;
        pending = new Map();
        for (const cb of callbacks.values()) cb(t);
      };
    });
    console.log('Chrome', browser.version(), 'baseline', ports[0], 'candidate', ports[1]);
    let count = 0;
    for (const [name, mode, n, light = ''] of scenarios) {
      const params = '?glow=1&auto=1&practice=1&show=' + mode + '&tier=' + n + light;
      const samplesForGift = n === 10 ? samples.concat(133, 140, 148, 155, 160) : samples;
      const a = await capture(page, ports[0], params, samplesForGift);
      const b = await capture(page, ports[1], params, samplesForGift);
      for (const result of [a,b]) {
        assert.equal(result.requests, 0);
        assert.deepEqual(result.size, [720,1280]);
        assert(new Set(result.hashes).size >= 16, name + ' stayed static');
      }
      const mismatch = samplesForGift.filter((_, i) => a.hashes[i] !== b.hashes[i]);
      console.log(name, samplesForGift.length - mismatch.length, '/', samplesForGift.length);
      if (mismatch.length) failures.push({name, frames:mismatch});
      count += samplesForGift.length;
      refs.set(name, a.hashes.join(''));
    }
    assert.equal(new Set(refs.values()).size, scenarios.length, 'Test scenes must be distinct');
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    console.log('Identical RGBA output for', count, 'sampled frames. No device requests.');
  } finally { await browser.close(); }
}
main().catch(error => {console.error(error);process.exitCode=1;});
