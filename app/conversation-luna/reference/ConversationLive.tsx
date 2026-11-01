import { useEffect, useState } from 'react';
import { useCoreState } from '../core/useCoreState';
import { useOwnerSettings } from '../core/useOwnerSettings';
import { usePing } from '../core/usePing';
import { useProviderKeys } from '../core/useProviderKeys';
import { useTextConversation } from '../core/useTextConversation';
import { useVoice } from '../core/useVoice';
import { Conversation } from './Conversation';
import { conversationProps } from './conversation-view-model';

/**
 * Ticks once a second so the countdown to the automatic refusal actually moves.
 * Deliberately a copy of the hook of the same name in Rest.tsx: Rest.tsx belongs to another
 * task and must not be edited here, and three duplicated lines are honester than a shared
 * helper smuggled into somebody else's screen. Fold the two together when S1-08 touches both.
 */
function useNowTick(enabled: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    // Fresh at once, not a second later (н6): `now` sat frozen at page-open time while nothing was
    // pending, and the first frame of a countdown was computed from it.
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [enabled]);
  return now;
}

/**
 * Экран «Разговор» на живом ядре: подписка на состояние, голосовая сессия и разрешения.
 * Ничего, кроме проводки, здесь нет — что показывать, решает conversation-view-model.ts,
 * который и покрыт тестом (jsdom в apps/web нет, компонент проверить нечем).
 *
 * Смонтирован он или Rest — выбирается один раз при загрузке страницы (App.tsx): второй
 * одновременный подписчик useCoreState() закрывает клиент первого, TODO(S1-08) там же.
 *
 * conversation.sendText (GO 23.09) живёт своей собственной подпиской, отдельной от голосовой
 * сессии (useTextConversation.ts) — вопрос текстом доходит, даже когда голос ни разу не начат.
 *
 * ВАЖНО: с работающим ядром этот экран ещё никто не видел глазами — живой прогон через WS
 * (docs/evidence/conversation-send-text/) проверил обмен по проводу, не сам компонент в браузере.
 */
export function ConversationLive() {
  const core = useCoreState();
  // Levels by ref (feat/ui-conversation): the v2 screen draws no meter, and a level sample must not
  // re-render the whole screen ~20 times a second while Luna speaks.
  const voice = useVoice({ levels: 'ref' });
  const text = useTextConversation();
  const now = useNowTick(core.permission?.kind === 'pending');
  // Rail sensors (Ч1-014) — see TasksLive.tsx's own comment for why this lives here, not in ScreenShell.
  const owner = useOwnerSettings();
  const privacyOn = owner.state.kind === 'ready' && owner.state.settings.privacy;

  // Ч1-028: a missing/refused key and a silent worker are named before the first failed turn.
  const providerKeys = useProviderKeys();
  const ping = usePing();

  return <Conversation {...conversationProps({ core, voice, text, now })} keys={providerKeys.state} ping={ping} micOn={voice.active} privacyOn={privacyOn} />;
}
