# UI-ARCH-MODE — move «Режим архитектора · подтверждённой передачи пока нет» out of the projects header (owner 01.11) — P1

Owner: next to the projects block, top right, there is the «Посмотреть работу» button and the line «Режим архитектора · подтверждённой передачи пока нет». The status line is in the wrong place.
Architect assumption (owner may override): «Посмотреть работу» stays where it is (top-right action of the projects block). The architect-mode status moves into the header as a compact status chip next to the Quiet-mode/team-mode controls:
- chip text: «Архитектор: Codex · передача ✓» / «Архитектор: передача не подтверждена» (EN equivalents); colour: neutral when confirmed, amber when not;
- click → popover with the full text, current architect lane, last handoff time and a link to the BOARD line;
- remove the long sentence from the projects header; nothing else changes in the projects block.
PASS: screenshots at 1280/1600 (RU/EN, dark/light) show the projects header with only its title and «Посмотреть работу»; chip states covered by a unit test; keyboard accessible. Shared files (app/index.html): exact claim, branch only.
