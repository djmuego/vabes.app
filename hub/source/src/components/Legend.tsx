import { HERO_NAMES, OPUS_HERO_ID, STATUS_LABEL, STATUS_MEANING, STATUS_ORDER } from '../adapter/statusAdapter';
import type { HeroId } from '../adapter/types';
import { Avatar } from './Avatar';
import { IconChevron, IconLegend, StatusIcon } from './icons';

const CAST: Array<{ id: HeroId; role: string }> = [
  { id: '03-ada', role: 'Cursor' },
  { id: '05-evi', role: 'Codex' },
  { id: '04-ori', role: 'Claude Sonnet' },
  { id: '01-vabes', role: 'Хаб' },
  { id: OPUS_HERO_ID, role: 'Claude Opus' },
  { id: '07-pip', role: 'SEO' },
];

interface LegendProps {
  open: boolean;
  onToggle: (open: boolean) => void;
}

export function Legend({ open, onToggle }: LegendProps) {
  return (
    <section className={`gx-legend${open ? ' is-open' : ''}`} aria-label="Легенда карты">
      {open ? (
        <div className="gx-legend__body" id="gx-legend-body">
          <h3 className="gx-legend__title">Статусы линий</h3>
          <ul className="gx-legend__statuses">
            {STATUS_ORDER.map((key) => (
              <li key={key}>
                <span className={`gx-chip gx-chip--${key}`}>
                  <StatusIcon status={key} size={12} />
                  <span className="gx-chip__label">{STATUS_LABEL[key]}</span>
                </span>
                <span className="gx-legend__meaning">{STATUS_MEANING[key]}</span>
              </li>
            ))}
          </ul>
          <p className="gx-legend__crew-signal">Точка над героем: зелёная — в итерации, серая — свободен, оранжевая — тревога</p>
          <h3 className="gx-legend__title">Связи</h3>
          <ul className="gx-legend__edges">
            <li>
              <svg width="44" height="10" viewBox="0 0 44 10" aria-hidden="true">
                <path d="M1 5h34" className="gx-legend__edge gx-legend__edge--active" />
                <path d="M35 1.5 42 5l-7 3.5z" className="gx-legend__arrow gx-legend__arrow--active" />
              </svg>
              пунктир бежит — линия сейчас в итерации
            </li>
            <li>
              <svg width="44" height="10" viewBox="0 0 44 10" aria-hidden="true">
                <path d="M1 5h34" className="gx-legend__edge" />
                <path d="M35 1.5 42 5l-7 3.5z" className="gx-legend__arrow" />
              </svg>
              сплошная — сейчас без итерации
            </li>
            <li className="gx-legend__note">стрелка — порядок подчинения: хаб → проект → линия. Это не событие передачи.</li>
          </ul>
          <h3 className="gx-legend__title">
            Герои <span className="gx-tag gx-tag--quiet">роли героев — предварительно</span>
          </h3>
          <ul className="gx-legend__cast">
            {CAST.map((c) => (
              <li key={c.id}>
                <Avatar hero={{ id: c.id, name: HERO_NAMES[c.id], initial: HERO_NAMES[c.id][0] }} size={22} />
                <span>
                  <b>{HERO_NAMES[c.id]}</b> — {c.role}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <button
        type="button"
        className="gx-legend__toggle"
        aria-expanded={open}
        aria-controls="gx-legend-body"
        onClick={() => onToggle(!open)}
      >
        <IconLegend size={15} />
        <span>Легенда</span>
        <span className="gx-legend__mini" aria-hidden="true">
          {STATUS_ORDER.map((key) => (
            <span key={key} className={`gx-legend__dot gx-chip--${key}`}>
              <StatusIcon status={key} size={10} />
            </span>
          ))}
        </span>
        <IconChevron size={14} className={`gx-legend__chev${open ? ' is-open' : ''}`} />
      </button>
    </section>
  );
}
