'use strict';
// Public configuration only. Never put a service key or OAuth secret here.
const SHARED_CONFIG = {url:'https://pmwhsyauubzoflkmjkcq.supabase.co',key:'sb_publishable_xrmqsO8lwxZ4B6LI16btQQ_unda7C6u'};
const Cloud = {
 client:null,user:null,report:null,role:null,local:null,busy:false,dirty:false,urls:[],
 async init(){
  this.panel=document.createElement('dialog');this.panel.id='cloudPanel';document.body.appendChild(this.panel);
  const b=document.createElement('button');b.className='dark';b.textContent='الحساب والتقارير المشتركة';b.onclick=()=>this.menu();document.querySelector('header').prepend(b);
  if(!SHARED_CONFIG.url||!SHARED_CONFIG.key)return;
  this.client=supabase.createClient(SHARED_CONFIG.url,SHARED_CONFIG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await this.client.auth.getSession();if(error)return say('تعذر فتح الحساب','err');this.user=data.session?.user||null;
  this.client.auth.onAuthStateChange((event,session)=>{this.user=session?.user||null;if(!this.user&&this.report)this.leave(true);});
  const originalGet=DB.get.bind(DB);DB.get=async(k)=>this.report&&['saved','state'].includes(k)?null:originalGet(k);
  const localSave=saveReport;saveReport=async()=>this.report?this.save():localSave();
  const original=DB.set.bind(DB);DB.set=async(k,v)=>{if(this.report){if(k==='state'){this.dirty=true;setTimeout(()=>{if(this.report)setInd('● تعديلات مشتركة، اضغط حفظ على السحابة',false);},20);}return;}return original(k,v);};
  const saveBtn=document.getElementById('savebtn');saveBtn.onclick=()=>this.report?this.save():saveNow();
  const savedLocalOpen=openSaved;openSaved=async(k)=>this.report?say('ارجع للتقارير المحلية أولاً','err'):savedLocalOpen(k);
  const ro=new MutationObserver(()=>this.readonly());ro.observe(document.getElementById('editor'),{childList:true,subtree:true});
  window.addEventListener('beforeunload',e=>{if(this.report&&this.dirty){e.preventDefault();e.returnValue='';}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&this.report)this.checkAccess();});
  const reportId=new URL(location.href).searchParams.get('report');if(reportId&&this.user)await this.open(reportId);
 },
 msg(e){return /REVISION_CONFLICT/.test(e?.message||'')?'التقرير اتعدل من شخص آخر. احتفظ بنسخة من تعديلاتك ثم افتح النسخة الجديدة.':e?.message||'تعذر الاتصال. لم يتم الحفظ.';},
 show(title){this.panel.replaceChildren();const h=document.createElement('h2');h.textContent=title;this.panel.appendChild(h);const close=document.createElement('button');close.textContent='إغلاق';close.onclick=()=>this.panel.close();this.panel.appendChild(close);if(!this.panel.open)this.panel.showModal();},
 line(t){const p=document.createElement('p');p.textContent=t;this.panel.appendChild(p);return p;},
 button(t,fn){const b=document.createElement('button');b.textContent=t;b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){say(this.msg(e),'err');}finally{b.disabled=false;}};this.panel.appendChild(b);return b;},
 async menu(){
  this.show('الحساب والتقارير المشتركة');
  if(!this.client)return this.line('النسخة المشتركة قيد الإعداد. تقاريرك المحلية لم تتغير.');
  if(!this.user){this.line('الدخول بحساب Google لا يمنحك أي تقرير إلا إذا أضافك المالك.');this.button('الدخول بحساب Google',async()=>{const u=new URL(location.href);u.hash='';const {error}=await this.client.auth.signInWithOAuth({provider:'google',options:{redirectTo:u.href}});if(error)throw error;});return;}
  this.line('الحساب: '+this.user.email);
  this.button('تسجيل الخروج',async()=>{if(this.dirty&&!confirm('توجد تعديلات غير محفوظة. خروج بدون حفظ؟'))return;const {error}=await this.client.auth.signOut();if(error)throw error;this.leave(true);this.panel.close();});
  if(this.report){this.line('التقرير المفتوح: '+this.report.title+' | '+({owner:'مالك',editor:'محرر',viewer:'مشاهد'}[this.role]||''));if(this.role!=='viewer')this.button('حفظ على السحابة',()=>this.save());if(this.role==='owner')this.button('الأعضاء والصلاحيات',()=>this.members());this.button('العودة لتقاريري المحلية',()=>this.leave());}
  else this.button('رفع التقرير المحلي الحالي كتقرير مشترك',()=>this.create());
  this.line('التقارير والصور المشتركة محفوظة لدى مزود الخدمة. النسخ التي يصدرها أي شخص لا يمكن سحبها منه.');
  const {data,error}=await this.client.from('site_reports').select('id,title,revision,updated_at').order('updated_at',{ascending:false});if(error)throw error;
  this.line('التقارير المتاحة لك ('+data.length+')');data.forEach(r=>this.button(r.title,()=>this.open(r.id)));
 },
 readonly(){
  const view=!!this.report&&this.role==='viewer',ed=document.getElementById('editor');ed.inert=view;ed.style.opacity=view?'.55':'';
  document.querySelectorAll('header button').forEach(b=>{const a=b.getAttribute('onclick')||'';if(/newDay|undo\(|redo\(|restoreF|impF/.test(a))b.disabled=!!this.report;});
  document.getElementById('savebtn').disabled=view;
  document.getElementById('savebtn').textContent=this.report?'حفظ على السحابة':'حفظ';
 },
 resetHistory(){clearTimeout(HIST.t);HIST.undo=[];HIST.redo=[];HIST.pool=[];HIST.map=new Map();HIST.cur=hPack(S);hBtns();},
 async checkAccess(){
  if(!this.report||this.busy)return;const {data,error}=await this.client.rpc('report_role',{p_id:this.report.id});
  if(error||!data){this.leave(true);say('انتهى الوصول إلى التقرير أو تعذر التحقق منه. أُغلقت النسخة المشتركة.','err');return;}this.role=data;this.readonly();
 },
 async open(id){
  if(this.dirty&&!confirm('ترك التعديلات غير المحفوظة وفتح التقرير؟'))return;
  const {data:r,error}=await this.client.from('site_reports').select('*').eq('id',id).single();if(error)throw error;
  const {data:role,error:re}=await this.client.rpc('report_role',{p_id:id});if(re||!role)throw re||Error('غير مسموح');
  this.busy=true;try{
   const state=await this.hydrate(r.document,id);if(!this.local)this.local=structuredClone(S);
   clearTimeout(saveT);clearTimeout(HIST.t);this.report=r;this.role=role;S=state;normalize();this.dirty=false;this.resetHistory();renderAll();this.readonly();this.panel.close();setInd('✓ نسخة مشتركة · الإصدار '+r.revision,true);
   clearInterval(this.accessTimer);this.accessTimer=setInterval(()=>this.checkAccess(),60000);
  }finally{this.busy=false;}
 },
 leave(force=false){
  if(!force&&this.dirty&&!confirm('العودة للمحلي بدون حفظ التعديلات المشتركة؟'))return;
  clearInterval(this.accessTimer);clearTimeout(saveT);clearTimeout(HIST.t);this.report=null;this.role=null;this.dirty=false;
  if(this.local){S=this.local;this.local=null;normalize();this.resetHistory();renderAll();}this.readonly();setInd('التقرير المحلي على هذا الجهاز',true);this.panel.close();
 },
 async create(){
  if(!confirm('رفع نسخة من التقرير الحالي وصوره إلى السحابة؟ تقاريرك المحلية ستبقى كما هي.'))return;
  if(this.report)throw Error('ارجع للتقرير المحلي أولاً');
  const title=(S.settings.project||S.settings.title||'تقرير')+' '+S.settings.date;
  const {data:r,error}=await this.client.rpc('create_site_report',{p_title:title.slice(0,160)});if(error)throw error;
  this.local=structuredClone(S);clearTimeout(saveT);clearTimeout(HIST.t);this.report=r;this.role='owner';this.dirty=true;this.resetHistory();this.readonly();await this.save();this.panel.close();
 },
 async pack(state,id){
  const tasks=new Map();const visit=async(v)=>{
   if(typeof v==='string'&&v.startsWith('data:image/')){
    if(!/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=\s]+$/i.test(v))throw Error('صيغة صورة غير مدعومة');
    if(!tasks.has(v))tasks.set(v,(async()=>{const blob=await (await fetch(v)).blob();if(blob.size>10485760)throw Error('الصورة أكبر من 10 MB');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');const ext=blob.type.split('/')[1];const path=id+'/'+hash+'.'+ext;
      const {error}=await this.client.storage.from('report-assets').upload(path,blob,{upsert:false,contentType:blob.type});if(error&&String(error.statusCode)!=='409'&&error.error!=='Duplicate')throw error;return {__report_asset:path};})());return await tasks.get(v);
   }
   if(Array.isArray(v))return await Promise.all(v.map(visit));if(v&&typeof v==='object'){const o={};for(const [k,a]of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid key');o[k]=await visit(a);}return o;}return v;
  };return await visit(state);
 },
 async hydrate(doc,id){
  const cache=new Map();const walk=async(v)=>{
   if(v&&typeof v==='object'&&v.__report_asset){const path=v.__report_asset;if(typeof path!=='string'||!path.startsWith(id+'/')||path.includes('..'))throw Error('مسار صورة غير صالح');
    if(!cache.has(path))cache.set(path,(async()=>{const {data,error}=await this.client.storage.from('report-assets').download(path);if(error)throw error;return await new Promise((res,rej)=>{const f=new FileReader();f.onload=()=>res(f.result);f.onerror=rej;f.readAsDataURL(data);});})());return await cache.get(path);
   }
   if(typeof v==='string'&&/^(https?:|javascript:|data:|blob:)/i.test(v))throw Error('محتوى خارجي غير مسموح');
   if(Array.isArray(v))return await Promise.all(v.map(walk));if(v&&typeof v==='object'){const o={};for(const [k,a]of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid key');o[k]=await walk(a);}return o;}return v;
  };const r=await walk(doc);if(!r?.settings||!r?.manpower)throw Error('بيانات التقرير غير مكتملة');return r;
 },
 async save(){
  if(this.busy)return;if(!this.report||this.role==='viewer')throw Error('غير مسموح بالحفظ');this.busy=true;clearTimeout(saveT);const snapshot=structuredClone(S);
  try{setInd('جاري الحفظ على السحابة...',false);const doc=await this.pack(snapshot,this.report.id);const {data:r,error}=await this.client.rpc('save_site_report',{p_id:this.report.id,p_revision:this.report.revision,p_title:((snapshot.settings.project||snapshot.settings.title||'تقرير')+' '+snapshot.settings.date).slice(0,160),p_document:doc});if(error)throw error;this.report=r;this.dirty=JSON.stringify(S)!==JSON.stringify(snapshot);setInd(this.dirty?'● تعديلات جديدة لم تُحفظ':'✓ محفوظ على السحابة · الإصدار '+r.revision,!this.dirty);}
  catch(e){setInd('لم يتم الحفظ على السحابة',false);say(this.msg(e),'err');throw e;}finally{this.busy=false;}
 },
 async members(){
  const id=this.report?.id;if(!id||this.role!=='owner')return;this.show('الأعضاء والصلاحيات');this.line('المشاهد يفتح ويصدر نسخة. المحرر يعدل الأصل. المالك فقط يغير الصلاحيات.');
  const {data,error}=await this.client.from('site_report_members').select('email,role').eq('report_id',id);if(error)throw error;
  for(const m of data){this.line(m.email+' · '+(m.role==='editor'?'محرر':'مشاهد'));this.button('إلغاء وصول '+m.email,async()=>{if(!confirm('إلغاء الوصول؟ النسخ التي تم تنزيلها لا تُحذف.'))return;const {error}=await this.client.rpc('set_report_member',{p_id:id,p_email:m.email,p_role:null});if(error)throw error;await this.members();});}
  const email=document.createElement('input');email.type='email';email.placeholder='حساب Google للشخص';this.panel.appendChild(email);
  const role=document.createElement('select');for(const [v,t]of [['viewer','مشاهد'],['editor','محرر']]){const o=document.createElement('option');o.value=v;o.textContent=t;role.appendChild(o);}this.panel.appendChild(role);
  this.button('إضافة / تغيير الصلاحية',async()=>{if(!email.reportValidity()||!email.value)return;const {error}=await this.client.rpc('set_report_member',{p_id:id,p_email:email.value.trim().toLowerCase(),p_role:role.value});if(error)throw error;await this.members();});
  const u=new URL(location.href);u.searchParams.set('report',id);this.line('الرابط (لا يمنح وصولاً بدون إضافة الحساب): '+u.href);
 }
};
Cloud.init().catch(e=>say('تعذر إعداد المشاركة: '+Cloud.msg(e),'err'));
