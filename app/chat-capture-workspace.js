/* Bridge the bounded capture composer to the existing named planning chat. No iframe DOM access. */
(() => {
  function install({ token, current, prepareChat, readMessages, saveMessages, render, onStatus = () => {} }) {
    let controller, selected, selectedCapability=null, selectedKey='', pendingKey='', failedKey='', epoch=0, disposed=false, scheduled=false;
    const views = new Map();
    // One image staged per chat until the owner sends; it reuses the same /api/chat-image transport as tab capture.
    const staged = new Map();
    const C = globalThis.VabesChatCaptureCore;
    const text = error => globalThis.VabesChatCapture.statusText(error);
    function release(scope) { const item=staged.get(scope); if(item){URL.revokeObjectURL(item.url);staged.delete(scope);} }
    async function renderPng(bitmap, width, height) {
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      canvas.getContext('2d').drawImage(bitmap,0,0,width,height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=canvas.height=0;
      if(!blob)throw C.fail('invalid-image');
      const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(C.fail('invalid-image'));reader.readAsDataURL(blob);});
      return {blob,base64,size:blob.size};
    }
    const keyOf = value => value ? JSON.stringify([value.project,value.thread,value.chatId,value.channel]) : '';
    const scopeOf = value => value ? JSON.stringify([value.project,value.thread,value.chatId]) : '';
    function status(text) {
      const node=document.querySelector('[data-chats-browser-status]');if(node&&node.textContent!==text)node.textContent=text;
      onStatus(text);
    }
    async function request(route, destination, body) {
      const url=new URL('/api/chat-image/'+route,location.origin);
      if(!body)url.searchParams.set('destination',JSON.stringify(destination));
      const response=await fetch(url,{method:body?'POST':'GET',headers:{'x-loops-token':token,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});
      const value=await response.json();if(!response.ok)throw new Error(value.error || 'image-integration-unavailable');return value;
    }
    function merge(receipts, destination) {
      const now=current();if(scopeOf(now)!==scopeOf(destination))return;
      const original=readMessages(now), rows=new Map(original.map(row=>[row.id,row]));
      for(const receipt of receipts)for(const entry of [receipt.message,receipt.assistant])if(entry){
        const previous=rows.get(entry.id);
        rows.set(entry.id,{...previous,...entry,at:typeof entry.at==='number'?entry.at:Date.parse(entry.at)});
      }
      const merged=[...rows.values()].sort((a,b)=>Number(a.at)-Number(b.at)||String(a.id).localeCompare(String(b.id)));
      if(JSON.stringify(original)!==JSON.stringify(merged)) {
        if(saveMessages(now,merged)===false){status('Изображение сохранено на сервере. Локальная история пока недоступна.');return;}
        render();
      }
      paint();
    }
    function paint() {
      for(const [host,view] of views)if(!host.isConnected){view.dispose();views.delete(host);}
      const identity=current();if(!identity || !selected || scopeOf(identity)!==scopeOf(selected))return;
      for(const row of readMessages(identity)){
        if(row.kind!=='image'||!row.attachment?.id)continue;
        const bubble=document.querySelector('[data-chat-msg-id="'+CSS.escape(row.id)+'"]');if(!bubble)continue;
        let host=bubble.querySelector('[data-capture-image]');
        if(!host){const body=bubble.querySelector('.vabes-chat-msg-body');if(!body)continue;host=document.createElement('div');host.className=body.className;host.dataset.captureImage='1';body.replaceWith(host);}
        if(!views.has(host))views.set(host,VabesChatCaptureMessage.mount(host,{message:row,destination:selected,token}));
      }
    }
    async function prepare(identity,key) {
      const own=++epoch;pendingKey=key;
      try{
        await prepareChat(identity);
        if(disposed||keyOf(current())!==key||own!==epoch)return;
        const result=await request('selection',null,{project:identity.project,thread:identity.thread,chatId:identity.chatId,channel:identity.channel});
        if(disposed||keyOf(current())!==key||own!==epoch)return;
        selected=result.destination;selectedKey=key;selectedCapability=result.capability;
        if(!result.capability.supported)status('Изображения не поддерживаются этим подключением. Можно подготовить фрагмент и выбрать подключение позже.');
        const history=await request('history',selected);
        if(!disposed&&own===epoch)merge(history.receipts || [],selected);
      }catch{
        if(own===epoch){selected=null;selectedKey='';failedKey=key;status('Не удалось связать снимок с чатом. Нажмите «Снимок», чтобы повторить подключение.');}
      }finally{
        if(own===epoch){pendingKey='';sync();}
      }
    }
    function composerForm() { return document.querySelector('[data-chats-hub] [data-planning-form]') || document.querySelector('[data-planning-form]'); }
    function paintChip() {
      const identity=current(), item=identity&&staged.get(scopeOf(identity)), form=composerForm();
      const chip=form?.querySelector('[data-composer-image]');
      if(!item||!form){chip?.remove();return;}
      if(chip&&chip.dataset.id===item.requestId&&chip.dataset.busy===String(!!item.sending))return;
      chip?.remove();
      const node=document.createElement('div');node.dataset.composerImage='1';node.dataset.id=item.requestId;node.dataset.busy=String(!!item.sending);
      node.style.cssText='display:flex;align-items:center;gap:8px;margin:0 0 6px;padding:4px 8px;border:1px solid var(--line,#353535);border-radius:8px;font-size:12px;color:var(--mut,#a7a59f)';
      const thumb=document.createElement('img');thumb.src=item.url;thumb.alt='Изображение для отправки';thumb.tabIndex=0;thumb.setAttribute('role','button');thumb.setAttribute('aria-label','Открыть изображение полностью');
      thumb.style.cssText='width:40px;height:40px;object-fit:cover;border-radius:6px;cursor:zoom-in';
      const open=()=>VabesChatCaptureMessage.openFull(item.png.blob,thumb);
      thumb.addEventListener('click',open);thumb.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open();}});
      const label=document.createElement('span');label.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      label.textContent=item.name+' · '+item.png.width+'×'+item.png.height;
      const remove=document.createElement('button');remove.type='button';remove.textContent='Убрать';remove.disabled=!!item.sending;
      remove.style.cssText='border:1px solid var(--line,#353535);border-radius:6px;padding:2px 8px;background:transparent;color:inherit;font:inherit;cursor:pointer';
      remove.addEventListener('click',()=>{release(scopeOf(identity));paintChip();});
      node.append(thumb,label,remove);form.prepend(node);
    }
    async function stage(file) {
      const identity=current();
      if(!identity){status(text(C.fail('destination-unavailable')));return;}
      const scope=scopeOf(identity);
      if(selected&&selectedKey===keyOf(identity)&&selectedCapability&&!selectedCapability.supported){status(text(C.fail(selectedCapability.error||'image-input-unsupported')));return;}
      try{
        const png=await C.encodePng(file,{createBitmap:blob=>createImageBitmap(blob),render:renderPng});
        if(disposed||scopeOf(current())!==scope)return;
        release(scope);
        staged.set(scope,{name:file.name||'image.png',png,url:URL.createObjectURL(png.blob),requestId:crypto.randomUUID(),sending:false});
        status('Изображение готово. Напишите вопрос и отправьте.');paintChip();
      }catch(error){status(text(error));}
    }
    async function sendStaged(form, item, identity) {
      if(item.sending)return;
      const scope=scopeOf(identity), key=keyOf(identity), field=form.querySelector('[data-planning-input]');
      const comment=String(field?.value||'').trim().slice(0,4000);
      item.sending=true;paintChip();
      try{
        if(!selected||selectedKey!==key)throw C.fail('destination-unavailable');
        const api=globalThis.VabesChatCapture.api;
        // The route revision drifts while the composer is open. Re-pin it now, but only when the owner-visible channel and model are unchanged.
        const fresh=await request('selection',null,{project:identity.project,thread:identity.thread,chatId:identity.chatId,channel:identity.channel});
        if(disposed||keyOf(current())!==key)throw C.fail('destination-changed');
        if(fresh.destination?.channel!==selected.channel||fresh.destination?.model!==selected.model)throw C.fail('destination-changed');
        selected=fresh.destination;selectedCapability=fresh.capability;
        const destination=selected;
        const capability=await api(token,'capability',destination);
        if(!capability.supported)throw C.fail(capability.error||'image-input-unsupported');
        if(disposed||keyOf(current())!==key)throw C.fail('destination-changed');
        status('Отправляем изображение…');
        const result=await api(token,'send',destination,{requestId:item.requestId,destination,comment,context:C.safeContext({section:'chats'}),image:{mime:'image/png',base64:item.png.base64}});
        if(result.requestId!==item.requestId)throw C.fail('delivery-unknown');
        merge([result],destination);
        if(result.state==='delivered'){
          release(scope);
          // merge() re-renders the composer, so the original field node is detached: clear the live one.
          const live=composerForm()?.querySelector('[data-planning-input]');
          if(live&&live.value&&keyOf(current())===key){live.value='';live.dispatchEvent(new Event('input',{bubbles:true}));}
          status('Изображение отправлено в чат.');
        }else{release(scope);status(text(C.fail('delivery-unknown')));}
      }catch(error){
        // Draft text and staged image stay put. Re-sending reuses the same request ID, so the server never dispatches twice.
        status(text(error));
      }finally{const live=staged.get(scope);if(live===item){item.sending=false;}paintChip();}
    }
    const picked=event=>{
      const input=event.target;if(!input?.matches?.('[data-planning-file]'))return;
      const file=input.files?.[0];if(!C.isImageFile(file)||!current())return; // text files keep the existing path
      event.stopImmediatePropagation();input.value='';void stage(file);
    };
    const pasted=event=>{
      if(!event.target?.matches?.('[data-planning-input]')||!current())return;
      const file=C.imageFileFromClipboard(event.clipboardData);if(!file)return; // plain text paste is untouched
      event.preventDefault();void stage(file);
    };
    const submitted=event=>{
      const form=event.target;if(!form?.matches?.('[data-planning-form]'))return;
      const identity=current(),item=identity&&staged.get(scopeOf(identity));if(!item)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(form.querySelector('[data-planning-file-label]')){status('Уберите текстовый файл или изображение: за раз отправляется что-то одно.');return;}
      void sendStaged(form,item,identity);
    };
    document.addEventListener('change',picked,true);document.addEventListener('paste',pasted,true);document.addEventListener('submit',submitted,true);
    function sync(allowPrepare=true) {
      if(disposed)return;
      paintChip();
      const identity=current(), key=keyOf(identity);
      const button=document.querySelector('[data-chats-workspace-view="browser"]:not([hidden]) [data-chats-browser-capture]');
      controller?.destinationChanged();paint();
      if(!identity)return;
      if(allowPrepare&&selectedKey!==key&&pendingKey!==key&&failedKey!==key){status('Подготавливаем привязку к чату…');void prepare(identity,key);}
      if(!button)return;
      button.title='Выбрать область вкладки';button.setAttribute('aria-label',button.title);
      const label=button.querySelector('span');if(label&&label.textContent!=='Снимок')label.textContent='Снимок';
      if(!controller)controller=VabesChatCapture.mount({button,token,
        getDestination:()=>{if(!selected||selectedKey!==keyOf(current()))throw VabesChatCaptureCore.fail('destination-unavailable');return selected;},
        getDestinationLabel:()=>current()?.label || 'Закреплённый чат',getContext:()=>({section:'chats'}),
        onStatus:status,onMessage:receipt=>merge([receipt],receipt.destination),
      });
      else controller.rebind(button);
      button.disabled=controller.active || (selectedKey!==key && failedKey!==key);
    }
    const observer=new MutationObserver(()=>{if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;sync();});}});
    observer.observe(document.body,{childList:true,subtree:true});
    const changed=event=>{if(event.type==='change'&&!event.target?.matches?.('[data-planning-channel],[data-planning-model],[data-chats-project-select]'))return;selectedKey='';failedKey='';sync();};
    const retry=event=>{if(event.target.closest?.('[data-chats-browser-capture]')&&failedKey===keyOf(current())){event.preventDefault();event.stopImmediatePropagation();failedKey='';sync();}};
    document.addEventListener('click',retry,true);
    document.addEventListener('change',changed);window.addEventListener('storage',changed);
    const interval=setInterval(()=>{if(selected && !controller?.active){selectedKey='';sync();}},60000);
    sync();
    return {sync,dispose(){disposed=true;epoch++;observer.disconnect();clearInterval(interval);controller?.dispose();for(const view of views.values())view.dispose();views.clear();for(const scope of [...staged.keys()])release(scope);document.removeEventListener('change',picked,true);document.removeEventListener('paste',pasted,true);document.removeEventListener('submit',submitted,true);document.removeEventListener('click',retry,true);document.removeEventListener('change',changed);window.removeEventListener('storage',changed);}};
  }
  globalThis.VabesChatCaptureWorkspace=Object.freeze({install});
})();
