import { useEffect, useRef, useState } from "react";
import { SKINS } from "../Gameplay/HEROES/CHARACTERS/characters";
import { createPrototypeScene } from "../game/prototypeScene";
import type { PrototypeSceneHandle } from "../game/prototypeScene";

// Главное меню — порт прототипа dummy_fury_prototype_v18: тёмно-серая сцена
// (#202020) справа со столом, радио и танцующим NPC; левая панель, список
// карт, правая панель, соцдок, модалка. Всё как в прототипе, включая
// JS-геометрию списка карт и растрирование соцконок под пиксель-арт.
// Всё меню масштабируется transform'ом от эталонного 1710×1112 (15" MacBook
// Air) и целиком вписывается в любое окно — одинаковый вид хоть на А4.
// Единственное перенесённое из старого меню — промежуточный экран загрузки
// по «Играть на карте»: быстрое затемнение, спиннер, осветление в игру.
// Отличия от прототипа (ранее согласованы): NPC — случайный из всех скинов
// игры (не три облегчённых), у Хоумлендера — верлет-плащ движка; вместо
// пустых картинок-заглушек в окнах карт — снимок нижнего уровня арены
// (captureLowerArena), вставляемый как обычная картинка, когда готов.

// Эталонное логическое разрешение 15" MacBook Air: меню масштабируется
// от этого размера ко всему окну (целиком вписывается).
export const MENU_REF_WIDTH = 1710;
export const MENU_REF_HEIGHT = 1112;
const computeMenuScale = () =>
  typeof window === "undefined" ? 1 : Math.min(window.innerWidth / MENU_REF_WIDTH, window.innerHeight / MENU_REF_HEIGHT);

type Props = {
  onStart: () => void;
  onOpenChange?: (open: boolean) => void;
  engine: {
    captureLowerArena?: (dst: HTMLCanvasElement) => void;
  } | null;
};

const MAP_DESC =
  "Выходи на арену и устрой такой беспредел, чтобы трибуны взорвались от восторга! Зрители уже на местах, да и бойцы не прочь помять друг другу кабины, уф! Спокойно отсюда уже точно никто не уйдет. Кстати, между нами девочками, это первая карта в Dummy Fury, так что покажи всем, на что способен";
// Как в прототипе: карточка показывает обрезанное описание, полный текст —
// в подсказке и в правой панели.
const CARD_DESC =
  MAP_DESC.length > 118 ? MAP_DESC.slice(0, 118).trimEnd() + "…" : MAP_DESC;

