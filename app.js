(function(){
var app=document.getElementById('app'),back=document.getElementById('back'),menu=document.getElementById('menu'),opn=document.getElementById('open'),goBack=null,S=null,cur=null,busy=false;
// Връзка с фирмената таблица. Без бисквитки, за да работи и при няколко Google акаунта в телефона.
function api(action,data,tok){return fetch(TD.api,{method:'POST',credentials:'omit',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({token:tok||'',action:action,data:data||{}})}).then(function(r){if(!r.ok)throw new Error('Няма връзка. Опитайте пак.');return r.json()},function(){throw new Error('Няма връзка с интернет. Опитайте пак.')}).then(function(o){if(!o.ok)throw new Error(o.error);return o.data})}
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem('td_'+k));v===null?localStorage.removeItem('td_'+k):localStorage.setItem('td_'+k,JSON.stringify(v))}catch(e){return null}}
function token(){var t=store('t');return t&&t.until>Date.now()+60000?t.v:''}
var SCOPE='https://www.googleapis.com/auth/drive.file';
function login(other){var s=id();store('s',s);var q={client_id:TD.client,redirect_uri:TD.page,response_type:'token',scope:'openid email '+SCOPE,state:s,include_granted_scopes:'false'},h=store('mail');if(other||!h)q.prompt='select_account';else q.login_hint=h;
 location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams(q))}
function call(fn,a){var t=token();if(!t){loginPage('Входът изтече. Влезте отново.');return new Promise(function(){})}
 var m={getState:['state'],confirmProject:['confirm',{site:a}],notMine:['notmine',{site:a}],sendRequest:['request',a],getPlan:['plan',a]}[fn];
 return fn==='sendInvoice'?sendAll(a,t):api(m[0],m[1],t)}
// Снимките се записват в Google Drive на човека и се споделят само за преглед с фирмата.
function drive(path,o,t){o.headers=Object.assign({Authorization:'Bearer '+t},o.headers||{});o.credentials='omit';return fetch('https://www.googleapis.com/'+path,o).then(function(r){return r.text().then(function(x){if(!r.ok)throw new Error(/storageQuota/.test(x)?'Мястото в Google акаунта е свършило. Обадете се на Петър.':'Снимката не се записа. Опитайте пак.');return x?JSON.parse(x):{}})},function(){throw new Error('Няма връзка с интернет. Опитайте пак.')})}
function folder(name,parent,t){var mt='application/vnd.google-apps.folder',q="name='"+name+"' and mimeType='"+mt+"' and trashed=false and '"+(parent||'root')+"' in parents";return drive('drive/v3/files?fields=files(id)&q='+encodeURIComponent(q),{},t).then(function(r){return r.files&&r.files[0]?r.files[0].id:drive('drive/v3/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name,mimeType:mt,parents:[parent||'root']})},t).then(function(f){return f.id})})}
function two(n){return String(n).padStart(2,'0')}
function up(s,n,dir,t){var d=new Date(),nm=d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())+' '+two(d.getHours())+'-'+two(d.getMinutes())+' фактура '+n+'.jpg';
 return(s.fid?Promise.resolve():drive('upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary=tdtdtdtd'},body:new Blob(['--tdtdtdtd\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:nm,parents:[dir]})+'\r\n--tdtdtdtd\r\nContent-Type: image/jpeg\r\n\r\n',s.blob,'\r\n--tdtdtdtd--'])},t).then(function(f){s.fid=f.id})).then(function(){if(s.ok)return;return drive('drive/v3/files/'+s.fid+'/permissions?sendNotificationEmail=false&fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'reader',type:'user',emailAddress:TD.owner})},t).then(function(){s.ok=1})})}
