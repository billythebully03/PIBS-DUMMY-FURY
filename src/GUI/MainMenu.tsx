import { useEffect, useRef, useState } from "react";
import { createLogoBlood } from "./logoBlood";
import { drawLogo } from "./logoArt";

// Главное меню. Сцена за панелью — настоящая арена движка: тот же рендер,
// та же физика, только камера прижата к столу с радио и нашему NPC.
// Меню ничего не меняет в игре: оно показывается один раз при входе, а
// «САНДБОКС» уводит его в чёрное и отпускает игрока в арену.

type Props = {
  onStart: () => void;
  onOpenChange?: (open: boolean) => void;
  engine: {
    createScene?: (options: { skin: string; seated: boolean }) => any;
    setMenuScene?: (scene: any) => void;
  } | null;
};

// Пункты меню. Все закрыты, кроме песочницы.
const ITEMS = [
  { key: "sandbox", label: "САНДБОКС", locked: false },
  { key: "campaign", label: "КАМПАНИЯ", locked: true, title: "В РАЗРАБОТКЕ!!!" },
  { key: "settings", label: "НАСТРОЙКИ", locked: true, title: "УЖЕ РАБОТАЕМ" },
];

const SKINS = ["jane", "negan", "homelander", "walt", "saul", "chester", "tubtrooper", "hector"];

export default function MainMenu({ onStart, onOpenChange, engine }: Props) {
  const [phase, setPhase] = useState<"intro" | "menu" | "dialog" | "loading">("intro");
  const [dialogTitle, setDialogTitle] = useState("В РАЗРАБОТКЕ!!!");
  const [hover, setHover] = useState<string | null>(null);
  const [social, setSocial] = useState<"telegram" | "tiktok" | "instagram">("tiktok");
  const [dots, setDots] = useState(1);
  const [skin] = useState(() => SKINS[Math.floor(Math.random() * SKINS.length)]);
  const logoRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<any>(null);

  // TikTok меняется на Instagram каждые пять секунд, Telegram остаётся под ним.
  useEffect(() => {
    const id = window.setInterval(() => setSocial(s => (s === "tiktok" ? "instagram" : "tiktok")), 5000);
    return () => window.clearInterval(id);
  }, []);
  // Точки в «Загрузка…» занимают одинаковое место: строка не сдвигается.
  useEffect(() => {
    if (phase !== "loading") return;
    const id = window.setInterval(() => setDots(d => (d % 3) + 1), 360);
    return () => window.clearInterval(id);
  }, [phase]);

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

  // Меню проявляется быстро: подложка, затем надпись и пункты.
  useEffect(() => {
    const id = window.setTimeout(() => setPhase(p => (p === "intro" ? "menu" : p)), 120);
    return () => window.clearTimeout(id);
  }, []);

  // Логотип и кровь. Кровь живёт в координатах логотипа, поэтому пятна
  // остаются на буквах и между ними при любом размере экрана.
  useEffect(() => {
    const cv = logoRef.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const blood = createLogoBlood(0xb100d);
    // Random between visits, deterministic inside this visit.
    blood.reseed((Date.now() ^ 0x9e3779b9) >>> 0);
    let raf = 0, last = performance.now(), alive = true, drip = .3;
    let layout = null;
    const paint = (dt: number) => {
      const w = cv.width, h = cv.height;
      if (!w || !h) return;
      layout = drawLogo(g, w, h, { blood: null });
      // Надпись перерисовывается целиком, затем кровь кладётся поверх.
      g.fillStyle = "#f4f1f4";
      // Пачки капель из-за верхнего правого угла надписи.
      drip -= dt;
      if (drip <= 0 && blood.dropCount < 7) {
        blood.burst({ x: layout.right - layout.topWidth, y: layout.top, w: layout.topWidth, h: layout.lineH * 2 },
          layout.zones, blood.rand() < .3 ? 3 : 1, .85 + blood.rand() * .5);
        drip = .45 + blood.rand() * .75;
      }
      blood.step(Math.min(dt, .05), layout.zones, { bottom: layout.bottom });
      blood.draw(g);
    };
    const frame = (ts: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (ts - last) / 1000);
      last = ts;
      paint(dt);
    };
    const fit = () => {
      const rect = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.max(160, Math.round(rect.width * dpr));
      cv.height = Math.max(90, Math.round(rect.height * dpr));
      // Пиксельная сетка: без сглаживания буквы остаются чёткими.
      const ctx = cv.getContext("2d");
      if (ctx) ctx.imageSmoothingEnabled = false;
      paint(0);
    };
    fit();
    raf = requestAnimationFrame(frame);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    ro?.observe(cv);
    window.addEventListener("resize", fit);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  const start = () => {
    setPhase("loading");
    window.setTimeout(onStart, 640);
  };
  const choose = (item: typeof ITEMS[number]) => {
    if (!item.locked) { start(); return; }
    setDialogTitle(item.title || "СКОРО");
    setPhase("dialog");
  };

  return (
    <div className={`mainMenu menuShown ${phase === "loading" ? "menuLeaving" : ""}`}>
      <div className={`menuShade ${phase === "dialog" ? "menuShadeBlur" : ""}`} />
      <div className="menuLeft">
        <canvas ref={logoRef} className="menuLogo" width={640} height={230} aria-label="DUMMY FURY" />
        <nav className="menuList" aria-label="Главное меню">
          {ITEMS.map(item => (
            <button key={item.key} type="button"
              className={`menuItem ${hover === item.key ? "menuItemHot" : ""}`}
              onPointerEnter={() => setHover(item.key)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(item.key)}
              onBlur={() => setHover(null)}
              onClick={() => choose(item)}>
              {item.label}
            </button>
          ))}
        </nav>
      </div>
      <div className="menuSocial">
        {/* Изображения из того же набора пиксельных иконок, что и остальной
            интерфейс: /icons/*.svg собираются из матриц. */}
        <button type="button" className="socialBtn" aria-label={social === "tiktok" ? "TikTok" : "Instagram"}>
          <img src={`/icons/${social}.svg`} alt="" width={22} height={22} />
        </button>
        <button type="button" className="socialBtn" aria-label="Телеграм">
          <img src="/icons/telegram.svg" alt="" width={22} height={22} />
        </button>
      </div>

      {phase === "dialog" && (
        <div className="menuDialogLayer" onPointerDown={() => setPhase("menu")}>
          <div className="menuDialog" role="dialog" aria-modal="true" aria-label={dialogTitle}
            onPointerDown={e => e.stopPropagation()}>
            <h2>{dialogTitle}</h2>
            <p>Йоу, мы еще разрабатываем эту фиговину. Так что подожди! За обновлениями можешь следить в нашем Телеграм-канале</p>
            <button type="button" className="menuDialogOk" onClick={() => setPhase("menu")}>Окей</button>
          </div>
        </div>
      )}

      {phase === "loading" && (
        <div className="menuLoader" role="status" aria-live="polite">
          <div className="menuSpinner" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => <span key={i} style={{ "--i": i } as any} />)}
          </div>
          <p className="menuLoadingText">Загрузка<span className="menuDots">{".".repeat(dots).padEnd(3, "\u00a0")}</span></p>
        </div>
      )}
      {/* Подсказка о сцене: клик по арене переключает «стоит / танцует». */}
      <button type="button" className="menuSceneHint" aria-pressed={!!sceneRef.current?.dancing}
        onClick={() => sceneRef.current?.toggleDance()}>
        {sceneRef.current?.dancing ? "NPC танцует" : "NPC стоит"}
      </button>
    </div>
  );
}
