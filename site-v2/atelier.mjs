/* "Character in every movement" — the owner-approved mascot preview, rebuilt as a site section.
   Uses the real app engine: widget/vabes-owl.js + app/mascot/theme-motion.js. Demo only: no network, no work started. */
import { tx, esc } from './shell.mjs';
import { displayCharacterNames } from '../site/content/team-picker.mjs';
import { ATELIER_PROFESSIONS } from './atelier-professions.mjs';

const MOODS = [
  ['calm', 'Calm', 'Спокойствие', 'Move the pointer. The eyes lead; the head gently follows.', 'Подведите курсор. Глаза ведут, голова мягко следует.'],
  ['working', 'Working', 'Работа', 'Focused on work. An icon appears only for a confirmed step.', 'Внимание к работе. Значок — только для подтверждённого этапа.'],
  ['thinking', 'Thinking', 'Размышление', 'A small curious head tilt — no sharp turns.', 'Небольшой наклон головы — без резких поворотов.'],
  ['attention', 'Question', 'Вопрос', 'A person is needed. The question stays the main thing.', 'Нужен человек. Текст вопроса остаётся главным.'],
  ['happy', 'Joy', 'Радость', 'A short warm reaction to a good result.', 'Тёплая короткая реакция на хороший результат.'],
  ['new-answer', 'New answer', 'Новый ответ', 'An answer was recorded. A short hop on the perch.', 'Записан ответ. Короткий прыжок на жёрдочке.'],
  ['resting', 'Resting', 'Отдых', 'Slow breathing and sleepy eyes.', 'Медленное дыхание и прикрытые глаза.'],
  ['offline', 'Offline', 'Нет связи', 'Quietly waiting for a connection.', 'Спокойное ожидание связи без тревожного шума.']
];
const ACTIVITIES = [
  ['planning', 'Planning', 'Планирование', 'working'], ['analysis', 'Analysis', 'Анализ', 'thinking'], ['coding', 'Coding', 'Код', 'working'],
  ['architecture', 'Architecture', 'Архитектура', 'thinking'], ['testing', 'Testing', 'Тесты', 'working'], ['debugging', 'Debugging', 'Отладка', 'thinking'],
  ['review', 'Review', 'Ревью', 'working'], ['documentation', 'Docs', 'Документация', 'working'], ['waiting', 'Limit', 'Лимит', 'thinking'],
  ['owner-decision', 'Your answer', 'Ваш ответ', 'attention']
];

function professionCard(prof, lang, t, i) {
 const name=prof.nameEn,role=t(prof.roleEn,prof.roleRu);
 return `<button type="button" class="appearance appearance--${prof.accent} appearance--${prof.group}" role="radio" aria-checked="${i===0}" data-profession="${prof.id}" data-hero="${prof.heroId}" data-team-group="${prof.group}" data-rank="${prof.rank}" data-seniority="${prof.seniority}" data-hierarchy-level="${prof.hierarchyLevel}"><img class="team-thumb" src="${prof.art}" width="68" height="68" alt="" loading="lazy"><b>${name}<span class="team-initial">${prof.initial}</span></b><em class="appearance-role">${role}</em><span class="team-group">${esc(t(prof.rankLabelEn,prof.rankLabelRu))}</span></button>`;
}

