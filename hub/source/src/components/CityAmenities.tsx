import { useReactFlow } from '@xyflow/react';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from 'react';
import { CITY_AMENITY_IDS, CITY_AMENITY_LABELS as LABELS, type CityAmenity, type CityAmenityId } from '../layout/cityAmenities';
import { getCityAmenityPreferences, resetCityAmenityPreference, setCityAmenityPreference, subscribeCityAmenities } from '../persistence/cityAmenityStore';
import type { XY } from '../layout/galaxyLayout';
import './city-amenities.css';

function Toilet() {
  return <>
    <path d="M28 62 51 52 92 58 70 72Z" className="gx-amenity__paving" />
    <path d="M38 22 54 13 79 16 87 22 87 61 73 68 38 63Z" fill="var(--gx-amenity-teal-dark)" />
    <path d="m73 27 14-5v39l-14 7Z" fill="var(--gx-amenity-teal-dark)" />
    <path d="M38 22 73 27V68l-35-5Z" fill="var(--gx-amenity-teal)" />
    <path d="M36 23v-5l17-9 28 3 7 8-15 9Z" fill="var(--gx-amenity-roof)" />
    <path d="m38 20 34 5 13-6m-43 1 11-6 24 2" fill="none" stroke="var(--gx-amenity-white)" opacity=".45" />
    <path d="m47 27 20 3v34l-20-3Z" fill="var(--gx-amenity-ink)" opacity=".6" />
    <g className="gx-amenity__door">
      <path d="m48 28 18 3v32l-18-3Z" fill="var(--gx-amenity-teal-light)" />
      <path d="m52 45 10 1m-10 4 10 1m-10 4 10 1" fill="none" stroke="var(--gx-amenity-teal)" />
      <path d="m53 35 8 1v7l-8-1Z" fill="var(--gx-amenity-white)" />
      <path d="m55 38 1.8 2 2.5-2.6" fill="none" stroke="var(--gx-amenity-teal-dark)" strokeWidth="1.2" />
      <circle cx="63" cy="49" r="1.15" fill="var(--gx-amenity-white)" />
    </g>
    <path d="m77 36 6-2m-6 6 6-2m-6 6 6-2m-6 6 6-2" fill="none" stroke="var(--gx-amenity-teal)" opacity=".68" />
  </>;
}

function Table() {
  return <>
    <path d="m12 61 30-16 70 9-27 19Z" className="gx-amenity__paving" />
    <path d="M30 48v14m22-7v13m17-23v16m23-12v12" fill="none" stroke="var(--gx-amenity-ink)" strokeWidth="2.5" />
    <path d="m17 54 53 7 10-6-53-7Zm49-9 36 5 10-6-36-5Z" fill="var(--gx-amenity-wood)" />
    <path d="M31 44v19m47-15v16m13-25v18" fill="none" stroke="var(--gx-amenity-ink)" strokeWidth="2.5" />
    <path d="m25 40 54 8 17-10-54-8Z" fill="var(--gx-amenity-wood-light)" />
    <path d="m25 40 54 8 17-10v5L79 53l-54-8Z" fill="var(--gx-amenity-wood)" />
    <path d="m33 41 11-7m4 9 12-7m3 9 13-8" fill="none" stroke="var(--gx-amenity-ink)" opacity=".34" />
    <path d="M52 35v-6l4-3 6 1v6l-4 4Z" fill="var(--gx-amenity-cream)" stroke="var(--gx-amenity-ink)" strokeWidth=".9" />
    <path d="m65 38 8-5 7 1 1 3-8 4Z" fill="var(--gx-amenity-white)" />
    <g className="gx-amenity__steam" fill="none" stroke="var(--gx-amenity-white)" strokeLinecap="round">
      <path d="M54 24c-3-2 3-3 0-6m4 6c-3-2 3-3 0-6" />
    </g>
  </>;
}

