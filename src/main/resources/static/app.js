'use strict';
const $=q=>document.querySelector(q), root=$('#workspace'),dlg=$('dialog'),I=k=>icons[k]||'';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const labels={FOOD_PACKETS:'Food packets',WATER:'Water bottles',MEDICINE_KITS:'Medicine kits',BLANKETS:'Blankets',HYGIENE:'Hygiene kits',ANIMAL_FEED:'Animal feed'};
const keys=Object.keys(labels), roles={ADMIN:'Administrator',DISTRICT:'District officer',CAMP:'Camp manager',WAREHOUSE:'Warehouse manager',NGO:'NGO coordinator',VOLUNTEER:'Volunteer',DONOR:'Donor',CITIZEN:'Citizen'};
const pages={home:['layout-dashboard','Overview'],inbox:['messages-square','Citizen inbox'],control:['radio','Control room'],scenario:['activity','Simulation'],requests:['clipboard-list','Requests'],stock:['warehouse','Inventory'],delivery:['truck','Deliveries'],camps:['tent-tree','Camps'],volunteers:['users','Volunteers'],donations:['hand-heart','Donations'],map:['map','Map & fleet'],help:['life-buoy','Help desk'],alerts:['bell','Alerts'],reports:['chart-no-axes-combined','Reports'],settings:['settings','Settings']};
const brand=`<div class="brand"><b>${I('heart-pulse')}</b>CampLink</div>`;
let me={},d,view='',query='',filter='',page=0,offline=false,saving=false,reading=false,timer,revisionTimer;
const can=r=>me.role==='ADMIN'||r.split(' ').includes(me.role),staff=()=>can('DISTRICT CAMP WAREHOUSE NGO'),manage=()=>can('DISTRICT WAREHOUSE'),campUser=()=>can('DISTRICT CAMP');
const num=n=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:1}),time=t=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const by=(a,id)=>a.find(v=>v.id==id)||{},camp=id=>by(d.camps,id).name||'Unknown',wh=id=>by(d.warehouses,id).name||'Unknown';
const all=k=>d.fields.filter(f=>f.kind===k),ref=k=>d.fields.find(f=>f.ref===k)||{},profile=id=>ref('profile'+id);
const sum=(a,f)=>a.reduce((s,x)=>s+Number(f(x)||0),0),arr=id=>d.open.filter(r=>r.camp.id==id),team=id=>d.volunteers.filter(v=>v.camp?.id==id);
const ships=id=>d.ships.filter(s=>s.request_id==id),remaining=r=>r.quantity-(d.covered[r.id]||0);
const stock=(w,k)=>sum(d.lots.filter(l=>l.warehouse_id==w&&l.item===k&&l.expires>=d.today),l=>l.qty);
const token=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const btn=(k,t,c='outline',icon='')=>`<button type="button" class="${c}" data-act="${esc(k)}">${I(icon)}${t}</button>`;
const link=(k,t)=>`<a href="#${k}">${t}</a>`;
const badge=(t,c='green')=>`<span class="badge ${c}">${esc(t)}</span>`;
const priority=r=>badge(({HIGH:'High',MEDIUM:'Medium',LOW:'Low'})[r.urgency],({HIGH:'red',MEDIUM:'orange',LOW:'blue'})[r.urgency]);
const name=(n,sub='')=>`<strong class="raw">${esc(n)}</strong><small>${esc(sub)}</small>`;
const panel=(title,body,extra='')=>`<section><div class="bar tools"><h2>${title}</h2>${extra}</div>${body}</section>`;
const pad=s=>`<div class="pad">${s}</div>`,hint=s=>`<div class="preview">${s}</div>`;
function table(headers,rows,empty='No records yet.'){
 return rows.length?`<div class="scroll"><table><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((v,i)=>`<td data-label="${headers[i]}">${v??''}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:`<div class="empty">${empty}</div>`;
}
const choice=(k,t,list,value='',optional=false)=>`<label>${esc(t)}<select class="form-select" name="${k}" ${optional?'':'required'}>${list.map(a=>{let [v,l]=Array.isArray(a)?a:[a,a];return `<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(l)}</option>`}).join('')}</select></label>`;
const input=(k,t,v='',type='text',attr='required')=>`<label>${esc(t)}<input class="form-control" name="${k}" type="${type}" value="${esc(v)}" maxlength="250" ${attr}></label>`;
const number=(k,t,v='',min=0,max=10000000)=>input(k,t,v,'number',`required min="${min}" max="${max}"`);
const toggle=(k,t,v=false)=>`<label><input type="checkbox" name="${k}" value="true" ${v?'checked':''}> ${esc(t)}</label>`;
const campPick=id=>choice('camp','Camp',[['','Select camp'],...d.camps.map(c=>[c.id,c.name])],id);
const depot=id=>choice('depot','Warehouse',d.warehouses.map(c=>[c.id,c.name]),id);
const supply=k=>choice('item','Supply',Object.entries(labels),k);
const quantity=n=>number('qty','Quantity',n,1);
const batch=()=>input('batch','Batch reference')+input('expires','Use-by date','','date','required min="'+d.today+'"');
const notes=(t='Notes')=>input('note',t);
function notify(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',4500)}
function show(title,html,op='',extra={},submit='Save'){
 dlg.innerHTML=`<div class="bar"><h2 id="title">${esc(title)}</h2>${btn('close',I('x')+'<span class="visually-hidden">Close</span>','')}</div>`+
 (op?`<form>${html}<div role="alert"></div><button class="primary w-100" type="submit">${submit}</button></form>`:html);
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
 const form=dlg.querySelector('form');
 if(form){
  let tid=token();
  form.onsubmit=async e=>{
   e.preventDefault();if(saving)return;
   const data={...Object.fromEntries(new FormData(form)),...extra,op,token:tid};
   if(op==='receipt'&&!data.code)data.code=$('[name=code]').value;
   const submit=form.querySelector('[type=submit]');
   saving=true;submit.disabled=true;
   try{if(form.elements.picture)data.photo=await shrink(form.elements.picture.files[0]);delete data.picture;await save(data);dlg.close()}catch(e){form.querySelector('[role=alert]').textContent=e.message;submit.disabled=false}
   finally{saving=false}
  };
 }
 translate(dlg);
}
async function api(route,body){
 if(portable)return sandboxApi(route,body);
 const res=await fetch('/api/'+route,{cache:'no-store',headers:{'Content-Type':'application/json','X-CampLink':'1'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined});
 if(res.status===429)throw Error('Too many attempts. Wait a minute and retry.');
 let result=await res.json();
 if(res.status===401&&route!=='login'){dlg.close();d=null;login();throw Error('Sign in again.')}
 if(!res.ok)throw Error(result.detail||result.message||'Check the fields and try again.');
 return result;
}
const storageKey=()=> 'drafts:'+me.user;
const drafts=()=>JSON.parse(localStorage.getItem(storageKey())||'[]');
function queue(p){
 const list=drafts();if(!list.some(x=>x.token===p.token))list.push(p);
 localStorage.setItem(storageKey(),JSON.stringify(list));offline=true;render();notify('Saved locally. Review under Settings when connected.');
}
async function save(p){
 if(p.op.startsWith('portal-'))return portalSave(p);
 let result;
 if(!me.role && p.op==='request'){const a=drafts();a.push(p);localStorage.setItem(storageKey(),JSON.stringify(a));notify('Draft saved locally. Sign in later to submit.');return;}
 try{result=await api(p.op==='message'?'message':'action',p)}catch(e){
  if(e instanceof TypeError&&p.op==='request'){if(!me.role){const a=drafts();a.push(p);localStorage.setItem(storageKey(),JSON.stringify(a));notify('Draft saved locally. Sign in later to submit.');return;}return queue(p);}
  throw e;
 }
 query=filter='';page=0;
 await refresh();notify(result.result);
}
async function refresh(){
 if(reading||!me.role)return;
 reading=true;
 try{
  const previous=d;
  const board=await api('board');if(!me.role)return;offline=false;
  if(board.login && board.login!==me.user){location.reload();return}
  if(previous?.tickets&&board.tickets){
   const changed=board.tickets.find(t=>previous.tickets.find(x=>x.ref===t.ref)?.status!==t.status);
   if(changed)notify(changed.ref+' · '+changed.status);
  }
  d={ships:[],lots:[],done:[],volunteers:[],warehouses:[],audit:[],...board};
  // Only the minimum information for a request draft survives a browser restart.
  if(campUser())localStorage.setItem('lastCamps',JSON.stringify({camps:d.camps,now:d.now,user:me.user}));
 }catch(err){offline=true;if(!d)throw err}
 finally{reading=false}
 render();
}
async function sign(body){
 try{me=await api('login',body);dlg.close();await start()}catch(e){if($('[role=alert]'))$('[role=alert]').textContent=e.message;else notify(e.message)}
}
async function start(){
 if(!me.role)return login();
 document.body.className='';document.body.classList.toggle('dark',localStorage.dark==='1');document.body.classList.toggle('large',localStorage.large==='1');
 await refresh();clearInterval(revisionTimer);
 revisionTimer=setInterval(async()=>{
  if(document.hidden||saving||reading||dlg.open||!me.role)return;
  try{if(!portable){
    const live=await api('session');
    if(live.user!==me.user||live.role!==me.role){location.reload();return}
   }
   let n=await api('revision');if(offline||d?.revision!==n)await refresh();else if(view==='inbox'&&me.role!=='CITIZEN'&&d?.tickets?.some(t=>t.status==='Submitted'&&Date.now()-t.created>=300000))paint()}
  catch(e){if(!offline&&d){offline=true;render()}}
 },5000);
}
function allowed(k){
 if(k==='control'||k==='inbox')return can('DISTRICT');
 if(staff())return true;
 return ['donations','alerts','help','settings'].includes(k)||(k==='volunteers'&&can('VOLUNTEER'));
}
function render(){
 if(!d||!me.role)return;
 if(me.role==='CITIZEN')return citizenPage();
 let key=location.hash.slice(1);
 view=Object.hasOwn(pages,key)&&allowed(key)?key:staff()?'home':can('VOLUNTEER')?'volunteers':can('DONOR')?'donations':'help';
 const tickets=(d.tickets||[]).filter(t=>['Submitted','Verified','Assigned'].includes(t.status)).length;
 const unread=all('sos').filter(s=>s.status==='Open').length;
 $('aside').innerHTML=brand+'<nav>'+Object.entries(pages).filter(([k])=>allowed(k)).map(([k,[ic,t]])=>`<a href="#${k}" ${view===k?'aria-current="page"':''}>${I(ic)}<span>${t}</span>${k==='inbox'&&tickets?badge(tickets,'orange'):k==='help'&&unread?badge(unread,'red'):''}</a>`).join('')+`</nav><div class="account"><b>${esc(me.user[0].toUpperCase())}</b>${name(me.user,roles[me.role])}${btn('logout',(I('log-out'))+'<span class="visually-hidden">Account</span>','')}</div>`;
 $('header').innerHTML=`${btn('menu',I('menu')+'<span class="visually-hidden">Menu</span>','mobile')}<strong>Relief operations</strong>${btn('logout','Sign out','quiet','log-out')}
 <span class="sync">${offline?'Offline · cached':'Updated '+time(d.now)}</span>
 <select aria-label="Language" id="lang">${Object.entries(languageNames).map(([k,l])=>`<option value="${k}" ${lang===k?'selected':''}>${l}</option>`).join('')}</select>
 ${btn('dark',I('moon')+'<span class="visually-hidden">Theme</span>','icon')+btn('refresh',I('refresh-cw')+'<span class="visually-hidden">Refresh</span>','icon')+btn('alerts',I('bell')+'<span class="visually-hidden">Alerts</span>','icon')}`;
 $('#lang').onchange=e=>{lang=localStorage.language=e.target.value;render()};
 const actions={home:campUser()?btn('request','New request','primary','plus'):'',requests:campUser()?btn('request','New request','primary','plus'):'',stock:manage()?btn('warehouse','New warehouse','quiet','plus')+btn('stock','Add stock','primary','plus'):'',camps:can('DISTRICT')?btn('camp','New camp','primary','plus'):'',volunteers:can('NGO DISTRICT')?btn('volunteer','New volunteer','primary','plus'):'',delivery:campUser()?btn('scan','Scan delivery','primary','scan-line'):'',donations:can('DISTRICT NGO DONOR')?btn('donation','Pledge goods','primary','plus'):'',reports:btn('xlsx','Excel','quiet','download')+btn('print','Print / PDF','primary','printer'),map:manage()?btn('vehicle','Add vehicle','primary','plus'):'',help:btn('sos','Log SOS','danger','life-buoy'),alerts:can('DISTRICT')?btn('alert','Post advisory','primary','plus'):''};
 document.title=pages[view][1]+' · CampLink';
 root.innerHTML=(portable?'<div class="training">Interactive demo · Fictional records · Changes stay in this tab · No emergency response</div>':'')+(offline?hint('Offline · data may be stale. Only request drafts can be saved.'):'')+(drafts().length?hint(link('settings',drafts().length+' local draft(s) to review')):'')+
 `<div class="bar heading"><h1>${view==='home'?'Operations overview':pages[view][1]}</h1><div class="flex">${actions[view]||''}</div></div><div id="content"></div>`;
 paint();translate($('aside'));translate($('header'));translate(root);
}
function paint(){
 $('#content').innerHTML=({home:()=>inboxPrompt()+home(),inbox:()=>ticketList(true),control,scenario:scenarios,requests,stock:inventory,delivery:()=>deliveries()+followup(),camps,volunteers,donations,map:routes,help,alerts,reports:()=>planning()+reports(),settings})[view]();
 if(view==='scenario'){simulate();$('#content').oninput=simulate}else $('#content').oninput=null;
 translate($('#content'));
}
function list(title,filters,rows,headers,detail=''){
 const filtered=rows.filter(r=>(!filter||r[0]===filter)&&String(r[1]).toLowerCase().includes(query.toLowerCase()));
 page=Math.min(page,Math.max(0,Math.ceil(filtered.length/12)-1));
 return panel(title,detail+'<div id="list">'+table(headers,filtered.slice(page*12,page*12+12).map(r=>r.slice(2)),'No matching records.')+
 `<footer class="bar">${filtered.length} records · Page ${page+1}<div>${page?btn('prev','Previous','quiet'):''}${(page+1)*12<filtered.length?btn('next','Next','quiet'):''}</div></footer></div>`,
 `<div class="controls">${btn("voice",I("mic")+"<span class=visually-hidden>Voice search</span>","quiet")}<label class="search">${I('search')}<input id="query" type="search" aria-label="Search" placeholder="${tr('Search')}" value="${esc(query)}"></label>${filters.length?`<select id="filter" class="form-select" aria-label="Filter"><option value="">All</option>${filters.map(f=>`<option ${filter===f?'selected':''} value="${esc(f)}">${esc(f)}</option>`).join('')}</select>`:''}</div>`);
}
document.oninput=e=>{if(e.target.id==='query'){query=e.target.value;page=0;let pos=e.target.selectionStart;paint();$('#query').focus();$('#query').setSelectionRange(pos,pos)}};
document.onchange=e=>{if(e.target.id==='filter'){filter=e.target.value;page=0;paint()}};
window.onhashchange=()=>{dlg.close();query=filter='';page=0;document.body.classList.remove('showMenu');if(!me.role)login();else render();scrollTo(0,0)};
document.addEventListener('click',async e=>{
 if(e.target.closest('nav a'))document.body.classList.remove('showMenu');
 const b=e.target.closest('[data-act]');if(!b||saving)return;
 try{await handle(...b.dataset.act.split(':'))}catch(err){notify(err.message)}
});
document.onkeydown=e=>{if(e.key==='/'&&!dlg.open&&$('#query')&&document.activeElement!==$('#query')){e.preventDefault();$('#query').focus()}if(e.key==='Escape')document.body.classList.remove('showMenu')};
dlg.oncancel=e=>{if(saving)e.preventDefault()};
if(!portable&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
async function boot(){
 try{me=await api('session');await start()}catch(e){
 const cache=JSON.parse(localStorage.lastCamps||'null');
 root.innerHTML=pad('<h2>Server unavailable</h2><p>Check your connection and restart the server if necessary.</p>'+btn('reload','Retry')+(cache?btn('draft','Draft request offline'):''));
 }
}
boot();
async function handle(k,id,item,n){
 if(k.startsWith('p-'))return portalAction(k.slice(2),id);
 const f=d?ref(id):{};
 if(k==='geoReport'){
   if(!navigator.geolocation)return notify('Location unavailable.');
   navigator.geolocation.getCurrentPosition(pos=>{
    const field=dlg.querySelector('[name=place]');
    if(field)field.value=pos.coords.latitude.toFixed(5)+', '+pos.coords.longitude.toFixed(5);
   },()=>notify('Location unavailable. Enter a position manually.'),{timeout:8000});return;
 }
 switch(k){
 case 'close':return dlg.close();
 case 'refresh':return refresh();
 case 'reload':return location.reload();
 case 'menu':return document.body.classList.toggle('showMenu');
 case 'logout':dlg.close();await api('logout',{});history.replaceState(null,'',location.pathname);localStorage.removeItem('lastCamps');d=null;login();return;
 case 'dark':case 'large':localStorage[k]=document.body.classList.toggle(k)?'1':'0';return;
 case 'prev':page--;return paint();
 case 'next':page++;return paint();
 case 'alerts':location.hash='alerts';return;
 case 'go':location.hash=id;return;
 case 'geo':return liveMap();
 case 'read':
 const target=$('#workspace');target.tabIndex=-1;target.focus();notify('Reading focus moved to main content. Use your system screen reader.');return;
 case 'voice':{
 const Voice=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Voice)return notify('Voice input unavailable. Use keyboard search.');
 const v=new Voice();v.lang=lang+'-IN';
 v.onresult=e=>{const q=$('#query');if(q){q.value=e.results[0][0].transcript;q.dispatchEvent(new Event('input',{bubbles:true}));}};
 v.onerror=()=>notify('Voice input failed. Type your search instead.');v.start();return;
 }
 case 'guide':return show('Quick guide',hint('Start with Requests → Review → Reserve stock. Go to Deliveries, choose a vehicle and dispatch. Use the QR image or waybill code to confirm receipt. A shortfall reopens the balance.')+'<p>Update physical stock counts at camps through Census. Warehouse stock is separate. District officers review disputed deliveries and assistance reports.</p>');
 case 'draft':{
 const cache=JSON.parse(localStorage.lastCamps);me.user=cache.user;d={camps:cache.camps,open:[]};offline=true;return requestForm();
 }
 case 'discard':localStorage.setItem(storageKey(),JSON.stringify(drafts().filter((x,i)=>i!=id)));return render();
 case 'sync':{
 let p=drafts()[id];if(!confirm('Send '+p.qty+' '+labels[p.item]+' to the queue for '+camp(p.camp)+'? Check for duplicates.'))return;
 if(arr(p.camp).some(r=>r.item===p.item))p.confirm=confirm('Similar request exists. Send separately?');
 if(p.confirm===false)return;
 await api('action',p);localStorage.setItem(storageKey(),JSON.stringify(drafts().filter((x,i)=>i!=id)));return refresh();
 }
 case 'account':return show('Create staff account',input('login','Lowercase username')+input('password','Password · at least 12 characters','','password')+choice('role','Role',Object.entries(roles).filter(([key])=>key!=='CITIZEN'),'CAMP'),k);
 case 'camp':case 'warehouse':case 'volunteer':return show('New '+k,input('name','Name'),k);
 case 'request':return requestForm(id,item,n);
 case 'plan':return plan(id);
 case 'ship':return shipment(id);
 case 'receive':return receipt(id);
 case 'scan':case 'scanVol':return scanner(k==='scanVol');
 case 'cancel':return show('Quarantine reservation',hint('Units leave usable stock until manually inspected and re-entered. The request reopens.')+notes('Reason'),k,{shipment:id});
 case 'resolve':return show('Review shortage',notes('Investigation outcome'),k,{shipment:id});
 case 'stock':return show('Add stock',depot()+supply()+quantity()+batch(),k);
 case 'lot':{
 const l=by(d.lots,id);
 return show(l.batch,pad(esc(wh(l.warehouse_id))+' · '+labels[l.item]+' · '+l.qty+' units')+btn('waste:'+id,'Record loss')+(l.expires>=d.today?btn('transfer:'+id,'Transfer'):''));
 }
 case 'transfer':{
 const l=by(d.lots,id);
 return show('Confirm physical handover',hint('Record only after goods have arrived. This moves stock immediately and retains the expiry date.')+
 choice('to','Receiving depot',d.warehouses.filter(w=>w.id!==l.warehouse_id).map(w=>[w.id,w.name]))+quantity()+notes('NGO or handover reference'),k,{lot:id,depot:l.warehouse_id});
 }
 case 'waste':return show('Record loss',quantity()+notes('Reason'),k,{lot:id});
 case 'details':return campDetails(id);
 case 'position':return show(wh(id),mapLink(ref('depot'+id)));
 case 'profile':return editCamp(id);
 case 'depot':return show(wh(id),geo(ref('depot'+id)),k,{depot:id});
 case 'calc':return calculate(id);
 case 'inspection':return show('Camp inspection',choice('status','Condition',['Needs attention','Reviewed','Urgent'])+number('toilets','Working toilets')+toggle('water','Safe water supply checked')+toggle('waste','Waste disposal arranged')+toggle('accessible','Accessible facilities checked')+notes('Issues and next steps'),k,{camp:id});
 case 'checklist':{
 const tasks={Flood:['Review water access','Verify roads','Confirm dry storage'],Cyclone:['Review shelter','Confirm communications','Secure supplies'],Earthquake:['Confirm inspection','Review assembly area','Check attendance'],Heatwave:['Review shade','Confirm drinking water','Review shifts'],Landslide:['Review official advisories','Verify access','Confirm alternate transport']};
 show('Readiness checklist',choice('hazard','Hazard',Object.keys(tasks))+'<div id="checks"></div>',k,{camp:id});
 const update=()=>{let h=$('[name=hazard]').value;$('#checks').innerHTML=tasks[h].map((v,i)=>toggle('task'+i,v,ref('checklist'+id+':'+h)['task'+i])).join('')};
 $('[name=hazard]').onchange=update;return update();
 }
 case 'usage':return show('Daily consumption',hint('One total per item, camp and day. Saving again replaces the total.')+campPick()+supply()+quantity()+input('date','Date',d.today,'date'),k);
 case 'vol':return volProfile(id);
 case 'volqr':return show(by(d.volunteers,id).name,qr('VOL|'+id)+btn('print','Print badge'));
 case 'match':{
 const free=d.volunteers.filter(v=>!v.camp&&ref('skill'+v.id).verified);
 if(!free.length)return show('Skill matching','No verified volunteers available.');
 show('Match by skill',choice('skill','Required skill',[...new Set(free.map(v=>ref('skill'+v.id).skill))])+input('lang','Preferred language','','text','')+'<div id="matches"></div>');
 const update=()=>{
 const lang=$('[name=lang]').value.toLowerCase();
 $('#matches').innerHTML=free.filter(v=>ref('skill'+v.id).skill===$('[name=skill]').value).map(v=>[v,ref('skill'+v.id)]).sort((a,b)=>Number(b[1].language.toLowerCase().includes(lang))-Number(a[1].language.toLowerCase().includes(lang))).map(([v,f])=>pad(btn('assign:'+v.id,esc(v.name+' · '+f.language+' · '+f.shift)))).join('');
 };dlg.querySelectorAll('input,select').forEach(x=>x.oninput=update);return update();
 }
 case 'skill':{
 const v=ref('skill'+id);
 return show('Volunteer profile',input('skill','Skill',v.skill)+input('language','Languages',v.language)+input('shift','Availability or shift',v.shift)+toggle('verified','Credentials reviewed by coordinator',v.verified),k,{vol:id});
 }
 case 'assign':return show('Assign '+by(d.volunteers,id).name,campPick(),k,{vol:id});
 case 'clock':case 'release':return show(k==='release'?'Release volunteer':ref('skill'+id).since?'Check out':'Check in',hint(esc(by(d.volunteers,id).name)),k,{vol:id},'Confirm');
 case 'certificate':{
 const a=all('attendance').filter(x=>x.vol==id);
 return show('Certificate of participation',pad('<h2>'+esc(by(d.volunteers,id).name)+'</h2><p>CampLink · '+num(sum(a,x=>x.end-x.start)/36e5)+' hours of volunteer service across '+a.length+' shifts.</p>'+esc(me.demo?'Training record only':d.today))+btn('print','Print / PDF'));
 }
 case 'donation':return show('Pledge goods',input('name','Donor or organisation')+supply()+quantity()+hint('Stock is credited after warehouse confirmation.'),k);
 case 'accept':return show('Confirm donation',hint(esc(f.qty)+' '+labels[f.item])+depot()+batch(),k,{ref:id});
 case 'ack':return show('Donation acknowledgement',pad(name(f.name,time(f.stamp))+'<p>'+esc(f.qty)+' '+labels[f.item]+' · batch '+esc(f.batch)+'</p>Goods receipt only.')+btn('print','Print'));
 case 'vehicle':return show('New vehicle',input('name','Vehicle or registration')+input('place','Current location'),k);
 case 'location':return show('Vehicle report',input('place','Last confirmed position')+(portable?'':btn('geoReport','Use current GPS once')+'<p>Only with the driver’s consent. Confirm the location before saving.</p>'),k,{ref:id});
 case 'route':return show('Route access report',campPick()+depot()+choice('status','Access',['Unknown','Open','Blocked'])+notes('Source and road conditions'),k);
 case 'sos':case 'complaint':return show(k==='sos'?'Local assistance report':'Complaint',hint('This local report does not call or notify emergency services.')+input('place','Area')+notes('Assistance needed'),k,{},'Log report');
 case 'case':return show('Family tracing',hint('Fictional aliases only. Suggestions require human verification before reunion.')+choice('type','Type',['Missing','Located'])+input('alias','Training alias')+number('age','Approximate age',undefined,0,120)+input('place','Last known area'),k);
 case 'review':return show('Case review',hint(esc(f.note||f.alias))+choice('status','Status',f.kind==='case'?['Review','Located','Reunited']:['Review','Closed'])+notes('Follow-up'),k,{type:f.kind,ref:id});
 case 'contact':return show('Add verified contact',input('name','Agency')+input('phone','Public phone'),k);
 case 'alert':return show('Local advisory',input('source','Official source')+input('place','Affected area')+notes('Advisory')+input('expires','Valid through',d.today,'date'),k);
 case 'feed':{
 $('#feed').textContent='Checking feed…';
 try{const a=await api('feed');if($('#feed'))$('#feed').innerHTML=a.map(x=>pad(esc(x))).join('')||'No published entries.'}catch(e){if($('#feed'))$('#feed').textContent=e.message}return;
 }
 case 'message':return show('Notification gateway',hint('Requires an administrator-configured gateway. Delivery is not guaranteed.')+choice('channel','Channel',['SMS','Email'])+input('recipient','Approved recipient')+notes('Message'),'message');
 case 'xlsx':return exportBook();
 case 'print':return window.print();
 default:return extra(k,id);
 }
}