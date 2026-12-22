(()=>{
 const wall=document.getElementById('mural'),nit=!!document.getElementById('areaPick');
 const api='/api/mural/';
 const format=t=>new Date(t*1000).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
 let active,preview,review,tab;
 const clear=()=>{if(preview)URL.revokeObjectURL(preview);if(review)URL.revokeObjectURL(review);preview=review=null};
 const place=()=>nit?(home.area<0?null:{key:'nit-'+districts[home.area][0],name:mapGeo().bairros[home.area].name}):{key:area.id,name:area.n};
 const media=(type,url,title)=>{
  const video=type.startsWith('video/');
  const item=document.createElement(video?'video':'img');
  if(video){item.controls=true;item.playsInline=true;item.preload='none';item.setAttribute('aria-label',title)}
  else{item.loading='lazy';item.alt=title}
  item.src=url;
  return item;
 };
 async function gallery(host,loc){
  host.textContent='Buscando registros…';
  try{
   const res=await fetch(api+'lista?bairro='+encodeURIComponent(loc.key),{cache:'no-store'});
   if(!res.ok)throw Error();
   const list=await res.json();
   host.replaceChildren();
   if(!list.length)host.append(element('p','Ainda não há registros publicados neste bairro.'));
   for(const row of list){
    const fig=document.createElement('figure');
    const caption=(row.rua||loc.name)+' · enviado em '+format(row.criado);
    fig.append(media(row.tipo,api+row.id,caption),element('figcaption',caption));
    host.append(fig);
   }
  }catch{host.textContent='Mural indisponível. Tente atualizar os registros.'}
 }
 async function prepare(file){
  if(!file||file.size>8388608||!file.size)throw Error('Escolha um arquivo de até 8 MB.');
  if(['video/webm','video/mp4'].includes(file.type))return file;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Escolha JPG, PNG, WebP, MP4 ou WebM.');
  const img=await createImageBitmap(file);
  const ratio=Math.min(1,1600/Math.max(img.width,img.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  img.close();
  const out=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.85));
  if(!out)throw Error('Não foi possível preparar a imagem.');
  return out;
 }
 function uploader(host,loc){
  const form=document.createElement('form');
  form.innerHTML=`<details><summary>Enviar foto ou vídeo</summary>
  <p>Envie apenas registros próprios de chuva. Evite rostos, placas, números de imóveis e dados pessoais. Vídeos podem incluir áudio e dados de localização. Remova esses dados antes de enviar.</p>
  <label>Rua ou referência pública, sem número (opcional)<br><input name="rua" maxlength="64" autocomplete="off"></label>
  <label>JPG, PNG, WebP, MP4 ou WebM · até 8 MB<br><input type="file" name="arquivo" required accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label>
  <div class="preview"></div>
  <label><input type="checkbox" required name="consent"> Autorizo a revisão e a exibição pública deste registro, bairro, referência e horário de envio por até 7 dias. Confirmo que posso compartilhar o conteúdo.</label>
  <p>A equipe revisa os envios antes da publicação. A mídia e a referência saem do ar em 7 dias e são apagadas na limpeza seguinte. O controle de envios usa um identificador pseudônimo diário.</p>
  <button disabled>Enviar para revisão</button><p role="status"></p></details>`;
  host.append(form);
  const status=form.querySelector('[role=status]'),display=form.querySelector('.preview'),send=form.querySelector('button');
  const file=form.elements.arquivo;
  let ready,version=0;
  file.onchange=async()=>{
   const id=++version;
   ready=null;send.disabled=true;display.replaceChildren();
   if(preview)URL.revokeObjectURL(preview);
   form.elements.consent.checked=false;
   status.textContent='Preparando prévia…';
   try{
    const out=await prepare(file.files[0]);
    if(id!==version||!form.isConnected)return;
    ready=out;preview=URL.createObjectURL(out);display.append(media(out.type,preview,'Sua prévia'));
    send.disabled=false;status.textContent='Confira o registro antes de enviar.';
   }catch(e){if(id===version)status.textContent=e.message}
  };
  form.onsubmit=async e=>{
   e.preventDefault();
   if(!ready||send.disabled||place()?.key!==loc.key)return;
   const street=form.elements.rua.value.trim();
   if(!/^[\p{L}\p{M} .'-]{0,64}$/u.test(street)){status.textContent='Use apenas o nome da rua ou referência, sem números.';return}
   send.disabled=true;file.disabled=true;status.textContent='Enviando…';
   try{
    const res=await fetch(api+'enviar?bairro='+loc.key,{method:'POST',headers:{'X-MV-Rua':encodeURIComponent(street),'X-MV-Convite':privateInvite,'X-MV-Sessao':mvGrupo.session,'X-MV-Autorizo':'sim','Content-Type':ready.type},body:ready});
    if(res.status!==201)throw Error(({403:'Convite inválido.',429:'Limite de envios atingido.',415:'Formato não aceito.'})[res.status]||'Não foi possível confirmar o envio.');
    form.reset();ready=null;display.replaceChildren();if(form.isConnected)URL.revokeObjectURL(preview);
    status.textContent='Registro recebido para revisão.';
   }catch(e){status.textContent=e.message;send.disabled=false}finally{file.disabled=false}
  };
 }
 function reviewer(host,refresh){
  const panel=document.createElement('details');
  panel.innerHTML='<summary>Revisar envios</summary><label>Chave de revisão <input type="password" autocomplete="off"></label><button>Abrir registro</button><div role="status"></div>';
  host.append(panel);
  const body=panel.querySelector('div');
  panel.querySelector('button').onclick=async()=>{
   const key=panel.querySelector('input').value.trim();
   const request=async action=>{
    const res=await fetch(api+'revisao',{method:'POST',headers:{'X-MV-Revisao':key,'X-MV-Acao':action}});
    if(!res.ok)throw Error();
    return res;
   };
   body.textContent='Consultando…';
   try{
    const row=await (await request('ver')).json();
    const blob=await (await request('midia')).blob();
    if(!body.isConnected)return;
    if(review)URL.revokeObjectURL(review);review=URL.createObjectURL(blob);
    body.replaceChildren(element('p',[row.bairro,row.rua,format(row.criado),row.estado].join(' · ')),media(row.tipo,review,'Revisão'));
    for(const action of row.estado==='pendente'?['publicar','remover']:['remover']){
     const btn=element('button',action==='publicar'?'Publicar no mural':'Remover registro');
     btn.onclick=async()=>{
      if(!confirm(btn.textContent+'?'))return;
      try{await request(action);body.textContent='Revisão concluída.';refresh()}catch{body.textContent='Não foi possível confirmar a ação.'}
     };body.append(btn);
    }
   }catch{body.textContent='Chave inválida ou registro indisponível.'}
  };
 }
 function update(){
  const view=document.body.dataset.view;
  if(tab!==view){
   tab=view;
   const tabs=document.getElementById('tabs'),btn=tabs.querySelector('[data-go="'+view+'"],[data-tab="'+view+'"]');
   if(btn)requestAnimationFrame(()=>{tabs.scrollLeft+=btn.getBoundingClientRect().left-tabs.getBoundingClientRect().left-(tabs.clientWidth-btn.offsetWidth)/2});
  }
  wall.hidden=view!=='inicio';
  const loc=wall.hidden?null:place();
  const next=wall.hidden?'hidden':loc?.key||'city';
  if(active===next)return;
  active=next;clear();wall.replaceChildren();
  if(wall.hidden)return;
  wall.className='wall';
  wall.append(element('h2','Mural da chuva'+(loc?' · '+loc.name:'')));
  if(!loc){
   const btn=element('button','Escolher bairro');
   btn.onclick=()=>{const el=document.getElementById('areaPick');el.scrollIntoView({block:'center'});el.focus()};
   wall.append(element('p','Escolha um bairro para ver fotos e vídeos da comunidade.'),btn);return;
  }
  wall.append(element('p','Últimos 7 dias · relatos da comunidade. O horário indica o envio. Consulte os avisos oficiais para acompanhar a situação atual.'));
  const grid=document.createElement('div');grid.className='gallery';wall.append(grid);
  const reload=element('button','Atualizar registros');
  reload.onclick=()=>gallery(grid,loc);wall.append(reload);reload.onclick();
  if(privateInvite)uploader(wall,loc);
  else wall.append(element('p','Nesta fase de testes, o envio de fotos e vídeos é por convite.'));
  if(new URLSearchParams(location.search).get('revisar')==='1')reviewer(wall,reload.onclick);
 }
 setInterval(()=>{
  if(document.hidden||wall.hidden)return;
  const loc=place(),grid=wall.querySelector('.gallery');
  if(loc&&grid&&![...grid.querySelectorAll('video')].some(v=>!v.paused))gallery(grid,loc);
 },600000);
 window.muralUpdate=update;
 update();
})();