function Water() {
  return <>
    <path d="m29 62 26-11 38 6-24 15Z" className="gx-amenity__paving" />
    <path d="m41 35 13-8 26 3 4 32-16 8-28-4Z" fill="var(--gx-amenity-teal-dark)" />
    <path d="m40 35 28 4v31l-28-4Z" fill="var(--gx-amenity-teal)" />
    <path d="m41 35 13-8 26 3-12 9Z" fill="var(--gx-amenity-white)" />
    <path d="m49 45 13 2v14l-13-2Z" fill="var(--gx-amenity-ink)" />
    <path d="m56 48 5 .6v2h-2v2h-3Z" fill="var(--gx-amenity-white)" />
    <path d="m49 57 13 2-3 3-12-2Z" fill="var(--gx-amenity-teal-light)" />
    <path d="M53 25v-7c0-3 3-5 8-6 6-.7 10 1 11 4l-1 10-5 4-11-1Z" fill="var(--gx-amenity-water)" stroke="var(--gx-amenity-teal-dark)" strokeWidth="1.4" />
    <path d="M56 19q5 2 13-1m-13 5q5 2 12-1m-9-10v-3l8-1v4" fill="none" stroke="var(--gx-amenity-white)" opacity=".65" />
    <circle cx="75" cy="45" r="1.8" fill="var(--gx-amenity-cream)" />
    <path className="gx-amenity__drop" d="M57 53q-3 4 0 4 3 0 0-4Z" fill="var(--gx-amenity-water)" />
  </>;
}

function Kiosk() {
  return <>
    <path d="M22 61 45 50l55 8-22 14Z" className="gx-amenity__paving" />
    <path d="M37 22 56 12 86 16 87 61l-18 9-32-5Z" fill="var(--gx-amenity-ochre-dark)" />
    <path d="m36 22 34 5v43l-34-5Z" fill="var(--gx-amenity-ochre)" />
    <path d="m33 22 18-11 35 5v6l-17 9-36-6Z" fill="var(--gx-amenity-roof)" />
    <path d="m42 32 17 3v16l-17-3Z" fill="var(--gx-amenity-ink)" />
    <path d="m44 34 13 2v9l-13-2Z" fill="var(--gx-amenity-glass)" />
    <path d="m45 36 3 .4v6l-3-.4Zm4 .6 3 .5v6l-3-.5Zm4 .7 3 .5v6l-3-.5Z" fill="var(--gx-amenity-cream)" />
    <path d="m43 56 16 2v4l-16-2Z" fill="var(--gx-amenity-ink)" />
    <path d="m62 42 5 .7v7l-5-.7Z" fill="var(--gx-amenity-white)" />
    <circle className="gx-amenity__reader" cx="64.5" cy="46" r="1.65" fill="var(--gx-amenity-teal)" />
    <path d="m75 37 7-3m-7 7 7-3m-7 7 7-3" fill="none" stroke="var(--gx-amenity-ochre)" opacity=".8" />
  </>;
}

function Knowledge() {
  return <>
    <path d="M17 65 52 48l53 12-32 14Z" className="gx-amenity__paving"/>
    <path d="M23 36 57 16l40 10-2 34-30 10-42-7Z" fill="var(--gx-amenity-teal-dark)"/>
    <path d="m23 36 42 10v24l-42-7Z" fill="var(--gx-amenity-teal)"/>
    <path d="m21 36 36-25 42 13-32 23Z" fill="var(--gx-amenity-roof)" stroke="var(--gx-amenity-ink)"/>
    <path d="m30 30 27-16 30 10-23 14Z" fill="var(--gx-amenity-cream)"/>
    <path d="M43 43v20l15 3V46Z" fill="var(--gx-amenity-ink)"/>
    <path d="m70 48 18-6v10l-18 7Z" fill="var(--gx-amenity-glass)"/>
    <path d="M31 46c3-2 6-1 9 2v8c-3-2-6-3-9-2-2-2-4-3-7-3v-8c3 0 5 1 7 3Z" fill="var(--gx-amenity-white)"/>
  </>;
}

