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
const { default: SpawnMenu, CHARACTER_LIST, ENTITY_LIST } = module.exports;

test('the Russian drawer has three vertically ordered sections, season chevrons by the names and four actions', () => {
  assert.deepEqual(CHARACTER_LIST.map(c => [c.key, c.label]), [
    ['walt', 'Уолт'], ['homelander', 'Патриот'], ['saul', 'Сол'],
    ['tubtrooper', 'Табтрупер'], ['negan', 'Ниган'], ['jane', 'Патрик'], ['chester', 'Честер'], ['hector', 'Гектор'],
  ]);
  assert.ok(CHARACTER_LIST.every(c => /^#[0-9a-f]{6}$/i.test(c.color)));
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'breaking-good').map(c => c.key), ['walt', 'saul', 'hector']);
  assert.deepEqual(CHARACTER_LIST.filter(c => c.season === 'original').map(c => c.key), ['homelander', 'tubtrooper', 'negan', 'jane', 'chester']);
  const html = renderToStaticMarkup(createElement(SpawnMenu, { onPick() {}, onPickProp() {}, onOpenChange() {}, onAction() {}, renderBust() {} }));
  assert.match(html, /aria-label="Открыть меню"/); assert.match(html, /aria-label="Закрыть меню"/);
  assert.match(html, /aria-expanded="false"/); assert.match(html, /\/icons\/menu\.svg/);
  assert.match(html, /class="menuDrawer"[^>]*aria-hidden="true"[^>]*inert=""/);
  const sections = html.match(/<section class="characterSection"[\s\S]*?<\/section>/g) || [];
  assert.equal(sections.length, 6, 'three character sections and three item sections');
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
      assert.match(card, new RegExp(`class="characterName"[\\s\\S]*?class="characterNameText">${c.label}</span><img class="seasonChevron" src="/icons/${c.season}\\.png" alt=""`), 'decorative chevron sits beside the name');
      assert.doesNotMatch(card, /class="characterPortrait"[^]*class="seasonChevron"[^]*class="characterName"/, 'chevron is not pinned over the portrait');
    }
  }
  assert.doesNotMatch(html, /categoryFilter|characterFilters/);
  for (const [label, icon] of [['Персонажи', 'chars'], ['Предметы', 'entities'], ['Настройки', 'settings']]) {
    assert.ok(html.includes(`aria-label="${label}"`)); assert.ok(html.includes(`/icons/${icon}.svg`));
  }
  const tabs = html.match(/<button[^>]*role="tab"[^>]*>[\s\S]*?<\/button>/g) || [];
  assert.equal(tabs.length, 3);
  assert.ok(tabs.every(tab => /<img /.test(tab) && !/<span/.test(tab)), 'tabs have accessible names but show icons only');
  assert.doesNotMatch(html, /class="menuHeader"/);
  assert.deepEqual(ENTITY_LIST.map(item => item.key), ['table','chair','bath','plant','radio','microphone','lamp','bat','guitar','pistol']);
  for(const [i,key,label] of [[3,'all','Все'],[4,'furniture','Мебель'],[5,'other','Прочее']]){
    const section=sections[i],items=ENTITY_LIST.filter(item=>key==='all'||item.category===key);
    assert.match(section,new RegExp(`aria-labelledby="section-entities-${key}"`));
    assert.match(section,new RegExp(`aria-expanded="true"[^>]*><span>${label}</span>`));
    for(const item of items)assert.ok(section.includes(`>${item.label}</span>`));
    assert.equal((section.match(/class="characterCard entityCard"/g)||[]).length,items.length);
    assert.equal((section.match(/class="characterBust entityBust"/g)||[]).length,items.length);
  }
  assert.match(html, /id="panel-entities"[^>]*hidden=""/);
  assert.match(html, /id="panel-settings"[^>]*hidden=""[^>]*><\/div>/);
  const social = html.match(/<div class="socialIcons"[^>]*>[\s\S]*?<\/div>/)?.[0] || '';
  for (const icon of ['chanel', 'bug', 'coffee']) assert.ok(social.includes(`/icons/${icon}.svg`));
  assert.match(social, /<a[^>]*href="http:\/\/t\.me\/pibs\/"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*aria-label="Telegram"/);
  assert.equal((social.match(/aria-disabled="true"/g)||[]).length,2,'bug and coffee are inactive placeholders');
  assert.equal((social.match(/<a\s/g)||[]).length,1,'only Telegram opens a link');
  assert.ok(html.indexOf('class="socialIcons"') < html.indexOf('class="menuAction"'));
  for (const label of ['Очистить всё', 'Убрать тела', 'Очистить кровь', 'Восстановить карту']) assert.ok(html.includes(label));
  assert.equal((html.match(/class="menuAction"/g) || []).length, 4);
});

