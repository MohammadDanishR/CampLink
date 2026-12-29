// Portal navigation and citizen ticket workflow
const portalWords={
 en:['Citizen portal','Staff portal','Request help','Report incident','My requests','Guest SOS','Find camps','Alerts'],
 kn:['ನಾಗರಿಕರ ಪೋರ್ಟಲ್','ಸಿಬ್ಬಂದಿ ಪೋರ್ಟಲ್','ಸಹಾಯ ಕೇಳಿ','ಘಟನೆ ವರದಿ ಮಾಡಿ','ನನ್ನ ವಿನಂತಿಗಳು','ಅತಿಥಿ SOS','ಶಿಬಿರಗಳು','ಎಚ್ಚರಿಕೆಗಳು'],
 hi:['नागरिक पोर्टल','कर्मचारी पोर्टल','मदद मांगें','घटना बताएं','मेरे अनुरोध','अतिथि SOS','शिविर खोजें','अलर्ट'],
 te:['పౌరుల పోర్టల్','సిబ్బంది పోర్టల్','సహాయం కోరండి','ఘటన నివేదించండి','నా అభ్యర్థనలు','అతిథి SOS','శిబిరాలు','హెచ్చరికలు'],
 ta:['குடிமக்கள்','பணியாளர்கள்','உதவி கேட்க','சம்பவ அறிக்கை','என் கோரிக்கைகள்','விருந்தினர் SOS','முகாம்கள்','எச்சரிக்கைகள்'],
 ml:['പൗരന്മാർ','ജീവനക്കാർ','സഹായം തേടുക','സംഭവം അറിയിക്കുക','എന്റെ അപേക്ഷകൾ','അതിഥി SOS','ക്യാമ്പുകൾ','അറിയിപ്പുകൾ'],
 ur:['شہری پورٹل','عملے کا پورٹل','مدد طلب کریں','واقعہ رپورٹ کریں','میری درخواستیں','مہمان SOS','کیمپ تلاش کریں','انتباہات']
};
const pw=i=>(portalWords[lang]||portalWords.en)[i];
function langSelect(){
 return '<select id="plang" aria-label="Language">'+Object.entries(languageNames).map(([k,v])=>`<option value="${k}" ${lang===k?'selected':''}>${v}</option>`).join('')+'</select>';
}
function setPortalLanguage(){
 $('#plang').onchange=e=>{localStorage.language=lang=e.target.value;me.role?citizenPage():login()};
}
const safety=()=>'<div class="drill">'+I('circle-alert')+'<span>Training only · Use fictional details. No emergency services are contacted.</span></div>';
const directoryBtns=()=>btn('p-camps',pw(6),'quiet','tent-tree')+btn('p-alerts',pw(7),'quiet','bell');
const photoCredits=[
 ['Ministry of Home Affairs','Kerala flood response, 2018','https://commons.wikimedia.org/wiki/File:The_NDRF_teams_carrying_out_rescue_and_relief_operations_in_flood-affected_areas_of_Kerala_on_August_11,_2018_(1).JPG'],
 ['Indian Navy','Eluru relief operations, 2022','https://commons.wikimedia.org/wiki/File:Indian_Navy_HADR_operations_in_inundated_villages_in_Eluru_District_on_16_July_2022_-_01.jpg']
];
function photoCredit(index){
 const [byline,place,url]=photoCredits[index];
 return `<a class="credit" href="${esc(url)}" target="_blank" rel="noreferrer">${place} · ${byline} · GODL India ${I('arrow-up-right')}</a>`;
}
const callbackInput=()=>input('callback','Callback number (optional)','','tel','autocomplete="off" inputmode="numeric" pattern="[0-9]{10}" placeholder="10 digits" title="Enter 10 digits or leave blank"');
function login(){
 clearInterval(revisionTimer);me={demo:me.demo};d=null;query=filter='';view='';offline=false;
 $('aside').innerHTML='';$('header').innerHTML='';authPage(location.hash==='#staff'?'staff':location.hash==='#register'?'register':'citizen');
}
function authPage(mode){
 const staffMode=mode==='staff',register=mode==='register',side=staffMode?1:0;
 document.body.className='signedOut gateway'+(staffMode?' restricted':'');
 document.title=(staffMode?'Staff sign in':register?'Create citizen account':'Citizen sign in')+' · CampLink';
 const locked=staffMode&&portable;
 const entry=staffMode?'Authorized staff only':register?'Create your account':'Welcome back';
 const subtitle=staffMode?'Use the credentials issued by your administrator.':register?'Track requests and receive updates in one place.':'Sign in to request help and track your updates.';
 const form=`<form id="entryForm">
 ${register?input('fullName','Full name','','text','required minlength="2" autocomplete="name" placeholder="Your name"')+callbackInput():''}
 ${input('user',staffMode?'Staff username':'Username','','text','required minlength="3" autocomplete="username" pattern="[a-zA-Z0-9._\\-]{3,50}" placeholder="Enter username" title="3 to 50 letters, numbers, dots, underscores or hyphens"')}
 <div class="passwordLine">${input('password','Password','','password','required '+(register?'minlength="12" autocomplete="new-password" placeholder="At least 12 characters"':'autocomplete="current-password" placeholder="Enter password"'))}
 ${btn('p-reveal','Show','reveal')}</div>
 ${register?'<small>Use a fictional name and test password. In the Java app, authorized reviewers see the name and callback number you provide.</small>':''}
 <div role="alert"></div><button type="submit" class="primary loginSubmit">${register?'Create citizen account':staffMode?'Sign in to staff portal':'Sign in'} ${I('arrow-right')}</button>
 </form>`;
 root.innerHTML=`<div class="splitLogin">
 <div class="pictureSide">${brand}<div class="pictureCopy"><div class="kicker">${staffMode?'RELIEF OPERATIONS':'COMMUNITY RELIEF'}</div>
 <h1>${staffMode?'Coordinate the<br>response.':'Find help.<br>Stay connected.'}</h1>
 ${photoCredit(side)}</div></div>
 <div class="loginSide">
 <div class="accessBar">${langSelect()}<a href="${staffMode?'#citizen':'#staff'}">${I(staffMode?'arrow-right':'shield-check')}${pw(staffMode?0:1)}</a></div>
 <div class="loginBody"><div class="kicker">${I(staffMode?'shield-check':'hand-heart')} ${pw(side)}</div><h2>${entry}</h2>
 <p>${locked?'Staff accounts are available only on the private Java server. This preview cannot sign anyone in as staff.':subtitle}</p>
 ${staffMode?'':`<div class="switchTabs"><a href="#citizen" ${register?'':'aria-current="page"'}>Sign in</a><a href="#register" ${register?'aria-current="page"':''}>Create account</a></div>`}
 ${locked?'<a class="primary loginSubmit" href="#citizen">Return to citizen portal</a>':form}
 ${staffMode?'':`<div class="urgentBox"><span><strong>Need help without an account?</strong><small>Report an incident as a guest.</small></span>${btn('p-guest',pw(5),'danger','radio')}</div>
 <div id="guestRef" role="status"></div><div class="directoryLinks">${directoryBtns()}</div>`}
 <div class="demoCaption">${portable?'Preview only · Use a fictional name and a test password. Data stays in this tab. ':'Training only · Use fictional information. '}No emergency services are contacted.</div></div></div></div>`;
 setPortalLanguage();
 const formEl=$('#entryForm');
 if(!formEl)return;
 formEl.onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const submit=formEl.querySelector('[type=submit]'),error=formEl.querySelector('[role=alert]');
  const body=Object.fromEntries(new FormData(formEl));body.user=body.user.toLowerCase();
  saving=true;submit.disabled=true;error.textContent='';
  try{
   if(register)await api('register',body);
   me=await api('login',{user:body.user,password:body.password,portal:staffMode?'staff':'citizen'});
   history.replaceState(null,'',location.pathname);d=null;await start();scrollTo(0,0);
  }catch(err){error.textContent=err.message}
  finally{saving=false;submit.disabled=false}
 };
}

