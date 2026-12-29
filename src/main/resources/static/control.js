// Shared UI for the live portfolio sandbox and the Spring application.
const portable=typeof sandboxApi==='function';
const age=when=>Math.max(0,Math.floor((Date.now()-when)/60000));
const ageLabel=t=>!t?'Not reported':age(t)<60?age(t)+' min ago':Math.floor(age(t)/60)+' h ago';
const statusTag=v=>badge(v,['Escalated','Rejected','Overdue'].includes(v)?'red':['Review','Open','Pending','Stale'].includes(v)?'orange':'green');
function scenarios(){
 return `<div class="split exercise"><div>${panel('Flood preparedness drill',pad(
 '<p>Change the assumptions to estimate unmet demand. This exercise does not reserve stock or send requests.</p>'+
 [['population','People requiring help',250,10000,250,2500],['days','Days to cover',1,14,1,3],['loss','Stock inaccessible (%)',0,100,5,25],['staff','People per volunteer',10,100,5,40]].map(([k,t,min,max,step,v])=>`<label class="slide">${t}<output id="out${k}">${v}</output><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" value="${v}"></label>`).join('')+
 '<p>Illustrative daily assumptions per person</p><div class="pairs">'+number('foodRate','Food packets',3,1,20)+number('waterRate','Water bottles',3,1,20)+'</div>'))}</div>
 <div id="outcome"></div></div>`;
}
function simulate(){
 const read=k=>Number($('#'+k).value);
 for(const k of ['population','days','loss','staff'])$('#out'+k).textContent=num(read(k));
 const n=read('population'),units=n*read('days'),ratio=1-read('loss')/100;
 const cap=sum(all('profile'),p=>Math.max(0,p.capacity-p.people)),free=d.volunteers.filter(v=>!v.camp&&ref('skill'+v.id).verified).length;
 const values=[['Food packets',units*Number($('[name=foodRate]').value),Math.floor(sum(d.lots.filter(l=>l.item==='FOOD_PACKETS'&&l.expires>=d.today),l=>l.qty)*ratio)],
 ['Water bottles',units*Number($('[name=waterRate]').value),Math.floor(sum(d.lots.filter(l=>l.item==='WATER'&&l.expires>=d.today),l=>l.qty)*ratio)],
 ['Camp places',n,cap],['Verified volunteers',Math.ceil(n/read('staff')),free]];
 $('#outcome').innerHTML=panel('Projected shortfall',pad(values.map(([t,w,h])=>`<div class="bar"><b>${t}</b>${statusTag(w>h?num(w-h)+' short':'Covered')}</div><div class="track"><i style="background:#119782;width:${Math.min(100,100*h/Math.max(1,w))}%"></i></div><p>${num(h)} available of ${num(w)} needed</p>`).join('')+btn('print','Print drill results','outline','printer')));
}
function control(){
 const cases=all('sos').concat(all('incident')).sort((a,b)=>(a.created||a.stamp)-(b.created||b.stamp));
 const active=cases.filter(a=>!['Resolved','Closed'].includes(a.status));
 const stale=d.camps.filter(c=>!profile(c.id).stamp||age(profile(c.id).stamp)>=30);
 const openCounts=all('count').filter(c=>c.status==='Pending');
 return `<div class="metrics">${metric('control','radio','Active incidents',active.length,'blue','Includes incoming SOS reports')+
 metric('control','clock-3','Escalated',active.filter(x=>x.status==='Escalated').length,'red','Unacknowledged after 5 min')+
 metric('camps','tent-tree','Stale census',stale.length,'orange','30 min or no update')+
 metric('stock','warehouse','Stock reviews',openCounts.length,'purple','Awaiting approval')}</div>`+
 panel('Incident desk',table(['Incident','Area','Age','Owner','State',''],cases.map(x=>{
 const related=cases.filter(a=>a.ref!==x.ref&&x.place&&a.place?.trim().toLowerCase()===x.place.trim().toLowerCase()&&Math.abs((a.created||a.stamp)-(x.created||x.stamp))<3600000);
 return [name(x.note,related.length?related.length+' nearby · check duplicates':x.author),esc(x.place||'Unknown'),ageLabel(x.created||x.stamp),esc(x.owner||'Unassigned'),statusTag(x.status),btn('incidentEdit:'+x.ref,'Review')];
 }),'No active reports. Create a practice incident to test the workflow.'),btn('incident','New incident','primary','plus'))+
 panel('Physical stock checks',table(['Lot','Recorded','Counted','Variance','State',''],all('count').map(x=>[name('#'+x.lot,x.note),num(x.expected),num(x.actual),num(x.actual-x.expected),statusTag(x.status),x.status==='Pending'?btn('approve:'+x.ref,'Decide'):''])),btn('count','Record count'))+
 panel('Data freshness',table(['Camp','Last census','Population','State',''],d.camps.map(c=>[esc(c.name),ageLabel(profile(c.id).stamp),num(profile(c.id).people||0),statusTag(stale.includes(c)?'Stale':'Current'),btn('profile:'+c.id,'Update')])))+
 panel('Partner performance',table(['Organisation','Review','Recorded handovers','Units distributed',''],all('partner').map(p=>[name(p.name,p.note),statusTag(p.status),all('distribution').filter(x=>x.partner===p.ref).length,sum(all('distribution').filter(x=>x.partner===p.ref),x=>x.qty),btn('verify:'+p.ref,'Review')])),btn('partner','Register partner'))+
 panel('Daily snapshots',table(['Day','Open requests','Delivered requests','Visible camps'],all('daily').slice(0,30).map(a=>[esc(a.day),a.open,a.done,a.camps]))+pad('Daily summaries use India time. '+(portable?'The browser records a snapshot on the first visit each day.':'The server records a snapshot each day.')));
}
function followup(){
 return panel('Distribution at camp',table(['Shipment','Camp','Confirmed','Handed out','Remaining',''],d.ships.filter(s=>s.received>0).map(s=>{
 const r=by([...d.open,...d.done],s.request_id),n=sum(all('distribution').filter(f=>f.shipment==s.id),f=>f.qty);
 return ['#'+s.id,esc(r.camp.name),s.received,n,s.received-n,campUser()&&s.received>n?btn('give:'+s.id,'Record'):''];
 }),'Confirm a shipment receipt to record distribution.'))+
 panel('Distribution register',table(['Group reference','Shipment','Units','Recorded by'],all('distribution').map(x=>[esc(x.group),'#'+esc(x.shipment),esc(x.qty),name(x.author,time(x.stamp))])));
}
function planning(){
 return panel('Replenishment review',table(['Camp','Supply','Forecast / day','Balance','Pending',''],d.camps.flatMap(c=>['FOOD_PACKETS','WATER'].map(k=>{
 const f=forecast(c.id,k);if(!f)return null;
 const have=Number(k==='WATER'?profile(c.id).water:profile(c.id).food);
 if(!isFinite(have))return null;
 const waiting=sum(arr(c.id).filter(r=>r.item===k),r=>r.quantity-sum(ships(r.id),s=>s.received));
 const need=Math.max(0,f.next*2-have-waiting);
 return [esc(c.name),labels[k],f.next,have,waiting,need&&campUser()?btn('request:'+c.id+':'+k+':'+need,'Review '+num(need)):num(need)+' needed'];
 }).filter(Boolean)))+pad('Proposals cover two forecast days and subtract the last balance and outstanding requests. Check counts first.'));
}
function extra(k,id){
 const x=ref(id);
 switch(k){
 case 'incident':return show('Open incident',input('place','Area')+notes('What happened?'),k);
 case 'incidentEdit':return show('Incident review',hint(esc(x.note))+
 choice('status','Action',['Acknowledged','Assigned','Resolved'])+input('owner','Responsible team',x.owner||me.user)+input('resolution','Next step or outcome',x.resolution)+
 choice('related','Related report',[['','No linked report'],...all('sos').concat(all('incident')).filter(a=>a.ref!==id).map(a=>[a.ref,a.note])],x.related,true),k,{ref:id,type:x.kind});
 case 'count':return show('Physical stock check',choice('lot','Counted batch',d.lots.map(l=>[l.id,wh(l.warehouse_id)+' · '+labels[l.item]+' #'+l.id]))+number('actual','Physical units')+notes('Count reference'),k);
 case 'approve':return show('Reconcile lot #'+x.lot,hint(num(x.expected)+' recorded / '+num(x.actual)+' counted')+choice('status','Decision',['Rejected','Approved'])+notes('Reason'),k,{ref:id});
 case 'partner':return show('New partner',input('name','Organisation')+notes('Verification reference (no personal details)'),k);
 case 'verify':return show('Review '+x.name,hint(esc(x.note))+choice('status','Decision',['Rejected','Verified'])+notes('Review record'),k,{ref:id});
 case 'give':return show('Last-mile distribution',input('group','Anonymous group reference')+quantity()+choice('partner','Partner',[['','Camp staff'],...all('partner').filter(p=>p.status==='Verified').map(p=>[p.ref,p.name])],'',true), 'distribution',{shipment:id});
 case 'train':return show('Volunteer induction',hint('Check in before starting work. Notify your assigned coordinator if access is blocked. Record the actual amount received.')+
 choice('answer','Your delivery is short. What should you record?',[['','Select an answer'],['requested','Requested amount'],['actual','Actual received quantity']])+
 choice('access','What if a road is blocked?',[['','Select an answer'],['report','Inform the coordinator'],['ignore','Ignore the report']]),'training',{vol:id},'Submit check');
 }
}
