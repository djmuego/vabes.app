/* Bridge the bounded capture composer to the existing named planning chat. No iframe DOM access. */
(() => {
  function install({ token, current, prepareChat, readMessages, saveMessages, render, onStatus = () => {} }) {
    let controller, selected, selectedKey='', pendingKey='', failedKey='', epoch=0, disposed=false, scheduled=false;
    const views = new Map();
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
        selected=result.destination;selectedKey=key;
        if(!result.capability.supported)status('Изображения не поддерживаются этим подключением. Можно подготовить фрагмент и выбрать подключение позже.');
        const history=await request('history',selected);
        if(!disposed&&own===epoch)merge(history.receipts || [],selected);
      }catch{
        if(own===epoch){selected=null;selectedKey='';failedKey=key;status('Не удалось связать снимок с чатом. Нажмите «Снимок», чтобы повторить подключение.');}
      }finally{
        if(own===epoch){pendingKey='';sync();}
      }
    }
    function sync(allowPrepare=true) {
      if(disposed)return;
      const identity=current(), key=keyOf(identity);
      const button=document.querySelector('[data-chats-workspace-view="browser"]:not([hidden]) [data-chats-browser-pick]');
      controller?.destinationChanged();paint();
      if(!identity)return;
      if(allowPrepare&&selectedKey!==key&&pendingKey!==key&&failedKey!==key){status('Подготавливаем привязку к чату…');void prepare(identity,key);}
      if(!button)return;
      button.dataset.captureReady='1';button.title='Выбрать область вкладки';button.setAttribute('aria-label',button.title);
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
    const retry=event=>{if(event.target.closest?.('[data-chats-browser-pick]')&&failedKey===keyOf(current())){event.preventDefault();event.stopImmediatePropagation();failedKey='';sync();}};
    document.addEventListener('click',retry,true);
    document.addEventListener('change',changed);window.addEventListener('storage',changed);
    const interval=setInterval(()=>{if(selected && !controller?.active){selectedKey='';sync();}},60000);
    sync();
    return {sync,dispose(){disposed=true;epoch++;observer.disconnect();clearInterval(interval);controller?.dispose();for(const view of views.values())view.dispose();views.clear();document.removeEventListener('click',retry,true);document.removeEventListener('change',changed);window.removeEventListener('storage',changed);}};
  }
  globalThis.VabesChatCaptureWorkspace=Object.freeze({install});
})();
