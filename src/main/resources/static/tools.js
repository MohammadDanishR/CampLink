function landscape(){
 return `<svg viewBox="0 0 480 206" class="land" aria-hidden="true"><circle cx="334" cy="67" r="47" fill="#ffd497"/>
 <path fill="#3c827e" d="M0 92L54 61 102 93 206 8 312 114 405 49 480 96V206H0"/>
 <path fill="#a3d9c9" d="M139 63L206 8 263 65 209 40 201 54 191 41Z"/>
 <path fill="#26605f" d="M0 122L68 94 151 136 289 74 391 116 480 81V206H0"/>
 <path fill="#133f46" d="M0 138Q252 196 480 114V206H0"/>
 <g fill="#103840"><path id="pine" d="M80 73L58 117H69L52 147H76V168H85V147H109L92 117H103Z"/><use href="#pine" x="320" y="-28"/><use href="#pine" x="349" y="-9"/></g>
 <path d="M124 178L195 90H290L360 178Z" fill="#54c0a4"/><path d="M124 178L195 90 266 178Z" fill="#b6edd4"/><path d="M165 178L195 121 227 178Z" fill="#154950"/><path fill="#fff" d="M266 114h9v11h11v9h-11v11h-9v-11h-11v-9h11z"/></svg>`;
}
const metric=(key,icon,title,value,color,sub)=>`<button class="metric" data-act="go:${key}"><div class="bar"><span class="tile ${color}">${I(icon)}</span>${''}</div><b>${value}</b><span>${title}</span><small>${esc(sub)}</small></button>`;
function risk(r){
 const p=profile(r.camp.id),wait=Math.max(0,(Date.now()-Date.parse(r.createdAt))/36e5);
 const hours=coverage(p,r.item);
 const factors=[['Reported urgency',{HIGH:45,MEDIUM:25,LOW:5}[r.urgency]],['Waiting time',Math.min(18,Math.floor(wait/2))],
 ['Short supply',hours<6?22:hours<24?12:0],['Occupancy',p.people>=.9*p.capacity?8:0],
 ['Additional support needs',Math.min(7,Math.ceil((+p.access+ +p.maternal+ +p.seniors||0)/10))]];
 return {score:sum(factors,f=>f[1]),factors};
}
function forecast(c,k){
 const records=all('usage').filter(x=>x.camp==c&&x.item===k).sort((a,b)=>a.date.localeCompare(b.date)).slice(-14);
 const n=records.length;if(!n)return null;
 const a=records.map(x=>+x.qty),mean=sum(a,x=>x)/n;
 const days=records.map(x=>(Date.parse(x.date)-Date.parse(records[0].date))/86400000);
 const mid=sum(days,x=>x)/n;
 let num=0,den=0;
 days.forEach((x,i)=>{num+=(x-mid)*(a[i]-mean);den+=(x-mid)**2});
 const next=den&&n>=4?Math.max(0,Math.round(mean+num/den*(days[n-1]+1-mid))):Math.ceil(mean);
 return {mean,next,n,a,date:records[n-1].date};
}
function coverage(p,k){
 const f=forecast(p.camp,k),n=k==='WATER'?p.water:k==='FOOD_PACKETS'?p.food:null;
 return f&&n!=null?24*n/f.mean:Infinity;
}
function home(){
 const trans=d.ships.filter(x=>x.phase==='In transit').length,high=d.open.filter(x=>x.urgency==='HIGH').length;
 const low=d.lots.filter(l=>l.expires>=d.today&&stock(l.warehouse_id,l.item)<=10);
 const busy=d.volunteers.filter(v=>v.camp).length;
 const list=d.open.filter(r=>remaining(r)>0).sort((a,b)=>risk(b).score-risk(a).score);
 return `<div class="metrics">${metric('requests','clipboard-list','Open requests',d.open.length,'blue',high+' high priority')+
 metric('camps','tent-tree','Camps',d.camps.length,'green',num(sum(all('profile'),c=>c.people))+' people reported')+
 metric('delivery','truck','In transit',trans,'orange',d.ships.filter(s=>s.phase==='Reserved').length+' ready for dispatch')+
 metric('volunteers','users','Volunteers',d.volunteers.length,'purple',busy+' assigned')}</div>
 <div class="split"><div>${panel('Needs attention',table(['Camp','Supply','Priority','To reserve',''],list.slice(0,5).map(r=>[name(r.camp.name,'#'+r.id),labels[r.item],priority(r),num(remaining(r)),btn('plan:'+r.id,'Review')]),'No outstanding allocations.'),link('requests','All requests'))}
 ${panel('Supply coverage',pad(coverageBars()),link('stock','Inventory'))}</div>
 <div>${panel('Camp network',plot(),link('map','Explore'))}
 ${panel('Field updates',pad(signals().slice(0,4).join('')||'No outstanding warnings.'),link('alerts','View all'))}</div></div>`;
}
function coverageBars(){
 return keys.map(k=>{
 const need=sum(d.open.filter(x=>x.item===k),remaining),have=sum(d.warehouses,w=>stock(w.id,k));
 return `<div class="bar stockline"><b>${labels[k]}</b><small>${num(have)} available · ${num(need)} needed</small></div>
 <div class="track"><i style="width:${Math.min(100,100*have/Math.max(have,need,1))}%;background:${have<need?'#e38a38':have?'#209d88':'transparent'}"></i></div>`;
 }).join('');
}
function signals(){
 let out=[];
 function add(k,t,s,c='orange'){out.push(`<button class="signal" data-act="go:${k}"><span class="tile ${c}">${I('circle-alert')}</span><span>${name(t,s)}</span></button>`)}
 all('sos').filter(a=>a.status==='Open').forEach(a=>add('help','SOS awaiting review',a.note,'red'));
 d.ships.filter(s=>s.phase==='Disputed').forEach(s=>add('delivery','Disputed delivery #'+s.id,s.note,'red'));
 all('profile').forEach(p=>{
 if(p.people>=.9*p.capacity)add('camps',camp(p.camp)+' nearing capacity',p.people+' / '+p.capacity+' places');
 const hrs=coverage(p,'WATER');if(hrs<24)add('reports',camp(p.camp)+' · water',num(hrs)+' hours at average usage','red');
 });
 all('route').filter(r=>r.status==='Blocked').forEach(r=>add('map','Route blocked',wh(r.depot)+' to '+camp(r.camp),'red'));
 d.lots.filter(l=>Date.parse(l.expires)-Date.parse(d.today)<7*864e5).forEach(l=>add('stock',l.expires<d.today?'Expired · blocked':'Expiry approaching',l.batch+' · '+l.expires));
 for(let w of d.warehouses)for(let k of keys)if(stock(w.id,k)<=10)add('stock',w.name+' · low stock',stock(w.id,k)+' '+labels[k]);
 all('skill').filter(f=>f.since&&Date.now()-f.since>8*36e5).forEach(f=>add('volunteers','Shift review',by(d.volunteers,f.vol).name));
 return out;
}
function requests(){
 const allReq=[...d.open,...d.done];
 return list('Request register',['High','Medium','Low','Delivered'],allReq.map(r=>[r.warehouse?'Delivered':({HIGH:'High',MEDIUM:'Medium',LOW:'Low'})[r.urgency],r.camp.name+' '+labels[r.item]+' #'+r.id,name(r.camp.name,'#'+r.id+' · '+time(r.createdAt)),labels[r.item],num(r.quantity),r.warehouse?badge('Delivered'):priority(r),r.warehouse?0:remaining(r),btn('plan:'+r.id,r.warehouse?'History':'Review')]),['Camp','Supply','Requested','Priority','To reserve','']);
}
function inventory(){
 const rows=d.lots.map(l=>{
 const state=l.expires<d.today?'Expired':Date.parse(l.expires)-Date.parse(d.today)<7*864e5?'Expiring':stock(l.warehouse_id,l.item)<=10?'Low':'Eligible';
 return [state,[wh(l.warehouse_id),labels[l.item],l.batch].join(' '),name(wh(l.warehouse_id),l.batch),labels[l.item],l.qty,l.expires==='9999-12-31'?'Unspecified':l.expires,badge(state,state==='Expired'?'red':state==='Eligible'?'green':'orange'),manage()?btn('lot:'+l.id,'Manage'):''];
 });
 return panel('Unreserved stock',table(['Depot',...Object.values(labels),''],d.warehouses.map(w=>[name(w.name,ref('depot'+w.id).district),...keys.map(k=>stock(w.id,k)<=10?badge(stock(w.id,k),'orange'):stock(w.id,k)),manage()?btn('depot:'+w.id,'Edit location'):''])))+
 list('Stock lots',['Eligible','Low','Expired','Expiring'],rows,['Warehouse','Supply','Units','Use by','Status',''],pad('Nearest expiry first. Expired batches are excluded. Low stock is 10 units or fewer per depot.'))+
 panel('Loss and transfer log',table(['Event','Lot','Units','Details'],d.fields.filter(x=>['waste','transfer'].includes(x.kind)).map(x=>[esc(x.kind),esc(x.lot),esc(x.qty),esc(x.note||wh(x.to))])));
}
function deliveries(){
 return list('Shipments',['Reserved','In transit','Delivered','Disputed','Reviewed','Quarantined'],d.ships.map(s=>{
 let r=by([...d.open,...d.done],s.request_id);
 return [s.phase,'#'+s.id+' '+wh(s.warehouse_id)+' '+r.camp.name,name('#'+s.id+' · '+r.camp.name,wh(s.warehouse_id)),labels[r.item],(s.received??'—')+' / '+s.qty,badge(s.phase,s.phase==='Disputed'?'red':s.phase==='Delivered'?'green':'blue'),time(s.stamp),btn('ship:'+s.id,'Details')];
 }),['Shipment','Supply','Received / sent','Status','Updated',''],'');
}
function camps(){
 return list('Camp directory',['High','Capacity warning','Space available'],d.camps.map(c=>{
 const p=profile(c.id),full=p.people>=p.capacity*.9;
 return [full?'Capacity warning':arr(c.id).some(x=>x.urgency==='HIGH')?'High':'Space available',c.name+' '+(p.district||''),name(c.name,p.district),p.capacity?badge(p.people+' / '+p.capacity,full?'orange':'green'):'No census',arr(c.id).length,team(c.id).length,all('inspection').find(i=>i.camp==c.id)?.status?esc(all('inspection').find(i=>i.camp==c.id).status):'Not checked',btn('details:'+c.id,'View camp')];
 }),['Camp','Occupancy','Open needs','Team','Hygiene','']);
}
function volunteers(){
 return list('Team directory',['Available','Assigned','On shift','Unverified'],d.volunteers.map(v=>{
 const f=ref('skill'+v.id),state=f.since?'On shift':v.camp?'Assigned':f.verified?'Available':'Unverified';
 return [state,[v.name,f.skill,f.language,v.camp?.name].join(' '),name(v.name,f.language),name(f.skill||'Unlisted',f.shift),badge(state,f.verified?'green':'orange'),esc(v.camp?.name||'—'),f.since?num((Date.now()-f.since)/36e5)+' h':'—',btn('vol:'+v.id,'Profile')];
 }),['Volunteer','Skill','Status','Camp','Shift time',''],can('NGO DISTRICT')?pad(btn('scanVol','Scan attendance QR','quiet','scan-line')+' '+btn('match','Match by skill','outline','users')):'');
}
function donations(){
 return panel('Outstanding needs',table(['Item','Unreserved demand','Pledged','Still needed'],keys.map(k=>{
 let n=sum(d.open.filter(r=>r.item===k),remaining),pledged=d.pledges[k]||0;
 return [labels[k],n,pledged,Math.max(0,n-pledged)];
 })),badge('Goods only'))+panel('Contribution history',table(['Donor','Item','Quantity','Status',''],all('donation').map(f=>[name(f.name,time(f.stamp)),labels[f.item],esc(f.qty),badge(f.status,f.status==='Received'?'green':'orange'),f.status==='Received'?btn('ack:'+f.ref,'Receipt'):manage()?btn('accept:'+f.ref,'Receive'):'Pending'])));
}
function point(p){return p.lat&&p.lng&&Math.abs(+p.lat)<=90&&Math.abs(+p.lng)<=180}
function distance(a,b){
 if(!point(a)||!point(b))return Infinity;
 const rad=x=>x*Math.PI/180;
 return 12742*Math.asin(Math.min(1,Math.sqrt(Math.sin(rad(a.lat-b.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(a.lng-b.lng)/2)**2)));
}
function plot(){
 const pins=[...d.camps.map(c=>[c,profile(c.id),arr(c.id).some(r=>r.urgency==='HIGH')?'urgent':'normal']),...d.warehouses.map(w=>[w,ref('depot'+w.id),'depot'])].filter(a=>point(a[1]));
 if(!pins.length)return pad('Add coordinates in camp and warehouse profiles.');
 const xs=pins.map(a=>+a[1].lng),ys=pins.map(a=>+a[1].lat);
 const pos=(v,vs)=>9+82*(v-Math.min(...vs))/(Math.max(...vs)-Math.min(...vs)||1);
 const dots=pins.map(([c,p,kind],i)=>`<button title="${esc(c.name)}" aria-label="${esc(c.name)}" class="pin ${kind}" data-act="${kind==='depot'?'position':'details'}:${c.id}" style="left:${pos(xs[i],xs)}%;top:${100-pos(ys[i],ys)}%">${kind==='depot'?I('warehouse'):c.id}</button>`).join('');
 return `<div class="plot"><span>↑ N</span>${dots}</div><div class="legend"><span>🔴 High</span><span>🟢 Camp</span><span>🔵 Depot</span> · Coordinates only</div>`;
}
function routes(){
 return `<div class="split"><div>${panel('Location plot',plot()+pad((portable?'':btn('geo','Open online map','outline','map'))+'<br>Select a marker for details. Approximate training coordinates in demo mode. No road navigation.'))}</div>
 <div>${panel('Vehicles',table(['Vehicle','Last report',''],all('vehicle').map(v=>[name(v.name,v.status),name(v.place,time(v.stamp)),manage()?btn('location:'+v.ref,'Update'):''])) )}</div></div>`+
 panel('Route reports',table(['Depot','Camp','Access','Reported','Notes'],all('route').map(r=>[esc(wh(r.depot)),esc(camp(r.camp)),badge(r.status,r.status==='Blocked'?'red':'green'),time(r.stamp),esc(r.note)])),campUser()?btn('route','Report access'):'')+
 panel('Depot comparison',pad('Select Review on a request for depot availability and straight-line distances. Confirm access locally before sending a vehicle.'),link('requests','Requests'));
}
function help(){
 const cases=all('case'),other=all('sos').concat(all('complaint'));
 return hint('Training and coordination only. This inbox does not contact emergency services. Do not enter real sensitive information.')+
 panel('Assistance inbox',table(['Type','Report','Status','Follow-up',''],other.map(x=>[name(x.kind.toUpperCase(),time(x.stamp)),esc(x.note),badge(x.status,x.status==='Open'?'red':'green'),esc(x.resolution),can('DISTRICT')?btn('review:'+x.ref,'Review'):''])),btn('complaint','Log complaint'))+
 (can('DISTRICT')?panel('Restricted family tracing',table(['Case','Alias & age','Last seen','Review suggestions',''],cases.map(x=>[name(x.type,x.status),name(x.alias,x.age),esc(x.place),esc(cases.filter(y=>x.type!==y.type&&x.alias.toLowerCase()===y.alias.toLowerCase()&&Math.abs(+x.age- +y.age)<3).map(y=>y.place).join(', ')||'—'),btn('review:'+x.ref,'Review')])),btn('case','Add report')):'')+
 panel('District contacts',table(['Service','Phone','Verified by'],all('contact').map(x=>[esc(x.name),esc(x.phone),esc(x.author)])),can('DISTRICT')?btn('contact','Add contact'):'');
}
function alerts(){
 return panel('Official warnings',pad('<p>Verify instructions directly with issuing authorities. Imported headlines are for reference only.</p><a class="outline" target="_blank" rel="noopener" href="https://sachet.ndma.gov.in/">NDMA Sachet</a> '+(portable?'':btn('feed','Check configured RSS'))+'<div id="feed"></div>'))+
 panel('Local advisories',table(['Area','Advisory','Source','Valid through',''],all('alert').map(a=>[esc(a.place),esc(a.note),esc(a.source),esc(a.expires),a.expires<d.today?'Expired':a.status==='Open'&&can('DISTRICT')?btn('review:'+a.ref,'Update'):esc(a.status)])),!portable&&can('DISTRICT')?btn('message','Send notice'):'')+
 (staff()?panel('Operational warnings',pad(signals().join('')||'No warnings.')):'');
}
function reports(){
 const series=[];
 for(const c of d.camps)for(const k of keys){
  const f=forecast(c.id,k);if(!f)continue;
  const h=coverage(profile(c.id),k);
  series.push([name(c.name,labels[k]),`<div class="trend">${f.a.map(n=>`<i title="${n}" style="height:${Math.round(n*100/Math.max(...f.a))}%"></i>`).join('')}</div>`,num(f.mean),num(f.next),Number.isFinite(h)?badge(num(h)+' h',h<24?'red':'green'):'—',esc(f.date)]);
 }
 return panel('Consumption forecast',table(['Camp','Recent usage','Daily average','Next day','Coverage','Latest'],series)+pad('Uses up to 14 reported days. A least-squares trend estimates next-day consumption from four or more observations. Otherwise it uses the average. Coverage uses the last reported camp balance and mean consumption. Verify estimates before acting.'),campUser()?btn('usage','Log usage'):'')+
 panel('Request outcomes',table(['Camp','Open','Delivered','Unassigned units','Team'],d.camps.map(c=>[esc(c.name),arr(c.id).length,d.done.filter(r=>r.camp.id===c.id).length,sum(arr(c.id),remaining),team(c.id).length])))+
 (can('DISTRICT')?list('Audit trail',[],d.audit.map(a=>['',a.actor+' '+a.action,time(a.stamp),esc(a.actor),esc(a.action)]),['Time','Account','Event']):'');
}
function settings(){
 return panel('Your workspace',pad(`<p>${esc(me.user)} · ${roles[me.role]} · ${me.demo?'In-memory demo':'Database mode'}</p>
 <div class="flex">${btn('logout','Sign out')+btn('dark','Toggle theme')+btn('large','Text size')+btn('read','Screen reader focus')+btn('guide','Quick guide')}</div><p>Use / to search, Escape to close. Language support covers navigation, supplies and common actions. Detailed guidance is in English.</p>`))+
 panel('Offline requests',table(['Camp','Supply','Quantity',''],drafts().map((r,i)=>[esc(camp(r.camp)),labels[r.item],esc(r.qty),btn('sync:'+i,'Submit')+btn('discard:'+i,'Discard')]))+pad('Drafts stay on this browser. Check camp and quantity before submission. No stock is reserved offline.'))+
 (!portable&&can('ADMIN')?panel('User accounts',table(['Account','Role'],d.accounts.map(a=>[esc(a.login),esc(roles[a.authority]) ])),btn('account','Create staff account')):'');
}
function exportBook(){
 const sets={
 Camps:[['Name','District','Population','Capacity'],...d.camps.map(c=>[c.name,profile(c.id).district,profile(c.id).people,profile(c.id).capacity])],
 Requests:[['ID','Camp','Supply','Quantity','Priority','Status'],...[...d.open,...d.done].map(r=>[r.id,r.camp.name,r.item,r.quantity,r.urgency,r.warehouse?'Delivered':'Open'])],
 Shipments:[['ID','Request','Warehouse','Quantity','Received','State'],...d.ships.map(s=>[s.id,s.request_id,wh(s.warehouse_id),s.qty,s.received,s.phase])],
 Stock:[['Depot','Item','Batch','Quantity','Use by'],...d.lots.map(l=>[wh(l.warehouse_id),l.item,l.batch,l.qty,l.expires])],
 Forecast:[['Camp','Supply','Average','Prediction'],...d.camps.flatMap(c=>keys.filter(k=>forecast(c.id,k)).map(k=>[c.name,k,forecast(c.id,k).mean,forecast(c.id,k).next]))]};
 const book=XLSX.utils.book_new();
 for(const [title,data] of Object.entries(sets))XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet(data),title);
 XLSX.writeFile(book,'CampLink-'+d.today+'.xlsx');
}
function plan(id){
 const r=by([...d.open,...d.done],id),need=r.warehouse?0:remaining(r);
 const score=risk(r);
 let left=need;
 const options=d.warehouses.map(w=>{
 const route=ref('route'+r.camp.id+':'+w.id),blocked=route.status==='Blocked';
 const dist=distance(profile(r.camp.id),ref('depot'+w.id));
 return {w,route,dist,blocked,avail:blocked?0:stock(w.id,r.item)};
 }).sort((a,b)=>Number(b.route.status==='Open')-Number(a.route.status==='Open')||a.dist-b.dist||b.avail-a.avail);
 const base=`<p>${esc(r.camp.name)} · ${labels[r.item]} · ${r.quantity} requested</p>`+
 (r.warehouse?badge('Delivered'):hint('<b>Review score '+score.score+' / 100</b><br>'+score.factors.map(a=>a.join(' +')).join(' · ')+'. Advisory only.'))+
 ships(id).map(s=>btn('ship:'+s.id,'#'+s.id+' · '+s.phase+' · '+s.qty,'quiet')).join(' ');
 if(!need)return show('Request #'+id,base+pad(r.warehouse?'All units accounted for.':'All outstanding units reserved or in transit.'));
 const content=base+'<h3>'+need+' units still needed</h3><p>Reported open routes first, then straight-line distance. Confirm access and quantities before reserving.</p>'+
 options.map(({w,route,dist,avail})=>{
 const n=Math.min(avail,left);left-=n;
 return `<div class="allocation">${name(w.name,avail+' eligible · '+(route.status||'Unverified')+(isFinite(dist)?' · '+num(dist)+' km':'')+(route.stamp?' · '+time(route.stamp):''))}
 ${manage()?number('w'+w.id,'Units',n,0,avail):''}</div>`;
 }).join('')+'<div class="preview" id="balance"></div>';
 show('Allocate #'+id,content,manage()&&!options.every(x=>!x.avail)?'reserve':'',{request:r.id},'Reserve stock');
 const update=()=>{
 const total=sum([...dlg.querySelectorAll('input')],x=>x.value);
 $('#balance').textContent=manage()?total+' selected · '+(need-total)+' remaining after reservation':'Warehouse approval required.';
 const submit=dlg.querySelector('[type=submit]');if(submit)submit.disabled=total<=0||total>need;
 };
 dlg.querySelectorAll('input').forEach(x=>x.oninput=update);update();
}
function qr(text){
 const q=qrcode(0,'M');q.addData(text);q.make();
 return '<div class="qr">'+q.createImgTag(4,14)+'</div>';
}
function shipment(id){
 const s=by(d.ships,id),v=ref(s.vehicle),r=by([...d.open,...d.done],s.request_id);
 let info=hint(esc(wh(s.warehouse_id))+' to '+esc(r.camp.name)+'<br>'+s.qty+' '+labels[r.item]+' · '+s.phase+(s.expiry==='9999-12-31'?'':' · use by '+esc(s.expiry)))+
 (v.name?name(v.name,v.place):'')+(s.note?pad(esc(s.note)):'');
 if(s.phase==='Reserved'&&manage()){
 const vehicles=all('vehicle').filter(v=>v.status==='Available');
 return show('Shipment #'+id,info+btn('cancel:'+id,'Quarantine reservation','quiet')+
 (vehicles.length?choice('vehicle','Vehicle',vehicles.map(v=>[v.ref,v.name]))+toggle('checked','Route and batch validity checked').replace('checkbox"','checkbox" required'):'<p>Add an available vehicle in Map & fleet.</p>'),vehicles.length?'dispatch':'',{shipment:id},'Dispatch');
 }
 if(s.phase==='In transit'){
 if(s.code)info+=qr('CL|'+id+'|'+s.code)+'<p class="code">'+esc(s.code)+'</p>'+btn('print','Print waybill');
 if(campUser())info+=btn('receive:'+id,'Record delivery');
 }
 if(s.phase==='Disputed'&&can('DISTRICT'))info+=btn('resolve:'+id,'Record investigation');
 show('Shipment #'+id,info);
}
function receipt(id,code=''){
 const s=by(d.ships,id);if(s.phase!=='In transit')throw Error('Select an in-transit shipment.');
 show('Receive #'+id,input('code','Waybill code',code)+number('received','Received in usable condition',s.qty,0,s.qty)+input('note','Explain any shortfall','','text',''),'receipt',{shipment:id},'Confirm receipt');
}
function scanner(vol){
 show(vol?'Attendance scanner':'Delivery scanner','<p>Choose a QR image or use your phone camera.</p><input type="file" id="photo" accept="image/*" capture="environment"><div role="alert"></div>');
 $('#photo').onchange=async e=>{
 try{
 let raw;
 const file=e.target.files[0];
 if(file.size>12000000)throw Error();
 if(file.type==='image/png'){
  const pixels=await file.arrayBuffer();
  const header=new DataView(pixels);
  if(header.getUint32(16)*header.getUint32(20)>12000000)throw Error();
  const image=UPNG.decode(pixels);
  raw=jsQR(new Uint8ClampedArray(UPNG.toRGBA8(image)[0]),image.width,image.height);
 }else{
 const img=await createImageBitmap(file),canvas=document.createElement('canvas');
 const scale=Math.min(1,1600/Math.max(img.width,img.height));canvas.width=img.width*scale;canvas.height=img.height*scale;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
 raw=jsQR(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 }
 const [type,id,code]=raw.data.split('|');if(!/^\d+$/.test(id)||type!==(vol?'VOL':'CL'))throw Error();
 if(vol)volProfile(id);else receipt(id,code);
 }catch(e){dlg.querySelector('[role=alert]').textContent='Invalid image or unavailable record. Try another QR code.'}
 };
}
function campDetails(id){
 const c=by(d.camps,id),p=profile(id),counts=arr(id),f=all('inspection').find(x=>x.camp==id);
 show(c.name,hint(p.capacity?num(p.people)+' / '+num(p.capacity)+' places · '+Math.max(0,p.capacity-p.people)+' free<br>'+esc(p.children)+' children · '+esc(p.seniors)+' seniors · '+esc(p.access)+' accessibility needs · '+esc(p.maternal)+' maternal support · '+esc(p.animals)+' animals':'No census yet.')+
 (campUser()?'<div class="flex">'+btn('profile:'+id,'Census')+btn('calc:'+id,'Daily needs')+btn('request:'+id,'New request')+btn('inspection:'+id,'Hygiene check')+btn('checklist:'+id,'Checklist')+'</div>':'')+
 '<h3>Open requests</h3>'+counts.map(r=>btn('plan:'+r.id,labels[r.item]+' × '+r.quantity,'quiet')).join('')+
 '<h3>Team</h3>'+esc(team(id).map(v=>v.name).join(', ')||'Unassigned')+
 '<h3>Latest inspection</h3>'+esc(f?f.status+' · '+f.note+' · '+time(f.stamp):'No report')+
 '<h3>Reported balance</h3>'+esc(p.food??'—')+' packets · '+esc(p.water??'—')+' bottles'+mapLink(p));
}
function mapLink(p){return point(p)?`<p>${esc(p.lat)}, ${esc(p.lng)} <a href="https://www.openstreetmap.org/?mlat=${+p.lat}&amp;mlon=${+p.lng}#map=14/${+p.lat}/${+p.lng}" rel="noreferrer" target="_blank">OpenStreetMap</a></p>`:''}
function geo(p){return input('district','District',p.district)+input('lat','Latitude',p.lat,'number','step="any" min="-90" max="90" required')+input('lng','Longitude',p.lng,'number','step="any" min="-180" max="180" required')}
function calculate(id){
 const p=profile(id);
 if(!p.capacity)return editCamp(id);
 show('Daily planning','<p>Enter locally approved rates. Water is counted in bottles of your chosen standard size. Estimates use the last census balance.</p>'+
 choice('unit','Supply',[['WATER','Water bottles'],['FOOD_PACKETS','Food packets'],['ANIMAL_FEED','Animal feed']])+number('rate','Units per person or animal',1,1,1000)+number('days','Days',1,1,30)+'<div id="estimate"></div>');
 const update=()=>{
 const k=$('[name=unit]').value,n=(k==='ANIMAL_FEED'?p.animals:p.people)*$('[name=rate]').value*$('[name=days]').value;
 const have=k==='WATER'?p.water:k==='FOOD_PACKETS'?p.food:0;
 const pending=sum(arr(id).filter(r=>r.item===k),r=>r.quantity-sum(ships(r.id),s=>s.received));
 const need=Math.max(0,n-have-pending);
 $('#estimate').innerHTML=hint(num(n)+' required · '+have+' reported · '+pending+' pending<br>'+num(need)+' additional units')+(need?btn('request:'+id+':'+k+':'+need,'Review request'):'');
 };dlg.querySelectorAll('select,input').forEach(x=>x.oninput=update);update();
}
function editCamp(id){
 const p=profile(id);
 show('Camp census',geo(p)+'<div class="pairs">'+Object.entries({capacity:'Capacity',people:'People',children:'Children',seniors:'Seniors',access:'Accessibility needs',maternal:'Maternal support',animals:'Animals',food:'Food packets',water:'Water bottles'}).map(([k,t])=>number(k,t,p[k]??0,k==='capacity'?1:0)).join('')+'</div>','profile',{camp:id});
}
function volProfile(id){
 const v=by(d.volunteers,id);if(!v.id)throw Error('Volunteer missing');
 const f=ref('skill'+id),records=all('attendance').filter(a=>a.vol==id),hours=sum(records,a=>a.end-a.start)/36e5;
 let info=hint(esc([f.skill,f.language,f.shift,f.verified?'Verified':'Unverified',v.camp?.name].filter(Boolean).join(' · ')))+
 (f.last?'<p>Last check-out '+time(f.last)+'</p>':'')+(f.since?'<p>On shift since '+time(f.since)+'</p>':'');
 if(can('DISTRICT NGO'))info+='<div class="flex">'+btn('skill:'+id,'Edit profile')+btn('train:'+id,ref('training'+id).passed?'Induction passed':'Induction quiz')+(v.camp?btn('clock:'+id,f.since?'Check out':'Check in')+(!f.since?btn('release:'+id,'Release'):''):f.verified?btn('assign:'+id,'Assign'):'')+btn('volqr:'+id,'QR badge')+(records.length?btn('certificate:'+id,'Certificate'):'')+'</div>';
 show(v.name,info+'<h3>'+num(hours)+' hours completed</h3>'+records.map(a=>pad(esc(camp(a.camp))+' · '+time(a.start)+' – '+time(a.end))).join(''));
}
function requestForm(id,k,n){
 const html=campPick(id)+supply(k)+quantity(n)+choice('urgency','Priority',[['MEDIUM','Medium'],['HIGH','High'],['LOW','Low']])+'<div id="duplicate"></div>';
 show('New request',html,'request',{},'Send request');
 const update=()=>{
 const similar=d.open.filter(r=>r.camp.id==$('[name=camp]').value&&r.item===$('[name=item]').value);
 $('#duplicate').innerHTML=similar.length?hint('Open request '+similar.map(r=>'#'+r.id+' ('+r.quantity+')').join(', ')+toggle('confirm','This is a separate need').replace('checkbox"','checkbox" required')):'';
 };
 dlg.querySelectorAll('select').forEach(s=>s.onchange=update);update();
}
function liveMap(){
 show('Online map','<div id="geo"></div><p>Approximate positions. Roads and routes are not verified. Online tiles require an internet connection.</p>');
 const map=L.map('geo').setView([12.98,77.59],10);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'}).addTo(map);
 const bounds=[];
 for(const [c,isDepot] of [...d.camps.map(c=>[c,false]),...d.warehouses.map(c=>[c,true])]){
  const p=isDepot?ref('depot'+c.id):profile(c.id);if(!point(p))continue;
  const xy=[Number(p.lat),Number(p.lng)];bounds.push(xy);
  L.circleMarker(xy,{color:isDepot?'#2460b2':arr(c.id).some(high=>high.urgency==='HIGH')?'#d94739':'#128575',fillOpacity:.8}).bindPopup(esc(c.name)).addTo(map);
 }
 if(bounds.length)map.fitBounds(bounds,{padding:[25,25],maxZoom:13});
}
