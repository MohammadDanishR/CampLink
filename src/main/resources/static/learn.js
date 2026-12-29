const lessons={
 citizen_ticket:['Citizen and guest reports. Match ref with your tracking ID. Category, people and status are extracted from the JSON payload.','Portal.java → submit / ticket'],
 work_log:['Actions in time order. Look for the same tracking ID in the action column.','Portal.java → audit'],
 account:['Each account has a role. Password verifiers are omitted.','Access.java → create / login'],
 citizen_profile:['A registered citizen joins to account through login.','Portal.java → register'],
 camp:['One row per relief camp. The ID is used as camp_id elsewhere.','Camp.java / SampleData.java'],
 warehouse:['One row per warehouse.','Warehouse.java'],
 stock_item:['Total units of an item at one warehouse.','Ledger.java'],
 lot:['Individual batches with expiry dates.','Ledger.java / Operations.java'],
 supply_request:['Camp supply orders are separate from citizen reports. Compare camp_id with the camp table.','ReliefService.java / Operations.java'],
 shipment:['One order can produce several shipments. Match request_id with supply_request.id.','Operations.java → shipment'],
 volunteer:['camp_id links a volunteer to their assigned camp.','Volunteer.java'],
 field_record:['Operational records grouped by kind. Only metadata is displayed.','Operations.java → record']
};
const get=id=>document.getElementById(id);
for(const name of Object.keys(lessons))get('table').add(new Option(name,name));
async function refresh(){
 const name=get('table').value;
 get('result').replaceChildren();get('summary').textContent='';get('sql').hidden=true;
 get('state').textContent='Reading local database…';
 get('lesson').textContent=lessons[name][0];get('code').textContent=lessons[name][1];
 try{
  const response=await fetch('/api/learn/'+name,{cache:'no-store'});
  if(!response.ok)throw Error([401,403].includes(response.status)?'Sign in as admin through Open CampLink in this browser, then click Refresh rows.':'Start the server with Start-Learning.bat or the VS Code learning configuration.');
  const data=await response.json();if(get('table').value!==name)return;
  get('state').textContent='';get('sql').hidden=false;get('sql').textContent=data.query;
  get('summary').textContent=data.rows.length+' rows shown · '+new Date().toLocaleTimeString();
  if(!data.rows.length){get('result').textContent='No rows yet. Try the matching action in CampLink.';return}
  const table=document.createElement('table'),keys=Object.keys(data.rows[0]);
  function row(values,tag){const tr=table.insertRow();for(const v of values){const c=document.createElement(tag);c.textContent=v??'—';tr.appendChild(c)}}
  row(keys,'th');
  for(const r of data.rows)row(keys.map(k=>['STAMP','UPDATED'].includes(k.toUpperCase())?new Date(r[k]).toLocaleString():r[k]),'td');
  get('result').replaceChildren(table);
 }catch(e){get('state').textContent=e.message}
}
get('table').onchange=refresh;get('reload').onclick=refresh;refresh();
