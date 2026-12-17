(() => {
  const $ = id => document.getElementById(id);
  const stage = $('map-stage'), world = $('map-world'), img = $('zone-map'), markersEl = $('markers');
  const STORAGE = 'stalzone-map-observations-v1';
  let observations = safeLoad(), scale = 1, x = 0, y = 0, drag = null, pendingPoint = null, selectedId = null, routeIds = [], addingObservation = false, customMapUrl = null;
  let history = [];
  let wikiObjects = safeWikiLoad();
  const wikiLayerState = {stash:true,event:true,mutant:true,camp:true,wikiAnomaly:true,shelter:true,contamination:true};
  const WIKI_STORAGE='stalzone-wiki-map-objects-v1';
  function safeWikiLoad(){try{const v=JSON.parse(localStorage.getItem(WIKI_STORAGE)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}
  const layerState = {artifact:true, anomaly:true, location:true, other:true};
  function safeLoad(){ try { const v=JSON.parse(localStorage.getItem(STORAGE)||'[]'); return Array.isArray(v)?v:[]; } catch { return []; } }
  function persist(){ localStorage.setItem(STORAGE, JSON.stringify(observations)); render(); }
  function clampPosition(){
    if(!img.naturalWidth)return;
    const sw=stage.clientWidth, sh=stage.clientHeight, mw=img.naturalWidth*scale, mh=img.naturalHeight*scale;
    x=mw<=sw?(sw-mw)/2:Math.min(0,Math.max(sw-mw,x));
    y=mh<=sh?(sh-mh)/2:Math.min(0,Math.max(sh-mh,y));
  }
  function transform(){clampPosition();world.style.transform=`translate(${x}px,${y}px) scale(${scale})`;$('zoom-value').textContent=Math.round(scale*100)+'%';const frame=document.querySelector('.mini-frame');if(frame&&img.naturalWidth){frame.style.left=Math.max(0,Math.min(100,(-x/scale/img.naturalWidth)*100))+'%';frame.style.top=Math.max(0,Math.min(100,(-y/scale/img.naturalHeight)*100))+'%';frame.style.width=Math.max(2,Math.min(100,(stage.clientWidth/scale/img.naturalWidth)*100))+'%';frame.style.height=Math.max(2,Math.min(100,(stage.clientHeight/scale/img.naturalHeight)*100))+'%';}}
  function fit(){if(!img.naturalWidth)return;const s=Math.min(stage.clientWidth/img.naturalWidth,stage.clientHeight/img.naturalHeight);scale=s;x=(stage.clientWidth-img.naturalWidth*s)/2;y=(stage.clientHeight-img.naturalHeight*s)/2;transform();}
  img.addEventListener('load',()=>{$('map-empty').hidden=true;fit();$('mini-map-image').src=img.src;});
  img.addEventListener('error',()=>{$('map-empty').textContent='Не удалось загрузить карту. Выберите другое изображение.';$('map-empty').hidden=false;});
  if(img.complete&&img.naturalWidth){$('map-empty').hidden=true;fit();}
  const DB_NAME='stalzone-map-storage',DB_STORE='maps';
  function mapDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(DB_STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
  async function saveCustomMap(blob){const db=await mapDB();await new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).put(blob,'custom-map');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
  async function restoreCustomMap(){try{const db=await mapDB();const blob=await new Promise((resolve,reject)=>{const req=db.transaction(DB_STORE).objectStore(DB_STORE).get('custom-map');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});db.close();if(blob){customMapUrl=URL.createObjectURL(blob);img.src=customMapUrl;$('mini-map-image').src=customMapUrl;$('map-title').textContent='Пользовательская карта';}}catch(err){console.warn('Не удалось восстановить пользовательскую карту',err);}}
  $('mini-map').onclick=e=>{if(!img.naturalWidth)return;const r=e.currentTarget.getBoundingClientRect();const px=(e.clientX-r.left)/r.width*img.naturalWidth,py=(e.clientY-r.top)/r.height*img.naturalHeight;x=stage.clientWidth/2-px*scale;y=stage.clientHeight/2-py*scale;transform();};
  $('upload-map').onclick=()=>$('map-file').click();
  $('map-file').addEventListener('change',async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){alert('Выберите файл изображения.');e.target.value='';return;}if(file.size>25*1024*1024){alert('Размер карты не должен превышать 25 МБ.');e.target.value='';return;}try{const testUrl=URL.createObjectURL(file);const probe=new Image();probe.onload=async()=>{try{await saveCustomMap(file);if(customMapUrl)URL.revokeObjectURL(customMapUrl);customMapUrl=testUrl;img.src=customMapUrl;$('mini-map-image').src=customMapUrl;$('map-title').textContent=file.name.split('.').slice(0,-1).join('.').slice(0,30)||'Пользовательская карта';addingObservation=false;$('coord-readout').textContent='Загружена пользовательская карта';}catch(err){URL.revokeObjectURL(testUrl);alert('Не удалось сохранить карту в браузере.');}};probe.onerror=()=>{URL.revokeObjectURL(testUrl);alert('Не удалось прочитать это изображение.');};probe.src=testUrl;}catch(err){alert('Не удалось загрузить карту.');}e.target.value='';});
  restoreCustomMap();
  if('ResizeObserver'in window){new ResizeObserver(()=>{if(img.naturalWidth)transform();}).observe(stage);}
  function zoom(factor,cx=stage.clientWidth/2,cy=stage.clientHeight/2){const min=Math.min(stage.clientWidth/img.naturalWidth,stage.clientHeight/img.naturalHeight);const next=Math.max(min,Math.min(8,scale*factor));const k=next/scale;x=cx-(cx-x)*k;y=cy-(cy-y)*k;scale=next;transform();}
  $('zoom-in').onclick=()=>zoom(1.25); $('zoom-out').onclick=()=>zoom(.8); $('fit-map').onclick=fit;
  $('fullscreen').onclick=()=>{if(!document.fullscreenElement)stage.requestFullscreen?.();else document.exitFullscreen?.();};
  stage.addEventListener('wheel',e=>{e.preventDefault();const r=stage.getBoundingClientRect();zoom(e.deltaY<0?1.12:.89,e.clientX-r.left,e.clientY-r.top);},{passive:false});
  function pointAt(clientX,clientY){const r=world.getBoundingClientRect();return {x:(clientX-r.left)/(img.naturalWidth*scale),y:(clientY-r.top)/(img.naturalHeight*scale)};}
  function finishDrag(e,allowPick=true){
    if(!drag)return;
    if(e.pointerId!==undefined&&e.pointerId!==drag.pointerId)return;
    const active=drag; drag=null;
    try{if(stage.hasPointerCapture(active.pointerId))stage.releasePointerCapture(active.pointerId);}catch{}
    if(allowPick&&!active.moved&&addingObservation&&img.naturalWidth){
      const p=pointAt(e.clientX,e.clientY);
      if(p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1){pendingPoint=p;addingObservation=false;stage.style.cursor='grab';$('picked-coord').textContent=`Позиция: ${Math.round(p.x*1000)/10}% / ${Math.round(p.y*1000)/10}%`;$('observation-dialog').showModal();}
    }
  }
  stage.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||(e.button!==undefined&&e.button!==0))return;
    if(e.target.closest('.marker'))return;
    drag={pointerId:e.pointerId,sx:e.clientX,sy:e.clientY,x,y,moved:false};
    try{stage.setPointerCapture(e.pointerId);}catch{}
  });
  stage.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointerId)return;
    const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    x=drag.x+dx;y=drag.y+dy;transform();
    if(img.naturalWidth){const p=pointAt(e.clientX,e.clientY);$('coord-readout').textContent=p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1?`Координаты карты: ${Math.round(p.x*1000)/10}% / ${Math.round(p.y*1000)/10}%`:'Координаты: —';}
  });
  stage.addEventListener('pointerup',e=>finishDrag(e,true));
  stage.addEventListener('pointercancel',e=>finishDrag(e,false));
  stage.addEventListener('lostpointercapture',e=>{if(drag&&e.pointerId===drag.pointerId)finishDrag(e,false);});
  window.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.pointerId)finishDrag(e,true)});
  window.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.pointerId)finishDrag(e,false)});
  window.addEventListener('blur',()=>{if(drag)finishDrag({clientX:0,clientY:0},false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&drag)finishDrag({clientX:0,clientY:0},false);});
  function removeObservation(id){
    const item=observations.find(o=>o.id===id);if(!item)return;
    if(!confirm(`Удалить метку «${item.title}»?`))return;
    observations=observations.filter(o=>o.id!==id);if(selectedId===id)selectedId=null;routeIds=routeIds.filter(v=>v!==id);persist();
  }
  function editObservation(id){
    const item=observations.find(o=>o.id===id);if(!item)return;
    const title=prompt('Название метки:',item.title);if(title===null)return;
    const clean=title.trim();if(!clean){alert('Название не может быть пустым.');return;}
    const note=prompt('Комментарий к метке:',item.note||'');if(note===null)return;
    item.title=clean;item.note=note.trim();persist();
  }
  function render(){
    markersEl.innerHTML='';const q=$('search-observations').value.toLowerCase();
    wikiObjects.forEach(o=>{
      const wikiQuery=($('search-wiki-objects')?.value||'').trim().toLowerCase();
      if(!wikiLayerState[o.category]|| (wikiQuery&&!`${o.title||''} ${o.description||''} ${o.name||''}`.toLowerCase().includes(wikiQuery)))return;
      const el=document.createElement('button');el.className='wiki-marker wiki-'+o.category;el.style.left=(o.x*100)+'%';el.style.top=(o.y*100)+'%';el.title=o.title;el.setAttribute('aria-label',o.title);
      el.onclick=e=>{e.stopPropagation();$('wiki-card-title').textContent=o.title||o.name||'Без названия';$('wiki-card-description').textContent=o.description||'Описание для этого объекта отсутствует в источнике.';$('wiki-object-card').hidden=false;$('coord-readout').textContent=(o.title||o.name||'Объект')+(o.description?' — '+o.description:'');};
      markersEl.append(el);
    });
    observations.forEach(o=>{
      if(!layerState[o.category])return;
      if(q&&!`${o.title} ${o.note} ${o.category}`.toLowerCase().includes(q))return;
      const el=document.createElement('button');el.className='marker'+(o.id===selectedId?' selected':'');el.style.left=(o.x*100)+'%';el.style.top=(o.y*100)+'%';el.title=o.title;el.setAttribute('aria-label',o.title);
      el.onclick=e=>{e.stopPropagation();selectedId=o.id;render();};markersEl.append(el);
    });
    $('observation-count').textContent=observations.length;const ac=$('analytics-count');if(ac)ac.textContent=observations.length;
    $('delete-selected').disabled=!selectedId||!observations.some(o=>o.id===selectedId);
    const list=$('observation-list');list.innerHTML='';
    const filtered=observations.filter(o=>layerState[o.category]&&(!q||`${o.title} ${o.note} ${o.category}`.toLowerCase().includes(q)));
    if(!filtered.length)list.innerHTML='<div class="empty-state">Пока нет подходящих наблюдений.</div>';
    filtered.slice().reverse().forEach(o=>{
      const card=document.createElement('article');card.className='observation-card';
      const title=document.createElement('b');title.textContent=o.title;
      const meta=document.createElement('small');meta.textContent=`${categoryName(o.category)} · ${new Date(o.created).toLocaleString('ru-RU')}`;
      const details=document.createElement('div');details.className='observation-details';details.append(title,meta);
      if(o.note){const p=document.createElement('p');p.textContent=o.note;details.append(p);}
      const actions=document.createElement('div');actions.className='observation-actions';
      const edit=document.createElement('button');edit.type='button';edit.className='small-button';edit.textContent='Изменить';edit.onclick=e=>{e.stopPropagation();editObservation(o.id);};
      const del=document.createElement('button');del.type='button';del.className='small-button danger-button';del.textContent='Удалить';del.onclick=e=>{e.stopPropagation();removeObservation(o.id);};
      actions.append(edit,del);card.append(details,actions);
      card.onclick=()=>{selectedId=o.id;routeIds=[];render();const wx=o.x*img.naturalWidth,wy=o.y*img.naturalHeight;x=stage.clientWidth/2-wx*scale;y=stage.clientHeight/2-wy*scale;transform();$('assistant-tab').hidden=false;$('data-tab').hidden=true;document.querySelector('[data-tab="assistant"]').classList.add('active');document.querySelector('[data-tab="data"]').classList.remove('active');};
      list.append(card);
    });
    drawRoute();
  }
  $('wiki-card-close')?.addEventListener('click',()=>{$('wiki-object-card').hidden=true;});
  $('search-wiki-objects')?.addEventListener('input',render);
  document.querySelectorAll('[data-wiki-layer]').forEach(el=>el.addEventListener('change',()=>{wikiLayerState[el.dataset.wikiLayer]=el.checked;render();}));
  function categoryName(c){return ({artifact:'Артефакт',anomaly:'Аномалия',location:'Ориентир',other:'Другое'})[c]||'Наблюдение';}
  function drawRoute(){const svg=$('route-layer');svg.innerHTML='';if(routeIds.length!==2)return;const a=observations.find(o=>o.id===routeIds[0]),b=observations.find(o=>o.id===routeIds[1]);if(!a||!b)return;const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',a.x*img.naturalWidth);line.setAttribute('y1',a.y*img.naturalHeight);line.setAttribute('x2',b.x*img.naturalWidth);line.setAttribute('y2',b.y*img.naturalHeight);line.setAttribute('class','route-line');svg.setAttribute('viewBox',`0 0 ${img.naturalWidth} ${img.naturalHeight}`);svg.append(line);}
  $('observation-form').addEventListener('submit',e=>{e.preventDefault();if(!pendingPoint)return;const title=$('obs-title').value.trim();if(!title){$('obs-title').focus();return;}observations.push({id:crypto.randomUUID?.()||String(Date.now()),...pendingPoint,title,category:$('obs-category').value,note:$('obs-note').value.trim(),created:new Date().toISOString()});pendingPoint=null;$('observation-dialog').close('saved');$('observation-form').reset();persist();});
  $('close-observation').onclick=()=> $('observation-dialog').close('cancel');
  $('observation-dialog').addEventListener('close',()=>{pendingPoint=null;addingObservation=false;stage.style.cursor='grab';});
  $('observation-dialog').addEventListener('click',e=>{if(e.target===$('observation-dialog'))$('observation-dialog').close('cancel');});
  $('add-observation').onclick=()=>{if(!img.naturalWidth)return;if(addingObservation){addingObservation=false;stage.style.cursor='grab';$('coord-readout').textContent='Режим добавления отменён';return;}addingObservation=true;stage.style.cursor='crosshair';$('coord-readout').textContent='Режим добавления: нажми на карту';};
  $('search-observations').oninput=render;
  $('delete-selected').onclick=()=>{if(selectedId)removeObservation(selectedId);};
  $('clear-observations').onclick=()=>{if(!observations.length)return;if(!confirm('Удалить все наблюдения и метки? Это действие нельзя отменить.'))return;observations=[];selectedId=null;routeIds=[];persist();};
  document.addEventListener('keydown',e=>{if((e.key==='Delete'||e.key==='Backspace')&&selectedId&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)&&!$('observation-dialog').open){e.preventDefault();removeObservation(selectedId);}});
  $('export-data').onclick=()=>{const blob=new Blob([JSON.stringify({region:'Северная Зона',exportedAt:new Date().toISOString(),observations,wikiObjects},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='stalzone-observations.json';a.click();URL.revokeObjectURL(a.href);};
  function showPanel(which){
    $('assistant-tab').hidden=which!=='assistant';
    $('data-tab').hidden=which!=='data';
    $('analytics-tab').hidden=which!=='analytics';
    document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===which||(which==='assistant'&&b.dataset.tab==='map-view')));
  }
  document.querySelectorAll('.nav-item').forEach(b=>b.onclick=()=>{if(b.dataset.tab==='map-view'){showPanel('assistant');$('map-view').scrollIntoView({behavior:'smooth',block:'start'});}else showPanel(b.dataset.tab);});
  $('toggle-ai').onclick=()=>{showPanel('assistant');$('chat-input').focus();};
  $('collapse-ai').onclick=()=>{const p=document.querySelector('.side-panel');p.classList.toggle('collapsed');$('collapse-ai').textContent=p.classList.contains('collapsed')?'+':'−';};
  document.querySelectorAll('[data-wiki-layer]').forEach(c=>c.onchange=()=>{wikiLayerState[c.dataset.wikiLayer]=c.checked;render();});
  $('import-wiki-data').onclick=()=>$('wiki-data-file').click();
  $('wiki-data-file').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{
      const raw=JSON.parse(await file.text());
      const rows=Array.isArray(raw)?raw:(Array.isArray(raw.features)?raw.features:null);
      if(!rows)throw new Error('Ожидается массив объектов или GeoJSON FeatureCollection.');
      const aliases={stash:'stash',safe:'stash',cache:'stash',event:'event',mutant:'mutant',lair:'mutant',camp:'camp',outpost:'camp',anomaly:'wikiAnomaly',wikiAnomaly:'wikiAnomaly',shelter:'shelter',contamination:'contamination',buried:'contamination'};
      const clean=[];
      rows.forEach((entry,i)=>{
        const p=entry.properties||entry;
        const rawCat=p.category||p.type||p.layer;
        const cat=aliases[String(rawCat||'').toLowerCase()]||aliases[rawCat];
        const x=Number(p.x??p.normalizedX),y=Number(p.y??p.normalizedY);
        if(!cat||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1||y<0||y>1)return;
        clean.push({id:String(p.id??i),category:cat,x,y,title:String(p.title||p.name||'Объект карты'),description:String(p.description||p.note||'')});
      });
      if(!clean.length)throw new Error('Не найдены объекты с категорией и нормализованными координатами x/y от 0 до 1. Координаты не были преобразованы автоматически, чтобы не поставить метки неверно.');
      wikiObjects=clean;localStorage.setItem(WIKI_STORAGE,JSON.stringify(wikiObjects));render();
      $('wiki-data-status').textContent='Загружено объектов: '+clean.length+'. Данные сохранены в этом браузере.';
    }catch(err){alert('Не удалось импортировать карту: '+err.message);}
    e.target.value='';
  });
  $('layer-all').onchange=e=>{Object.keys(layerState).forEach(k=>layerState[k]=e.target.checked);document.querySelectorAll('[data-layer]').forEach(c=>c.checked=e.target.checked);render();};
  document.querySelectorAll('[data-layer]').forEach(c=>c.onchange=()=>{layerState[c.dataset.layer]=c.checked;$('layer-all').checked=Object.values(layerState).every(Boolean);render();});
  $('reset-map').onclick=async()=>{try{const db=await mapDB();await new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,'readwrite');tx.objectStore(DB_STORE).delete('custom-map');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();if(customMapUrl){URL.revokeObjectURL(customMapUrl);customMapUrl=null;}img.src='./north-zone.webp';$('mini-map-image').src='./north-zone.webp';$('map-title').textContent='Северная Зона';}catch(err){alert('Не удалось вернуть исходную карту.');}};
  document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{ $('chat-input').value=b.dataset.prompt; $('chat-form').requestSubmit(); });
  function addMessage(role,text,meta=''){const row=document.createElement('div');row.className='message '+role;const avatar=document.createElement('div');avatar.className='avatar';avatar.textContent=role==='assistant'?'✦':'Я';const bubble=document.createElement('div');bubble.className='bubble';const label=document.createElement('b');label.textContent=role==='assistant'?'STALZONE AI':'ТЫ';const p=document.createElement('p');p.textContent=text;bubble.append(label,p);if(meta){const sm=document.createElement('small');sm.textContent=meta;bubble.append(sm);}row.append(avatar,bubble);$('chat-messages').append(row);$('chat-messages').scrollTop=$('chat-messages').scrollHeight;return row;}
  async function sendChat(text){
    const api=window.STALZONE_CONFIG?.apiBase?.replace(/\/$/,'');
    if(!api){addMessage('assistant','Сервер ИИ пока не настроен. Backend уже подготовлен, осталось развернуть Worker в Cloudflare, добавить секрет AI_API_KEY и указать адрес Worker в config.js. Ключ нельзя помещать в браузер или GitHub.','Ожидает подключения сервера');return;}
    const selected=observations.find(o=>o.id===selectedId);
    const context={
      region:'Северная Зона',
      mapTitle:$('map-title')?.textContent||'Северная Зона',
      selectedPoint:selected?{title:selected.title,category:categoryName(selected.category),note:selected.note,position:{x:selected.x,y:selected.y}}:null,
      observations:observations.slice(-100).map(o=>({title:o.title,category:categoryName(o.category),note:o.note,created:o.created,position:{x:o.x,y:o.y}})),
      wikiObjects:wikiObjects.slice(0,100).map(o=>({title:o.title||o.name,category:o.category,description:o.description,position:{x:o.x,y:o.y}})),
      dataNotice:'Координаты x/y нормализованы относительно изображения карты. Пользовательские наблюдения не являются официальными подтверждениями.'
    };
    const pending=addMessage('assistant','Анализирую данные карты…');
    $('send-message').disabled=true;
    const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),30000);
    try{
      const response=await fetch(api+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text,context,history:history.slice(-8)}),signal:controller.signal});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||`Ошибка сервера ${response.status}`);
      pending.querySelector('p').textContent=data.reply||'Не удалось получить ответ.';
      history.push({role:'user',content:text},{role:'assistant',content:data.reply||''});
      if(history.length>12)history=history.slice(-12);
    }catch(err){
      pending.querySelector('p').textContent=err.name==='AbortError'?'Сервер не ответил за 30 секунд. Попробуй ещё раз.':'Не удалось связаться с STALZONE AI: '+err.message;
    }finally{clearTimeout(timeout);$('send-message').disabled=false;$('chat-messages').scrollTop=$('chat-messages').scrollHeight;}
  }
  async function checkAIStatus(){
    const status=document.querySelector('.online');const api=window.STALZONE_CONFIG?.apiBase?.replace(/\/$/,'');
    if(!status)return;
    if(!api){status.innerHTML='<i></i> ИИ НЕ ПОДКЛЮЧЁН';status.classList.add('offline');return;}
    try{const r=await fetch(api+'/api/health',{method:'GET',cache:'no-store'});const d=await r.json();status.innerHTML='<i></i> '+(r.ok&&d.configured?'ИИ СЕРВЕР ГОТОВ':'СЕРВЕР НЕ НАСТРОЕН');status.classList.toggle('offline',!(r.ok&&d.configured));}
    catch{status.innerHTML='<i></i> НЕТ СВЯЗИ С ИИ';status.classList.add('offline');}
  }
  checkAIStatus();
  $('chat-form').onsubmit=e=>{e.preventDefault();const text=$('chat-input').value.trim();if(!text)return;$('chat-input').value='';addMessage('user',text);sendChat(text);};
  if(wikiObjects.length)$('wiki-data-status').textContent='Загружено объектов: '+wikiObjects.length+'. Данные сохранены в этом браузере.';
  render();
})();
