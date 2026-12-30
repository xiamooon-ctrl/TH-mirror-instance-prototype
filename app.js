'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const scopeLabel=t=>t==='mirror'?'镜像实例管理':'实例管理';
const viewLabel=t=>t==='mirror'?'镜像实例':'实例';
const roles={admin:{label:'管理员',all:true,mirror:true},instances:{label:'实例运营',all:true,mirror:false},mirror:{label:'镜像实例运营',all:false,mirror:true},viewer:{label:'模型查看人员',all:false,mirror:false}};
const models=[{id:'example-llm',scope:'仅白名单',count:5,purpose:'通用对话'},{id:'example-chat',scope:'仅白名单',count:3,purpose:'通用对话'},{id:'example-vision',scope:'全部',count:0,purpose:'多模态'},{id:'example-code',scope:'仅白名单',count:2,purpose:'通用对话'}];
const initial=[
 ['i01','example-llm','example-llm-mirro-traffic-1','mirror','enabled','2026-12-27 16:41:00','2026-12-29 10:12:05'],
 ['i02','example-llm','example-llm-shadow-2','mirror','disabled','2026-12-26 18:35:20','2026-12-29 09:42:10'],
 ['i03','example-llm','example-llm-prd-1','normal','enabled','2026-12-23 11:08:03','2026-12-29 11:20:36'],
 ['i04','example-llm','example-llm-peak-1','peak','enabled','2026-12-22 10:18:15','2026-12-28 15:49:00'],
 ['i05','example-chat','example-chat-1','normal','enabled','2026-12-21 11:08:54','2026-12-27 16:05:02'],
 ['i06','example-chat','example-chat-peak-policy','peak_policy','enabled','2026-12-20 13:14:08','2026-12-26 09:15:58'],
 ['i07','example-vision','example-vision-mirro-traffic-1','mirror','enabled','2026-12-17 14:32:19','2026-12-25 10:36:18'],
 ['i08','example-vision','example-vision-1','normal','enabled','2026-12-16 12:01:01','2026-12-22 15:35:25'],
 ['i09','example-code','example-code-1','normal','enabled','2026-12-12 15:09:01','2026-12-22 14:33:12'],
 ['i10','example-llm','example-llm-peak-policy','peak_policy','enabled','2026-12-11 11:00:00','2026-12-24 14:03:00']
].map(([id,model,name,instance_type,status,created,updated])=>({id,model,name,instance_type,status,created,updated,uri:'https://example.invalid/inference/'+name,root:'',parent:'',extra:'{}',address:'{}'}));
const KEY='th-instance-separation-v2-explicit-type';
function loadRows(){try{let x=localStorage.getItem(KEY);if(x){let v=JSON.parse(x);if(Array.isArray(v))return v;}}catch{}return initial.map(x=>({...x}));}
let rows=loadRows(), role='admin', page='instances', sourceModel='', active='all', modelFilter='', modelPurpose='', editing=null, deleteId=null;
const allowed=t=>Boolean(roles[role][t]), reachable=()=>allowed('all')||allowed('mirror');
const preferred=()=>allowed('all')?'all':allowed('mirror')?'mirror':'all';
// Demo API adapter: omission of instance_type returns all four types, mirror is a single-type filter.
function listInstances(params={}){const val=String(params.model_id??'').trim().toLowerCase();return rows.filter(r=>(!params.instance_type||r.instance_type===params.instance_type)&&(!val||r.model.toLowerCase()===val));}
function queryRows(t,q){if(!allowed(t))return [];const params={};if(q)params.model_id=q;if(t==='mirror')params.instance_type='mirror';return listInstances(params);}
const nonMirrorTypes=['normal','peak','peak_policy'];
// Read scope is different from write scope: all may view mirror, but only the mirror tab can mutate it.
function permittedRow(r,t){return !!r&&allowed(t)&&(t==='mirror'?r.instance_type==='mirror':nonMirrorTypes.includes(r.instance_type));}
function actionsFor(r,t){return permittedRow(r,t)?'<div class="actions"><button class="link" data-edit="'+esc(r.id)+'">更新实例</button><button class="link delete" data-delete="'+esc(r.id)+'">删除实例</button></div>':'<span class="readonly-dash" title="镜像实例请在镜像实例管理中操作" aria-label="仅查看">—</span>';}
function saveRows(){try{localStorage.setItem(KEY,JSON.stringify(rows));}catch{}}
function time(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());}
function toast(s){const el=$('#toast');el.textContent='✓  '+s;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,2600);}
function setRoute(){const route=page==='models'?'#models':'#instances'+(sourceModel?'?model_id='+encodeURIComponent(sourceModel):'');if(location.hash!==route)history.replaceState(null,'',route);}
function goModels(){page='models';sourceModel='';modelFilter='';modelPurpose='';setRoute();render();}
function goInstances(model=''){if(!model&&!reachable()){goModels();return;}page='instances';sourceModel=model;modelFilter=model;active=preferred();setRoute();render();}
function setRole(r){if(!roles[r])return;role=r;$('#roleMenu').hidden=true;$('#roleButton').setAttribute('aria-expanded','false');if($('#editor').open)$('#editor').close();if($('#deleteDialog').open)$('#deleteDialog').close();editing=deleteId=null;if(page==='instances'&&!sourceModel&&!reachable()){goModels();return;}if(page==='instances')active=preferred();render();}
function render(){const cfg=roles[role];$('#roleName').textContent=cfg.label;$('#sideRole').textContent=cfg.label;$('#instanceNav').hidden=!reachable();$$('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$$('[data-role]').forEach(b=>b.classList.toggle('selected',b.dataset.role===role));$('#crumb').innerHTML='模型管理 / <span>'+(page==='models'?'模型管理':'实例管理')+'</span>';page==='models'?renderModels():renderInstances();}
const lockIcon='<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="9" y="20" width="30" height="23" rx="5"/><path d="M15 20v-7a9 9 0 0 1 18 0v7M24 29v6"/></svg>';
const boxIcon='<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="8" y="6" width="32" height="36" rx="4"/><path d="M14 15h20M14 23h20M14 31h13"/></svg>';
const empty=(denied,t)=>'<div class="empty">'+(denied?lockIcon:boxIcon)+'<h3>'+(denied?'你没有查看'+viewLabel(t)+'的权限':'暂无数据')+'</h3><p>'+(denied?'如需查看，请联系管理员开通权限。':'当前筛选条件下没有实例。')+'</p></div>';
function renderModels(){
  const filtered=models.filter(x=>!modelPurpose||x.purpose===modelPurpose);
  $('#main').innerHTML='<h1 class="page-title">模型管理</h1><div class="filters"><label for="purpose">模型用途</label><select id="purpose"><option value="">请输入模型用途</option><option>通用对话</option><option>多模态</option></select><button class="primary" id="modelQuery">查询</button><button class="secondary" id="modelReset">重置</button></div><section class="panel"><div class="table-scroll"><table><thead><tr><th>模型名称</th><th>可见账户范围</th><th>白名单账户数</th><th>操作</th></tr></thead><tbody>'+filtered.map(x=>'<tr><td class="mono">'+esc(x.id)+'</td><td>'+esc(x.scope)+'</td><td>'+x.count+'</td><td><div class="actions"><span class="model-caption">配置权限</span><span class="model-caption">配置策略</span><button class="link" data-view="'+esc(x.id)+'">查看实例</button></div></td></tr>').join('')+'</tbody></table></div></section>';
  $('#purpose').value=modelPurpose;$('#modelQuery').onclick=()=>{modelPurpose=$('#purpose').value;renderModels();};$('#modelReset').onclick=()=>{modelPurpose='';renderModels();};$$('[data-view]').forEach(b=>b.onclick=()=>goInstances(b.dataset.view));
}
function renderInstances(){
  const tabs=(sourceModel?['all','mirror']:['all','mirror'].filter(allowed));
  if(!tabs.includes(active))active=tabs[0]||'all';
  const can=allowed(active), entries=queryRows(active,modelFilter);
  $('#main').innerHTML='<h1 class="page-title">实例管理</h1>'+(sourceModel?'<div class="model-context"><button class="context-back" id="backModels">返回模型管理</button><span>|</span><span>当前模型：<strong>'+esc(sourceModel)+'</strong></span></div>':'')+
  '<div class="tabs" role="tablist" aria-label="实例管理视图">'+tabs.map(t=>'<button class="tab '+(t===active?'active':'')+'" role="tab" aria-selected="'+(t===active)+'" data-tab="'+t+'">'+scopeLabel(t)+'</button>').join('')+'</div>'+
  (can?'<div class="filters"><label for="modelFilter">模型ID</label><input id="modelFilter" value="'+esc(modelFilter)+'" placeholder="请输入模型ID"><button class="primary" id="query">查询</button><button class="secondary" id="reset">重置</button><span class="spacer"></span><button class="primary" id="add">新增实例</button></div>':'')+
  '<section class="panel" aria-label="'+viewLabel(active)+'列表">'+(!can?empty(true,active):'<div class="table-scroll"><table><thead><tr><th>模型名称</th><th>部署实例名称</th><th>创建时间</th><th>更新时间</th><th>操作</th></tr></thead><tbody>'+entries.map(x=>'<tr><td class="mono">'+esc(x.model)+'</td><td class="mono">'+esc(x.name)+(x.status==='disabled'?'<span class="state-tag">已停用</span>':'')+'</td><td>'+esc(x.created)+'</td><td>'+esc(x.updated)+'</td><td>'+actionsFor(x,active)+'</td></tr>').join('')+'</tbody></table></div>'+(entries.length?'<div class="status-line">共 '+entries.length+' 条</div>':empty(false,active)))+'</section>';
  $$('[data-tab]').forEach(b=>b.onclick=()=>{active=b.dataset.tab;renderInstances();});
  if(sourceModel)$('#backModels').onclick=goModels;
  if(can){
    const runQuery=()=>{modelFilter=$('#modelFilter').value.trim();renderInstances();};
    $('#query').onclick=runQuery;$('#modelFilter').onkeydown=e=>{if(e.key==='Enter')runQuery();};
    $('#reset').onclick=()=>{modelFilter=sourceModel;renderInstances();};
    $('#add').onclick=()=>openEditor(null);
    $$('[data-edit]').forEach(b=>b.onclick=()=>openEditor(b.dataset.edit));
    $$('[data-delete]').forEach(b=>b.onclick=()=>openDelete(b.dataset.delete));
  }
}
function openEditor(id){const item=id?rows.find(x=>x.id===id):null;if(id&&!permittedRow(item,active))return;if(!allowed(active))return;
  editing={id,type:active};const f=$('#instanceForm');f.reset();$('#editorTitle').textContent=(id?'更新':'新增')+'实例';$('#formError').hidden=true;
  for(const n of ['model','name','root','parent','uri','extra','address'])f.elements[n].value=item?item[n]??'':n==='model'?modelFilter:(n==='extra'||n==='address')?'{}':'';
  f.elements.model.disabled=!!id;f.elements.name.disabled=!!id;
  const chooseType=!id&&active==='all';$('#createTypeRow').hidden=!chooseType;f.elements.newType.disabled=!chooseType;f.elements.newType.value='normal';
  $('#nameHint').textContent=id?'部署实例名称不可修改。':'';$('#nameHint').hidden=!id;
  $('#editor').showModal();
}
function fail(s){$('#formError').textContent=s;$('#formError').hidden=false;}
$('#instanceForm').addEventListener('submit',e=>{
  e.preventDefault();if(!editing||!allowed(editing.type)||active!==editing.type){fail('你没有操作该类型实例的权限。');return;}
  const f=e.currentTarget, item=editing.id?rows.find(x=>x.id===editing.id):null;
  if(editing.id&&!permittedRow(item,editing.type)){fail('实例不存在或不属于当前实例类型。');return;}
  const d={};for(const n of ['model','name','root','parent','uri','extra','address'])d[n]=f.elements[n].value.trim();
  if(!d.model||!d.name||!d.uri){fail('请填写所有必填字段。');return;}
  if(!models.some(m=>m.id===d.model)){fail('模型名称不存在，请选择已有模型。');return;}
  if(rows.some(x=>x.name===d.name&&x.id!==editing.id)){fail('部署实例名称已存在。');return;}
  for(const [k,label] of [['extra','附加信息'],['address','inference_address']]){
    if(!d[k])d[k]='{}';try{const j=JSON.parse(d[k]);if(j===null||typeof j!=='object'||Array.isArray(j))throw 0;}catch{fail(label+'请输入有效 JSON 对象。');return;}
  }
  const newType=item?item.instance_type:editing.type==='mirror'?'mirror':f.elements.newType.value;
  if(!item&&(editing.type==='all'&&!nonMirrorTypes.includes(newType)||editing.type==='mirror'&&newType!=='mirror')){fail('当前入口不支持创建该类型实例。');return;}
  const now=time();
  if(item)Object.assign(item,d,{updated:now});else rows.unshift({...d,instance_type:newType,status:'enabled',id:globalThis.crypto?.randomUUID?.()||('i'+Date.now()),created:now,updated:now});
  saveRows();$('#editor').close();const msg=item?'更新成功':'新增成功';editing=null;renderInstances();toast(msg);
});
function openDelete(id){const r=rows.find(x=>x.id===id);if(!permittedRow(r,active))return;deleteId=id;$('#deleteMessage').textContent='确定删除实例「'+r.name+'」吗？';$('#deleteDialog').showModal();}
$('#confirmDelete').onclick=()=>{const r=rows.find(x=>x.id===deleteId);if(!permittedRow(r,active)){ $('#deleteDialog').close();deleteId=null;return;}rows=rows.filter(x=>x.id!==deleteId);saveRows();deleteId=null;$('#deleteDialog').close();renderInstances();toast('删除成功');};
$$('[data-close]').forEach(b=>b.onclick=()=>{const target=b.dataset.close;$('#'+target).close();if(target==='editor')editing=null;else deleteId=null;});
$('#editor').addEventListener('close',()=>editing=null);$('#deleteDialog').addEventListener('close',()=>deleteId=null);
$('#roleButton').onclick=()=>{let menu=$('#roleMenu');menu.hidden=!menu.hidden;$('#roleButton').setAttribute('aria-expanded',String(!menu.hidden));};
$$('[data-role]').forEach(b=>b.onclick=()=>setRole(b.dataset.role));
document.addEventListener('click',e=>{if(!e.target.closest('.account')){$('#roleMenu').hidden=true;$('#roleButton').setAttribute('aria-expanded','false');}});
$$('[data-page]').forEach(b=>b.onclick=()=>{if(b.dataset.page==='models')goModels();else goInstances();$('#sidebar').classList.remove('mobile-open');});
$('#sidebarToggle').onclick=()=>{if(innerWidth<=650)$('#sidebar').classList.toggle('mobile-open');else document.body.classList.toggle('collapsed');};
$('#modelOptions').innerHTML=models.map(x=>'<option value="'+esc(x.id)+'"></option>').join('');
if(location.hash==='#models')goModels();else {const m=new URLSearchParams(location.hash.split('?')[1]||'').get('model_id');goInstances(models.some(x=>x.id===m)?m:'');}