export default function MainMenu({ onStart, onOpenChange, engine }: Props) {
  const [playing, setPlaying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [menuReturned, setMenuReturned] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [socialOpen, setSocialOpen] = useState<string | null>(null);
  const [launching, setLaunching] = useState(false);
  const [launchVisible, setLaunchVisible] = useState(false);
  const [menuScale, setMenuScale] = useState(computeMenuScale);
  const [arenaImage, setArenaImage] = useState<string | null>(null);
  const [dots, setDots] = useState(1);
  const [sessionId] = useState(() => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    return Array.from({ length: 10 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  });
  // Случайный NPC из всех персонажей игры (ранее согласовано; у Хоумлендера
  // работает верлет-плащ движка, см. prototypeScene.ts).
  const [skin] = useState(() => SKINS[Math.floor(Math.random() * SKINS.length)]);

  const sceneCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<PrototypeSceneHandle | null>(null);
  const mapListRef = useRef<HTMLElement | null>(null);
  const playPanelRef = useRef<HTMLElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const socialDockRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const launchTimers = useRef<number[]>([]);

  // Единый масштаб меню под любые окна.
  useEffect(() => {
    const onResize = () => setMenuScale(computeMenuScale());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Живая сцена прототипа: тёмно-серый фон, стол, радио и танцующий NPC.
  useEffect(() => {
    onOpenChange?.(true);
    if (sceneCanvasRef.current) {
      sceneRef.current = createPrototypeScene(sceneCanvasRef.current, { skin });
    }
    return () => {
      sceneRef.current?.destroy();
      sceneRef.current = null;
      onOpenChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skin]);

  // Картинка арены: один снимок нижнего уровня (16:9), вставляется сразу
  // в оба окна как обычное изображение. Пока его нет, окна показывают
  // мигающую заглушку прототипа.
  useEffect(() => {
    if (!engine?.captureLowerArena) return;
    let alive = true;
    let tries = 0;
    const attempt = () => {
      if (!alive) return;
      const dst = document.createElement("canvas");
      dst.width = 480;
      dst.height = 270;
      try {
        engine.captureLowerArena?.(dst);
        const url = dst.toDataURL("image/png");
        if (alive) setArenaImage(url);
      } catch {
        tries += 1;
        if (tries < 12 && alive) window.setTimeout(attempt, 250);
      }
    };
    attempt();
    return () => { alive = false; };
  }, [engine]);

  // Модалка подсвечивает левую панель, как body.modal-open в прототипе.
  useEffect(() => {
    document.body.classList.toggle("modal-open", modalOpen);
    return () => document.body.classList.remove("modal-open");
  }, [modalOpen]);

  // Точки в «Загрузка…» занимают одинаковое место: строка не сдвигается.
  useEffect(() => {
    if (!launching) return;
    const id = window.setInterval(() => setDots(d => (d % 3) + 1), 360);
    return () => window.clearInterval(id);
  }, [launching]);

  useEffect(() => () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    launchTimers.current.forEach(id => window.clearTimeout(id));
  }, []);

  // Раскладка списка карт из прототипа: карточки центрируются в полосе между
  // кнопкой «Назад» и правой панелью, с отступом 10% с каждой стороны.
  // Миниатюра и текст делят точную высоту 16:9 при любом размере экрана.
  useEffect(() => {
    const mapList = mapListRef.current;
    const playPanel = playPanelRef.current;
    const backButton = backButtonRef.current;
    if (!mapList || !playPanel || !backButton) return;
    const syncMapCardGeometry = () => {
      const sampleThumb = mapList.querySelector(".map-card:not(.locked) .map-card-thumb");
      if (!sampleThumb) return;
      const thumbWidth = (sampleThumb as HTMLElement).offsetWidth;
      if (thumbWidth < 1) return;
      const thumbHeight = Math.round(thumbWidth * 9 / 16);
      mapList.querySelectorAll(".map-card").forEach(card => {
        const thumb = card.querySelector(".map-card-thumb") as HTMLElement | null;
        if (thumb) thumb.style.height = `${thumbHeight}px`;
        const copy = card.querySelector(".map-card-copy") as HTMLElement | null;
        if (!copy) return;
        copy.style.height = `${thumbHeight}px`;
        const title = copy.querySelector(".map-card-title") as HTMLElement | null;
        const description = copy.querySelector(".map-card-desc") as HTMLElement | null;
        if (!title || !description) return;
        const lineHeight = parseFloat(getComputedStyle(description).lineHeight) || 18;
        const titleHeight = title.getBoundingClientRect().height;
        const descriptionGap = parseFloat(getComputedStyle(description).marginTop) || 0;
        const availableTextHeight = Math.max(lineHeight, thumbHeight - titleHeight - descriptionGap);
        const visibleLines = Math.max(1, Math.min(4, Math.floor(availableTextHeight / lineHeight)));
        (description as HTMLElement).style.webkitLineClamp = String(visibleLines);
      });
    };
    const updateMapListLayout = () => {
      const backEdge = backButton.offsetLeft + backButton.offsetWidth;
      const panelLeft = MENU_REF_WIDTH - playPanel.offsetWidth;
      const freeWidth = Math.max(0, panelLeft - backEdge);
      const gutter = freeWidth * 0.10;
      mapList.style.left = `${backEdge + gutter}px`;
      mapList.style.width = `${Math.max(0, freeWidth - gutter * 2)}px`;
      requestAnimationFrame(syncMapCardGeometry);
    };
    updateMapListLayout();
    window.addEventListener("resize", updateMapListLayout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateMapListLayout);
    return () => window.removeEventListener("resize", updateMapListLayout);
  }, []);

  // Соцкнопки прототипа растрируются в 16×16 пиксельные канвасы — CSS
  // растягивает их без сглаживания, как весь пиксель-арт сцены.
  useEffect(() => {
    const dock = socialDockRef.current;
    if (!dock) return;
    dock.querySelectorAll(".social-icon-button svg").forEach(svg => {
      const source = svg.cloneNode(true) as SVGSVGElement;
      source.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      source.setAttribute("width", "16");
      source.setAttribute("height", "16");
      const svgMarkup = new XMLSerializer().serializeToString(source);
      const image = new Image();
      image.onload = () => {
        const pixelCanvas = document.createElement("canvas");
        pixelCanvas.width = 16;
        pixelCanvas.height = 16;
        pixelCanvas.className = "social-pixel-icon";
        pixelCanvas.setAttribute("aria-hidden", "true");
        const context = pixelCanvas.getContext("2d");
        if (!context) return;
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, 16, 16);
        svg.replaceWith(pixelCanvas);
      };
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
    });
  }, []);

  const closeMapSelection = () => {
    if (!playing) return;
    setClosing(true);
    setPlaying(false);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setClosing(false);
      setMenuReturned(true);
      closeTimer.current = null;
    }, 240);
  };
  const openMapSelection = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setClosing(false);
    setPlaying(true);
  };

  // Escape закрывает модалку или возвращает к главному меню, как в прототипе.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (modalOpen) setModalOpen(false);
      else if (playing) closeMapSelection();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, playing]);

  // Соцплашки: ховер на десктопе, тап — на тачскрине, клик вне дока закрывает.
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (socialDockRef.current && !socialDockRef.current.contains(event.target as Node)) {
        setSocialOpen(null);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  useEffect(() => {
    if (modalOpen) closeButtonRef.current?.focus();
  }, [modalOpen]);

  // Промежуточная загрузка из старого меню: экран плавно, но быстро
  // затемняется, спиннер «Загрузка…», затем осветление в игру. Оверлей
  // остаётся полностью тёмным до самого размонтирования меню — интерфейс
  // выбора не промаргивает при переходе.
  const startLaunch = () => {
    if (launching) return;
    setLaunching(true);
    launchTimers.current = [
      window.setTimeout(() => setLaunchVisible(true), 30),
      window.setTimeout(onStart, 1000),
    ];
  };

  const socialEnter = (key: string) => (event: React.PointerEvent) => {
    if (event.pointerType === "mouse") setSocialOpen(key);
  };
  const socialLeave = (event: React.PointerEvent) => {
    if (event.pointerType === "mouse") setSocialOpen(null);
  };
  const socialFocusIn = (key: string) => () => setSocialOpen(key);
  const socialFocusOut = (event: React.FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node)) setSocialOpen(null);
  };

  const stageClass = `menu-stage${playing ? " playing" : ""}${closing ? " closing" : ""}${menuReturned ? " menu-returned" : ""}${launching ? " launching" : ""}`;

  return (
    <div className="menu-root">
      <div className="menu-box" style={{ "--menu-scale": menuScale } as any}>
        <main className={stageClass} aria-label="Главное меню">
        <canvas className="scene-canvas" ref={sceneCanvasRef} aria-hidden="true" />
        <aside className="left-panel">
          <section className="menu-content" aria-label="Главное меню">
            <div className="brand-block">
              <h1 className="game-title">Dummy Fury</h1>
              <div className="build-label">Билд 0.0.1.2_7804</div>
            </div>
            <nav className="menu-buttons" aria-label="Главное меню">
              <button className="menu-button play" type="button" onClick={openMapSelection}>Играть</button>
              <button className="menu-button disabled-look" type="button" onClick={() => setModalOpen(true)}>Опции</button>
              <button className="menu-button disabled-look" type="button" onClick={() => setModalOpen(true)}>Кампания</button>
            </nav>
          </section>
        </aside>

        <section className="map-list" ref={mapListRef} aria-label="Выбор карты">
          <article className="map-card">
            <div className="map-card-thumb" aria-hidden="true">
              {arenaImage && <img src={arenaImage} alt="" />}
            </div>
            <div className="map-card-copy">
              <h2 className="map-card-title">Арена</h2>
              <p className="map-card-desc" title={MAP_DESC}>{CARD_DESC}</p>
            </div>
          </article>
          <article className="map-card locked" aria-label="Скоро">
            <div className="map-card-thumb" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="25" height="25" fill="none"><rect x="5" y="10" width="14" height="11" stroke="currentColor" strokeWidth="1.7" /><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.7" /></svg>
            </div>
            <div className="map-card-copy">
              <h2 className="map-card-title">Скоро...</h2>
              <p className="map-card-desc">Мы пока работаем над этой штукой, так что следи за анонсами в нашем канале или приходи позже</p>
            </div>
          </article>
          <article className="map-card locked" aria-label="В разработке">
            <div className="map-card-thumb" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="25" height="25" fill="none"><rect x="5" y="10" width="14" height="11" stroke="currentColor" strokeWidth="1.7" /><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.7" /></svg>
            </div>
            <div className="map-card-copy">
              <h2 className="map-card-title">В Разработке!!!</h2>
              <p className="map-card-desc">Мы пока работаем над этой штукой, так что следи за анонсами в нашем канале или приходи позже</p>
            </div>
          </article>
        </section>

        <aside className="play-panel" ref={playPanelRef} aria-label="Выбранная карта">
          <div className="map-preview" role="img" aria-label="Бесконечно прокручивающийся вид арены">
            {arenaImage && <img src={arenaImage} alt="" />}
          </div>
          <h2 className="selected-map-title">Арена</h2>
          <a className="map-author" href="#" onClick={event => event.preventDefault()}>
            от PIBS
            <svg viewBox="0 0 16 16" width="15" height="15" aria-label="Подтверждённый автор" role="img"><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="m4.5 8.1 2.2 2.1 4.7-4.7" fill="none" stroke="#202020" strokeWidth="1.6" strokeLinecap="square" strokeLinejoin="miter" /></svg>
          </a>
          <p className="selected-map-desc">{MAP_DESC}</p>
          <div className="play-actions" aria-label="Действия с картой">
            <button className="launch-map-button" type="button" onClick={startLaunch}>Играть на карте</button>
            <button className="favorite-map-button" type="button"
              aria-label={favorite ? "Убрать из избранного" : "Добавить в избранное"}
              aria-pressed={favorite}
              onClick={() => setFavorite(f => !f)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.36l-5.7 3 1.09-6.36-4.62-4.5 6.38-.93L12 2.8Z" /></svg>
            </button>
          </div>
        </aside>

        <div className="session-id">ID: {sessionId}</div>

        <div className="social-dock" ref={socialDockRef} aria-label="Социальные сети">
          <div className={`social-item social-tiktok${socialOpen === "tiktok" ? " is-open" : ""}`}
            onPointerEnter={socialEnter("tiktok")} onPointerLeave={socialLeave}
            onFocus={socialFocusIn("tiktok")} onBlur={socialFocusOut}>
            <span className="social-label" aria-hidden="true">Узнать больше об акции</span>
            <button className="social-icon-button" type="button" aria-label="TikTok: узнать больше об акции"
              aria-expanded={socialOpen === "tiktok"} onClick={() => setSocialOpen("tiktok")}>
              <svg viewBox="0 0 16 16" role="img" aria-hidden="true" shapeRendering="crispEdges">
                <path fill="#25F4EE" d="M9 1h4v2h1v2h2v3h-3V6h-2v6h-2v2H7v1H4v-1H2v-3h2v-1h2v1h1v-1h2V1z" />
                <path fill="#FE2C55" d="M8 1h4v2h1v2h2v3h-3V6h-2v6h-2v2H6v1H3v-1H1v-3h2v-1h2v1h1v-1h2V1z" />
                <path fill="#FFFFFF" d="M9 1h2v2h1v2h2v2h-3V6h-2v6H7v2H5v1H3v-3h2v-1h2v-1h2V1z" />
              </svg>
            </button>
          </div>
          <div className={`social-item social-telegram${socialOpen === "telegram" ? " is-open" : ""}`}
            onPointerEnter={socialEnter("telegram")} onPointerLeave={socialLeave}
            onFocus={socialFocusIn("telegram")} onBlur={socialFocusOut}>
            <span className="social-label" aria-hidden="true">Узнать больше об акции</span>
            <button className="social-icon-button" type="button" aria-label="Telegram: узнать больше об акции"
              aria-expanded={socialOpen === "telegram"} onClick={() => setSocialOpen("telegram")}>
              <svg viewBox="0 0 16 16" role="img" aria-hidden="true" shapeRendering="crispEdges">
                <path fill="#FFFFFF" d="M1 7 15 1 12 15 9 12 7 14 6 11 5 9 2 8 1 7Zm5 1 1 3 2-3 3-4-6 4Z" />
                <path fill="#BFEAFF" d="M6 8 12 4 8 9 7 11 6 8Z" />
              </svg>
            </button>
          </div>
        </div>
      </main>

      <button className="back-button" ref={backButtonRef} type="button" aria-label="Назад" onClick={closeMapSelection}>
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M19 12H5M5 12L12 5M5 12L12 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" strokeLinejoin="miter" />
        </svg>
        <span>Назад</span>
      </button>

      <div className={`modal-layer${modalOpen ? " open" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modalTitle"
        onClick={event => { if (event.target === event.currentTarget) setModalOpen(false); }}>
        <div className="modal">
          <h2 id="modalTitle">В разработке!!!</h2>
          <p>Мы пока работаем над этой штукой, так что следи за анонсами в нашем канале или приходи позже</p>
          <button className="modal-confirm" ref={closeButtonRef} type="button" onClick={() => setModalOpen(false)}>Понял</button>
        </div>
      </div>

      {launching && (
        <div className={`menu-loading-overlay${launchVisible ? " is-in" : ""}`} role="status" aria-live="polite">
          <div className="menuSpinner" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ "--i": i } as any} />)}
          </div>
          <p className="menuLoadingText">Загрузка<span className="menuDots">{".".repeat(dots).padEnd(3, "\u00a0")}</span></p>
        </div>
      )}
      </div>
    </div>
  );
}
