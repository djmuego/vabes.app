import { useEffect, useMemo, useRef, useState } from 'react';
import { SceneStage } from './SceneStage';
import { edgeFadeMask, layoutWidget } from '../widget/widget-geometry';
import { deriveScene, observeTasks, updateVoiceLevels, type SceneInput, type SceneTask, type SceneEffect } from './scene-state';
import './scene-lab.css';

/**
 * The looks of the sphere (map §21–22, ЧАТ 4; owner rules 21.10), each from the same SceneInput the live screen derives.
 * «Слушаю позывной» is the SAME input as «Покой» on purpose: wake standby is the full, breathing rest look. Privacy and
 * mic off are two looks now: privacy mutes (never below half), mic off only sleeps (slow rotation, full brightness).
 */
const STATES: { label: string; patch: Partial<SceneInput>; task?: SceneTask['status'] }[] = [
  { label: 'Покой', patch: {} },
  { label: 'Слушаю позывной', patch: {} },
  { label: 'Слушаю', patch: { capturing: true } },
  { label: 'Думаю', patch: { capturing: true, processing: true } },
  { label: 'Говорю', patch: { capturing: true, speaking: true } },
  { label: 'Работает исполнитель', patch: {}, task: 'running' },
  { label: 'Ждёт «да»', patch: { permission: true }, task: 'awaiting_confirmation' },
  { label: 'Ошибка / недоступно', patch: { online: false } },
  { label: 'Приват', patch: { privacy: true } },
  { label: 'Микрофон выключен', patch: { micOn: false } },
];
const WIDGET_SIZE = 80;
const WIDGET_BOX = layoutWidget(WIDGET_SIZE, { x: 0, y: 0 }, null, { x: 0, y: 0, width: 1000, height: 800 }).view.sphere;
const TASK: SceneTask = { id: 'fixture-task', executor: 'codex', status: 'running', updatedAt: '2026-10-15T10:00:00Z' };
const at = (second: number) => new Date(Date.UTC(2026, 9, 15, 10, 0, second)).toISOString();
/** A syllable-like envelope (~4.5 per second), so «Говорю» can be watched pulsing with a voice. */
const syllables = (t: number) => Math.max(0, Math.sin(t * Math.PI * 9)) ** .6 * (.7 + .3 * Math.sin(t * 4.4));

