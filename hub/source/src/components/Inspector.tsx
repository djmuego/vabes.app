import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { agoText, maskHashes, minutesText, resultLine } from '../adapter/statusAdapter';
import type { AlertView, GalaxyView, HubView, LaneView, ProjectView } from '../adapter/types';
import { fmtDateTime, fmtNumber, fmtTime } from '../format';
import { GARDEN_STYLES, gardenStage, gardenStageLabel, isGardenStyle, recommendedGardenStyle } from '../layout/garden';
import { getCitySkin, subscribeCitySkin } from '../live/citySkin';
import { readGardenStyle, subscribeGardenStyles, writeGardenStyle } from '../persistence/gardenStyleStore';
import { getFarmAudience, isGardenStyleVisible, resolveGardenStyle, subscribeFarmAudience } from '../persistence/farmAudience';
import { ProjectGarden } from './nodes/ProjectGarden';
import { BUILDING_STYLES, constructionStage, isBuildingStyle, readinessLabel, readinessPercent, recommendedBuildingStyle } from '../layout/construction';
import { readBuildingStyle, subscribeBuildingStyles, writeBuildingStyle } from '../persistence/buildingStyleStore';
import { buildingArt } from './buildingArt';
import { Avatar, HUB_HERO } from './Avatar';
import { IconClose, IconHelp, IconInfo, IconRelease, IconStar, IconTerminal, StatusIcon } from './icons';
import { DailyBar, StatusChip } from './StatusChip';
import { TerminalTab } from './TerminalTab';

export type InspectorTab = 'overview' | 'terminal';

interface InspectorProps {
  view: GalaxyView;
  targetId: string;
  tab: InspectorTab;
  sourceLabel: string;
  onTab: (tab: InspectorTab) => void;
  onClose: () => void;
  onOpen: (id: string) => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gx-section">
      <h3 className="gx-section__title">{title}</h3>
      {children}
    </section>
  );
}