// Праща на части по 6. Изпратените излизат от списъка, така че при прекъсване продължава с останалите.
function sendAll(a,t){var n=a.photos.sent||0,all=n+a.photos.length,last;a.step(n,all);
 return folder('Топъл Дом – фактури','',t).then(function(p){return folder('Проект '+a.site,p,t)}).then(function next(dir){
  if(!a.photos.length)return last;var g=a.photos.slice(0,6),k=0,done=n,er;
  function one(){if(er||k>=g.length)return Promise.resolve();var i=k++;return up(g[i],done+i+1,dir,t).then(one,function(e){er=er||e})}
  return Promise.all([one(),one(),one()]).then(function(){if(er)throw er;return api('invoice',{id:g.map(function(s){return s.key}).join(''),site:a.site,files:g.map(function(s){return s.fid})},t)}).then(function(s){last=s;a.photos.splice(0,g.length);a.photos.sent=n=done+g.length;a.step(n,all);a.draw();return next(dir)})})}
function el(t,p,k){var e=document.createElement(t);for(var x in p||{})x==='text'?e.textContent=p[x]:x in e?e[x]=p[x]:e.setAttribute(x,p[x]);(k||[]).forEach(function(c){c&&e.append(c)});return e}
function show(k,top){app.replaceChildren.apply(app,k);back.hidden=!!top;goBack=null;opn.hidden=!S;scrollTo(0,0)}
function msg(t,err){var o=app.querySelector('.msg');o&&o.remove();var m=el('div',{className:'msg'+(err?' err':''),text:t});app.append(m);m.scrollIntoView({block:'nearest'})}
function errText(e){return String(e&&e.message||e).replace(/^(Error|Exception): /,'')||'Няма връзка. Опитайте пак.'}
function run(b,text,p,done){if(busy)return;busy=true;var old=b.textContent;b.disabled=true;b.textContent=text;p().then(done).catch(function(e){msg(errText(e),1)}).then(function(){busy=false;b.disabled=false;b.textContent=old;b.lab&&b.lab()})}
function eur(n){return Number(n).toFixed(2).replace('.',',')+'\u00a0€'}
function id(){var a=new Uint8Array(12);crypto.getRandomValues(a);return Array.from(a,function(x){return x.toString(16).padStart(2,'0')}).join('')}
function btn(t,c,f){return el('button',{type:'button',className:'big '+(c||''),text:t,onclick:f})}
function field(t,name,o){var i=el(o&&o.area?'textarea':'input',Object.assign({id:name,name:name},o&&o.area?{rows:2}:{type:'text'},o&&o.p));return el('div',{},[el('label',{htmlFor:name,text:t}),i])}
function name(p){return 'Проект '+p.id+', '+p.client}
function site(){return el('p',{text:name(cur)+(cur.work?' – '+cur.work:'')})}
function ask(p){if(!p)return pick('notMine','');
 var y=btn('Да, на този проект съм','main',function(){take(p,y)}),n=btn('Не съм на този проект','',function(){run(n,'Зареждам…',function(){return call('notMine',p.id)},list)});
 show([el('h1',{text:'На този проект ли сте?'}),el('p',{text:S.name}),el('div',{className:'proj'},[el('b',{text:name(p)}),el('span',{text:p.work})]),y,n],1)}
function pick(f,v){call(f,v).then(list).catch(function(e){msg(errText(e),1)})}
function list(ps){var k=[el('h1',{text:'На кой проект сте?'})];if(!ps.length)k.push(el('p',{text:'Няма активни проекти. Обадете се на Петър.'}));
 ps.forEach(function(p){var b=btn(name(p)+(p.work?' – '+p.work:''),'',function(){take(p,b)});k.push(b)});show(k,1)}
