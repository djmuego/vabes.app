import { useId, useRef, useState } from 'react';
import { cleanProjectPlaque, PLAQUE_LIMIT, readProjectPlaque, writeProjectPlaque } from '../../persistence/projectPlaqueStore';
import '../../styles/project-plaque.css';

export function ProjectPlaque({ projectId, projectName }: { projectId: string; projectName: string }) {
  const editorId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [customName, setCustomName] = useState(() => readProjectPlaque(projectId));
  const [draft, setDraft] = useState<string | null>(null);
  const name = customName || projectName;

  function close() {
    setDraft(null);
    button.current?.focus();
  }

  function save(value: string) {
    const clean = cleanProjectPlaque(value);
    const next = value === projectName || clean === projectName ? '' : clean;
    writeProjectPlaque(projectId, next);
    setCustomName(next);
    close();
  }

  return (
    <div
      className="gx-project-plaque nodrag nopan"
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.stopPropagation()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDraft(null);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (draft !== null && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        className="gx-project-plaque__plate"
        type="button"
        ref={button}
        aria-label={`Изменить табличку проекта «${projectName}» (сейчас «${name}»)`}
        aria-expanded={draft !== null}
        aria-controls={draft === null ? undefined : editorId}
        title={`${name} · изменить табличку`}
        onClick={() => setDraft(draft === null ? name : null)}
      >
        <span>{name}</span>
        <svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="m3.4 10.8-.6 2.5 2.5-.6 7.4-7.4-1.9-1.9-7.4 7.4Zm6.4-6.4 1.9 1.9" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {draft !== null ? (
        <form
          className="gx-project-plaque__editor"
          id={editorId}
          onSubmit={(event) => {
            event.preventDefault();
            save(draft);
          }}
        >
          <label htmlFor={`${editorId}-name`}>Надпись на табличке</label>
          <input
            id={`${editorId}-name`}
            value={draft}
            maxLength={PLAQUE_LIMIT}
            placeholder={projectName}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className="gx-project-plaque__actions">
            <button type="submit">Сохранить</button>
            <button type="button" onClick={() => save('')}>Вернуть название</button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
