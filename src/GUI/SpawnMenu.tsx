import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CSSProperties, KeyboardEvent, ReactNode, SyntheticEvent } from "react";
import type { SkinKey } from "../Gameplay/HEROES/CHARACTERS/characters";
import { drawPropPreview } from "../game/props";
import type { PropKind } from "../game/props";
import { BEHAVIORS } from "../game/social";
import type { Behavior } from "../game/social";

function iconFailed(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.style.visibility = "hidden";
  event.currentTarget.parentElement?.classList.add("no-icon");
}
function iconLoaded(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.style.visibility = "";
  event.currentTarget.parentElement?.classList.remove("no-icon");
}

type Season = "original" | "breaking-good";
type SectionKey = "all" | Season;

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
export const ENTITY_LIST: { key: PropKind; label: string; color: string; category: "furniture" | "other" }[] = [
  { key: "table", label: "Стол", color: "#D2A06A", category: "furniture" },
  { key: "chair", label: "Стул", color: "#D2A06A", category: "furniture" },
  { key: "bath", label: "Ванна", color: "#D3E8DF", category: "furniture" },
  { key: "plant", label: "Куст", color: "#76A86B", category: "furniture" },
  { key: "radio", label: "Магнитофон", color: "#B8B4AA", category: "other" },
  { key: "microphone", label: "Микрофон", color: "#AEB9B7", category: "other" },
  { key: "vase", label: "Ваза", color: "#CF9093", category: "other" },
  { key: "lamp", label: "Лампа", color: "#E9C58F", category: "other" },
  { key: "bat", label: "Бита", color: "#C59162", category: "other" },
  { key: "guitar", label: "Гитара", color: "#D35E58", category: "other" },
  { key: "pistol", label: "Пистолет", color: "#626A6A", category: "other" },
];
const ENTITY_SECTIONS = [
  {key: "all", label: "Все"}, {key: "furniture", label: "Мебель"}, {key: "other", label: "Прочее"},
] as const;

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "original", label: "Ориджиналс" },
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
  onPick: (skin: SkinKey, behavior: Behavior) => void;
  onPickProp: (kind: PropKind) => void;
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
function EntityBust({ kind }: { kind: PropKind }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (canvas.current) drawPropPreview(canvas.current, kind); }, [kind]);
  return <canvas ref={canvas} className="characterBust entityBust" width="96" height="80" aria-hidden="true" />;
}
function CollapsibleSection({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(true);
  return (
    <section className="characterSection" aria-labelledby={`section-${id}`}>
      <h2 className="characterSectionTitle">
        <button id={`section-${id}`} type="button" className="sectionToggle" aria-expanded={expanded}
          aria-controls={`section-content-${id}`} onClick={() => setExpanded(!expanded)}>
          <span>{label}</span><span className="sectionArrow" aria-hidden="true" />
        </button>
      </h2>
      <div id={`section-content-${id}`} className={"sectionContent" + (expanded ? "" : " is-collapsed")}
        aria-hidden={!expanded} inert={!expanded}>
        <div className="sectionContentInner">{children}</div>
      </div>
    </section>
  );
}

function BehaviorButton({ character, behavior, onChange }: { character: string; behavior: Behavior; onChange: (value: Behavior) => void }) {
  const id = useId(), ref = useRef<HTMLButtonElement>(null);
  const hold = useRef<number | undefined>(undefined), hide = useRef<number | undefined>(undefined);
  const longPress = useRef(false), pointer = useRef(""), [show, setShow] = useState(false);
  const [position, setPosition] = useState({ left: 8, top: 8 });
  const info = BEHAVIORS.find(item => item.key === behavior) || BEHAVIORS[0];
  function openTip() {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const width = Math.min(220, window.innerWidth - 16);
    setPosition({ left: Math.max(8, Math.min(box.right + 8, window.innerWidth - width - 8)),
      top: Math.max(8, Math.min(box.top - 10, window.innerHeight - 100)) });
    setShow(true);
  }
  useEffect(() => () => { window.clearTimeout(hold.current); window.clearTimeout(hide.current); }, []);
  useEffect(() => {
    if (!show || pointer.current !== "touch") return;
    // Do not swallow the tap: close immediately in the capture phase, then
    // let the same gesture operate whichever control the player tapped.
    const dismiss = (event: PointerEvent) => {
      if (ref.current?.contains(event.target as Node)) return;
      window.clearTimeout(hide.current);
      window.clearTimeout(hold.current);
      setShow(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [show]);
  return <>
    <button ref={ref} type="button" className="behaviorButton" data-fallback={info.label.slice(0, 1)} aria-label={`Поведение ${character}: ${info.label}. Изменить`}
      aria-describedby={show ? id : undefined}
      onPointerEnter={e => { if (e.pointerType !== "touch") { pointer.current = e.pointerType; openTip(); } }}
      onPointerLeave={e => { if (e.pointerType !== "touch") setShow(false); }}
      onPointerDown={e => {
        pointer.current = e.pointerType; longPress.current = false; window.clearTimeout(hide.current);
        if (e.pointerType === "touch") hold.current = window.setTimeout(() => { longPress.current = true; openTip(); }, 450);
      }}
      onPointerUp={() => { window.clearTimeout(hold.current); if (longPress.current) hide.current = window.setTimeout(() => setShow(false), 3200); }}
      onPointerCancel={() => { window.clearTimeout(hold.current); setShow(false); }}
      onFocus={() => { if (pointer.current !== "touch") openTip(); }}
      onBlur={() => { if (pointer.current !== "touch") setShow(false); }}
      onClick={e => {
        if (longPress.current) { e.preventDefault(); longPress.current = false; return; }
        const index = BEHAVIORS.findIndex(item => item.key === behavior);
        onChange(BEHAVIORS[(index + 1) % BEHAVIORS.length].key);
      }}>
      <img src={info.icon} alt="" onError={iconFailed} onLoad={iconLoaded} />
    </button>
    {show && typeof document !== "undefined" && createPortal(
      <div id={id} role="tooltip" className="behaviorTooltip" style={{ left: position.left, top: position.top }}>
        <strong>{info.label}</strong>{info.description.map(line => <span key={line}>{line}</span>)}
      </div>, document.body)}
  </>;
}

type Selection = { kind: "character"; key: SkinKey } | { kind: "prop"; key: PropKind } | null;
export default function SpawnMenu({ onPick, onPickProp, onOpenChange, onAction, renderBust }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Selection>(null);
  const [tab, setTab] = useState<TabKey>("characters");
  const [behaviors, setBehaviors] = useState<Partial<Record<SkinKey, Behavior>>>({});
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
      <button ref={openButton} className="pickerToggle pickerOpen" type="button" aria-label="Открыть меню" data-fallback="☰"
        aria-expanded={open} aria-hidden={open} aria-controls="characterMenu" tabIndex={open ? -1 : 0}
        onClick={() => changeOpen(true)}>
        <img src="/icons/menu.png" alt="" onError={iconFailed} onLoad={iconLoaded} />
      </button>
      <div className="menuDrawer" aria-hidden={!open} inert={!open}>
        <button ref={closeButton} className="pickerToggle pickerClose" type="button" aria-label="Закрыть меню" data-fallback="×"
          aria-expanded={open} aria-controls="characterMenu" onClick={() => changeOpen(false)}>
          <img src="/icons/close.png" alt="" onError={iconFailed} onLoad={iconLoaded} />
        </button>
        <section id="characterMenu" className="characterMenu" aria-label="Меню песочницы">
          <div className="menuTabs" role="tablist" aria-label="Разделы меню">
            {TABS.map((item, index) => (
              <button key={item.key} id={`tab-${item.key}`} className="menuTab" type="button" role="tab"
                aria-label={item.label} data-fallback={item.label.slice(0, 1)} aria-selected={tab === item.key} aria-controls={`panel-${item.key}`}
                tabIndex={tab === item.key ? 0 : -1} onClick={() => setTab(item.key)}
                onKeyDown={(event) => navigateTabs(event, index)}>
                <img src={item.icon} alt="" onError={iconFailed} onLoad={iconLoaded} />
              </button>
            ))}
          </div>
          <div className="menuBody">
            {TABS.map((item) => (
              <div key={item.key} id={`panel-${item.key}`} role="tabpanel" aria-labelledby={`tab-${item.key}`} hidden={tab !== item.key}>
                {item.key === "characters" && SECTIONS.map((section) => {
                  const characters = section.key === "all" ? CHARACTER_LIST : CHARACTER_LIST.filter((c) => c.season === section.key);
                  return (
                    <CollapsibleSection key={section.key} id={`characters-${section.key}`} label={section.label}>
                      <div className="characterGrid">
                        {characters.map((character) => (
                          <div key={character.key} className="characterCardWrap" style={{ "--accent": character.color } as CSSProperties}>
                            <button type="button" className="characterCard"
                              aria-pressed={selected?.kind === "character" && selected.key === character.key}
                              onClick={() => { setSelected({ kind: "character", key: character.key }); onPick(character.key, behaviors[character.key] || "passive"); changeOpen(false); }}>
                              <span className="characterPortrait"><CharacterBust skin={character.key} renderBust={renderBust} /></span>
                              <span className="characterName"><span className="characterNameText">{character.label}</span>
                                <img className="seasonChevron" src={`/icons/${character.season}.png`} alt="" />
                              </span>
                            </button>
                            <BehaviorButton character={character.label} behavior={behaviors[character.key] || "passive"} onChange={behavior => {
                              setBehaviors(old => ({ ...old, [character.key]: behavior }));
                              if (selected?.kind === "character" && selected.key === character.key) onPick(character.key, behavior);
                            }} />
                          </div>
                        ))}
                      </div>
                    </CollapsibleSection>
                  );
                })}
                {item.key === "entities" && <p className="menuHint">ПКМ по предмету или персонажу открывает меню; на телефоне удерживай предмет. Придержи персонажа и веди линию к цели</p>}
                {item.key === "entities" && ENTITY_SECTIONS.map(section => (
                  <CollapsibleSection key={section.key} id={`entities-${section.key}`} label={section.label}>
                    <div className="characterGrid">
                      {ENTITY_LIST.filter(entity => section.key === "all" || entity.category === section.key).map((entity) => (
                        <button key={entity.key} type="button" className="characterCard entityCard" title={entity.label}
                          style={{ "--accent": entity.color } as CSSProperties}
                          aria-pressed={selected?.kind === "prop" && selected.key === entity.key}
                          onClick={() => { setSelected({ kind: "prop", key: entity.key }); onPickProp(entity.key); changeOpen(false); }}>
                          <span className="characterPortrait"><EntityBust kind={entity.key} /></span>
                          <span className="characterName"><span className="characterNameText">{entity.label}</span></span>
                        </button>
                      ))}
                    </div>
                  </CollapsibleSection>
                ))}
              </div>
            ))}
          </div>
          <div className="menuActions" role="group" aria-label="Очистка и восстановление">
            <div className="socialIcons" aria-label="Полезные ссылки">
              <a className="socialIcon" href="http://t.me/pibs/" target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                <img src="/icons/chanel.png" alt="" />
              </a>
              <button className="socialIcon" type="button" aria-label="Сообщить об ошибке" aria-disabled="true">
                <img src="/icons/bug.png" alt="" />
              </button>
              <button className="socialIcon" type="button" aria-label="Поддержать проект" aria-disabled="true">
                <img src="/icons/coffee.png" alt="" />
              </button>
            </div>
            {ACTIONS.map((action) => (
              <button key={action.key} className="menuAction" type="button" onClick={() => onAction(action.key)}>{action.label}</button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