function take(p,b){run(b,'Записвам…',function(){return call('confirmProject',p.id)},function(s){S=s;cur=p;home()})}
function val(n){var r=app.querySelector('[name="'+n+'"]:checked')||app.querySelector('#'+n);return r&&(r.type!=='radio'||r.checked)?r.value.trim():''}
function cut(i,k){var c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);return c}
function shrink(f){return new Promise(function(ok,no){var u=URL.createObjectURL(f),i=new Image();i.onload=function(){var k=Math.min(1,3200/Math.max(i.width,i.height)),c=cut(i,k),bad=readable(c,i),th=cut(i,Math.min(1,420/Math.max(i.width,i.height))).toDataURL('image/jpeg',.8);URL.revokeObjectURL(u);c.toBlob(function(b){c.width=c.height=0;b?ok({src:th,blob:b,bad:bad,key:id().slice(0,6)}):no(new Error('Тази снимка не може да се отвори.'))},'image/jpeg',.82)};i.onerror=function(){URL.revokeObjectURL(u);no(new Error('Тази снимка не може да се отвори.'))};i.src=u})}
// Връща причината, ако снимката е твърде малка, тъмна, светла или размазана.
function readable(c,i){if(Math.max(i.width,i.height)<900)return 'Снимката е твърде малка.';
 var k=Math.min(1,1400/Math.max(c.width,c.height)),w=Math.round(c.width*k),h=Math.round(c.height*k),t=document.createElement('canvas');t.width=w;t.height=h;var x=t.getContext('2d');x.drawImage(c,0,0,w,h);
 var d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h),m=0,n,e=[];for(n=0;n<g.length;n++){g[n]=d[n*4]*.3+d[n*4+1]*.59+d[n*4+2]*.11;m+=g[n]}m/=g.length;
 if(m<45)return 'Снимката е твърде тъмна.';
 for(var y=1;y<h-1;y+=1)for(var q=1;q<w-1;q+=1){n=y*w+q;e.push(Math.abs(4*g[n]-g[n-1]-g[n+1]-g[n-w]-g[n+w]))}
 e.sort(function(a,b){return a-b});var s=e[Math.floor(e.length*.99)]/Math.max(m,60)*128;window.__sharp=s;
 return s<25?'Снимката е размазана или на нея няма текст.':''}
// Колко снимки от този проект са записани в Google Drive.
function count(site){var t=token();if(!t)return Promise.reject();return drive('drive/v3/files?fields=files(id)&q='+encodeURIComponent("name='Проект "+site+"' and mimeType='application/vnd.google-apps.folder' and trashed=false"),{},t).then(function(r){return r.files&&r.files[0]?drive('drive/v3/files?pageSize=1000&fields=files(id)&q='+encodeURIComponent("'"+r.files[0].id+"' in parents and trashed=false"),{},t).then(function(x){return x.files.length}):0})}
function photos(list,label,b){var box=el('div'),cnt=el('p',{className:'cnt'}),inp=el('input',{type:'file',accept:'image/*',multiple:true,className:'file',id:'photo'});
 b.lab=function(){b.textContent=list.length?'Изпрати ('+list.length+')':'Изпрати'};
 function draw(){cnt.textContent=list.length||list.sent?'Избрани снимки: '+list.length+(list.sent?', вече изпратени: '+list.sent:''):'';if(!busy)b.lab();box.replaceChildren.apply(box,list.map(function(s,n){return el('div',{className:'shot'},[el('img',{src:s.src,alt:'Снимка '+(n+1)}),el('div',{},[el('b',{className:s.bad?'no':'yes',text:s.bad?'Не се чете':'Чете се'}),s.bad&&el('span',{text:s.bad+' Снимайте фактурата пак.'}),el('button',{type:'button',text:'Махни',onclick:function(){if(busy)return;list.splice(n,1);draw()}})])])}))}
 list.draw=draw;
 inp.onchange=function(){if(busy)return;var fs=Array.from(inp.files),i=0,o=app.querySelector('.msg'),free=30-list.length,skip=[];inp.value='';o&&o.remove();busy=true;b.disabled=true;fs.reduce(function(p,f){return p.then(function(){if(list.length>=30)throw new Error('Избрахте '+fs.length+' снимки, а взех '+free+'. Наведнъж минават най-много 30. Изпратете тези и после добавете останалите.');b.textContent='Подготвям… '+(++i)+' от '+fs.length;return shrink(f).then(function(s){list.push(s);draw()},function(){skip.push(f.name)})})},Promise.resolve()).catch(errText).then(function(e){if(skip.length)e=(e?e+' ':'')+(skip.length===1?'1 снимка не може да се отвори и не е добавена: ':skip.length+' снимки не могат да се отворят и не са добавени: ')+skip.join(', ')+'.';e&&msg(e,1);busy=false;b.disabled=false;draw()})};
 return el('div',{},[inp,el('label',{htmlFor:'photo',className:'big',text:label}),cnt,box])}