test('the simple borderless drawer, responsive controls and real game busts use local resources', async () => {
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const engine = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const menu = await readFile(entry, 'utf8');
  for (const obsolete of ['topBar', 'rosterHud', 'cameraControls', 'statTxt', 'drawSpeech', 'updateSpeech']) {
    assert.ok(!app.includes(obsolete) && !engine.includes(obsolete), `${obsolete} should be removed`);
  }
  for (const icon of ['close', 'chars', 'entities', 'settings']) assert.ok(menu.includes(`/icons/${icon}.svg`));
  for (const icon of ['pause', 'play', 'sound']) assert.ok(app.includes(`/icons/${icon}.svg`));
  assert.match(app, /aria-label=\{soundEnabled \? "Выключить звук" : "Включить звук"\}/);
  assert.match(css, /\.soundToggle\[aria-pressed="false"\]\s*\{[^}]*opacity:\s*\.38/s);
  assert.match(css, /\.socialIcon:hover img[^}]*opacity:\s*1/s);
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
  assert.match(css, /\.sectionToggle\[aria-expanded="false"\]\s*\{[^}]*opacity:/s);
  assert.match(menu, /aria-hidden=\{!expanded\} inert=\{!expanded\}/);
  assert.match(app, /onPickProp=\{\(kind\) => api\.current\?\.selectProp\(kind\)\}/);
  assert.doesNotMatch(css, /\.characterMenu::before|\.menuActions::before|categoryFilter/);
  for (const selector of ['menuTab', 'characterCard', 'menuAction']) {
    assert.match(css, new RegExp(`\\.${selector}\\s*\\{[^}]*border:\\s*0`, 's'), `${selector} has no visible frame`);
  }
  assert.match(css, /\.menuActions\s*\{[^}]*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(css, /\.socialIcons\s*\{[^}]*justify-content:\s*center/s);
  assert.match(css, /\.menuBody\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /\.menuActions\s*\{[^}]*overflow-y:\s*auto/s);
  assert.match(css, /\.commandMenu\s*\{[^}]*max-height:[^;]*;\s*overflow-y:\s*auto/s);
  assert.match(css, /@media\s*\(max-width:\s*600px\),\s*\(max-height:\s*480px\)[\s\S]*?\.commandMenu\s*\{[^}]*width:\s*min\(156px/s);
  assert.match(css, /@media\s*\(max-width:\s*600px\),\s*\(max-height:\s*480px\)[\s\S]*?\.commandMenu button\s*\{[^}]*min-height:\s*40px/s);
  assert.match(app, /style=\{commandPosition\(command\)\}/);
  assert.match(css, /@media\s*\(max-width:\s*235px\)[\s\S]*?\.menuActions\s*\{[^}]*grid-auto-rows:\s*max-content/s);
  assert.match(css, /@media\s*\(max-width:\s*235px\)[\s\S]*?\.characterNameText\s*\{[^}]*white-space:\s*normal[^}]*overflow-wrap:\s*anywhere/s);
  assert.match(css, /\.characterCard:focus-visible/);
  assert.doesNotMatch(css, /drop-shadow|menuHeader/);
  assert.ok((css.match(/image-rendering:\s*pixelated/g) || []).length >= 3, 'game, busts and chevrons stay pixelated');
  assert.match(app, /renderBust=\{drawMenuBust\}/);
  assert.match(engine, /export function drawMenuBust/);
  assert.match(engine, /layer\(q=>drawFighterBody\(q,f\)\)/);
  assert.match(engine, /drawFighterHead\(g,f\)/);
  assert.match(engine, /layer\(q=>drawFighterFrontArm\(q,f\)\)/);
  // Interface glyphs are our own white pixel icons built from the matrices in
  // tools/icons/pixel-icons.mjs; the committed SVG files must match that source.
  const { ICONS } = await import('../tools/icons/pixel-icons.mjs');
  const { toSvg } = await import('../tools/icons/build.mjs');
  assert.deepEqual(Object.keys(ICONS).sort(), ['bug', 'chanel', 'chars', 'close', 'coffee', 'entities', 'instagram', 'menu', 'pause', 'play', 'settings', 'sound', 'telegram', 'tiktok']);
  for (const [name, icon] of Object.entries(ICONS)) {
    const svg = await readFile(new URL(`../public/icons/${name}.svg`, import.meta.url), 'utf8');
    assert.equal(svg, toSvg(icon, name), `${name}.svg is generated from its matrix (run npm run icons)`);
    assert.match(svg, /viewBox="0 0 24 24" shape-rendering="crispEdges"/);
    assert.match(svg, /fill="#fff"/, `${name} is a white icon`);
    assert.equal((svg.match(/<path/g) || []).length, 1, `${name} is a single path`);
  }
  for (const icon of ['original', 'breaking-good']) {
    const png = await readFile(new URL(`../public/icons/${icon}.png`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${icon} is a real local PNG`);
  }
  for (const portrait of ['trooper.png', 'hector.png', 'salamanca.png']) {
    const png = await readFile(new URL(`../public/faces/${portrait}`, import.meta.url));
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${portrait} is preserved locally`);
  }
  await assert.rejects(readFile(new URL('../public/faces/statue.png', import.meta.url)), { code: 'ENOENT' });
  assert.match(await readFile(new URL('../index.html', import.meta.url), 'utf8'), /<html lang="ru">[\s\S]*<title>Dummy Fury — песочница<\/title>/);
  assert.ok((await readFile(new URL('../public/fonts/PressStart2P-Regular.ttf', import.meta.url))).length > 50000);
  assert.match(await readFile(new URL('../public/fonts/OFL-PressStart2P.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
  assert.ok((await readFile(new URL('../public/fonts/RussoOne-Regular.ttf', import.meta.url))).length > 30000);
  assert.match(await readFile(new URL('../public/fonts/OFL-RussoOne.txt', import.meta.url), 'utf8'), /SIL OPEN FONT LICENSE/i);
  const index = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /\/fonts\/RussoOne-Regular\.ttf/);
  assert.doesNotMatch(index, /fonts\.googleapis\.com/);
});

test('every character has a default behavior control and concise informal descriptions', async () => {
  const html=renderToStaticMarkup(createElement(SpawnMenu,{onPick(){},onPickProp(){},onOpenChange(){},onAction(){},renderBust(){}}));
  assert.equal((html.match(/class="behaviorButton"/g)||[]).length,16,'every card in every section has the control');
  for(const {label} of CHARACTER_LIST){
    assert.ok(html.includes(`Поведение ${label}: Пассивный. Изменить`));
  }
  assert.equal((html.match(/src="\/icons\/passive\.png"/g)||[]).length,16);
  const socialFile=fileURLToPath(new URL('../src/game/social.ts',import.meta.url));
  const {outputFiles}=await build({entryPoints:[socialFile],bundle:true,write:false,platform:'node',format:'cjs',logLevel:'silent'});
  const socialModule={exports:{}};
  new Function('require','module','exports',outputFiles[0].text)(createRequire(import.meta.url),socialModule,socialModule.exports);
  const behaviors=socialModule.exports.BEHAVIORS;
  assert.deepEqual(behaviors.map(b=>b.key),['passive','good','aggressive','evil']);
  for(const b of behaviors){
    assert.equal(b.description.length,3,'heading and text together occupy four intentional lines');
    assert.match(b.description.join(' '),/(жди|ты|тебя|тебе|будь)/i,'address the player informally');
    assert.doesNotMatch(b.description.at(-1),/[.!?]$/,'the last line has no terminal punctuation');
    const icon=await readFile(new URL(`../public/icons/${b.key}.png`,import.meta.url));
    assert.equal(icon.subarray(1,4).toString(),'PNG','replaceable placeholder icons are bundled');
  }
});

test('the main menu follows the v18 prototype with a one-shot arena snapshot and a random full NPC', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8');
  const menu = await readFile(new URL('../src/GUI/MainMenu.tsx', import.meta.url), 'utf8');
  const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');

  // The menu appears once on entry and hides the sandbox chrome behind it.
  assert.match(app, /const \[inMenu, setInMenu\] = useState\(true\)/);
  assert.match(app, /\{inMenu && <MainMenu/);
  assert.match(app, /\{!inMenu && <SpawnMenu/);

  // Prototype structure: brand, three entries, map list, play panel, back, modal.
  assert.match(menu, /Dummy Fury/);
  assert.match(menu, /Билд 0\.0\.1\.2_7804/);
  for (const label of ['Играть', 'Опции', 'Кампания']) assert.ok(menu.includes(`>${label}</button>`), label);
  assert.match(menu, /Арена/);
  assert.match(menu, /Скоро\.\.\./);
  assert.match(menu, /В Разработке!!!/);
  assert.match(menu, /Играть на карте/);
  assert.match(menu, /от PIBS/);
  assert.match(menu, /Назад/);
  assert.match(menu, /Понял/);
  assert.match(menu, /Мы пока работаем над этой штукой, так что следи за анонсами в нашем канале или приходи позже/);
  assert.match(menu, /ID: \{sessionId\}/);
  assert.match(menu, /Узнать больше об акции/);
  assert.match(menu, /TikTok: узнать больше об акции/);
  assert.match(menu, /Telegram: узнать больше об акции/);
  assert.match(menu, /className=\{stageClass\}/);
  assert.match(menu, /menu-stage/);
  assert.match(menu, /map-list/);
  assert.match(menu, /play-panel/);
  assert.match(menu, /back-button/);
  assert.match(menu, /modal-layer/);
  assert.match(menu, /social-dock/);
  // Old menu logic is gone except the intermediate loading.
  assert.doesNotMatch(menu, /createLogoBlood/);
  assert.doesNotMatch(menu, /menuSceneHint/);
  assert.doesNotMatch(menu, /САНДБОКС/);
  assert.doesNotMatch(menu, /Йоу, мы еще разрабатываем/);

  // The arena image loads once and is dropped into both windows as a picture.
  assert.match(menu, /arenaImage/);
  assert.match(menu, /captureLowerArena/);
  assert.doesNotMatch(menu, /thumbCanvasRef/);
  assert.doesNotMatch(menu, /previewCanvasRef/);
  assert.match(css, /\.map-card-thumb > img, \.map-preview > img\s*\{[^}]*image-rendering:\s*pixelated/s);
  assert.match(css, /\.menu-stage\.launching\s*\{[^}]*opacity:\s*0/s);
  assert.match(css, /\.menu-stage\.playing \.map-list\s*\{[^}]*opacity:\s*1/s);
  assert.match(css, /\.menu-stage\.playing ~ \.back-button\s*\{[^}]*opacity:\s*1/s);
  // The selection screen keeps the dark-grey prototype world; the arena never shows through.
  assert.doesNotMatch(css, /\.menu-stage\.playing \.scene-canvas/);

  // Fixed 1710×1112 reference box scaled to the window (same look everywhere);
  // the full-viewport root paints dark grey so no arena bleeds in from the sides.
  assert.match(menu, /MENU_REF_WIDTH = 1710/);
  assert.match(menu, /MENU_REF_HEIGHT = 1112/);
  assert.match(menu, /className="menu-box"/);
  assert.match(css, /\.menu-root\s*\{[^}]*position:\s*fixed[^}]*inset:\s*0/s);
  assert.match(css, /\.menu-root\s*\{[^}]*background:\s*#202020/s);
  assert.match(css, /\.menu-box\s*\{[^}]*width:\s*1710px/s);
  assert.match(css, /\.menu-box\s*\{[^}]*height:\s*1112px/s);
  assert.match(css, /\.menu-box\s*\{[^}]*scale\(var\(--menu-scale, 1\)\)/s);
  assert.match(css, /@keyframes map-card-appear/);
  assert.match(css, /@keyframes modal-grow/);
  assert.match(css, /@keyframes social-icon-sway/);

  // Prototype scene: own canvas, dark-grey world with the dancing NPC.
  assert.match(menu, /scene-canvas/);
  assert.match(menu, /createPrototypeScene/);
  const sceneSrc = await readFile(new URL('../src/game/prototypeScene.ts', import.meta.url), 'utf8');
  assert.match(sceneSrc, /g\.fillStyle='#202020'/);
  assert.match(sceneSrc, /MENU_SKIN_SPRITES/);
  assert.match(sceneSrc, /class MenuCape/);
  const engineSrc = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
  assert.match(engineSrc, /export const MENU_SKIN_SPRITES=SK_/);
  assert.match(engineSrc, /captureLowerArena\(dst\)/);

  // Intermediate loading: quick fade to black, spinner, fade back into the game.
  assert.match(menu, /menu-loading-overlay/);
  assert.match(menu, /Загрузка/);
  assert.match(menu, /startLaunch/);
  assert.match(css, /\.menu-loading-overlay\s*\{[^}]*background:\s*#050408/s);
  assert.match(css, /\.menu-loading-overlay\.is-in\s*\{[^}]*opacity:\s*1/s);
  assert.match(css, /\.menuDots\s*\{[^}]*min-width:\s*3ch/s);
  assert.match(menu, /"\.repeat\(dots\)\.padEnd\(3/);

  // Random NPC from all characters, Homelander with full cape physics.
  assert.match(menu, /import \{ SKINS \} from "\.\.\/Gameplay\/HEROES\/CHARACTERS\/characters"/);
  assert.match(menu, /SKINS\[Math\.floor\(Math\.random\(\) \* SKINS\.length\)\]/);
  const scene = await readFile(new URL('../src/game/menuScene.ts', import.meta.url), 'utf8');
  assert.match(scene, /spawnProp\(Game, 'table'/);
  assert.match(scene, /spawnProp\(Game, 'radio'/);
  assert.match(scene, /setRadio\(Game, radio, true\)/);
  assert.match(scene, /spawnFighter/);
  assert.match(scene, /npc\.updateCape\(dt\)/);
  assert.match(scene, /npc\.updateTie\(dt\)/);
  assert.match(scene, /npc\.t \+= dt/);
  const engine = await readFile(new URL('../src/game/engine.ts', import.meta.url), 'utf8');
  assert.match(engine, /createScene\(options\)/);
  assert.match(engine, /if\(menuScene\)\{\s*\n\s*if\(dt>0\)menuScene\.update\(dt\);/);
  // Pixelify Sans is bundled locally, never from Google Fonts.
  const main = await readFile(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.match(main, /@fontsource\/pixelify-sans\/400\.css/);
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(pkg.dependencies['@fontsource/pixelify-sans'], 'Pixelify Sans is a local dependency');
});
