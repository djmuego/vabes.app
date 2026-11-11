import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { getCitySkin, setCitySkin, subscribeCitySkin, type CitySkin } from '../live/citySkin';
import { CITY_STYLES, type CityStyle } from '../live/cityDialogue';
import { CITY_CHIEFS, getCityChief, setCityChief, subscribeCityChief } from '../live/cityChief';
import { CITY_AMBIENCES, CITY_CREWS, type CityAmbience, type CityCrew, citySpeechInterval, getCityPreferences, hasCityDialectAudio, hasCityHumanRecordings, previewCityConversation, stopCityConversationPreview, previewCityDialect, previewCityScene, previewCitySpeech, setCityPreferences, subscribeCityPreferences, unlockCityDialect } from '../live/cityPerformance';
import '../styles/city-performance.css';
import { getFarmAudience, normalizeFarmAudience, setFarmAudience, subscribeFarmAudience } from '../persistence/farmAudience';

const DESCRIPTIONS: Record<CityStyle, string> = {
  playful: 'Шутки, подколы между героями и короткие подсказки по работе.',
  mischievous: 'Хулиганы отдыхают в клубе, затевают короткие розыгрыши и комичные стычки. Работающие герои заняты проектами.',
  respectful: 'Доброжелательные реплики и спокойные совместные сцены.',
  professional: 'Рабочие подсказки и короткие комментарии к событиям.',
};