function home(note){if(typeof note!=='string')note='';if(!cur)return ask(S.sites[0]);
 var k=[el('div',{className:'proj'},[el('b',{text:name(cur)}),el('span',{text:cur.work}),el('span',{text:'Изпълнител: '+S.name})])];if(note)k.push(el('div',{className:'msg',text:note}));
 var c=el('p',{className:'cnt'});count(cur.id).then(function(n){c.textContent='Качени снимки по проекта: '+n}).catch(function(){});
 k.push(btn('Качи снимка на фактура','main',invoice),c,btn('Поискай инструмент','',request));
 if(S.requests.length){k.push(el('h2',{text:'Заявки за инструменти'}));S.requests.slice(0,8).forEach(function(r){k.push(el('div',{className:'row'},[el('div',{},[el('span',{text:r.tool}),el('small',{text:'Проект '+r.site+', '+r.date})]),el('span',{text:r.status})]))})}
 S.invoices.filter(function(r){return r.status==='не се чете'}).forEach(function(r){k.push(el('div',{className:'msg err',text:'Снимката от '+r.date+' за проект '+r.site+' не се чете. Качете я пак.'}))});
 show(k,1)}
function invoice(){var l=[],b=btn('Изпрати','main',function(){if(!l.length)return msg('Изберете снимка на фактурата.',1);run(b,'Изпращам…',function(){return call('sendInvoice',{site:cur.id,photos:l,draw:l.draw,step:function(n,m){b.textContent='Изпращам… '+n+' от '+m}})},function(s){S=s;home('Изпратени снимки: '+l.sent+'.'+(/^чака/.test(s.invoices[0].status)?' Петър трябва да потвърди, че сте на този проект.':''))})});
 show([el('h1',{text:'Снимка на фактура'}),site(),photos(l,'Избери от галерията',b),b])}
function request(){var key=id(),b=btn('Изпрати за одобрение','main',function(){if(!val('tool'))return msg('Напишете какъв инструмент е нужен.',1);run(b,'Изпращам…',function(){return call('sendRequest',{id:key,site:cur.id,tool:val('tool'),price:val('price'),why:val('why')})},function(s){S=s;home('Заявката е изпратена. Изчакайте одобрение, преди да купите.')})});
 show([el('h1',{text:'Заявка за инструмент'}),site(),field('Инструмент','tool'),field('Цена около (евро)','price',{p:{inputMode:'decimal'}}),field('За какво е нужен','why',{area:1}),b])}
