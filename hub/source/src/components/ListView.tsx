import { useId } from 'react';
import { agoText, minutesText } from '../adapter/statusAdapter';
import type { GalaxyView, LaneView } from '../adapter/types';
import { Avatar } from './Avatar';
import { IconStar } from './icons';
import { DailyBar, StatusChip } from './StatusChip';

interface ListViewProps {
  view: GalaxyView;
  onOpen: (id: string) => void;
  onLocate: (id: string) => void;
  hiddenIds: readonly string[];
}

interface Group {
  id: string;
  title: string;
  priority: boolean;
  note: string;
  noteTone: 'muted' | 'danger';
  lanes: LaneView[];
}

/** Accessible alternative to the map: every lane with the same facts, grouped like the map. */
export function ListView({ view, onOpen, onLocate, hiddenIds }: ListViewProps) {
  const hiddenNotePrefix = useId();
  const hidden = new Set(hiddenIds);
  const byId = new Map(view.lanes.map((l) => [l.id, l]));
  const groups: Group[] = [];
  if (view.hub.laneIds.length) {
    groups.push({
      id: 'hub',
      title: 'Все проекты',
      priority: false,
      note: 'линии хаба «Vabes · архитектор»',
      noteTone: 'muted',
      lanes: view.hub.laneIds.map((id) => byId.get(id)).filter((l): l is LaneView => !!l),
    });
  }
  for (const project of view.projects) {
    groups.push({
      id: project.id,
      title: project.name,
      priority: project.priority,
      note: project.blockerShort ? `мешает: ${project.blockerShort}` : '',
      noteTone: 'danger',
      lanes: project.laneIds.map((id) => byId.get(id)).filter((l): l is LaneView => !!l),
    });
  }

  return (
    <div className="gx-list">
      <table className="gx-table">
        <caption>
          <span className="gx-table__caption-title">Все линии · {view.lanes.length}</span>
          <span className="gx-table__caption-note">та же информация, что на карте; только просмотр</span>
        </caption>
        <thead>
          <tr>
            <th scope="col">Линия</th>
            <th scope="col">Статус</th>
            <th scope="col">Сегодня</th>
            <th scope="col">Последнее</th>
            <th scope="col">Журнал обновлён</th>
            <th scope="col">
              <span className="gx-sr">Действия</span>
            </th>
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.id}>
            <tr className="gx-table__group">
              <th scope="rowgroup" colSpan={6}>
                <span className="gx-table__group-title">{group.title}</span>
                {group.priority ? (
                  <span className="gx-tag gx-tag--priority">
                    <IconStar size={11} /> приоритет №1
                  </span>
                ) : null}
                {group.note ? <span className={`gx-table__group-note gx-table__group-note--${group.noteTone}`}>{group.note}</span> : null}
              </th>
            </tr>
            {group.lanes.map((lane) => {
              const mapHidden = hidden.has(lane.id) || hidden.has(lane.parentId);
              const hiddenNoteId = hiddenNotePrefix + lane.id;
              return (
                <tr key={lane.id}>
                  <th scope="row">
                    <span className="gx-table__lane">
                      <Avatar hero={lane.hero} size={30} />
                      <span>
                        <span className="gx-table__lane-title">{lane.title}</span>
                        <span className="gx-table__sub">
                          {lane.hero.name} · {lane.vendorLabel}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td>
                    <StatusChip status={lane.status} />
                    <span className="gx-table__sub">{lane.status.reason}</span>
                  </td>
                  <td>
                    <DailyBar used={lane.capUsed} cap={lane.cap} wide />
                  </td>
                  <td className="gx-table__last">
                    <span className="gx-table__last-line">{lane.last ? lane.last.line : 'нет данных'}</span>
                    {lane.last ? <span className="gx-table__sub">{agoText(lane.last.at, view.now)}</span> : null}
                  </td>
                  <td>
                    <span className="gx-table__muted">{lane.logAgeMin === null ? 'нет данных' : `${minutesText(lane.logAgeMin)} назад`}</span>
                  </td>
                  <td>
                    <div className="gx-table__actions">
                      <button type="button" className="gx-btn gx-btn--small" onClick={() => onOpen(lane.id)} aria-label={`Подробнее: ${lane.title}, ${lane.projectName}`}>
                        Подробнее
                      </button>
                      <button
                        type="button"
                        className="gx-btn gx-btn--small"
                        onClick={() => onLocate(lane.id)}
                        aria-label={`На карте: ${lane.title}, ${lane.projectName}`}
                        aria-describedby={mapHidden ? hiddenNoteId : undefined}
                        disabled={mapHidden}
                      >
                        На карте
                      </button>
                    </div>
                    {mapHidden ? <span id={hiddenNoteId} className="gx-table__sub">Скрыта на карте</span> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}