function Club() {
  return <>
    <path d="M12 64 53 44l54 14-35 18Z" className="gx-amenity__paving"/>
    <path d="M27 31 55 17l42 9v35L69 73 27 62Z" fill="var(--gx-amenity-teal-dark)"/>
    <path d="M27 31 69 41v32L27 62Z" fill="var(--gx-amenity-teal)"/>
    <path d="m23 30 30-18 47 11-29 20Z" fill="var(--gx-amenity-roof)" stroke="var(--gx-amenity-ink)"/>
    <path d="M39 47 57 51v19L39 65Z" fill="var(--gx-amenity-ink)"/>
    <path className="gx-amenity__club-door" d="M40 49 48 51v16l-8-2m9-14 7 2v16l-7-2Z" fill="var(--gx-amenity-teal-light)"/>
    <path d="m73 45 17-7v13l-17 7Z" fill="var(--gx-amenity-ink)"/>
    <circle cx="80" cy="47" r="3.2" fill="var(--gx-amenity-cream)"/>
    <path d="m31 33 33 8v7l-33-8Z" fill="var(--gx-amenity-ink)"/>
    <text x="34" y="39" transform="skewY(13) translate(0 -8)" fill="var(--gx-amenity-white)" fontSize="5.6" fontFamily="sans-serif" letterSpacing=".8">CLUB</text>
    <g className="gx-amenity__club-notes" fill="var(--gx-amenity-cream)" stroke="var(--gx-amenity-ochre-dark)" strokeWidth=".65">
      <path d="M78 18v-8l7-2v8m-7-5 7-2" fill="none" stroke="var(--gx-amenity-cream)" strokeWidth="1.5"/>
      <ellipse cx="76.4" cy="18" rx="2.3" ry="1.8"/><ellipse cx="83.4" cy="16" rx="2.3" ry="1.8"/>
    </g>
  </>;
}

const KNOWLEDGE_SHELVES = [
  ['Слайды','Шаблон короткой презентации: цель, рабочий сценарий, подтверждённый результат, открытые вопросы.'],
  ['Репозитории','Где искать код карты: hub/source. Начинайте с README, затем откройте src и ближайшие проверки.'],
  ['Скиллы','Перед изменением найдите точки входа, проверьте реальные данные и пройдите главный пользовательский сценарий.'],
  ['Промпты','Сформулируй цель проекта, перечисли ограничения, предложи один проверяемый следующий шаг и укажи, что требует решения владельца.'],
] as const;

const PROPS = { toilet: Toilet, table: Table, water: Water, kiosk: Kiosk, knowledge: Knowledge, club: Club };