export function SceneLab() {
  const [index, setIndex] = useState(0), [low, setLow] = useState(false), [widget, setWidget] = useState(false);
  const [nodes, setNodes] = useState(true), [voiced, setVoiced] = useState(true);
  const [mic, setMic] = useState(.55), [voice, setVoice] = useState(.65), [fps, setFps] = useState('—');
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [event, setEvent] = useState<{ task: SceneTask; effects: SceneEffect[] } | null>(null);
  useEffect(() => { const media = matchMedia('(prefers-reduced-motion: reduce)'); const changed = () => setReduced(media.matches); media.addEventListener('change', changed); return () => media.removeEventListener('change', changed); }, []);
  useEffect(() => { if (!event) return; const timer = setTimeout(() => setEvent(null), 1600); return () => clearTimeout(timer); }, [event]);
  const state = STATES[index]!, revision = useRef(0);
  const input = useMemo<SceneInput>(() => ({
    online: true, micOn: true, privacy: false, capturing: false, processing: false, ...state.patch,
    inputLevel: mic, outputLevel: state.patch.speaking ? voice : 0,
    tasks: event ? [event.task] : state.task ? [{ ...TASK, status: state.task }] : [],
    visibleTaskIds: event ? [event.task.id] : [], errorKey: event?.effects.find(effect => effect.kind === 'error')?.key,
  }), [state, mic, voice, event]);
  const view = useMemo(() => deriveScene(input), [input]);
  const latest = useRef(view); latest.current = view;
  // Explicit event fixture only: evidence supplies the speech envelope, never a real microphone.
  useEffect(() => {
    const levels = (event: Event) => updateVoiceLevels(latest.current, (event as CustomEvent).detail, true);
    window.addEventListener('luna:fixture-levels', levels);
    return () => window.removeEventListener('luna:fixture-levels', levels);
  }, []);
  useEffect(() => {
    if (!voiced || reduced || !(state.patch.capturing || state.patch.speaking)) return;
    let frame = 0;
    const tick = (now: number) => {
      const envelope = .25 + .75 * syllables(now / 1000);
      updateVoiceLevels(latest.current, { inputLevel: state.patch.speaking ? 0 : mic * envelope, outputLevel: state.patch.speaking ? voice * envelope : 0 }, true);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [voiced, reduced, state, mic, voice]);
  // Rendered scene frames per second, from the counter RenderPolicy keeps on the canvas.
  useEffect(() => {
    let frames = 0, since = performance.now();
    const timer = setInterval(() => {
      const count = Number(document.querySelector<HTMLCanvasElement>('main.scene-lab canvas')?.dataset.frames ?? 0), now = performance.now();
      setFps(String(Math.round((count - frames) * 1000 / (now - since)))); frames = count; since = now;
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const fire = (status: 'done' | 'failed') => {
    const id = `fixture-task-${++revision.current}`, running = { ...TASK, id, updatedAt: at(revision.current * 2) };
    const observed = observeTasks(observeTasks(new Map(), [running], true).tasks, [{ ...running, status, updatedAt: at(revision.current * 2 + 1) }], false);
    setEvent({ task: { ...running, status }, effects: observed.effects });
  };
  const anchor = (id: string) => nodes ? id : undefined;
  return <main className="scene-lab" data-widget={widget || undefined}>
    <div className="scene-lab-grid" aria-hidden="true" />
    <header><span className="scene-wordmark">☾ <span>L U N A</span></span><span className="fixture-label">Лаборатория сцены · фикстуры · ядро не подключено · {fps} кадров/с</span></header>
    {widget
      ? <div className="scene-widget" aria-hidden="true" style={{ width: WIDGET_BOX.width, height: WIDGET_BOX.height, marginLeft: -WIDGET_BOX.width / 2, maskImage: edgeFadeMask(WIDGET_SIZE), WebkitMaskImage: edgeFadeMask(WIDGET_SIZE) }}><SceneStage fixture view={view} reduced={reduced} compact={{ sphere: WIDGET_SIZE }} /></div>
      : <div className="scene-canvas" aria-hidden="true"><SceneStage fixture view={view} effects={event?.effects ?? []} low={low} reduced={reduced} /></div>}
    <div data-scene-anchor={anchor('executor:codex')} className="scene-anchor anchor-executors"><span>Исполнители</span><small>Codex · Claude Code<br />Hermes — выключен</small></div>
    <div data-scene-anchor={anchor('knowledge')} className="scene-anchor anchor-knowledge"><span>Знания</span><small>Привязка модуля</small></div>
    <div data-scene-anchor={anchor('voice')} className="scene-anchor anchor-voice"><span>Голос</span><small>{view.micOn ? 'Пример включённого сеанса' : 'Микрофон выключен'}</small></div>
    <div className="scene-anchor anchor-actions"><span>Действия</span><small>Привязка модуля</small></div>
    <div data-scene-anchor={anchor('memory')} className="scene-anchor anchor-memory"><span>Память</span><small>Привязка модуля</small></div>
    <div data-scene-anchor={anchor('projects')} className="scene-anchor anchor-projects"><span>Проекты и поручения</span><small>Изолированный пример</small></div>
    <div className="scene-caption" role="status"><h1>Луна</h1><p>{event ? event.task.status === 'done' ? 'Результат вернулся' : 'Сбой поручения' : state.label}</p></div>
    <section className="scene-controls" aria-label="Состояния сцены">
      <div className="scene-modes">{STATES.map((item, i) => <button key={item.label} aria-pressed={index === i && !event} onClick={() => { setEvent(null); setIndex(i); }}><small>{i + 1}</small>{item.label}</button>)}
        <button onClick={() => fire('done')}><small>↺</small>Результат вернулся</button><button onClick={() => fire('failed')}><small>!</small>Сбой поручения</button></div>
      <div className="scene-options">
        <label>Микрофон <input type="range" min={0} max={1} step={.01} value={mic} onChange={event => setMic(+event.target.value)} /> {mic.toFixed(2)}</label>
        <label>Голос Луны <input type="range" min={0} max={1} step={.01} value={voice} onChange={event => setVoice(+event.target.value)} /> {voice.toFixed(2)}</label>
        <label><input type="checkbox" checked={voiced} onChange={event => setVoiced(event.target.checked)} /> Слоги</label>
        <label><input type="checkbox" checked={widget} onChange={event => setWidget(event.target.checked)} /> Виджет 80 px (compact, как в окне виджета)</label>
        <label><input type="checkbox" checked={nodes} onChange={event => setNodes(event.target.checked)} /> Узлы подключены</label>
        <label><input type="checkbox" checked={low} onChange={event => setLow(event.target.checked)} /> Низкий режим · до 30 кадров/с</label>
        <label><input type="checkbox" checked={reduced} onChange={event => setReduced(event.target.checked)} /> Уменьшить движение</label>
      </div>
    </section>
  </main>;
}
