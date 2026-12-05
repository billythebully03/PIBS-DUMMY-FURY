import { useEffect, useRef, useState } from "react";
import { SKINS } from "../Gameplay/HEROES/CHARACTERS/characters";

// Главное меню по прототипу dummy_fury_prototype_v18: левая панель с брендом,
// список карт, правая панель выбранной карты, соцдок, модалка «В разработке».
// Фон — настоящая живая сцена движка (menuScene): случайный NPC из всех
// персонажей, у Хоумлендера — полная физика плаща. Миниатюры карт — живой
// захват нижнего уровня арены с игрового канваса. Единственная логика,
// перенесённая из старого меню, — промежуточная загрузка по кнопке
// «Играть на карте»: быстрое затемнение, спиннер, затем осветление.

type Props = {
  onStart: () => void;
  onOpenChange?: (open: boolean) => void;
  engine: {
    createScene?: (options: { skin: string; seated: boolean }) => any;
    setMenuScene?: (scene: any) => void;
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
  const [dots, setDots] = useState(1);
  const [sessionId] = useState(() => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    return Array.from({ length: 10 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  });
  // Случайный NPC из всех персонажей игры (не облегчённый набор прототипа).
  const [skin] = useState(() => SKINS[Math.floor(Math.random() * SKINS.length)]);

  const sceneRef = useRef<any>(null);
  const mapListRef = useRef<HTMLElement | null>(null);
  const playPanelRef = useRef<HTMLElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const socialDockRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const launchTimers = useRef<number[]>([]);

  // Живая сцена в движке ставится сразу, ещё под затемнением.
  useEffect(() => {
    onOpenChange?.(true);
    if (!engine?.createScene) return;
    const scene = engine.createScene({ skin, seated: false });
    sceneRef.current = scene;
    engine.setMenuScene?.(scene);
    return () => {
      engine.setMenuScene?.(null);
      sceneRef.current = null;
      onOpenChange?.(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, skin]);

  // Фон затемняется при выборе карты, как scene-canvas в прототипе.
  useEffect(() => {
    document.getElementById("game")?.classList.toggle("menu-playing", playing);
    return () => document.getElementById("game")?.classList.remove("menu-playing");
  }, [playing]);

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
      const thumbWidth = (sampleThumb as HTMLElement).getBoundingClientRect().width;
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
      const backEdge = backButton.getBoundingClientRect().right;
      const panelLeft = window.innerWidth - playPanel.offsetWidth;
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

  // Миниатюры вместо картинок: живой захват нижнего уровня арены с игрового
  // канваса. Нижняя половина кадра, прижатая к правому краю, где стоит сцена
  // меню (стол, радио, NPC), — в окошки карточки и превью карты.
  useEffect(() => {
    const drawLower = (src: HTMLCanvasElement, dst: HTMLCanvasElement | null) => {
      if (!dst || !src.width || !src.height) return;
      const ctx = dst.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      const srcH = Math.round(src.height * 0.52);
      const aspect = dst.width / dst.height;
      const srcW = Math.min(src.width, Math.round(srcH * aspect));
      const sx = src.width - srcW;
      const sy = src.height - srcH;
      ctx.clearRect(0, 0, dst.width, dst.height);
      ctx.drawImage(src, sx, sy, srcW, srcH, 0, 0, dst.width, dst.height);
    };
    const capture = () => {
      const src = document.getElementById("gameCv") as HTMLCanvasElement | null;
      if (!src) return;
      drawLower(src, thumbCanvasRef.current);
      drawLower(src, previewCanvasRef.current);
    };
    capture();
    const id = window.setInterval(capture, 120);
    return () => window.clearInterval(id);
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
  // затемняется, спиннер «Загрузка…», затем осветление в игру.
  const startLaunch = () => {
    if (launching) return;
    setLaunching(true);
    launchTimers.current = [
      window.setTimeout(() => setLaunchVisible(true), 30),
      window.setTimeout(() => setLaunchVisible(false), 700),
      window.setTimeout(onStart, 980),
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

  const stageClass = `menu-stage${playing ? " playing" : ""}${closing ? " closing" : ""}${menuReturned ? " menu-returned" : ""}`;

  return (
    <>
      <main className={stageClass} aria-label="Главное меню">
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
              <canvas ref={thumbCanvasRef} className="map-thumb-canvas" width={320} height={180} />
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
            <canvas ref={previewCanvasRef} className="map-preview-canvas" width={480} height={258} />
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

        <div className="social-dock" id="socialDock" ref={socialDockRef} aria-label="Социальные сети">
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
    </>
  );
}
