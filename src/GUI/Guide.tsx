type Props = { onClose: () => void };

export const GUIDE_INTRO = "PIBS S& это не очередной аналог People Playground, а самостоятельный проект, так что не надо тут ля-ля. Мы сделали упор на боевую систему, а также сделали игру бесплатной и доступной для всех, кому не лень. В общем, мы молодцы. Немного об управлении:";
export const GUIDE_MOBILE = "{текст для мобильных устройств} Чтобы передвигаться по карте, если она позволяет, води пальцем влево-вправо. С меню и настройками надеюсь ничего объяснять не надо. А, чуть не забыл, все нпс лежат в меню, если их мало - можешь докачать больше в мастерской";
export const GUIDE_DESKTOP = "{для пк} Чтобы передвигаться по карте, если она позволяет, зажми пкм и води. С меню и настройками надеюсь ничего объяснять не надо. А, чуть не забыл, все нпс лежат в меню, если их мало - можешь докачать больше в мастерской";
export const GUIDE_END = "Надеюсь, это руководство хоть кто-то читает. Веселой игры!";
export const GUIDE_TEXT = `Привет и добро пожаловать!\n\n${GUIDE_INTRO}\n\n\n${GUIDE_MOBILE}\n\n\n${GUIDE_DESKTOP}\n\n\n${GUIDE_END}`;

export default function Guide({ onClose }: Props) {
  return (
    <section className="gameGuide" aria-label="Руководство">
      <div className="guideText" tabIndex={0}>{GUIDE_TEXT}</div>
      <button className="guideClose" type="button" onClick={onClose}>Закрыть</button>
    </section>
  );
}
