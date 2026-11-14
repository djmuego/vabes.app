import { fmtFullDateTime, fmtTime, fmtTimeSeconds } from '../format';
import type { SourceState } from '../live/useStatusSource';
import type { Theme } from '../persistence/layoutStore';
import { Avatar, HUB_HERO } from './Avatar';
import { CityPreferences } from './CityPreferences';
import { IconChevron, IconEye, IconFit, IconHelp, IconList, IconLive, IconMap, IconMoon, IconReset, IconSnapshot, IconSun } from './icons';

export type ViewMode = 'map' | 'list';

interface ToolbarProps {
  source: SourceState;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  onFit: () => void;
  onReset: () => void;
  hiddenCount: number;
  onShowHidden: () => void;
}

function backToDashboardHome() {
  window.location.assign(new URL('/#home', window.location.origin).href);
}

function DataBadge({ source }: { source: SourceState }) {
  if (source.mode === 'live') {
    return (
      <span className="gx-databadge gx-databadge--live" data-tip="данные табло, обновляются каждые 10 секунд" role="status">
        <IconLive size={14} /> живые данные · {fmtTimeSeconds(source.at)}
      </span>
    );
  }
  if (source.mode === 'lost') {
    return (
      <span className="gx-databadge gx-databadge--lost" data-tip="табло не отвечает; показаны последние полученные данные" role="status">
        <IconHelp size={14} /> нет связи · данные {fmtTimeSeconds(source.at)}
      </span>
    );
  }
  return (
    <span
      className="gx-databadge"
      data-tip={`снимок GET /api/status от ${fmtFullDateTime(source.at)}. Живые данные включатся, когда страница открыта внутри табло.`}
      role="status"
    >
      <IconSnapshot size={14} /> данные: снимок {fmtTime(source.at)}
    </span>
  );
}

export function Toolbar({ source, viewMode, onViewMode, theme, onTheme, onFit, onReset, hiddenCount, onShowHidden }: ToolbarProps) {
  const nextTheme: Theme = theme === 'light' ? 'dark' : 'light';
  return (
    <header className="gx-toolbar">
      <div className="gx-brand">
        <button
          type="button"
          className="gx-btn gx-btn--quiet gx-back"
          onClick={backToDashboardHome}
          aria-label="Назад в табло — главное меню"
          data-tip="вернуться в табло (#главная)"
        >
          <IconChevron size={15} className="gx-back__icon" />
          <span>Назад</span>
        </button>
        <Avatar hero={HUB_HERO} size={30} className="gx-brand__mark" />
        <h1 className="gx-brand__title">
          Хаб <span className="gx-brand__sub">· карта проектов</span>
        </h1>
        <DataBadge source={source} />
      </div>
      <div className="gx-toolbar__actions">
        {hiddenCount > 0 ? (
          <button type="button" className="gx-btn gx-btn--quiet" onClick={onShowHidden}>
            <IconEye size={15} />
            <span>скрыто: {hiddenCount} · показать</span>
          </button>
        ) : null}
        <CityPreferences />
        <div className="gx-seg" role="group" aria-label="Вид">
          <button type="button" aria-pressed={viewMode === 'map'} onClick={() => onViewMode('map')}>
            <IconMap size={15} />
            <span>Карта</span>
          </button>
          <button type="button" aria-pressed={viewMode === 'list'} onClick={() => onViewMode('list')}>
            <IconList size={15} />
            <span>Список</span>
          </button>
        </div>
        <button type="button" className="gx-btn" onClick={onFit} disabled={viewMode !== 'map'} aria-label="Вписать карту в экран">
          <IconFit size={15} />
          <span className="gx-btn__text">Вписать</span>
        </button>
        <button type="button" className="gx-btn" onClick={onReset} aria-label="Сбросить раскладку: вернуть карточки на места, снять закрепления и показать скрытые">
          <IconReset size={15} />
          <span className="gx-btn__text">Сбросить раскладку</span>
        </button>
        <button
          type="button"
          className="gx-btn gx-btn--icon"
          onClick={() => onTheme(nextTheme)}
          aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
          data-tip={theme === 'light' ? 'тёмная тема' : 'светлая тема'}
          data-tip-pos="below-left"
        >
          {theme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
        </button>
      </div>
    </header>
  );
}
