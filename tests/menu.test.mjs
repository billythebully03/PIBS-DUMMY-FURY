import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const entry = fileURLToPath(new URL('../src/GUI/SpawnMenu.tsx', import.meta.url));
async function bundle(entryPoints) {
  const { outputFiles } = await build({ entryPoints, bundle: true, write: false,
    platform: 'node', format: 'cjs', external: ['react'], logLevel: 'silent' });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  return module.exports;
}
const menuModule = await bundle([entry]);
const { default: SpawnMenu, CHARACTER_LIST } = menuModule;
const guideModule = await bundle([fileURLToPath(new URL('../src/GUI/Guide.tsx', import.meta.url))]);
const { default: Guide, GUIDE_TEXT } = guideModule;

const guideCopy = `Привет и добро пожаловать!

PIBS S& это не очередной аналог People Playground, а самостоятельный проект, так что не надо тут ля-ля. Мы сделали упор на боевую систему, а также сделали игру бесплатной и доступной для всех, кому не лень. В общем, мы молодцы. Немного об управлении:


{текст для мобильных устройств} Чтобы передвигаться по карте, если она позволяет, води пальцем влево-вправо. С меню и настройками надеюсь ничего объяснять не надо. А, чуть не забыл, все нпс лежат в меню, если их мало - можешь докачать больше в мастерской


{для пк} Чтобы передвигаться по карте, если она позволяет, зажми пкм и води. С меню и настройками надеюсь ничего объяснять не надо. А, чуть не забыл, все нпс лежат в меню, если их мало - можешь докачать больше в мастерской


Надеюсь, это руководство хоть кто-то читает. Веселой игры!`;

test('the Russian drawer contains only three character sections and keeps season chevrons by the names', () => {
  assert.deepEqual(CHARACTER_LIST.map(c => [c.key, c.label]), [
    ['walt', 'Уолт'], ['homelander', 'Патриот'], ['saul', 'Сол'],
    ['tubtrooper', 'Табтрупер'], ['negan', 'Ниган'], ['jane', 'Патрик'], ['chester', 'Честер'], ['hector', 'Гектор'],
  ]);
  assert.ok(CHARACTER_LIST.every(c => /^#[0-9a-f]{6}$/i.test(c.color)));
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'breaking-good').map(c => c.key), ['walt', 'saul', 'hector']);
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'original').map(c => c.key), ['homelander', 'tubtrooper', 'negan', 'jane', 'chester']);
  const html = renderToStaticMarkup(createElement(SpawnMenu, { onPick() {}, onOpenChange() {}, renderBust() {} }));
  assert.match(html, /aria-label="Открыть меню"/); assert.match(html, /aria-label="Закрыть меню"/);
  assert.match(html, /aria-expanded="false"/); assert.match(html, /\/icons\/menu\.svg/);
  assert.match(html, /class="menuDrawer"[^>]*aria-hidden="true"[^>]*inert=""/);
  const sections = html.match(/<section class="characterSection"[\s\S]*?<\/section>/g) || [];
  assert.equal(sections.length, 3);
  const expected = [
    ['all', 'Все', CHARACTER_LIST],
    ['original', 'Ориджиналс', CHARACTER_LIST.filter(c => c.season === 'original')],
    ['breaking-good', 'Брекинг Гуд', CHARACTER_LIST.filter(c => c.season === 'breaking-good')],
  ];
  for (const [i, [key, label, characters]] of expected.entries()) {
    const section = sections[i];
    assert.match(section, new RegExp(`aria-labelledby="section-characters-${key}"`));
    assert.match(section, new RegExp(`<button id="section-characters-${key}"[^>]*aria-expanded="true"[^>]*><span>${label}</span>`));
    assert.match(section, new RegExp(`id="section-content-characters-${key}" class="sectionContent"`));
    const cards = section.match(/<button[^>]*class="characterCard"[\s\S]*?<\/button>/g) || [];
    assert.equal(cards.length, characters.length);
    assert.equal((section.match(/class="characterBust"/g) || []).length, characters.length);
    for (const c of characters) {
      const card = cards.find(item => item.includes(`>${c.label}</span>`));
      assert.ok(card, `${label} includes ${c.label}`);
      assert.match(card, /aria-pressed="false"/);
      assert.match(card, new RegExp(`class="characterName"[\\s\\S]*?class="characterNameText">${c.label}</span><img class="seasonChevron" src="/icons/${c.season}\\.png" alt=""`));
      assert.doesNotMatch(card, /class="characterPortrait"[^]*class="seasonChevron"[^]*class="characterName"/);
    }
  }
  assert.doesNotMatch(html, /menuTab|menuHint|entityCard|behaviorButton|socialIcons|menuAction|Предметы|Настройки|Очистить|Восстановить/);
  assert.equal(menuModule.ENTITY_LIST, undefined);
});

