import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, SyntheticEvent } from "react";
import type { SkinKey } from "../Gameplay/HEROES/CHARACTERS/characters";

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

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: "all", label: "Все" },
  { key: "original", label: "Ориджиналс" },
  { key: "breaking-good", label: "Брекинг Гуд" },
];

type BustRenderer = (canvas: HTMLCanvasElement, skin: SkinKey) => (() => void) | void;
interface Props {
  onPick: (skin: SkinKey) => void;
  onOpenChange: (open: boolean) => void;
  renderBust: BustRenderer;
}

function CharacterBust({ skin, renderBust }: { skin: SkinKey; renderBust: BustRenderer }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) return renderBust(canvas.current, skin);
  }, [renderBust, skin]);
  return <canvas ref={canvas} className="characterBust" width="96" height="80" aria-hidden="true" />;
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

export default function SpawnMenu({ onPick, onOpenChange, renderBust }: Props) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<SkinKey | null>(null);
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

  return (
    <div className={"characterPicker" + (open ? " is-open" : "")}>
      <button ref={openButton} className="pickerToggle pickerOpen" type="button" aria-label="Открыть меню" data-fallback="☰"
        aria-expanded={open} aria-hidden={open} aria-controls="characterMenu" tabIndex={open ? -1 : 0}
        onClick={() => changeOpen(true)}>
        <img src="/icons/menu.svg" alt="" onError={iconFailed} onLoad={iconLoaded} />
      </button>
      <div className="menuDrawer" aria-hidden={!open} inert={!open}>
        <button ref={closeButton} className="pickerToggle pickerClose" type="button" aria-label="Закрыть меню" data-fallback="×"
          aria-expanded={open} aria-controls="characterMenu" onClick={() => changeOpen(false)}>
          <img src="/icons/close.svg" alt="" onError={iconFailed} onLoad={iconLoaded} />
        </button>
        <section id="characterMenu" className="characterMenu" aria-label="Персонажи">
          <div className="menuBody">
            {SECTIONS.map(section => {
              const characters = section.key === "all" ? CHARACTER_LIST : CHARACTER_LIST.filter(c => c.season === section.key);
              return (
                <CollapsibleSection key={section.key} id={`characters-${section.key}`} label={section.label}>
                  <div className="characterGrid">
                    {characters.map(character => (
                      <div key={character.key} className="characterCardWrap" style={{ "--accent": character.color } as CSSProperties}>
                        <button type="button" className="characterCard" aria-pressed={selected === character.key}
                          onClick={() => { setSelected(character.key); onPick(character.key); changeOpen(false); }}>
                          <span className="characterPortrait"><CharacterBust skin={character.key} renderBust={renderBust} /></span>
                          <span className="characterName"><span className="characterNameText">{character.label}</span>
                            <img className="seasonChevron" src={`/icons/${character.season}.png`} alt="" />
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </CollapsibleSection>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