export function CityPreferences() {
  const panelId = useId();
  const host = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const prefs = useSyncExternalStore(subscribeCityPreferences, getCityPreferences, getCityPreferences);
  const skin = useSyncExternalStore(subscribeCitySkin,getCitySkin,getCitySkin);
  const farmAudience = useSyncExternalStore(subscribeFarmAudience, getFarmAudience, () => 'unknown' as const);
  const chief = useSyncExternalStore(subscribeCityChief, getCityChief, getCityChief);
  const [sampleHero, setSampleHero] = useState<string>();
  const [previewing, setPreviewing] = useState(false);
  const previewRequest = useRef(0);

  useEffect(() => {
    if (!open) { previewRequest.current++; stopCityConversationPreview(); setPreviewing(false); }
    return () => { previewRequest.current++; stopCityConversationPreview(); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !host.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !host.current?.contains(document.activeElement)) return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const testDialect = async () => {
    const result = await previewCityDialect(sampleHero ?? chief);
    setFeedback(result === 'spoken' ? 'Звучит пробная фраза на скворе.' : result === 'busy' ? 'Дождитесь окончания текущей реплики.' : 'Озвучка недоступна. Сквора по-прежнему видна в облачках.');
  };
  const testVoice = async () => {
    const result = await previewCitySpeech(sampleHero ?? chief);
    setFeedback(result === 'spoken' ? 'Пробная фраза запущена.' : result === 'busy' ? 'Дождитесь окончания текущей реплики.' : 'Для этого героя пока нет готовой записи.');
  };
  const testConversation = async () => {
    const request = ++previewRequest.current;
    setPreviewing(true);
    setFeedback('Два героя отвечают друг другу по очереди. Громкость можно менять во время пробы.');
    const result = await previewCityConversation(sampleHero ?? chief);
    if (request !== previewRequest.current) return;
    setPreviewing(false);
    setFeedback(result === 'spoken' ? 'Разговор окончен. Частота меняет паузы на карте, громкость — только звук.' :
      result === 'busy' ? 'Сейчас звучит другая реплика. Попробуйте после неё.' : result === 'canceled' ? 'Проба остановлена.' :
      'Включите внутреннюю речь и выберите громкость выше нуля.');
  };
  const tuneChatter = (lively: boolean) => {
    setCityPreferences({ fictional: true, fictionalVolume: 24, speechFrequency: lively ? 100 : 80, ambience: lively ? 'lively' : 'focus' });
    unlockCityDialect();
    setFeedback('Внутренняя речь включена тихо. Русский голос и звуки сцен сохраняют свои настройки.');
  };

  return (
    <div className="gx-city-preferences" ref={host}>
      <button ref={trigger} type="button" className="gx-btn gx-city-preferences__toggle" aria-label="Настроить героев города"
        aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => { setOpen(!open); setFeedback(''); }}>
        <svg width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 5.8h12v7.3H9.6L6.1 16v-2.9H4V5.8ZM6.5 9.5h.1m3.3 0h.1m3.3 0h.1" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <span className="gx-btn__text">Герои</span>
      </button>
      {open && <section className="gx-city-preferences__panel" id={panelId} aria-label="Общение героев города">
        <h2>Общение героев</h2>
        <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-chief"}>Главный архитектор</label>
          <select id={panelId + "-chief"} value={chief} onChange={event => setCityChief(event.target.value)}>
            {CITY_CHIEFS.map(hero => <option key={hero.id} value={hero.id}>{hero.name}</option>)}
          </select>
        </div>
        <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-crew"}>Состав города</label>
          <select id={panelId + "-crew"} value={prefs.crew} onChange={event => setCityPreferences({ crew: event.target.value as CityCrew })}>
            {Object.entries(CITY_CREWS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-skin"}>Облик проектов</label>
          <select id={panelId + "-skin"} value={skin} onChange={event=>setCitySkin(event.target.value as CitySkin)}>
            <option value="construction">Стройка</option>
            <option value="garden">Ферма</option>
          </select>
        </div>
        {skin === 'garden' && <>
          <div className="gx-city-preferences__choice">
            <label htmlFor={panelId + "-farm-age"}>Возрастная группа</label>
            <select id={panelId + "-farm-age"} value={farmAudience}
              onChange={event => setFarmAudience(normalizeFarmAudience(event.target.value))}>
              <option value="unknown">Не указан</option>
              <option value="under20">Младше 20 лет</option>
              <option value="20plus">20 лет и старше</option>
            </select>
          </div>
          <p>До 20 лет или без указанного возраста — обычные цветы. Взрослый облик фермы — 20+. Эта настройка сохраняется в текущем браузере.</p>
        </>}
        <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-style"}>Манера</label>
          <select id={panelId + "-style"} value={prefs.style} onChange={event => setCityPreferences({ style: event.target.value as CityStyle })}>
            {Object.entries(CITY_STYLES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <p>{DESCRIPTIONS[prefs.style]}</p>
        <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-ambience"}>Ритм общения</label>
          <select id={panelId + "-ambience"} value={prefs.ambience} onChange={event => setCityPreferences({ ambience: event.target.value as CityAmbience })}>
            {Object.entries(CITY_AMBIENCES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <p>{prefs.ambience === 'focus' ? 'Тихий фон. Частоту разговоров задаёт ползунок, важные события получают приоритет.' : 'Больше совместных сцен и реплик. За раз говорит один герой.'}</p>
        <div className="gx-city-preferences__presets" aria-label="Быстрая настройка разговоров">
          <button type="button" className="gx-btn gx-btn--quiet" onClick={() => tuneChatter(false)}>Тихо, но живо</button>
          <button type="button" className="gx-btn gx-btn--quiet" onClick={() => tuneChatter(true)}>Оживлённо</button>
        </div>
        <div className="gx-city-preferences__choice gx-city-preferences__slider">
          <label htmlFor={panelId + "-speech-frequency"}>Как часто болтают</label>
          <input id={panelId + "-speech-frequency"} type="range" min="0" max="100" step="5" value={prefs.speechFrequency}
            aria-valuetext={`Пауза между разговорами от ${citySpeechInterval(prefs) / 1000} с`}
            onChange={event => setCityPreferences({ speechFrequency: event.target.valueAsNumber })} />
          <output htmlFor={panelId + "-speech-frequency"} aria-hidden="true">от {citySpeechInterval(prefs) / 1000} с</output>
        </div>
        <p>Левее — реже, правее — чаще. Это пауза между новыми разговорами; ответ собеседника звучит сразу после реплики. Громкость регулируется отдельно.</p>
        <label className="gx-city-preferences__check">
          <input type="checkbox" checked={prefs.workOnly} onChange={event => setCityPreferences({ workOnly: event.target.checked })} />
          <span>Только работа</span>
        </label>
        <p>Скрывает свободных героев, места отдыха и бытовые сцены. На карте остаются проекты и их рабочие бригады.</p>
        <label className="gx-city-preferences__check">
          <input type="checkbox" checked={prefs.thoughts} onChange={event => setCityPreferences({ thoughts: event.target.checked })} />
          <span>Облачка с репликами</span>
        </label>
        <label className="gx-city-preferences__check">
          <input type="checkbox" checked={prefs.speech} onChange={event => { setCityPreferences({ speech: event.target.checked }); setFeedback(''); unlockCityDialect(); }} />
          <span>Человеческая речь</span>
        </label>
        {prefs.speech && <div className="gx-city-preferences__choice">
          <label htmlFor={panelId+"-human-volume"}>Громкость русского голоса</label>
          <input id={panelId+"-human-volume"} type="range" min="0" max="100" value={prefs.humanVolume}
            aria-valuetext={prefs.humanVolume+"%"} onChange={event=>setCityPreferences({humanVolume:event.target.valueAsNumber})} />
          <output aria-hidden="true">{prefs.humanVolume}%</output>
        </div>}
        <p>{hasCityHumanRecordings() ? 'Русские реплики звучат из локальных записей ElevenLabs.' : 'Русские реплики пока доступны в облачках. Голоса появятся после добавления записей.'}</p>
        {(prefs.speech || prefs.fictional) && <div className="gx-city-preferences__choice">
          <label htmlFor={panelId + "-sample-hero"}>Чей голос послушать</label>
          <select id={panelId + "-sample-hero"} value={sampleHero ?? chief} onChange={event => { setSampleHero(event.target.value); setFeedback(''); }}>
            {CITY_CHIEFS.map(hero => <option key={hero.id} value={hero.id}>{hero.name}</option>)}
          </select>
        </div>}
        <button type="button" className="gx-btn gx-btn--quiet gx-city-preferences__test" disabled={!prefs.speech || prefs.humanVolume === 0 || !hasCityHumanRecordings()} onClick={() => void testVoice()}>Проверить голос</button>
        <label className="gx-city-preferences__check">
          <input type="checkbox" checked={prefs.sceneSounds} onChange={event => {
            setCityPreferences({sceneSounds:event.target.checked});
            unlockCityDialect();
          }} />
          <span>Музыка и звуки сцен</span>
        </label>
        {prefs.sceneSounds && <div className="gx-city-preferences__choice">
          <label htmlFor={panelId+"-scene-volume"}>Громкость звуков сцен</label>
          <input id={panelId+"-scene-volume"} type="range" min="0" max="100" value={prefs.sceneVolume}
            aria-valuetext={prefs.sceneVolume+"%"} onChange={event=>setCityPreferences({sceneVolume:event.target.valueAsNumber})} />
          <output aria-hidden="true">{prefs.sceneVolume}%</output>
        </div>}
        <button type="button" className="gx-btn gx-btn--quiet gx-city-preferences__test" disabled={!prefs.sceneSounds || prefs.sceneVolume === 0 || !hasCityDialectAudio()}
          onClick={() => void previewCityScene().then(result => setFeedback(result === 'spoken' ? 'Звучит мелодия танца.' :
            result === 'busy' ? 'Дождитесь окончания текущей реплики.' : 'Звук недоступен.'))}>Послушать танец</button>
        <label className="gx-city-preferences__check">
          <input type="checkbox" checked={prefs.fictional} onChange={event => { setCityPreferences({ fictional: event.target.checked }); setFeedback(''); unlockCityDialect(); }} />
          <span>Внутренняя речь · Сквора</span>
        </label>
        <p>Короткие мультяшные реакции из записей. «Тик-ви» — сверяем, «ву-па» — пускаем, «ва-ви» — готово.</p>
        <div className="gx-city-preferences__choice gx-city-preferences__slider">
          <label htmlFor={panelId + "-fictional-volume"}>Громкость внутренней речи</label>
          <input id={panelId + "-fictional-volume"} type="range" min="0" max="100" value={prefs.fictionalVolume}
            disabled={!prefs.fictional}
            aria-valuetext={prefs.fictionalVolume + "%"} onChange={event => { setCityPreferences({fictionalVolume:event.target.valueAsNumber}); setFeedback(''); }} />
          <output htmlFor={panelId + "-fictional-volume"} aria-hidden="true">{prefs.fictionalVolume}%</output>
        </div>
        <div className="gx-city-preferences__presets">
          <button type="button" className="gx-btn gx-btn--quiet" disabled={previewing || !prefs.fictional || prefs.fictionalVolume === 0 || !hasCityDialectAudio()}
            onClick={() => void testConversation()}>{previewing ? 'Разговор идёт…' : 'Послушать разговор'}</button>
          {previewing && <button type="button" className="gx-btn gx-btn--quiet" onClick={() => {
            previewRequest.current++; stopCityConversationPreview(); setPreviewing(false); setFeedback('Проба остановлена.');
          }}>Стоп</button>}
        </div>
        <button type="button" className="gx-btn gx-btn--quiet gx-city-preferences__test" disabled={!prefs.fictional || prefs.fictionalVolume === 0 || !hasCityDialectAudio()} onClick={() => void testDialect()}>Послушать сквору</button>
        {prefs.speech && prefs.fictional && hasCityHumanRecordings() && <p className="gx-city-preferences__feedback">
          <strong>Сквора и русский.</strong> Между собой герои болтают на Скворе. Русские записи комментируют работу и важные события. За раз звучит один голос.
        </p>}
        {feedback && <span className="gx-city-preferences__feedback" role="status">{feedback}</span>}
      </section>}
    </div>
  );
}