test('the borderless drawer and real game busts retain their local resources', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const engine = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const menu = await readFile(entry, 'utf8');
  for (const obsolete of ['topBar', 'rosterHud', 'cameraControls', 'statTxt', 'drawSpeech', 'updateSpeech']) {
    assert.ok(!app.includes(obsolete) && !engine.includes(obsolete), `${obsolete} should be removed`);
  }
  for (const icon of ['menu', 'close']) assert.ok(menu.includes(`/icons/${icon}.svg`));
  for (const icon of ['pause', 'play', 'sound']) assert.ok(app.includes(`/icons/${icon}.svg`));
  assert.match(app, /aria-label=\{soundEnabled \? "Выключить звук" : "Включить звук"\}/);
  assert.match(css, /\.soundToggle\[aria-pressed="false"\]\s*\{[^}]*opacity:\s*\.38/s);
  assert.match(css, /\.menuDrawer\s*\{[^}]*left:\s*0/s);
  assert.match(css, /\.characterMenu\s*\{[^}]*left:\s*0[^}]*border:\s*0/s);
  assert.match(css, /\.pickerClose\s*\{[^}]*left:\s*calc\(100%\s*-\s*var\(--handle-width\)\s*\+\s*6px\)/s);
  assert.match(css, /\.characterPortrait\s*\{[^}]*aspect-ratio:\s*6\s*\/\s*5/s);
  assert.match(menu, /className="characterBust" width="96" height="80"/);
  assert.match(css, /height:\s*100dvh/);
  assert.match(css, /\.characterPortrait\s*\{[^}]*background:\s*transparent/s);
  assert.match(css, /\.characterName\s*\{[^}]*display:\s*flex[^}]*align-items:\s*center/s);
  assert.match(css, /\.seasonChevron\s*\{[^}]*background:\s*transparent/s);
  assert.match(css, /\.characterSectionTitle\s*\{[^}]*text-align:\s*left/s);
  assert.match(css, /\.sectionContent\s*\{[^}]*grid-template-rows:\s*1fr[^}]*transition:/s);
  assert.match(css, /\.sectionContent\.is-collapsed\s*\{[^}]*grid-template-rows:\s*0fr/s);
  assert.match(menu, /aria-hidden=\{!expanded\} inert=\{!expanded\}/);
  assert.match(css, /\.characterCard\s*\{[^}]*border:\s*0/s);
  assert.match(css, /\.menuBody\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /@media\s*\(max-width:\s*235px\)[\s\S]*?\.characterNameText\s*\{[^}]*white-space:\s*normal[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(css, /\.characterCard:focus-visible/);
  assert.doesNotMatch(css, /drop-shadow|menuHeader|\.menuActions|\.commandMenu|\.socialIcons/);
  assert.ok((css.match(/image-rendering:\s*pixelated/g) || []).length >= 3);
  assert.match(app, /renderBust=\{drawMenuBust\}/);
  assert.match(engine, /export function drawMenuBust/);
  assert.match(engine, /layer\(q=>drawFighterBody\(q,f\)\)/);
  assert.match(engine, /drawFighterHead\(g,f\)/);
  assert.match(engine, /layer\(q=>drawFighterFrontArm\(q,f\)\)/);
  assert.doesNotMatch(app, /onPickProp|socialCommand|commandPosition|selectProp|onAction/);

  const { ICONS } = await import('../tools/icons/pixel-icons.mjs');
  const { toSvg } = await import('../tools/icons/build.mjs');
  assert.deepEqual(Object.keys(ICONS).sort(), ['bug', 'chanel', 'chars', 'close', 'coffee', 'entities', 'instagram', 'menu', 'pause', 'play', 'settings', 'sound', 'telegram', 'tiktok']);
  for (const [name, icon] of Object.entries(ICONS)) {
    const svg = await readFile(new URL(`../public/icons/${name}.svg`, import.meta.url), 'utf8');
    assert.equal(svg, toSvg(icon, name));
    assert.match(svg, /viewBox="0 0 24 24" shape-rendering="crispEdges"/);
    assert.match(svg, /fill="#fff"/);
    assert.equal((svg.match(/<path/g) || []).length, 1);
  }
  for (const icon of ['original', 'breaking-good']) {
    const png = await readFile(new URL(`../public/icons/${icon}.png`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
  }
  for (const portrait of ['trooper.png', 'hector.png', 'salamanca.png']) {
    const png = await readFile(new URL(`../public/faces/${portrait}`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
  }
  await assert.rejects(readFile(new URL('../public/faces/statue.png', import.meta.url)), { code: 'ENOENT' });
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /<html lang="ru">[\s\S]*<title>Dummy Fury — песочница<\/title>/);
  assert.match(index, /\/fonts\/RussoOne-Regular\.ttf/);
  assert.doesNotMatch(index, /fonts\.googleapis\.com/);
  assert.ok((await readFile(new URL('../public/fonts/PressStart2P-Regular.ttf', import.meta.url))).length > 50000);
  assert.match(await readFile(new URL('../public/fonts/OFL-PressStart2P.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
  assert.ok((await readFile(new URL('../public/fonts/RussoOne-Regular.ttf', import.meta.url))).length > 30000);
  assert.match(await readFile(new URL('../public/fonts/OFL-RussoOne.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
});

test('the exact welcome is rendered as ordinary text with a plain close button below it', async () => {
  assert.equal(GUIDE_TEXT, guideCopy);
  const html = renderToStaticMarkup(createElement(Guide, { onClose() {} }));
  assert.match(html, /class="gameGuide" aria-label="Руководство"/);
  assert.match(html, /class="guideText"[^>]*>Привет и добро пожаловать!/);
  assert.match(html, /PIBS S&amp; это/);
  assert.match(html, /\{текст для мобильных устройств\}/);
  assert.match(html, /\{для пк\}/);
  assert.match(html, /Надеюсь, это руководство хоть кто-то читает\. Веселой игры!<\/div><button class="guideClose" type="button">Закрыть<\/button>/);
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(css, /\.gameGuide\s*\{[^}]*top:\s*50%[^}]*left:\s*50%[^}]*transform:\s*translate\(-50%,\s*-50%\)[^}]*font-family:\s*system-ui/s);
  assert.match(css, /\.guideText\s*\{[^}]*white-space:\s*pre-wrap/s);
  assert.match(css, /\.guideClose\s*\{[^}]*margin:\s*8px 0 0 auto[^}]*border:\s*0[^}]*background:\s*transparent[^}]*outline:\s*none/s);
  assert.match(app, /const \[guideOpen, setGuideOpen\] = useState\(true\)/);
  assert.match(app, /!inMenu && guideOpen && <Guide onClose=\{\(\) => setGuideOpen\(false\)\}/);
  assert.match(app, /event\.key === "Escape"/);
});

test('the main menu offers only Classic and hides its scene behind an opaque selection background', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../src/GUI/MainMenu.tsx', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /const \[inMenu, setInMenu\] = useState\(true\)/);
  assert.match(app, /\{inMenu && <MainMenu/);
  assert.match(app, /\{!inMenu && <SpawnMenu/);
  assert.match(menu, /Dummy Fury/); assert.match(menu, /Билд 0\.0\.1\.2_7804/);
  for (const label of ['Играть', 'Опции', 'Кампания', 'Играть на карте', 'Назад', 'Понял']) assert.ok(menu.includes(label), label);
  assert.equal((menu.match(/<article className="map-card">/g) || []).length, 1);
  assert.match(menu, /<h2 className="map-card-title">Классика<\/h2>/);
  assert.match(menu, /<h2 className="selected-map-title">Классика<\/h2>/);
  assert.doesNotMatch(menu, /Арена|Скоро\.\.\.|В Разработке!!!|map-thumb-canvas|map-preview-canvas|captureLowerArena|social-dock|Узнать больше об акции/);
  assert.match(menu, /className=\{stageClass\}/);
  assert.match(css, /\.menu-stage\s*\{[^}]*background:\s*#202020/s);
  assert.match(css, /\.menu-stage\.playing \.scene-canvas\s*\{[^}]*opacity:\s*0[^}]*visibility:\s*hidden[^}]*transition:\s*none/s);
  assert.match(css, /\.menu-stage\.playing \.play-panel, \.menu-stage\.playing \.map-card\s*\{[^}]*background:\s*#171717/s);
  assert.match(css, /\.menu-stage\.playing \.map-list\s*\{[^}]*opacity:\s*1/s);
  assert.match(css, /\.menu-stage\.playing ~ \.back-button\s*\{[^}]*opacity:\s*1[^}]*background:\s*#171717/s);
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?\.play-panel\s*\{[^}]*width:\s*100%/s);
  assert.match(css, /@media\s*\(max-width:\s*600px\)[\s\S]*?\.menu-stage\.playing \.map-list\s*\{[^}]*display:\s*none/s);
  assert.match(css, /@keyframes map-card-appear/); assert.match(css, /@keyframes modal-grow/);
  assert.match(menu, /createPrototypeScene\(sceneCanvasRef\.current, \{ skin, dance: false \}\)/);
  const scene = await readFile(new URL('../src/game/prototypeScene.ts', import.meta.url), 'utf8');
  assert.match(scene, /g\.fillStyle='#202020'/); assert.match(scene, /MENU_SKIN_SPRITES/); assert.match(scene, /class MenuCape/);
  assert.match(scene, /if \(!dance\) return/); assert.match(scene, /r\.settled && dance/);
  assert.match(menu, /menu-loading-overlay/); assert.match(menu, /Загрузка/); assert.match(menu, /startLaunch/);
  assert.match(css, /\.menu-loading-overlay\s*\{[^}]*background:\s*#050408/s);
  assert.match(css, /\.menu-loading-overlay\.is-in\s*\{[^}]*opacity:\s*1/s);
  assert.match(css, /\.menuDots\s*\{[^}]*min-width:\s*3ch/s);
  const main = await readFile(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.match(main, /@fontsource\/pixelify-sans\/400\.css/);
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(pkg.dependencies['@fontsource/pixelify-sans']);
});