export function atelier(lang,{number=''}={}){
 const t=(en,ru)=>tx(lang,en,ru),first=ATELIER_PROFESSIONS[0],shown=value=>esc(displayCharacterNames(value,ATELIER_PROFESSIONS));
 return `<section class="section atelier-section" id="character"><div class="wrap">
  <div class="section-head section-head--row"><div class="reveal"><p class="eyebrow">${number?number+' · ':''}${t('Nine characters. One team.','Девять персонажей. Одна команда.')}</p><h2>${t('Character in every movement.','Характер в каждом движении.')}</h2></div><p class="lead reveal">${t('Meet the nine characters in the current lineup. More looks and creatures will appear over time. A character keeps their name and personality when their look changes.','Сейчас в команде девять персонажей. Со временем появятся новые герои и образы. Если персонаж меняет облик, его имя и характер остаются с ним.')}</p></div>
  <div class="companion-picker" data-atelier data-lang="${lang}">
   <section class="atelier companion-choose reveal" data-companion-section="choose" aria-label="${t('Choose your companion','Выбор спутника')}">
    <div class="atelier-stage">
     <div class="atelier-caption"><span class="pulse" aria-hidden="true"></span>${t('Your companion','Ваш спутник')}</div>
     <div class="atelier-figure" data-atelier-figure><span class="atelier-thought" data-atelier-thought hidden><img alt="" width="44" height="44"><span></span></span><vabes-owl data-atelier-owl lang="${lang}" size="320" motion="off" sound="off" grounded></vabes-owl><span class="atelier-perch" aria-hidden="true"></span><img class="team-reference" data-team-reference width="320" height="320" alt="" hidden></div>
     <div class="companion-stage-identity"><h3 class="atelier-state" data-atelier-title>${esc(first.nameEn)}</h3><p class="atelier-detail" data-atelier-detail>${esc(t(first.roleEn,first.roleRu))}</p></div>
     <div class="team-reference-views" data-team-reference-views hidden><button class="chip-btn" type="button" data-team-view="master" aria-pressed="true">${t('Character','Персонаж')}</button><button class="chip-btn" type="button" data-team-view="turnaround" aria-pressed="false">${t('Four views','Четыре ракурса')}</button></div>
     <p class="team-model-status" data-team-status>${t('2D character','2D-персонаж')}</p>
     <div class="atelier-actions"><button type="button" class="chip-btn" data-atelier-pause aria-pressed="false">${t('Pause','Пауза')}</button><button type="button" class="chip-btn" data-atelier-hop>${t('Hop','Подпрыгнуть')}</button><button type="button" class="chip-btn" data-atelier-look>${t('Look up','Посмотреть вверх')}</button></div>
    </div>
    <div class="atelier-panel">
     <div class="companion-roster-heading"><p class="eyebrow">${t('01 · Your choice','01 · Ваш выбор')}</p><div class="team-style-row" role="group" aria-label="${t('Appearance','Облик')}"><button type="button" class="chip-btn" data-team-style="2d" aria-pressed="true">2D</button><button type="button" class="chip-btn" data-team-style="3d-reference" aria-pressed="false">${t('3D · reference','3D · референс')}</button></div></div>
     <p class="atelier-label">${t('The main team','Основной состав')}</p>
     <div class="appearance-grid appearance-grid--team team-main-formation" data-team-main role="radiogroup" aria-label="${t('Main team · six characters','Основной состав · шесть персонажей')}">${ATELIER_PROFESSIONS.filter(p=>p.group==='main').sort((a,b)=>a.rank-b.rank).map((p,i)=>professionCard(p,lang,t,i)).join('')}</div>
     <p class="atelier-label team-reserve-heading">${t('Three younger companions','Три младших спутника')}</p><div class="team-reserve-list" data-team-reserve role="radiogroup" aria-label="${t('Reserve team · three characters','Резерв · три персонажа')}">${ATELIER_PROFESSIONS.filter(p=>p.group==='reserve').sort((a,b)=>a.rank-b.rank).map(p=>professionCard(p,lang,t,1)).join('')}</div>
     <a class="link-arrow companion-next" href="#companion-meet" data-team-meet-link>${t('Meet '+first.nameEn,'Познакомиться с '+first.nameEn)} ↓</a>
    </div>
    <details class="companion-motion-drawer" data-team-motion-controls><summary>${t('A little movement and personality','Немного движения и характера')}</summary><div class="companion-motion-content"><div><p class="atelier-label">${t('Mood','Настроение')}</p><div class="mood-row" role="group" aria-label="${t('States to preview','Состояния для просмотра')}">${MOODS.map(([id,en,ru,den,dru],i)=>`<button type="button" class="chip-btn" data-mood="${id}" data-detail-en="${den}" data-detail-ru="${dru}" aria-pressed="${i===0}">${t(en,ru)}</button>`).join('')}</div></div><div><p class="atelier-label">${t('Little signals','Маленькие сигналы')}</p><div class="activity-row">${ACTIVITIES.map(([id,en,ru,mood])=>`<button type="button" class="activity" data-activity="${id}" data-activity-mood="${mood}" aria-pressed="false" title="${t(en,ru)}"><img src="/assets/activity/${id}-192.webp" width="44" height="44" alt="" loading="lazy" decoding="async"><span>${t(en,ru)}</span></button>`).join('')}</div></div></div></details>
   </section>
   <section class="companion-meet reveal" id="companion-meet" data-companion-section="meet" aria-labelledby="companion-meet-heading">
    <header class="companion-meet-heading"><p class="eyebrow">${t('02 · A little closer','02 · Познакомимся ближе')}</p><h3 id="companion-meet-heading">${t('Meet','Это')} <span data-team-meet-name>${esc(first.nameEn)}</span>.</h3></header>
    <div class="companion-meet-grid">
     <article class="companion-meet-card companion-profile"><h4>${t('Character & specialty','Характер и специализация')}</h4><div class="companion-profile-inner"><div class="companion-profile-meta"><p class="team-selected-rank" data-team-rank>${esc(t(first.rankLabelEn,first.rankLabelRu))}</p><p class="team-selected-role" data-team-role>${esc(t(first.roleEn,first.roleRu))}</p><div class="appearance-skills" data-team-skills>${(lang==='ru'?first.skillsRu:first.skillsEn).map(value=>'<i>'+esc(value)+'</i>').join('')}</div></div><div class="companion-profile-personality"><p class="team-character-motto" data-team-motto>${shown(t(first.mottoEn,first.mottoRu))}</p><p class="team-character-story" data-team-story>${shown(t(first.storyEn,first.storyRu))}</p></div></div></article>
     <article class="companion-meet-card companion-greeting"><h4>${t('A proper hello','Личное приветствие')}</h4><blockquote class="team-greeting-caption" data-team-greeting-caption>${shown(t(first.greetingEn,first.greetingRu))}</blockquote><div class="team-greeting-actions"><button type="button" class="chip-btn" data-team-greeting-replay>${t('Listen again','Послушать')}</button><button type="button" class="chip-btn" data-team-greeting-mute aria-pressed="false">${t('Mute','Без звука')}</button></div><p class="team-greeting-state" data-team-greeting-state role="status" aria-live="polite">${t('A short introduction, just for you.','Короткое знакомство — одним нажатием.')}</p></article>
     <article class="companion-meet-card companion-choice"><p class="eyebrow">${t('Your companion','Ваш спутник')}</p><h4 data-team-choice-name>${esc(first.nameEn)}</h4><p class="companion-choice-copy">${t('Choose the character you would like to have by your side. You can change your mind any time.','Выберите того, с кем хочется работать рядом. Поменять решение можно в любой момент.')}</p><div class="team-save-actions"><button type="button" class="chip-btn companion-choose-button" data-team-save>${t('Choose '+first.nameEn,'Выбрать '+first.nameEn)}</button><button type="button" class="companion-cancel" data-team-cancel>${t('Cancel selection','Отменить выбор')}</button></div><p class="team-choice-feedback" data-team-feedback role="status"></p><p class="companion-choice-scope">${t('Saved in this browser on the Vabes website. Choose your app companion separately in Vabes settings.','Выбор сохранится в этом браузере на сайте Vabes. Спутник в приложении выбирается в настройках Vabes.')}</p></article>
    </div>
   </section>
  </div>
 </div></section>`;
}