back.onclick=function(){if(!busy)(goBack||home)()};
// Меню с трите чертички: всеки обект е падащо подменю.
function dm(d){return d?d.split('-').reverse().join('.'):''}
function num(n){return String(n).replace('.',',')}
function total(o){return o.kss.reduce(function(a,k){return a+Math.round((k.qty||0)*(k.price||0)*100)/100},0)}
function taken(o){return o.adv.reduce(function(a,x){return a+x.sum},0)}
function days(o){return o.start&&o.end?Math.round((new Date(o.end)-new Date(o.start))/864e5)+1:0}
function time(o){return o.end?(o.start?dm(o.start)+' – '+dm(o.end)+', '+days(o)+(days(o)===1?' ден':' дни'):'Завършен на '+dm(o.end)):o.start?'Започнат на '+dm(o.start):''}
function row(a,b,s){return el('div',{className:'row'},[el('div',{},[el('span',{text:a}),s&&el('small',{text:s})]),el('span',{text:b})])}
opn.onclick=function(){if(busy)return;function it(t,f){return el('button',{type:'button',text:t,onclick:function(){menu.close();f()}})}
 var k=[el('button',{type:'button',className:'x',text:'Затвори менюто',onclick:function(){menu.close()}}),it('Начало',home),it('Отчет',report),el('p',{text:'Обекти'})];
 S.objects.forEach(function(o){k.push(el('details',{},[el('summary',{},[el('span',{text:o.name})]),it('КСС',function(){kss(o)}),it('Аванси',function(){adv(o)}),it('Чертежи',function(){plans(o)})]))});
 if(!S.objects.length)k.push(el('p',{text:'Още няма обекти.'}));menu.replaceChildren.apply(menu,k);menu.showModal()};
menu.onclick=function(e){if(e.target===menu)menu.close()};
function head(t,o){return [el('h1',{text:t}),el('div',{className:'proj'},[el('b',{text:o.name}),time(o)&&el('span',{text:time(o)})])]}
function sums(o){return el('div',{className:'sum'},[row('По КСС',eur(total(o))),row('Взети аванси',eur(taken(o))),row('Остава',eur(total(o)-taken(o)))])}
function kss(o){var k=head('КСС',o),p=null;if(!o.ready||!o.kss.length){k.push(el('p',{text:'КСС-то за този обект още не е готово.'}));return show(k)}
 k.push(sums(o));o.kss.forEach(function(x){if(x.part!==p){p=x.part;k.push(el('h2',{text:p}))}k.push(row(x.what,x.price===null?'уточнява се':eur(Math.round((x.qty||0)*x.price*100)/100),num(x.qty===null?'':x.qty)+' '+x.unit+(x.price===null?'':' × '+eur(x.price))))});show(k)}
function adv(o){var k=head('Аванси',o);if(!o.adv.length)k.push(el('p',{text:'Няма записани аванси.'}));else{o.adv.forEach(function(a){k.push(row(dm(a.date),eur(a.sum)))});k.push(el('div',{className:'sum'},[row('Общо',eur(taken(o)))]))}show(k)}
function plans(o){var k=head('Чертежи',o);if(!o.plans.length)k.push(el('p',{text:'Още няма качени чертежи.'}));
 o.plans.forEach(function(p,i){var im=el('img',{alt:p.title}),b=el('button',{type:'button',disabled:true,'aria-label':'Увеличи: '+p.title,onclick:function(){zoom(o,p)}},[im]),st=el('p',{text:'Зареждам…'});k.push(el('div',{className:'plan'},[el('h2',{text:p.title}),el('p',{text:p.info}),b,st]));
  (p.src?Promise.resolve(p.src):call('getPlan',{name:o.name,i:i})).then(function(s){p.src=s;im.src=s;b.disabled=false;st.textContent='Натиснете чертежа, за да го увеличите.'}).catch(function(e){st.textContent=errText(e)})});show(k)}
