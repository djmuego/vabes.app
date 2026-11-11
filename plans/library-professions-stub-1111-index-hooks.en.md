# LIBRARY-PROFESSIONS-STUB-1111 — minimal `app/index.html` hooks

Apply when merging this branch if `app/index.html` is not taken from the working tree that already includes these edits.

1. Mount panel (before `libraryPanelCatalog`):

```html
<div class="library-panel" id="libraryPanelProfessions" data-library-panel="professions" hidden></div>
```

2. End of `renderLibraryChrome` (after catalog panel visibility line):

```javascript
if(catalogPanel)catalogPanel.hidden=LIBRARY_UI.tab==='stacks'||LIBRARY_UI.tab==='professions';
try{globalThis.VabesLibraryProfessionsStub?.onChrome?.();}catch{}
```

3. End of `renderKnowledgeLibraryPage` (before closing `}`):

```javascript
try{globalThis.VabesLibraryProfessionsStub?.onPage?.();}catch{}
```

4. Module bootstrap (immediately before library tab `document.addEventListener('click'`):

```javascript
if(globalThis.VabesFeatures?.libraryProfessionsStub!==false){
 globalThis.VabesFeatures=Object.assign(globalThis.VabesFeatures||{},{libraryProfessionsStub:true});
 import("./lib/library-professions-stub-ui.mjs").then(m=>m.registerLibraryProfessionsStub({lang:()=>LANG,$,esc,getLibUi:()=>LIBRARY_UI})).catch(()=>{});
}
```

Automator: `node .tmp/patch-library-professions-index.mjs app/index.html`
