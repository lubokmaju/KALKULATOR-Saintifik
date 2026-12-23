const run=require('./shots.js');const assert=require('assert');
run(async b=>{const ctx=await b.newContext({viewport:{width:360,height:680},deviceScaleFactor:2,hasTouch:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto('http://localhost:8123/kalkulator-saintifik/');await p.waitForTimeout(400);
const k=async s=>{for(const x of s.split(' '))await p.click(/^[lurd]$/.test(x)?`[data-d=${x}]`:`[data-k="${x}"]`)};
const res=()=>p.$eval('.now .res',e=>e.textContent.replace(/\u00a0/g,' ')).catch(()=>null);let n=0,bad=0;
const t=async(name,keys,want)=>{await k('ac '+keys);const r=await res();if(r!==want){bad++;console.log('FAIL',name,JSON.stringify(r),'want',want)}else n++};
await t('2+3x4','2 add 3 mul 4 eq','14');await t('frac','1 frac 2 r add 1 frac 3 eq','56');await t('sin30','sin 3 0 rp eq','12');await t('sqrt','sqrt 1 2 eq','23');
await k('sd');assert.equal(await res(),'3.464101615');await k('sd');assert.equal(await res(),'23');
await t('x2','5 sq add 2 eq','27');await k('mul 2 eq');assert.equal(await res(),'54');
await t('int','int 0 r 1 r alpha rp sq eq','13');await p.screenshot({path:'/tmp/a1.png'});
await t('sum','shift logb 1 r 1 0 r alpha rp eq','55');await t('diff','shift int alpha rp shift sq r 2 eq','12');
await t('log','logb 2 r 8 eq','3');await t('10^','shift log 3 eq','1000');await t('nCr','1 0 shift div 3 eq','120');
await t('dms','2 dms 3 0 dms mul 2 eq','5°0′0″');await t('dms key','2 dot 5 eq dms','2°30′0″');await t('E','6 dot 0 2 exp 2 3 eq','6.02×1023');
await t('eng','1 2 3 4 5 eq eng','12.345×103');await t('factor','3 6 0 eq shift dms','23×32×5');await t('div0','1 div 0 eq','Ralat matematik');await t('syn','2 add eq','Ralat sintaks');
await t('mixed','7 frac 2 eq shift sd','312');await t('sqrt+','1 add sqrt 2 eq','1+2');await t('pol','shift add 3 shift dot 4 rp eq','r = 5\u2002θ = 53.13010235');
await k('ac 5 shift rcl');await p.click('[data-m="0"]');await k('ac 2 alpha neg calc');await p.screenshot({path:'/tmp/a2.png'});await k('ac 7 eq');assert.equal(await res(),'14');
await k('ac alpha rp sq alpha calc 9 shift calc ac 1 eq');console.log('solve',await res());
await k('ac 1 2 3 del del');assert.equal(await p.$eval('.expr.main',e=>e.textContent),'1');await k('shift del');assert.equal(await p.$eval('.expr.main',e=>e.textContent),'12');
await k('ac 9 eq ac u');assert.equal(await res(),'9');
await k('ac shift 7');await p.screenshot({path:'/tmp/a3.png'});await p.click('[data-m="27"]');await k('eq');assert.equal(await res(),'299792458');
await k('ac 5 shift 8');await p.click('[data-m="0"]');await k('eq');console.log('conv',await res());
const mode=async i=>{await p.click('#modeBtn');await p.click(`[data-m="${i}"]`)},m=i=>p.click(`[data-m="${i}"]`),scr=()=>p.$eval('#screen',e=>e.innerText.replace(/\s+/g,' ')),chip=s=>p.click(`#chips button:has-text("${s}")`);
await p.click('#modeBtn');await p.screenshot({path:'/tmp/a4.png'});await m(4);await m(2);await k('1 eq neg 5 eq 6 eq');console.log('quad',await scr());await p.screenshot({path:'/tmp/a5.png'});
await mode(4);await m(0);await k('2 eq 1 eq 5 eq 1 eq neg 1 eq 1 eq');console.log('sim',await scr());
await mode(2);await m(0);for(const x of[2,4,4,4,5,5,7,9])await k(x+' eq eq');await p.screenshot({path:'/tmp/a6.png'});await k('eq');console.log('stat',await scr());
await mode(2);await m(1);await k('1 eq 3 eq 2 eq 5 eq 3 eq 7 eq eq');console.log('reg',await scr());await chip('Anggar y');await k('1 0 eq');console.log('angg',await scr());
await mode(8);await m(0);await k('5 0 eq 1 0 eq 4 0 eq 6 0 eq');console.log('norm',await scr());
await mode(8);await m(1);await k('1 0 eq dot 5 eq 3 eq');console.log('bin',await scr());
await mode(6);await k('alpha rp sq eq eq eq eq eq');console.log('tab',await scr());await p.screenshot({path:'/tmp/a7.png'});
await mode(3);await chip('HEX');await k('1 tan add 1 eq');0;await p.screenshot({path:'/tmp/a8.png'});await chip('BIN');0;
await mode(5);await chip('Isi matriks');await m(0);await m(4);await k('2 eq 1 eq 5 eq 3 eq');await chip('Mat A');await k('inv eq');0;await p.screenshot({path:'/tmp/a9.png'});
await mode(7);await chip('Isi vektor');await m(1);await k('1 eq 2 eq 3 eq');await chip('Vct A');await chip('•');await chip('Vct A');await k('eq');0;
await mode(1);await k('lp 2 add 3 eng rp mul lp 1 sub eng rp eq');0;
await k('setup');await p.screenshot({path:'/tmp/a10.png'});await p.click('#sheetClose');
await mode(0);await p.click('#themeBtn');await p.screenshot({path:'/tmp/themes.png'});await p.click('#sheetClose');
await k('ac sin 4 5 rp add 1 frac 3 eq ac 2 sqrt 3 r mul alpha neg add log 5 rp eq');
const ids=['boboi','puff','moon','dora','bts','bp','demon','poke','kitty','upin'];for(const i of ids){await p.click('#themeBtn');await p.click(`[data-t=${i}]`);await p.waitForTimeout(60);await p.screenshot({path:`/tmp/t-${i}.png`})}
// tersimpan selepas muat semula, dan luar talian
await p.reload();await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('kalkulator-colourful-1')).set.theme),'upin');
await p.evaluate(()=>navigator.serviceWorker.ready);await ctx.setOffline(true);await p.reload();await p.waitForTimeout(300);await k('ac 6 mul 7 eq');assert.equal(await res(),'42');console.log('offline ok');await ctx.setOffline(false);
// saiz lain
for(const[w,h]of[[320,560],[412,850],[740,340],[1200,800]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(80);const o=await p.evaluate(()=>{const c=document.getElementById('calc'),r=document.getElementById('pad').getBoundingClientRect();return{sw:document.documentElement.scrollWidth,padBottom:Math.round(r.bottom),lcd:document.getElementById('lcd').clientHeight,h:innerHeight,capclip:[...document.querySelectorAll('.cap')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),lab:[...document.querySelectorAll('.k')].filter(e=>e.querySelector('.labs').scrollWidth>e.clientWidth+6).map(e=>e.dataset.k)}});console.log(w,h,JSON.stringify(o));await p.screenshot({path:`/tmp/s-${w}.png`})}
await p.setViewportSize({width:360,height:680});await mode(0);await t('dec','0 dot 1 add 0 dot 2 eq','0.3');console.log(n,'ok',bad,'gagal','ralat:',errs)});
