import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { AnchorRect } from './GalaxyCanvas';
import { IconEyeOff, IconInfo, IconLock, IconPause, IconPin, IconPlay, IconRestart, IconTerminal, IconUnpin } from './icons';

export const ACTIONS_HINT = 'действия появятся после подключения к табло; сейчас только просмотр';

interface MenuItem {
  key: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  hint?: string;
  shortcut?: string;
  run?: () => void;
}

interface MenuSection {
  key: string;
  label: string;
  note?: string;
  items: MenuItem[];
}

interface ContextMenuProps {
  x: number;
  y: number;
  /** The clicked card: the menu opens beside it so the card's title stays visible. */
  anchor: AnchorRect | null;
  title: string;
  isLane: boolean;
  pinned: boolean;
  onClose: (restoreFocus: boolean) => void;
  onDetails: () => void;
  onTerminal: () => void;
  onTogglePin: () => void;
  onHide: () => void;
}

/**
 * Compact, keyboard-first node menu (WAI-ARIA menu pattern). View-only: the «Действия» group is
 * rendered disabled and nothing here can reach the board's control API.
 */
export function ContextMenu({ x, y, anchor, title, isLane, pinned, onClose, onDetails, onTerminal, onTogglePin, onHide }: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [active, setActive] = useState(0);

  const sections: MenuSection[] = [
    {
      key: 'open',
      label: 'Открыть',
      items: [
        { key: 'details', label: 'Подробнее', icon: <IconInfo />, shortcut: 'Enter', run: onDetails },
        isLane
          ? { key: 'terminal', label: 'Терминал', icon: <IconTerminal />, run: onTerminal }
          : { key: 'terminal', label: 'Терминал', icon: <IconTerminal />, disabled: true, hint: 'терминал есть только у линий' },
      ],
    },
    {
      key: 'view',
      label: 'Вид',
      items: [
        {
          key: 'pin',
          label: pinned ? 'Открепить позицию' : 'Закрепить позицию',
          icon: pinned ? <IconUnpin /> : <IconPin />,
          run: onTogglePin,
        },
        { key: 'hide', label: 'Скрыть с карты', icon: <IconEyeOff />, run: onHide },
      ],
    },
    {
      key: 'actions',
      label: 'Действия',
      note: ACTIONS_HINT,
      items: [
        { key: 'start', label: 'Запустить', icon: <IconPlay />, disabled: true, hint: ACTIONS_HINT },
        { key: 'pause', label: 'Пауза', icon: <IconPause />, disabled: true, hint: ACTIONS_HINT },
        { key: 'restart', label: 'Перезапуск', icon: <IconRestart />, disabled: true, hint: ACTIONS_HINT },
      ],
    },
  ];
  const flat = sections.flatMap((s) => s.items);

  // Beside the card (right, else left) so its title stays readable; otherwise at the pointer but
  // below the title row. Always kept inside the window.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // offset* sizes ignore the opening scale animation, so the placement is exact.
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const margin = 8;
    const gap = 8;
    let left = x;
    let top = y;
    if (anchor) {
      if (anchor.right + gap + width <= window.innerWidth - margin) {
        left = anchor.right + gap;
        top = anchor.top;
      } else if (anchor.left - gap - width >= margin) {
        left = anchor.left - gap - width;
        top = anchor.top;
      } else {
        top = Math.max(y, anchor.top + Math.min(40, (anchor.bottom - anchor.top) / 2));
      }
    }
    setPos({
      left: Math.max(margin, Math.min(left, window.innerWidth - width - margin)),
      top: Math.max(margin, Math.min(top, window.innerHeight - height - margin)),
    });
  }, [x, y, anchor]);

  useEffect(() => {
    const items = ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]');
    items?.[active]?.focus({ preventScroll: true });
  }, [active]);

  // Close on outside pointer, window blur or resize.
  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose(false);
    };
    const onDismiss = () => onClose(false);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('blur', onDismiss);
    window.addEventListener('resize', onDismiss);
    return () => {
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('blur', onDismiss);
      window.removeEventListener('resize', onDismiss);
    };
  }, [onClose]);

  const activate = useCallback(
    (item: MenuItem) => {
      if (item.disabled || !item.run) return;
      item.run();
    },
    [],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = flat.length - 1;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActive((i) => (i >= last ? 0 : i + 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((i) => (i <= 0 ? last : i - 1));
        break;
      case 'Home':
        event.preventDefault();
        setActive(0);
        break;
      case 'End':
        event.preventDefault();
        setActive(last);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        activate(flat[active]);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        onClose(true);
        break;
      case 'Tab':
        event.preventDefault();
        onClose(true);
        break;
      default:
        break;
    }
  };

  let index = -1;
  return (
    <div
      ref={ref}
      className="gx-menu"
      role="menu"
      aria-label={`Меню: ${title}`}
      style={{ left: pos.left, top: pos.top }}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="gx-menu__head" aria-hidden="true">
        {title}
      </div>
      {sections.map((section, s) => (
        <div key={section.key} className="gx-menu__section" role="group" aria-labelledby={`gx-menu-${section.key}`}>
          {s > 0 ? <div className="gx-menu__sep" role="separator" /> : null}
          <div className="gx-menu__label" id={`gx-menu-${section.key}`}>
            {section.label}
          </div>
          {section.items.map((item) => {
            index += 1;
            const i = index;
            return (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                tabIndex={i === active ? 0 : -1}
                aria-disabled={item.disabled ? true : undefined}
                aria-describedby={item.disabled && section.note ? `gx-menu-note-${section.key}` : undefined}
                title={item.disabled ? item.hint : undefined}
                className={`gx-menu__item${item.disabled ? ' is-disabled' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => activate(item)}
              >
                <span className="gx-menu__icon">{item.icon}</span>
                <span className="gx-menu__text">{item.label}</span>
                {item.shortcut ? <kbd className="gx-menu__kbd">{item.shortcut}</kbd> : <span />}
              </button>
            );
          })}
          {section.note ? (
            <div className="gx-menu__note" id={`gx-menu-note-${section.key}`}>
              <IconLock size={12} />
              <span>{section.note}</span>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