function Details({ rows }: { rows: Array<[string, string]> }) {
  return (
    <details className="gx-more">
      <summary>Подробнее</summary>
      <dl className="gx-kv gx-kv--raw">
        {rows.map(([k, v]) => (
          <div key={k} className="gx-kv__row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Alerts({ alerts }: { alerts: AlertView[] }) {
  if (!alerts.length) return null;
  return (
    <ul className="gx-alerts">
      {alerts.map((a, i) => (
        <li key={i} className={`gx-alert gx-alert--${a.level}`}>
          {a.level === 'gray' || a.level === 'info' ? <IconInfo size={14} /> : <IconHelp size={14} />}
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}

function LaneOverview({ lane, now, onOpen }: { lane: LaneView; now: number; onOpen: (id: string) => void }) {
  const stale = lane.logAgeMin !== null && lane.logAgeMin > 60;
  return (
    <>
      <Section title="Сейчас">
        <div className="gx-now">
          <StatusChip status={lane.status} large />
          <span className="gx-now__reason">{lane.status.reason}</span>
        </div>
        {lane.note && lane.note !== lane.status.reason && !/^итерация\s+\d+\s*мин$/i.test(lane.note) ? <p className="gx-p">{lane.note}</p> : null}
        {lane.waiting ? (
          <p className="gx-p">
            <span className="gx-label">табло пишет:</span> {lane.waiting}
          </p>
        ) : null}
        <Alerts alerts={lane.alerts.filter((a) => a.text !== lane.status.reason)} />
      </Section>
      <Section title="Сегодня">
        <DailyBar used={lane.capUsed} cap={lane.cap} wide />
        <p className="gx-p gx-p--muted">
          результатов за сегодня: {lane.doneToday ?? '—'}
          {lane.byType.length ? ` — ${lane.byType.map((t) => `${t.label} ${t.count}`).join(', ')}` : ''}
        </p>
      </Section>
      <Section title="Модель и свежесть">
        <dl className="gx-kv">
          <div className="gx-kv__row">
            <dt>исполнитель</dt>
            <dd>
              {lane.vendorLabel}
              {lane.model ? ` · ${lane.model}` : ' · модель не указана'}
            </dd>
          </div>
          <div className="gx-kv__row">
            <dt>герой</dt>
            <dd>
              {lane.hero.name} <span className="gx-dim">(предварительно)</span>
            </dd>
          </div>
          <div className="gx-kv__row">
            <dt>журнал</dt>
            <dd className={stale ? 'gx-warn-text' : undefined}>
              {lane.logAgeMin === null ? 'нет данных' : `обновлялся ${minutesText(lane.logAgeMin)} назад`}
              {stale ? ' — давно' : ''}
            </dd>
          </div>
          <div className="gx-kv__row">
            <dt>итерация</dt>
            <dd>{lane.inIteration ? `идёт ${minutesText(lane.iterMin)}` : 'сейчас не идёт'}</dd>
          </div>
          <div className="gx-kv__row">
            <dt>процесс</dt>
            <dd>{lane.procAlive === null ? 'нет данных' : lane.procAlive ? 'запущен' : 'не запущен'}</dd>
          </div>
        </dl>
      </Section>
      <Section title={`Последние результаты · ${lane.recent.length}`}>
        {lane.recent.length ? (
          <ol className="gx-timeline">
            {lane.recent.map((r, i) => (
              <li key={`${r.at ?? 'x'}-${i}`} className={`gx-timeline__item gx-timeline__item--${r.type.toLowerCase()}`}>
                <span className="gx-timeline__time">{fmtTime(r.at)}</span>
                <span className="gx-timeline__dot" aria-hidden="true" />
                <span className="gx-timeline__text">
                  <span className="gx-timeline__line">{r.line}</span>
                  <span className="gx-timeline__meta">
                    {r.ru ? `${resultLine(r.type, '', '')} · ` : ''}
                    {agoText(r.at, now)}
                    {r.durMin !== null ? ` · ${r.durMin} мин` : ''}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="gx-p gx-p--muted">табло не прислало результатов</p>
        )}
      </Section>
      <Details rows={lane.details} />
      {lane.parentId !== 'hub' ? (
        <button type="button" className="gx-link" onClick={() => onOpen(lane.parentId)}>
          Открыть проект «{lane.projectName}»
        </button>
      ) : null}
    </>
  );
}

function ProjectOverview({ project, view, onOpen }: { project: ProjectView; view: GalaxyView; onOpen: (id: string) => void }) {
  const lanes = view.lanes.filter((l) => l.parentId === project.id);
  const pipeline = project.pipeline.filter((p) => p.value !== null);
  const queue = project.queue.filter((q) => q.value !== null);
  const stage = constructionStage(project.readiness);
  const garden = useSyncExternalStore(subscribeCitySkin, getCitySkin, getCitySkin) === 'garden';
  const gardenStyle = useSyncExternalStore(subscribeGardenStyles, () => readGardenStyle(project.id));
  const audience = useSyncExternalStore(subscribeFarmAudience, getFarmAudience, () => 'unknown' as const);
  const defaultPlant = resolveGardenStyle(recommendedGardenStyle(lanes.length), audience);
  const plant = resolveGardenStyle(gardenStyle ?? defaultPlant, audience);
  const growthStage = gardenStage(project.readiness, plant);
  const stageLabel = garden ? gardenStageLabel(growthStage, plant) : stage?.label;
  const buildingStyle = useSyncExternalStore(subscribeBuildingStyles, () => readBuildingStyle(project.id));
  const recommendedStyle = recommendedBuildingStyle(project.key, lanes.length);
  const shownStyle = buildingStyle ?? recommendedStyle;
  const buildingPreview = buildingArt(shownStyle, '05');
  return (
    <>
      <Section title="Готовность проекта">
        <p className="gx-p">{readinessLabel(project.readiness)}{stageLabel ? ` · ${stageLabel}` : null}</p>
        {project.readinessDetails ? (
          <details className="gx-p">
            <summary>Как рассчитана готовность</summary>
            <p>Принято владельцем: {project.readinessDetails.accepted === null
              ? 'нет данных' : readinessPercent(project.readinessDetails.accepted)}</p>
            <p>Основание: {project.readinessDetails.basis ?? 'нет данных'}</p>
            <p>Редакция плана: {project.readinessDetails.scopeRevision ?? 'нет данных'}</p>
            <p>Доказательства: {project.readinessDetails.evidence ?? 'нет данных'}</p>
            <p>Проверка: {project.readinessDetails.validation ?? 'нет данных'}</p>
            <p>Приёмка: {project.readinessDetails.ownerAcceptance ?? 'нет данных'}</p>
            <p>Вес задач без доказательств: {project.readinessDetails.missingEvidenceWeight ?? 'нет данных'}.
              Общий вес плана: {project.readinessDetails.plannedWeight ?? 'нет данных'}.</p>
          </details>
        ) : project.readiness !== null ? <p className="gx-p">Процент из табло. Источник расчёта не передан.</p> : null}
      </Section>
      {garden ? <Section title="Облик фермы">
        <div className="gx-building-picker">
          <select aria-label="Облик фермы" value={gardenStyle ? plant : ''} onChange={({ currentTarget: { value } }) => {
            writeGardenStyle(project.id, isGardenStyle(value) && isGardenStyleVisible(value, audience) ? value : null);
          }}>
            <option value="">Автоматически · {GARDEN_STYLES[defaultPlant]}</option>
            {Object.entries(GARDEN_STYLES).filter(([id]) => isGardenStyle(id) && isGardenStyleVisible(id, audience)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          <div role="img" aria-label={GARDEN_STYLES[plant]}><ProjectGarden stage={growthStage} variant={plant} readiness={project.readiness} /></div>
        </div>
        {plant === 'hemp' && <p className="gx-p gx-p--muted">20+ · Мультяшный облик проекта.</p>}
      </Section> : <Section title="Облик стройки">
        <div className="gx-building-picker">
          <select
            aria-label="Облик стройки"
            value={buildingStyle ?? ''}
            onChange={({ currentTarget: { value } }) => {
              writeBuildingStyle(project.id, isBuildingStyle(value) ? value : null);
            }}
          >
            <option value="">Автоматически · {BUILDING_STYLES[recommendedStyle]}</option>
            {Object.entries(BUILDING_STYLES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          {buildingPreview ? (
            <img src={buildingPreview} alt={`Готовое здание · ${BUILDING_STYLES[shownStyle]}`} data-building-preview={shownStyle} />
          ) : null}
        </div>
      </Section>}
      <Section title="Цель">
        <p className="gx-p">{project.goal || 'не указана'}</p>
      </Section>
      {project.blocker ? (
        <Section title="Что мешает">
          <p className="gx-p gx-danger-text">{project.blocker}</p>
        </Section>
      ) : null}
      {project.nextStep ? (
        <Section title="Следующий шаг">
          <p className="gx-p">{maskHashes(project.nextStep)}</p>
        </Section>
      ) : null}
      <Section title={`Что нового · ${project.whatsNew.length}`}>
        {project.whatsNew.length ? (
          <ul className="gx-news">
            {project.whatsNew.map((w, i) => (
              <li key={i}>
                <span className="gx-news__meta">
                  {fmtDateTime(w.at)}
                  {w.rc ? ` · ${w.rc}` : ''}
                </span>
                <span className="gx-news__text">{w.text}</span>
                {w.where ? (
                  <span className="gx-news__where">
                    <span className="gx-label">где посмотреть:</span> {w.where}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="gx-p gx-p--muted">пока ничего нового</p>
        )}
      </Section>
      {project.lastConfirmed ? (
        <Section title="Последнее подтверждённое">
          <p className="gx-p">{maskHashes(project.lastConfirmed.text)}</p>
          <p className="gx-p gx-p--muted">{fmtDateTime(project.lastConfirmed.at)}</p>
        </Section>
      ) : null}
      {pipeline.length || queue.length ? (
        <Section title="Конвейер и очередь">
          <div className="gx-stats">
            {[...pipeline, ...queue].map((p) => (
              <span key={p.label} className="gx-stat">
                <b>{p.value}</b> {p.label}
              </span>
            ))}
          </div>
        </Section>
      ) : null}
      <Section title={`Линии · ${lanes.length}`}>
        <ul className="gx-mini-lanes">
          {lanes.map((l) => (
            <li key={l.id}>
              <button type="button" className="gx-mini-lane" onClick={() => onOpen(l.id)}>
                <Avatar hero={l.hero} size={26} />
                <span className="gx-mini-lane__title">{l.title}</span>
                <StatusChip status={l.status} />
              </button>
            </li>
          ))}
        </ul>
      </Section>
      {project.repairedFields.length ? (
        <p className="gx-note">
          <IconInfo size={13} /> Часть текстов пришла в повреждённой кодировке и восстановлена без потерь.
        </p>
      ) : null}
      <Details rows={project.details} />
    </>
  );
}

function HubOverview({ hub, view, onOpen }: { hub: HubView; view: GalaxyView; onOpen: (id: string) => void }) {
  const hubLanes = view.lanes.filter((l) => l.parentId === 'hub');
  return (
    <>
      <Section title="Машина">
        <dl className="gx-kv">
          <div className="gx-kv__row">
            <dt>память</dt>
            <dd className={hub.ramLow ? 'gx-warn-text' : undefined}>
              свободно {fmtNumber(hub.ramFreeGB)} из {fmtNumber(hub.ramTotalGB)} ГБ{hub.ramLow ? ' — мало (порог 4,5 ГБ)' : ''}
            </dd>
          </div>
          <div className="gx-kv__row">
            <dt>процессор</dt>
            <dd>{hub.cpu === null ? '—' : `${Math.round(hub.cpu)}%`}</dd>
          </div>
          {hub.slots.length ? (
            <div className="gx-kv__row">
              <dt>слоты проверок</dt>
              <dd>
                заняты {hub.slots.filter((s) => s.busy).length} из {hub.slots.length}
              </dd>
            </div>
          ) : null}
          {hub.release ? (
            <div className="gx-kv__row">
              <dt>выпуск</dt>
              <dd>
                <IconRelease size={13} /> идёт выпуск {/\brc\d+\b/i.exec(hub.release)?.[0] ?? ''}
              </dd>
            </div>
          ) : null}
        </dl>
      </Section>
      <Section title="Линии по статусам (карта)">
        <div className="gx-stats">
          {hub.byStatus
            .filter((s) => s.count > 0)
            .map((s) => (
              <span key={s.key} className={`gx-stat gx-chip--${s.key}`}>
                <StatusIcon status={s.key} size={12} /> <b>{s.count}</b> {s.label}
              </span>
            ))}
        </div>
      </Section>
      <Section title="Сводка табло">
        <div className="gx-stats">
          {hub.summary
            .filter((s) => s.value !== null)
            .map((s) => (
              <span key={s.label} className="gx-stat">
                <b>{s.value}</b> {s.label}
              </span>
            ))}
        </div>
      </Section>
      {hub.bottlenecks.length ? (
        <Section title="Узкие места">
          <Alerts alerts={hub.bottlenecks} />
        </Section>
      ) : null}
      {hub.attention.length ? (
        <Section title="Внимание">
          <ul className="gx-alerts">
            {hub.attention.map((a, i) => (
              <li key={i} className={`gx-alert gx-alert--${a.level}`}>
                {a.level === 'gray' || a.level === 'info' ? <IconInfo size={14} /> : <IconHelp size={14} />}
                <span>
                  {a.who ? <b>{a.who}: </b> : null}
                  {a.text}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {hubLanes.length ? (
        <Section title="Линии хаба">
          <ul className="gx-mini-lanes">
            {hubLanes.map((l) => (
              <li key={l.id}>
                <button type="button" className="gx-mini-lane" onClick={() => onOpen(l.id)}>
                  <Avatar hero={l.hero} size={26} />
                  <span className="gx-mini-lane__title">{l.title}</span>
                  <StatusChip status={l.status} />
                </button>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      {view.dataNotes.length ? (
        <Section title={`Замечания к данным · ${view.dataNotes.length}`}>
          <ul className="gx-notes">
            {view.dataNotes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Details rows={hub.details} />
    </>
  );
}

export function Inspector({ view, targetId, tab, sourceLabel, onTab, onClose, onOpen }: InspectorProps) {
  const lane = view.lanes.find((l) => l.id === targetId);
  const project = view.projects.find((p) => p.id === targetId);
  const isHub = targetId === 'hub';
  const panelRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Focus the panel itself, not a button: an Enter that opened it must not also press «Закрыть».
    panelRef.current?.focus({ preventScroll: true });
  }, [targetId]);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [targetId, tab]);

  if (!lane && !project && !isHub) return null;
  const activeTab: InspectorTab = lane ? tab : 'overview';

  let avatar: ReactNode;
  let title: string;
  let subtitle: ReactNode;
  if (lane) {
    avatar = <Avatar hero={lane.hero} size={44} />;
    title = lane.title;
    subtitle = (
      <>
        {lane.projectName} · {lane.hero.name} · {lane.vendorLabel}
      </>
    );
  } else if (project) {
    avatar = <span className="gx-inspector__glyph">{project.name.charAt(0)}</span>;
    title = project.name;
    subtitle = project.priority ? (
      <span className="gx-tag gx-tag--priority">
        <IconStar size={11} /> приоритет №1
      </span>
    ) : (
      'проект'
    );
  } else {
    avatar = <Avatar hero={HUB_HERO} size={44} />;
    title = view.hub.title;
    subtitle = 'хаб: память, сводка табло, узкие места';
  }

  return (
    <aside className="gx-inspector" ref={panelRef} tabIndex={-1} aria-label={`Подробности: ${title}`}>
      <div className="gx-inspector__head">
        {avatar}
        <div className="gx-inspector__heading">
          <h2 className="gx-inspector__title">{title}</h2>
          <div className="gx-inspector__sub">{subtitle}</div>
        </div>
        <button type="button" className="gx-btn gx-btn--icon gx-btn--ghost" onClick={onClose} aria-label="Закрыть (Esc)" data-tip="закрыть · Esc" data-tip-pos="below-left">
          <IconClose size={16} />
        </button>
      </div>
      {lane ? (
        <div className="gx-tabs" role="tablist" aria-label="Разделы">
          <button
            type="button"
            role="tab"
            id="gx-tab-overview"
            aria-selected={activeTab === 'overview'}
            aria-controls="gx-tabpanel"
            className="gx-tab"
            onClick={() => onTab('overview')}
          >
            <IconInfo size={14} /> Обзор
          </button>
          <button
            type="button"
            role="tab"
            id="gx-tab-terminal"
            aria-selected={activeTab === 'terminal'}
            aria-controls="gx-tabpanel"
            className="gx-tab"
            onClick={() => onTab('terminal')}
          >
            <IconTerminal size={14} /> Терминал
          </button>
        </div>
      ) : null}
      <div
        className={`gx-inspector__body${lane && activeTab === 'terminal' ? ' gx-inspector__body--terminal' : ''}`}
        ref={bodyRef}
        id="gx-tabpanel"
        role={lane ? 'tabpanel' : undefined}
        aria-labelledby={lane ? (activeTab === 'overview' ? 'gx-tab-overview' : 'gx-tab-terminal') : undefined}
      >
        {lane && activeTab === 'terminal' ? <TerminalTab key={lane.id} lane={lane} sourceLabel={sourceLabel} /> : null}
        {lane && activeTab === 'overview' ? <LaneOverview lane={lane} now={view.now} onOpen={onOpen} /> : null}
        {project ? <ProjectOverview project={project} view={view} onOpen={onOpen} /> : null}
        {isHub ? <HubOverview hub={view.hub} view={view} onOpen={onOpen} /> : null}
      </div>
    </aside>
  );
}
