import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// Render the real React menu. Interactive layout and controls are additionally
// exercised against the browser in a responsive smoke test.
const entry = fileURLToPath(new URL('../src/GUI/SpawnMenu.tsx', import.meta.url));
const { outputFiles } = await build({ entryPoints: [entry], bundle: true, write: false,
  platform: 'node', format: 'cjs', external: ['react'], logLevel: 'silent' });
const module = { exports: {} };
new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
const { default: SpawnMenu, CHARACTER_LIST } = module.exports;

test('the Russian menu has seasonal filters, eight busts, three tabs and four cleanup actions', () => {
  assert.deepEqual(CHARACTER_LIST.map(c => [c.key, c.label]), [
    ['walt', 'Уолт'], ['homelander', 'Патриот'], ['saul', 'Сол'],
    ['tubtrooper', 'Табтрупер'], ['negan', 'Ниган'], ['jane', 'Патрик'], ['chester', 'Честер'], ['hector', 'Гектор'],
  ]);
  assert.ok(CHARACTER_LIST.every(c => /^#[0-9a-f]{6}$/i.test(c.color)));
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'breaking-good').map(c => c.key), ['walt', 'saul', 'hector']);
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'original').map(c => c.key), ['homelander', 'tubtrooper', 'negan', 'jane', 'chester']);
  const html = renderToStaticMarkup(createElement(SpawnMenu, { onPick() {}, onOpenChange() {}, onAction() {}, renderBust() {} }));
  assert.match(html, /aria-label="Открыть меню"/); assert.match(html, /aria-label="Закрыть меню"/);
  assert.match(html, /aria-expanded="false"/); assert.match(html, /\/icons\/menu\.png/);
  assert.match(html, /class="menuDrawer"[^>]*aria-hidden="true"[^>]*inert=""/);
  assert.equal((html.match(/class="characterCard"/g) || []).length, 8);
  assert.equal((html.match(/class="characterBust"/g) || []).length, 8);
  const cards = html.match(/<button[^>]*class="characterCard"[\s\S]*?<\/button>/g) || [];
  assert.ok(cards.every(card => card.includes('aria-pressed="false"')));
  assert.equal((html.match(/class="seasonChevron"/g) || []).length, 8);
  for (const c of CHARACTER_LIST) {
    const card = cards.find(item => item.includes(c.label));
    assert.ok(card?.includes(`/icons/${c.season}.png`), `${c.label} has the right season chevron`);
    assert.match(card, /class="seasonChevron"[^>]*alt=""/, 'the decorative chevron is silent to screen readers');
  }
  const filters = html.match(/<button[^>]*class="categoryFilter"[\s\S]*?<\/button>/g) || [];
  assert.equal(filters.length, 3);
  for (const [index, label] of ['Все', 'Ориджинал', 'Брекинг Гуд'].entries()) {
    assert.ok(filters[index].includes(label));
    assert.ok(filters[index].includes(`aria-pressed="${index === 0}"`));
    assert.doesNotMatch(filters[index], /<img/, 'category headings are text only');
  }
  for (const [label, icon] of [['Персонажи', 'chars'], ['Предметы', 'entities'], ['Настройки', 'settings']]) {
    assert.ok(html.includes(`aria-label="${label}"`)); assert.ok(html.includes(`/icons/${icon}.png`));
  }
  const tabs = html.match(/<button[^>]*role="tab"[^>]*>[\s\S]*?<\/button>/g) || [];
  assert.equal(tabs.length, 3);
  assert.ok(tabs.every(tab => /<img /.test(tab) && !/<span/.test(tab)), 'tabs have accessible names but show icons only');
  assert.doesNotMatch(html, /class="menuHeader"/);
  assert.match(html, /id="panel-entities"[^>]*hidden=""[^>]*><\/div>/);
  assert.match(html, /id="panel-settings"[^>]*hidden=""[^>]*><\/div>/);
  for (const label of ['Очистить всё', 'Убрать тела', 'Очистить кровь', 'Восстановить карту']) assert.ok(html.includes(label));
  assert.equal((html.match(/class="menuAction"/g) || []).length, 4);
});