export function CityAmenities({ amenities, activeAmenity, canPlace, onPerformance }: {
  amenities: readonly CityAmenity[];
  activeAmenity?: CityAmenityId | null;
  canPlace: (id: CityAmenityId, at: XY) => boolean;
  onPerformance?: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();
  const preferences = useSyncExternalStore(subscribeCityAmenities, getCityAmenityPreferences, getCityAmenityPreferences);
  const [map, setMap] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [performanceScene, setPerformanceScene] = useState<'idle' | 'performing' | 'afterglow'>('idle');
  const [performanceCooldown, setPerformanceCooldown] = useState(0);
  const [ghost, setGhost] = useState<{ id: CityAmenityId; at: XY; valid: boolean } | null>(null);
  const drag = useRef<{ id: CityAmenityId; pointer: number; offset: XY; at: XY; target: HTMLButtonElement } | null>(null);
  const current = useRef({ canPlace });
  current.current = { canPlace };

  const cancelDrag = () => {
    const active = drag.current;
    drag.current = null;
    if (active?.target.hasPointerCapture(active.pointer)) active.target.releasePointerCapture(active.pointer);
    setGhost(null);
  };
  useEffect(() => { setMap(host.current?.closest<HTMLElement>('.react-flow') ?? null); }, []);
  useEffect(() => {
    if (performanceScene === 'idle') return;
    const timer = window.setTimeout(() => setPerformanceScene(performanceScene === 'performing' ? 'afterglow' : 'idle'), performanceScene === 'performing' ? 7_000 : 30_000);
    return () => window.clearTimeout(timer);
  }, [performanceScene]);
  useEffect(() => {
    if (!performanceCooldown) return;
    const timer = window.setTimeout(() => setPerformanceCooldown(0), Math.max(0, performanceCooldown - Date.now()));
    return () => window.clearTimeout(timer);
  }, [performanceCooldown]);
  useEffect(() => {
    const hide = () => { if (document.hidden) setPerformanceScene('idle'); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  const invitePerformance = () => {
    if (document.hidden || performanceScene === 'performing' || Date.now() < performanceCooldown) return;
    setPerformanceScene('performing');
    setPerformanceCooldown(Date.now() + 90_000);
    onPerformance?.();
  };
  useEffect(() => {
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (drag.current || editing || open) { event.stopPropagation(); cancelDrag(); setEditing(false); setOpen(false); trigger.current?.focus(); }
    };
    const hide = () => { if (document.hidden) { cancelDrag(); setEditing(false); } };
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('keydown', escape, true);
    document.addEventListener('visibilitychange', hide);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('pointerdown', outside);
    };
  }, [editing, open]);
  useEffect(() => () => { const active = drag.current; if (active?.target.hasPointerCapture(active.pointer)) active.target.releasePointerCapture(active.pointer); }, []);

  const move = (id: CityAmenityId, at: XY) => {
    if (!current.current.canPlace(id, at)) { setFeedback('Здесь проход или объект. Выберите свободное место чуть дальше.'); return false; }
    setCityAmenityPreference(id, { at });
    setFeedback(`${LABELS[id]} перемещён. Свободные герои придут к новому месту.`);
    return true;
  };
  const startDrag = (event: PointerEvent<HTMLButtonElement>, amenity: CityAmenity) => {
    if (!editing || event.button !== 0) return;
    event.preventDefault(); event.stopPropagation();
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    drag.current = { id: amenity.id, pointer: event.pointerId, offset: { x: point.x - amenity.at.x, y: point.y - amenity.at.y }, at: amenity.at, target: event.currentTarget };
    event.currentTarget.setPointerCapture(event.pointerId);
    setGhost({ id: amenity.id, at: amenity.at, valid: true });
  };
  const dragMove = (event: PointerEvent<HTMLButtonElement>) => {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    event.preventDefault(); event.stopPropagation();
    const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });
    active.at = { x: Math.round(point.x - active.offset.x), y: Math.round(point.y - active.offset.y) };
    setGhost({ id: active.id, at: active.at, valid: current.current.canPlace(active.id, active.at) });
  };
  const finishDrag = (event: PointerEvent<HTMLButtonElement>) => {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    event.preventDefault(); event.stopPropagation();
    move(active.id, active.at);
    cancelDrag();
  };
  const keyMove = (event: KeyboardEvent<HTMLButtonElement>, amenity: CityAmenity) => {
    const vectors: Record<string, XY> = { ArrowLeft: {x:-1,y:0}, ArrowRight:{x:1,y:0}, ArrowUp:{x:0,y:-1}, ArrowDown:{x:0,y:1} };
    const direction = vectors[event.key];
    if (!editing || !direction) return;
    event.preventDefault(); event.stopPropagation();
    const step = event.shiftKey ? 80 : 20;
    move(amenity.id, { x: amenity.at.x + direction.x * step, y: amenity.at.y + direction.y * step });
  };

  return (
    <div ref={host} className="gx-city-amenities" role="group" aria-label="Бытовая зона" data-amenities-editing={editing || undefined}>
      {map && createPortal(<div className="gx-amenity-catalog nodrag nopan nowheel" ref={panel} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}>
        <button className="gx-btn" type="button" ref={trigger} aria-expanded={open} onClick={() => setOpen(!open)}>Объекты карты <span aria-hidden="true">⌄</span></button>
        {open && <section className="gx-amenity-catalog__panel" aria-label="Каталог объектов отдыха">
          <h3>Места отдыха</h3>
          <p>Включайте нужные места. Свободные герои собираются возле них.</p>
          {CITY_AMENITY_IDS.map(id => <div className="gx-amenity-catalog__row" key={id}>
            <label><input type="checkbox" checked={!preferences[id]?.hidden} onChange={event => setCityAmenityPreference(id, { hidden: !event.target.checked })}/><span>{LABELS[id]}</span></label>
            <button type="button" className="gx-btn gx-btn--quiet" onClick={() => { resetCityAmenityPreference(id); setFeedback(`${LABELS[id]} возвращён к исходному месту.`); }} aria-label={`Сбросить положение: ${LABELS[id]}`}>↺</button>
          </div>)}
          <button className="gx-btn" type="button" aria-pressed={editing} onClick={() => { cancelDrag(); setEditing(!editing); setFeedback(''); }}>{editing ? 'Завершить расстановку' : 'Расставить объекты'}</button>
          <p>Перетаскивайте за рисунок. С клавиатуры: стрелки, Shift — крупный шаг. Esc завершает расстановку.</p>
          {feedback && <p role="status">{feedback}</p>}
        </section>}
        {editing && !open && <div className="gx-amenity-catalog__editing"><span>Расстановка объектов · перетащите рисунок</span><button className="gx-btn" type="button" onClick={() => { cancelDrag(); setEditing(false); }}>Готово</button>{feedback && <span role="status">{feedback}</span>}</div>}
      </div>, map)}
      {amenities.map(amenity => {
        const { id } = amenity;
        const at = ghost?.id === id ? ghost.at : amenity.at;
        const Prop = PROPS[id];
        return (
          <figure key={id} className="gx-amenity" data-city-amenity={id}
            data-placement-valid={ghost?.id === id ? ghost.valid : undefined}
            data-amenity-active={activeAmenity === id ? 'true' : undefined}
            style={{ transform: `translate(${at.x}px, ${at.y}px)` }}>
            <svg aria-hidden="true" viewBox="0 0 120 82" className="gx-amenity__art">
              <ellipse cx="60" cy="67" rx="53" ry="12" fill="var(--gx-amenity-shadow)" />
              <ellipse cx="60" cy="69" rx="51" ry="11" fill="none" stroke="var(--gx-amenity-ink)" strokeOpacity=".2" strokeDasharray="2 4" />
              <Prop />
            </svg>
            {editing && <>
              <button type="button" className="gx-amenity__drag nodrag nopan" aria-label={`Переместить: ${LABELS[id]}`}
                onPointerDown={event => startDrag(event, amenity)} onPointerMove={dragMove} onPointerUp={finishDrag}
                onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onKeyDown={event => keyMove(event, amenity)} />
              <button type="button" className="gx-amenity__remove nodrag nopan" aria-label={`Убрать с карты: ${LABELS[id]}`}
                onClick={event => { event.stopPropagation(); cancelDrag(); setCityAmenityPreference(id, { hidden: true }); setFeedback(`${LABELS[id]} убран. Его можно вернуть из каталога.`); }}>×</button>
            </>}
            {id === 'club' && performanceScene !== 'idle' && <div className="gx-club-performance" data-performance-scene={performanceScene} role="status" aria-label={performanceScene === 'performing' ? 'Выступление у клуба' : 'Игровое настроение команды поднялось'}>
              {performanceScene === 'performing' ? <>
                <svg viewBox="0 0 84 100" aria-hidden="true"><ellipse cx="42" cy="93" rx="37" ry="6" fill="#70506b"/><path d="M16 88h52l-8 8H23Z" fill="#9b7992"/><path d="M28 22q-2-17 14-18 16 1 14 19l-8-3H35Z" fill="#352838"/><circle cx="42" cy="22" r="11" fill="#dfac86"/><path d="M36 31h12l8 14-3 27H31l-3-27Z" fill="#c9354f"/><path d="M32 68h21l10 17H22Z" fill="#dd4b61"/><path d="m36 83-3 10m15-10 3 10" stroke="#dfac86" strokeWidth="5" strokeLinecap="round"/><path d="m31 37-13 18m35-18 13 17" stroke="#dfac86" strokeWidth="5" strokeLinecap="round"/><circle cx="16" cy="56" r="3" fill="#dfac86"/><circle cx="68" cy="55" r="3" fill="#dfac86"/></svg>
                <span>Выступление · команда отдыхает</span>
              </> : <span>✦ Настроение +1 · игровой эффект</span>}
            </div>}
            {id === 'club' && !editing && <button type="button" className="gx-club-invite nodrag nopan nowheel" onClick={event => { event.stopPropagation(); invitePerformance(); }} disabled={performanceScene === 'performing' || performanceCooldown > Date.now()} title="Игровая сцена: не влияет на модели и циклы">{performanceScene === 'performing' ? 'Выступление идёт' : performanceCooldown > Date.now() ? 'Перерыв клуба' : 'Пригласить танцовщицу'}</button>}
            {id === 'knowledge' ? <figcaption className="gx-amenity__label gx-amenity__knowledge nopan nodrag nowheel">
              <details>
                <summary>Энциклопедия</summary>
                <div className="gx-amenity__shelves">
                  {KNOWLEDGE_SHELVES.map(([title,text]) => <details key={title}>
                    <summary>{title}</summary>
                    <p>{text}</p>
                  </details>)}
                </div>
              </details>
            </figcaption> : <figcaption className="gx-amenity__label">{LABELS[id]}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}