function citizenPage(){
 document.body.className='signedOut citizen';$('aside').innerHTML='';$('header').innerHTML='';
 document.title='CampLink · Citizen portal';
 root.innerHTML=`<div class="bar citizenTop">${brand}<div class="flex">${langSelect()}${btn('refresh','Refresh','quiet','refresh-cw')}${btn('logout','Sign out','outline','log-out')}</div></div>
 ${safety()}${offline?hint('Offline · Requests cannot be submitted right now.'):''}
 <div class="cHero"><div><span class="eyebrow">${pw(0)} · ${esc(me.fullName||me.user)}</span><h1>How can we help?</h1>
 <div class="flex">${btn('p-new:Food',pw(2),'primary','hand-heart')+btn('p-new:Incident',pw(3),'outline','megaphone')+btn('p-new:SOS','SOS','danger','radio')}</div></div>${photoCredit(1)}</div>
 <div class="flex shortcuts">${directoryBtns()+btn('p-new:Missing','Missing person','quiet','search')+btn('p-new:Volunteer','Volunteer','quiet','user-plus')+btn('p-new:Donate','Donate','quiet','hand-heart')}</div>
 ${(d.alerts||[]).length?hint(I('bell')+' '+esc(d.alerts[0].place)+' · '+esc(d.alerts[0].note)):''}
 <div class="bar heading"><h2>${pw(4)}</h2></div>${ticketList(false)}`;
 setPortalLanguage();
}
function inboxPrompt(){
 if(!can('DISTRICT'))return '';
 const n=(d.tickets||[]).filter(t=>t.status==='Submitted').length;
 return `<a class="inboxPrompt" href="#inbox">${I('messages-square')} Citizen inbox · ${n} awaiting review ${I('arrow-right')}</a>`;
}
function ticketList(operator){
 const data=[...(d.tickets||[])].sort((a,b)=>ticketOrder(a)-ticketOrder(b)||b.created-a.created);
 if(!data.length)return panel(operator?'Incoming reports':'Track help here',pad(operator?'No reports yet.':'Your tracking ID, team updates and confirmation button will appear here after you submit a request.'));
 return data.map(t=>{
  const open=t.status==='Submitted',assigned=t.status==='Assigned',complete=t.status==='Completed';
  const next=open?'Verify':assigned?'Mark completed':'Assign team';
  const late=open&&Date.now()-t.created>=300000;
  return `<section class="caseCard"><div class="bar"><div><b>${esc(t.category)} · ${esc(t.ref)}</b><small>${time(t.created)} · ${t.guest?'Guest':'Citizen'} · Group size · ${num(t.people)}</small></div><div class="flex">${late&&operator?badge('Overdue','red'):''}${operator?badge(t.priority,t.priority==='High'?'red':'blue'):''}${statusTag(t.status)}</div></div>
  ${operator?hint(name(t.guest?'Guest report':(t.fullName||t.username)+' · @'+t.username,'Self-reported · '+(t.callback?'Callback '+t.callback:'No callback number'))):''}
  <h3>${esc(t.place)}</h3><p>${esc(t.note)}</p>
  ${t.team?name('Assigned team',t.team):''}
  <ol class="trail">${t.history.map(h=>`<li><b>${esc(h.status)}</b> · ${time(h.time)}<div>${esc(h.note)}</div></li>`).join('')}</ol>
  ${t.rating?badge('Feedback '+t.rating+'/5'):''}
  <div class="flex">${t.hasPhoto?btn('p-photo:'+t.ref,'View photo','outline','camera'):''}
  ${operator&&['Submitted','Verified','Assigned'].includes(t.status)?btn('p-advance:'+t.ref,next,'primary')+(open?btn('p-reject:'+t.ref,'Decline','quiet'):''):''}
  ${!operator&&complete?btn('p-confirm:'+t.ref,'Confirm & rate','primary')+btn('p-reopen:'+t.ref,'Still need help','outline'):''}
  ${operator&&complete?badge('Awaiting citizen confirmation','blue'):''}</div></section>`;
 }).join('');
}
function ticketOrder(t){
 return (['Closed','Declined'].includes(t.status)?10:t.status==='Completed'?5:0)+({High:0,Normal:1,Low:2}[t.priority]||0);
}
async function shrink(file){
 if(!file)return '';
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>4000000)throw Error('Use a JPEG or PNG up to 4 MB.');
 const pic=await createImageBitmap(file),canvas=document.createElement('canvas');
 for(const edge of [600,400,240]){
  const scale=Math.min(1,edge/Math.max(pic.width,pic.height));
  canvas.width=Math.max(1,pic.width*scale);canvas.height=Math.max(1,pic.height*scale);
  canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height);
  const data=canvas.toDataURL('image/jpeg',.64).split(',')[1];
  if(data.length<=48000){pic.close();return data}
 }
 pic.close();throw Error('Try a smaller picture.');
}
async function portalAction(k,id){
 if(k==='reveal'){
  const f=$('#entryForm [name=password]');f.type=f.type==='password'?'text':'password';
  $('.reveal').textContent=f.type==='password'?'Show':'Hide';return;
 }
 if(k==='camps'||k==='alerts'){
  const data=await api('public');
  if(k==='alerts')return show(pw(7),safety()+(data.alerts.map(x=>pad(name(x.place,x.note)+name(x.source,'Until '+x.expires))).join('')||pad('No active advisories.')));
  show(pw(6),safety()+'<p>Check availability directly before travelling. Distances are straight-line estimates.</p>'+
   input('area','Filter by name or district','','search','')+btn('p-near',me.demo?'Sort from sample location':'Sort by distance','quiet','map-pin')+'<div id="campMatches"></div>');
  let origin;
  function draw(){
   const q=dlg.querySelector('[name=area]').value.toLowerCase();
   const list=data.camps.filter(c=>(c.name+' '+(c.district||'')).toLowerCase().includes(q)).map(c=>{
    const rad=Math.PI/180;
    const km=origin&&point(c)?12742*Math.asin(Math.sqrt(Math.sin((origin[0]-c.lat)*rad/2)**2+Math.cos(origin[0]*rad)*Math.cos(c.lat*rad)*Math.sin((origin[1]-c.lng)*rad/2)**2)):Infinity;
    return {...c,km};
   }).sort((a,b)=>a.km-b.km);
   $('#campMatches').innerHTML=list.map(c=>pad(name(c.name,(c.district||'')+(isFinite(c.km)?' · '+c.km.toFixed(1)+' km':''))+mapLink(c))).join('')||pad('No matching camps.');
  }
  const near=dlg.querySelector('[data-act="p-near"]');near.removeAttribute('data-act');
  near.onclick=()=>{if(me.demo){origin=[12.97,77.59];draw()}else if(navigator.geolocation)navigator.geolocation.getCurrentPosition(p=>{if(!near.isConnected)return;origin=[p.coords.latitude,p.coords.longitude];draw()},()=>notify('Location unavailable. Search by name.'));else notify('Search by name.')};
  dlg.querySelector('[name=area]').oninput=draw;draw();return;
 }
 if(k==='new'||k==='guest'){
  const guest=k==='guest';
  return show(guest?'Guest SOS':id==='SOS'?'SOS report':'New request',safety()+(guest?hint('Use fictional information only. A callback number is optional. Guest reports cannot be tracked online.'):'')+
   choice('category','Category',guest?['SOS','Incident']:['Food','Water','Medicine','Shelter','Incident','SOS','Missing','Volunteer','Donate'],id||'SOS')+
   input('place','Area or landmark')+btn(me.demo?'p-sample':'geoReport',me.demo?'Use sample location':'Use GPS once','quiet','map-pin')+
   number('people','People involved',1,1,10000)+'<label>What do you need?<textarea class="form-control" rows="3" maxlength="250" name="note" required placeholder="Describe the situation and supplies needed"></textarea></label>'+(guest?callbackInput():'')+
   '<input name="website" tabindex="-1" autocomplete="off" hidden>'+
   (!guest&&!portable?'<label>Optional scene photo · no faces or personal details<input type="file" class="form-control" name="picture" accept="image/jpeg,image/png"></label>':''),
   guest?'portal-guest':'portal-submit',{},'Submit report');
 }
 if(k==='sample'){dlg.querySelector('[name=place]').value='Hebbal · 13.037, 77.593';return}
 const t=d.tickets.find(x=>x.ref===id);
 if(k==='photo'){
  const photo=await api('photo',{ref:id});
  return show('Attached photo','<img class="w-100" alt="Report attachment" src="data:image/jpeg;base64,'+esc(photo.photo)+'">');
 }
 const action={advance:({Submitted:'Verify report',Verified:'Assign team',Assigned:'Mark completed'})[t.status],reject:'Decline report',confirm:'Confirm and rate',reopen:'Reopen report'}[k];
 return show(action,hint(esc(t.ref)+' · '+esc(t.category))+
 (t.status==='Submitted'?choice('priority','Priority',['High','Normal','Low'],t.priority):'')+
 (t.status==='Verified'?input('team','Assigned team'):'')+
 (k==='confirm'?choice('rating','Rate the response out of 5',['5','4','3','2','1']):'')+notes(k==='confirm'?'Feedback':k==='reopen'?'What is still needed?':'Update visible to the citizen'),
 'portal-'+k,{ref:id,from:t.status},action);
}
async function portalSave(p){
 p.op=p.op.slice(7);
 const guest=p.op==='guest',result=await api(guest?'guest':'ticket',p);
 if(guest){$('#guestRef').textContent=(portable?'Practice report saved in this tab · ':'Submitted for staff review · ')+result.ref;$('#guestRef').scrollIntoView({block:'center'});return}
 await refresh();notify('Saved · '+result.ref);
}