test('the framed drawer, responsive controls and real game busts use local resources', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const engine = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const menu = await readFile(entry, 'utf8');
  for (const obsolete of ['topBar', 'rosterHud', 'cameraControls', 'statTxt', 'drawSpeech', 'updateSpeech']) {
    assert.ok(!app.includes(obsolete) && !engine.includes(obsolete), `${obsolete} should be removed`);
  }
  for (const icon of ['close', 'chars', 'entities', 'settings']) assert.ok(menu.includes(`/icons/${icon}.png`));
  for (const icon of ['pause', 'play']) assert.ok(app.includes(`/icons/${icon}.png`));
  assert.match(css, /\.menuDrawer\s*\{[^}]*left:\s*0/s);
  assert.match(css, /\.characterMenu\s*\{[^}]*left:\s*0/s);
  assert.match(css, /\.pickerClose\s*\{[^}]*left:\s*calc\(100%\s*-\s*var\(--handle-width\)\s*\+\s*6px\)/s);
  assert.match(css, /\.characterPortrait\s*\{[^}]*aspect-ratio:\s*6\s*\/\s*5/s);
  assert.match(menu, /className="characterBust" width="96" height="80"/);
  assert.match(css, /height:\s*100dvh/);
  assert.match(css, /\.characterPortrait\s*\{[^}]*background:\s*transparent/s);
  assert.match(css, /\.seasonChevron\s*\{[^}]*right:\s*0[^}]*bottom:\s*0[^}]*background:\s*transparent/s);
  assert.match(css, /\.characterMenu::before\s*\{[^}]*border:/s);
  assert.match(css, /\.menuActions::before\s*\{/s);
  assert.match(css, /\.menuActions\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(css, /\.menuBody\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /\.menuActions\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /@media\s*\(max-width:\s*235px\)[\s\S]*?\.menuActions\s*\{[^}]*grid-auto-rows:\s*max-content/s);
  assert.match(css, /@media\s*\(max-width:\s*235px\)[\s\S]*?\.characterName\s*\{[^}]*white-space:\s*normal[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(css, /\.menuAction\s*\{[^}]*border:\s*1px/s);
  assert.match(css, /\.categoryFilter:focus-visible/);
  assert.doesNotMatch(css, /drop-shadow|menuHeader/);
  assert.equal((css.match(/image-rendering:\s*pixelated/g) || []).length, 3, 'the game, busts and chevrons stay pixelated');
  assert.match(app, /renderBust=\{drawMenuBust\}/);
  assert.match(engine, /export function drawMenuBust/);
  assert.match(engine, /layer\(q=>drawFighterBody\(q,f\)\)/);
  assert.match(engine, /drawFighterHead\(g,f\)/);
  assert.match(engine, /layer\(q=>drawFighterFrontArm\(q,f\)\)/);
  for (const icon of ['menu', 'close', 'chars', 'entities', 'settings', 'pause', 'play', 'original', 'breaking-good']) {
    const png = await readFile(new URL(`../public/icons/${icon}.png`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${icon} is a real local PNG`);
  }
  for (const portrait of ['trooper.png', 'hector.png', 'salamanca.png']) {
    const png = await readFile(new URL(`../public/faces/${portrait}`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${portrait} is preserved locally`);
  }
  assert.match(await readFile(new URL('../index.html', import.meta.url), 'utf8'), /<html lang="ru">[\s\S]*<title>Dummy Fury — песочница<\/title>/);
  assert.ok((await readFile(new URL('../public/fonts/PressStart2P-Regular.ttf', import.meta.url))).length > 50000);
  assert.match(await readFile(new URL('../public/fonts/OFL-PressStart2P.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
  assert.ok((await readFile(new URL('../public/fonts/RussoOne-Regular.ttf', import.meta.url))).length > 30000);
  assert.match(await readFile(new URL('../public/fonts/OFL-RussoOne.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /\/fonts\/RussoOne-Regular\.ttf/);
  assert.doesNotMatch(index, /fonts\.googleapis\.com/);
});
