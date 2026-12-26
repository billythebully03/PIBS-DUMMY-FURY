import { useEffect, useRef, useState } from "react";
import { SKINS } from "../Gameplay/HEROES/CHARACTERS/characters";
import { createPrototypeScene } from "../game/prototypeScene";
import type { PrototypeSceneHandle } from "../game/prototypeScene";

type Props = {
  onStart: () => void;
};

const MAP_DESC = "Пустая серая площадка и пол. Добавляй персонажей и наблюдай, как начинается бой.";
const CARD_DESC = MAP_DESC;

export default function MainMenu({ onStart }: Props) {
  const [playing, setPlaying] = useState(false);
  const [closing, setClosing] = useState(false);
  const [menuReturned, setMenuReturned] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [launching, setLaunching] = useState(false);
  const [launchVisible, setLaunchVisible] = useState(false);
  const [dots, setDots] = useState(1);
  const [sessionId] = useState(() => {
    const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    return Array.from({ length: 10 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  });
  const [skin] = useState(() => SKINS[Math.floor(Math.random() * SKINS.length)]);

  const sceneCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<PrototypeSceneHandle | null>(null);
  const mapListRef = useRef<HTMLElement | null>(null);
  const playPanelRef = useRef<HTMLElement | null>(null);
  const backButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const launchTimers = useRef<number[]>([]);

  useEffect(() => {
    if (sceneCanvasRef.current) {
      sceneRef.current = createPrototypeScene(sceneCanvasRef.current, { skin, dance: false });
    }
    return () => {
      sceneRef.current?.destroy();
      sceneRef.current = null;
    };
  }, [skin]);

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
      const sampleThumb = mapList.querySelector(".map-card .map-card-thumb");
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

  const stageClass = `menu-stage${playing ? " playing" : ""}${closing ? " closing" : ""}${menuReturned ? " menu-returned" : ""}${launching ? " launching" : ""}`;

  return (
    <>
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
            <div className="map-card-thumb" aria-hidden="true" />
            <div className="map-card-copy">
              <h2 className="map-card-title">Классика</h2>
              <p className="map-card-desc" title={MAP_DESC}>{CARD_DESC}</p>
            </div>
          </article>
        </section>

        <aside className="play-panel" ref={playPanelRef} aria-label="Выбранная карта">
          <div className="map-preview" aria-hidden="true" />
          <h2 className="selected-map-title">Классика</h2>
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
