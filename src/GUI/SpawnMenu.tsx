import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import type { SkinKey } from "../Gameplay/HEROES/CHARACTERS/characters";

type Season = "original" | "breaking-good";
type Category = "all" | Season;

export const CHARACTER_LIST: { key: SkinKey; label: string; color: string; season: Season }[] = [
  { key: "walt", label: "Уолт", color: "#718D55", season: "breaking-good" },
  { key: "homelander", label: "Патриот", color: "#31527D", season: "original" },
  { key: "saul", label: "Сол", color: "#D94B8D", season: "breaking-good" },
  { key: "tubtrooper", label: "Табтрупер", color: "#E95338", season: "original" },
  { key: "negan", label: "Ниган", color: "#A7252D", season: "original" },
  { key: "jane", label: "Патрик", color: "#68717E", season: "original" },
  { key: "chester", label: "Честер", color: "#BD2536", season: "original" },
  { key: "hector", label: "Гектор", color: "#B5A47D", season: "breaking-good" },
];

const CATEGORIES: { key: Category; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "original", label: "Ориджинал" },
  { key: "breaking-good", label: "Брекинг Гуд" },
];

const TABS = [
  { key: "characters", label: "Персонажи", icon: "/icons/chars.png" },
  { key: "entities", label: "Предметы", icon: "/icons/entities.png" },
  { key: "settings", label: "Настройки", icon: "/icons/settings.png" },
] as const;
type TabKey = (typeof TABS)[number]["key"];
export type MenuAction = "clearAll" | "clearBodies" | "clearBlood" | "restoreMap";
const ACTIONS: { key: MenuAction; label: string }[] = [
  { key: "clearAll", label: "Очистить всё" },
  { key: "clearBodies", label: "Убрать тела" },
  { key: "clearBlood", label: "Очистить кровь" },
  { key: "restoreMap", label: "Восстановить карту" },
];

type BustRenderer = (canvas: HTMLCanvasElement, skin: SkinKey) => (() => void) | void;
interface Props {
  onPick: (skin: SkinKey) => void;
  onOpenChange: (open: boolean) => void;
  onAction: (action: MenuAction) => void;
  renderBust: BustRenderer;
}

function CharacterBust({ skin, renderBust }: { skin: SkinKey; renderBust: BustRenderer }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) return renderBust(canvas.current, skin);
  }, [renderBust, skin]);
  return <canvas ref={canvas} className="characterBust" width="96" height="80" aria-hidden="true" />;
}

export default function SpawnMenu({ onPick, onOpenChange, onAction, renderBust }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SkinKey | null>(null);
  const [tab, setTab] = useState<TabKey>("characters");
  const [category, setCategory] = useState<Category>("all");
  const characters = category === "all" ? CHARACTER_LIST : CHARACTER_LIST.filter((character) => character.season === category);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const openedBefore = useRef(false);

  useEffect(() => {
    if (open) {
      openedBefore.current = true;
      closeButton.current?.focus();
    } else if (openedBefore.current) {
      const timer = window.setTimeout(() => openButton.current?.focus(), 360);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  function changeOpen(next: boolean) {
    setOpen(next);
    onOpenChange(next);
  }

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index + TABS.length - 1) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    setTab(TABS[next].key);
    document.getElementById(`tab-${TABS[next].key}`)?.focus();
  }

  return (
    <div className={"characterPicker" + (open ? " is-open" : "")}>
      <button
        ref={openButton}
        className="pickerToggle pickerOpen"
        type="button"
        aria-label="Открыть меню"
        aria-expanded={open}
        aria-hidden={open}
        aria-controls="characterMenu"
        tabIndex={open ? -1 : 0}
        onClick={() => changeOpen(true)}
      >
        <img src="/icons/menu.png" alt="" />
      </button>
      <div className="menuDrawer" aria-hidden={!open} inert={!open}>
        <button
          ref={closeButton}
          className="pickerToggle pickerClose"
          type="button"
          aria-label="Закрыть меню"
          aria-expanded={open}
          aria-controls="characterMenu"
          onClick={() => changeOpen(false)}
        >
          <img src="/icons/close.png" alt="" />
        </button>
        <section id="characterMenu" className="characterMenu" aria-label="Меню песочницы">
          <div className="menuTabs" role="tablist" aria-label="Разделы меню">
            {TABS.map((item, index) => (
              <button
                key={item.key}
                id={`tab-${item.key}`}
                className="menuTab"
                type="button"
                role="tab"
                aria-label={item.label}
                aria-selected={tab === item.key}
                aria-controls={`panel-${item.key}`}
                tabIndex={tab === item.key ? 0 : -1}
                onClick={() => setTab(item.key)}
                onKeyDown={(event) => navigateTabs(event, index)}
              >
                <img src={item.icon} alt="" />
              </button>
            ))}
          </div>
          <div className="menuBody">
            {TABS.map((item) => (
              <div key={item.key} id={`panel-${item.key}`} role="tabpanel" aria-labelledby={`tab-${item.key}`} hidden={tab !== item.key}>
                {item.key === "characters" && (
                  <>
                    <div className="menuSectionHeading">
                      <span>Выбор персонажа</span>
                      <span className="characterCount" aria-live="polite">{String(characters.length).padStart(2, "0")}</span>
                    </div>
                    <div className="characterFilters" role="group" aria-label="Категории персонажей">
                      {CATEGORIES.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          className="categoryFilter"
                          aria-pressed={category === item.key}
                          aria-controls="characterGrid"
                          onClick={() => setCategory(item.key)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                    <div className="characterGrid" id="characterGrid">
                      {characters.map((character) => (
                        <button
                          key={character.key}
                          type="button"
                          className="characterCard"
                          style={{ "--accent": character.color } as CSSProperties}
                          aria-pressed={selected === character.key}
                          onClick={() => {
                            setSelected(character.key);
                            onPick(character.key);
                            changeOpen(false);
                          }}
                        >
                          <span className="characterPortrait">
                            <CharacterBust skin={character.key} renderBust={renderBust} />
                            <img className="seasonChevron" src={`/icons/${character.season}.png`} alt="" />
                          </span>
                          <span className="characterName">{character.label}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
          <div className="menuActions" role="group" aria-label="Очистка и восстановление">
            {ACTIONS.map((action) => (
              <button key={action.key} className="menuAction" type="button" onClick={() => onAction(action.key)}>
                {action.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