function zoom(o,p){show([el('h1',{text:p.title}),el('p',{text:p.info}),el('div',{className:'zoom',tabIndex:0},[el('img',{src:p.src,alt:p.title})])]);goBack=function(){plans(o)}}
function report(){var k=[el('h1',{text:'Отчет'})],ys={},rd=S.objects.filter(function(o){return o.ready&&o.kss.length});
 S.objects.forEach(function(o){var m=/^\d\d\.(\d{4})/.exec(o.name),y=m?m[1]:o.adv.length?o.adv[0].date.slice(0,4):'Без година';(ys[y]=ys[y]||[]).push(o)});
 Object.keys(ys).sort().reverse().forEach(function(y){var l=ys[y],sm=function(a,f){return a.reduce(function(s,o){return s+f(o)},0)},rr=l.filter(function(o){return rd.indexOf(o)>=0});
  k.push(el('h2',{text:y}),el('div',{className:'sum'},[row('Обекти',String(l.length)),row('Изкарани по КСС',rr.length?eur(sm(rr,total)):'няма готово КСС',rr.length&&rr.length<l.length?'готово КСС за '+rr.length+' от '+l.length+' обекта':''),row('Взети аванси',eur(sm(l,taken)))]));
  l.forEach(function(o){var t=time(o),q=rd.indexOf(o)>=0;k.push(row(o.name,q?eur(total(o)):'КСС няма',(t?t+'. ':'')+'Аванси '+eur(taken(o))+(q?', остава '+eur(total(o)-taken(o)):'')))})});
 if(!S.objects.length)k.push(el('p',{text:'Още няма обекти.'}));show(k)}
function loginPage(note){S=null;cur=null;var k=[el('h1',{text:'Вход'}),el('p',{text:'Влезте с фирмения си Google акаунт.'}),btn('Влез с Google','main',function(){login()})];if(store('mail'))k.push(btn('Влез с друг акаунт','',function(){login(1)}));if(note)k.push(el('div',{className:'msg err',text:note}));show(k,1)}
function start(){if(!token())return loginPage();show([el('p',{text:'Зареждам…'})],1);call('getState').then(function(s){S=s;ask(s.sites[0])}).catch(function(e){var t=errText(e);if(/^(Входът изтече|Невалиден вход)/.test(t)){store('t',null);return loginPage(t)}show([el('h1',{text:'Няма достъп'}),el('p',{text:t}),btn('Опитай пак','main',start),btn('Влез с друг акаунт','',function(){store('t',null);login(1)})],1)})}
// Одобрение от Петър по линка от имейла.
function approve(q){show([el('p',{text:'Зареждам…'})],1);api('open',q).then(function(d){
 var k=[el('h1',{text:d.project?'Изпълнител на проект':'Заявка за инструмент'}),el('p',{text:d.name+', проект '+d.site})];if(d.tool)k.push(el('p',{text:d.tool+', около '+eur(d.price)}));if(d.why)k.push(el('p',{text:d.why}));
 if(d.status!=='чака')k.push(el('div',{className:'msg',text:'Решението е записано: '+d.status+'.'}));
 else [['Одобрявам','main',true],['Отказвам','',false]].forEach(function(x){var b=btn(x[0],x[1],function(){run(b,'Записвам…',function(){return api('solve',Object.assign({ok:x[2]},q))},function(){approve(q)})});k.push(b)});show(k,1)
}).catch(function(e){show([el('h1',{text:'Не се отвори'}),el('p',{text:errText(e)})],1)})}
var h=new URLSearchParams(location.hash.slice(1));if(location.hash)history.replaceState(null,'',location.pathname);
if(h.get('p'))approve({key:h.get('p')});else if(h.get('r'))approve({id:h.get('r'),key:h.get('k')});
else if(h.get('error'))loginPage('Входът не беше завършен. Опитайте пак.');
else if(h.get('access_token')){var ok=h.get('state')&&h.get('state')===store('s');store('s',null);
 if(!ok)loginPage('Входът не беше потвърден. Опитайте пак.');
 else if((h.get('scope')||'').split(' ').indexOf(SCOPE)<0)loginPage('Разрешете на приложението да записва снимките във вашия Google Drive и влезте пак.');
 else{var at=h.get('access_token');store('t',{v:at,until:Date.now()+Number(h.get('expires_in'))*1000});fetch('https://openidconnect.googleapis.com/v1/userinfo',{credentials:'omit',headers:{Authorization:'Bearer '+at}}).then(function(r){return r.json()}).then(function(u){if(u.email)store('mail',u.email)}).catch(function(){});start()}}
else start();
})();
