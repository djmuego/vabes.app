import { useViewport } from '@xyflow/react';
import { useEffect, useId, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { cityHero, pickCityLine } from '../live/cityDialogue';
import { getCityPreferences } from '../live/cityPerformance';
import { CITY_PLAY_ACTIONS, isCityPlayToolActive, randomCityPlayTarget, startCityPlayTool, stopCityPlayTool, type CityPlayToolMode, type CrewPrompt, type CrewTarget } from '../live/cityPlayTool';
import './city-play-tools.css';

export type { CrewPrompt, CrewTarget } from '../live/cityPlayTool';

export function CrewPopover({ heroId, heroName, targets, animated, onScene, onClose }: {
  heroId: string;
  heroName: string;
  targets: CrewTarget[];
  animated: boolean;
  onScene: (action: CrewPrompt, target: CrewTarget) => string;
  onClose: () => void;
}) {
  const {zoom} = useViewport();
  const title = useId();
  const menu = useRef<HTMLElement>(null);
  const [position, setPosition] = useState({x:0, below:false});
  const [action, setAction] = useState<CrewPrompt>('shareGingerbread');
  const [tool, setTool] = useState<CityPlayToolMode | null>(null);
  const [feedback, setFeedback] = useState('');
  const [chat, setChat] = useState(false);
  const [draft, setDraft] = useState('');
  const [conversation, setConversation] = useState<{ user: string; reply: string }[]>([]);
  const current = useRef({ targets, onScene });
  current.current = { targets, onScene };
  const style = getCityPreferences().style;
  const voice = cityHero(heroId);

  useEffect(() => {
    menu.current?.querySelector('button')?.focus({preventScroll:true});
    function outside(event: PointerEvent) {
      if (!isCityPlayToolActive() && event.target instanceof Element && !event.target.closest('.gx-crew-popover,.gx-ground-actor__hit')) onClose();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose();
    }
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return () => {
      document.removeEventListener('pointerdown',outside);
      document.removeEventListener('keydown',escape);
    };
  }, [onClose]);

  useEffect(() => () => stopCityPlayTool(), [heroId]);
  useEffect(() => { if (!animated) stopCityPlayTool(); }, [animated]);

  useEffect(() => {
    const anchor = menu.current?.parentElement;
    if (!anchor) return;
    let id = 0;
    const update = () => {
      const {left, top} = anchor.getBoundingClientRect();
      const half = (menu.current?.offsetWidth ?? 238) / 2 + 12;
      const center = Math.max(half, Math.min(window.innerWidth-half, left));
      const below = top < (menu.current?.offsetHeight ?? 160) + 75;
      setPosition(previous => previous.x === center-left && previous.below === below ? previous : {x:center-left, below});
      id = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(id);
  }, [chat, zoom]);

  const aim = (mode: CityPlayToolMode) => {
    if (!animated || !menu.current) return;
    const armed = startCityPlayTool({
      source: menu.current, heroName, mode,
      getTargets: () => current.current.targets,
      onScene: (chosenAction, target) => current.current.onScene(chosenAction, target),
      onFeedback: setFeedback,
      onStopped: () => setTool(null),
    });
    setTool(armed ? mode : null);
    setFeedback(armed ? mode === 'cursorWhip' ? 'Нажмите в любом свободном месте карты. Esc — убрать кнут.' : 'Теперь нажмите на героя или на объект проекта. Esc — отмена.' : 'Карта пока недоступна.');
  };
  const randomPrompt = () => {
    stopCityPlayTool();
    const target = randomCityPlayTarget(current.current.targets);
    if (target && animated) setFeedback(current.current.onScene(action, target));
  };
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const user = draft.trim();
    if (!user) return;
    const kind = /работ|проект|стро|стату|дела/i.test(user) ? 'work' : /шут|смеш|привет|ку-ку/i.test(user) ? 'peer' : 'idle';
    const reply = /совет|помо|ошиб|как/i.test(user) ? voice?.tip
      : pickCityLine({heroId,kind},style,conversation.length)?.text ?? voice?.[style];
    setConversation(previous => [...previous.slice(-3),{user,reply:reply ?? 'Давай сверим следующий шаг.'}]);
    setDraft('');
  };
  const vars = {
    '--gx-crew-ui-scale': 1/zoom,
    '--gx-crew-popover-x': (position.x/zoom) + 'px',
    '--gx-crew-popover-tail': 'calc(50% - ' + position.x + 'px)',
  } as CSSProperties;
  return (
    <section className="gx-crew-popover nodrag nopan nowheel" ref={menu} role="dialog" aria-labelledby={title}
      style={vars} data-below={position.below} onClick={event => event.stopPropagation()}>
      <header><strong id={title}>{heroName}</strong><button type="button" aria-label="Закрыть облачко" onClick={onClose}>×</button></header>
      <p>{voice?.[style]}</p>
      <div className="gx-crew-play-tools">
        <div className="gx-crew-play-tools__icons" aria-label="Игровые инструменты">
          <button type="button" disabled={!animated} aria-pressed={tool === 'cursorWhip'} onClick={() => tool === 'cursorWhip' ? stopCityPlayTool() : aim('cursorWhip')}>
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="m4 28 8-10" stroke="#987348" strokeWidth="5" strokeLinecap="round"/><path d="M12 18C18 13 13 4 23 3s7 17 3 14" stroke="#dfbc77" strokeWidth="2.5" strokeLinecap="round"/></svg>
            Кнут в курсор
          </button>
          <button type="button" disabled={!animated || !targets.length} aria-pressed={tool === 'shareGingerbread'} onClick={() => { setAction('shareGingerbread'); aim('shareGingerbread'); }}>
            <svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="5" y="5" width="22" height="22" rx="7" fill="#b57d43" stroke="#f4d4a1" strokeWidth="2"/><path d="m11 16 4 4 7-8" stroke="#fff2d2" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            Пряник
          </button>
        </div>
        <label>Поручить герою
          <select aria-label="Шалость или доброе действие" value={action} onChange={event => { stopCityPlayTool(); setAction(event.target.value as CrewPrompt); setFeedback(''); }}>
            <optgroup label="Шалости"><option value="whipCrack">{CITY_PLAY_ACTIONS.whipCrack}</option><option value="snowball">{CITY_PLAY_ACTIONS.snowball}</option></optgroup>
            <optgroup label="Добрые действия"><option value="shareGingerbread">{CITY_PLAY_ACTIONS.shareGingerbread}</option><option value="highfive">{CITY_PLAY_ACTIONS.highfive}</option><option value="dance">{CITY_PLAY_ACTIONS.dance}</option></optgroup>
          </select>
        </label>
        <div className="gx-crew-popover__actions">
          <button type="button" disabled={!animated || !targets.length} aria-pressed={tool === action} onClick={() => aim(action)}>Выбрать на карте</button>
          <button type="button" disabled={!animated || !targets.length} onClick={randomPrompt}>Случайная цель</button>
          {tool && <button type="button" onClick={stopCityPlayTool}>Отмена</button>}
        </div>
        <p className="gx-crew-play-tools__hint">Сначала действие, затем цель на карте. Это игра: рабочие процессы продолжаются как обычно.</p>
      </div>
      <div className="gx-crew-popover__actions">
        <button type="button" aria-expanded={chat} onClick={() => setChat(!chat)}>Чат</button>
      </div>
      {feedback && <p className="gx-crew-popover__feedback" role="status">{feedback}</p>}
      {chat && <div className="gx-crew-popover__chat">
        <p>Реплики персонажа</p>
        <div className="gx-crew-popover__history" aria-live="polite">
          {conversation.map(({user,reply},index) => <div key={index}><p><b>Вы</b> {user}</p><p><b>{heroName}</b> {reply}</p></div>)}
        </div>
        <form onSubmit={send}>
          <input aria-label="Реплика герою" value={draft} maxLength={160} placeholder="Привет!" onChange={event => setDraft(event.target.value)} />
          <button type="submit" disabled={!draft.trim()}>Сказать</button>
        </form>
      </div>}
    </section>
  );
}
