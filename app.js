(function(){var d=document.documentElement;
function apply(){var l=d.lang;document.querySelectorAll('[data-ar]').forEach(function(e){e.textContent=e.dataset[l==='ar'?'ar':'en']});
document.getElementById('langtxt').textContent=l==='ar'?'EN':'عربي';document.title=l==='ar'?'تقسيمة | ta2sema':'ta2sema | Book football and padel pitches'}
document.getElementById('lang').onclick=function(){var l=d.lang==='ar'?'en':'ar';d.lang=l;d.dir=l==='ar'?'rtl':'ltr';try{localStorage.setItem('t2s-lang',l)}catch(e){}apply()};
document.getElementById('theme').onclick=function(){var m=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=m;try{localStorage.setItem('t2s-theme',m)}catch(e){}};
var c=window.T2S||{};var a=document.getElementById('wa'),m=document.getElementById('mail');if(c.whatsapp&&a){a.href='https://wa.me/'+String(c.whatsapp).replace(/\D/g,'');a.hidden=false}
if(c.email&&m){m.href='mailto:'+c.email;m.hidden=false}
var y=document.getElementById('yr');if(y)y.textContent=new Date().getFullYear();apply()})();

/* t2s-venom-theme: organic dark/light switch. Falls back to the plain switch when unsupported or reduced motion. */
(function(){
var d=document.documentElement,btn=document.getElementById('theme');
if(!btn||!document.startViewTransition)return;
var busy=false,NS='http://www.w3.org/2000/svg',N=400;
var css=document.createElement('style');
css.textContent='::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}'+
'::view-transition-old(root){z-index:1}::view-transition-new(root){z-index:2;clip-path:var(--t2s-clip,none)}'+
'#t2s-rim{position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;pointer-events:none;view-transition-name:t2s-rim}'+
'::view-transition-group(t2s-rim){z-index:3}';
document.head.appendChild(css);
function rng(s){return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function ease(x){x=Math.max(0,Math.min(1,x));return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function out(x){x=Math.max(0,Math.min(1,x));return 1-Math.pow(1-x,3)}
function build(ox,oy,W,H){
  var far=Math.max(Math.hypot(ox,oy),Math.hypot(W-ox,oy),Math.hypot(ox,H-oy),Math.hypot(W-ox,H-oy));
  var R=far*1.12,r=rng(20261201),T=[];
  var K=11;
  for(var i=0;i<K;i++){
    var base=(i+r()*.8)/K*Math.PI*2;
    T.push({a:base,w:.10+r()*.065,L:R*(.55+r()*.5),d:r()*.3,len:.55+r()*.25,s:r()*6.28});
    for(var j=0;j<2;j++){
      T.push({a:base+(r()-.5)*.5,w:.065+r()*.04,L:R*(.3+r()*.3),d:.22+r()*.3,len:.5,s:r()*6.28});
    }
  }
  return {R:R,T:T,ox:ox,oy:oy};
}
function radius(g,th,p){
  var R=g.R,blob=R*1.1*ease((p-.18)/.82);
  blob=blob*(1+.05*Math.sin(th*7+p*9)+.03*Math.sin(th*17-p*6))*Math.min(1,blob/(R*.4));
  var best=R*.06*out(p*4);
  for(var i=0;i<g.T.length;i++){
    var t=g.T[i],q=out((p-t.d)/(t.len));
    if(q<=0)continue;
    var dt=Math.atan2(Math.sin(th-t.a),Math.cos(th-t.a));
    var wob=t.w*(1+.35*Math.sin(p*9+t.s));
    var prof=Math.exp(-Math.pow(dt/wob,4));
    var len=t.L*q*(1+.06*Math.sin(th*23+t.s+p*12));
    best=Math.max(best,len*prof+R*.03*q*Math.exp(-Math.pow(dt/(wob*3),2)));
  }
  return Math.max(best,blob);
}
function poly(g,p){
  var pts=[],px=[];
  for(var i=0;i<N;i++){
    var th=i/N*Math.PI*2,rr=radius(g,th,p);
    var x=g.ox+Math.cos(th)*rr,y=g.oy+Math.sin(th)*rr;
    pts.push(x.toFixed(1)+'px '+y.toFixed(1)+'px');px.push([x,y]);
  }
  return {css:'polygon('+pts.join(',')+')',px:px};
}
function mkRim(){
  var s=document.createElementNS(NS,'svg');s.id='t2s-rim';s.setAttribute('aria-hidden','true');
  var a=document.createElementNS(NS,'path'),b=document.createElementNS(NS,'path');
  a.setAttribute('fill','none');a.setAttribute('stroke','#03060a');a.setAttribute('stroke-width','9');a.setAttribute('stroke-linejoin','round');
  b.setAttribute('fill','none');b.setAttribute('stroke','rgba(120,255,190,.55)');b.setAttribute('stroke-width','1.6');b.setAttribute('stroke-linejoin','round');
  s.appendChild(a);s.appendChild(b);document.body.appendChild(s);return {svg:s,a:a,b:b};
}
function draw(g,rim,p){
  var P=poly(g,p);d.style.setProperty('--t2s-clip',P.css);
  var dd='M'+P.px.map(function(q){return q[0].toFixed(1)+' '+q[1].toFixed(1)}).join('L')+'Z';
  rim.a.setAttribute('d',dd);rim.b.setAttribute('d',dd);
  var f=p>.86?Math.max(0,1-(p-.86)/.14):1;rim.svg.style.opacity=f;
}
btn.addEventListener('click',function(ev){
  if(busy){ev.stopImmediatePropagation();ev.preventDefault();return;}
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  ev.stopImmediatePropagation();ev.preventDefault();busy=true;
  var rc=btn.getBoundingClientRect(),W=innerWidth,H=innerHeight;
  var g=build(rc.left+rc.width/2,rc.top+rc.height/2,W,H),rim=mkRim();
  var dur=W<700?1300:1700;
  var tr;try{tr=document.startViewTransition(function(){
    var m=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=m;
    try{localStorage.setItem('t2s-theme',m)}catch(e){}
  });}catch(e){d.style.removeProperty('--t2s-clip');rim.svg.remove();busy=false;var m=d.dataset.theme==='dark'?'light':'dark';d.dataset.theme=m;try{localStorage.setItem('t2s-theme',m)}catch(x){}return;}
  function done(){d.style.removeProperty('--t2s-clip');if(rim.svg.parentNode)rim.svg.parentNode.removeChild(rim.svg);busy=false;window.__t2sAnim=null}
  tr.ready.then(function(){
    draw(g,rim,0);
    var an=d.animate({opacity:[1,1]},{duration:dur,pseudoElement:'::view-transition-new(root)'});
    window.__t2sAnim=an;
    (function loop(){
      var p=an.currentTime==null?0:an.currentTime/dur;
      draw(g,rim,Math.min(1,p));
      if(an.playState!=='finished'&&an.playState!=='idle')requestAnimationFrame(loop);
    })();
  },done);
  tr.finished.then(done,done);
},true);
})();
/* end-t2s-venom-theme */
