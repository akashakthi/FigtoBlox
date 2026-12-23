// Reference dimensions and proposed content insets. Check actual safe areas on devices.
const viewports=[
  {w:1440,h:900,margin:54,top:126,step:138,detail:922,font:26,keys:'Esc   Back       Enter   Equip'},
  {w:844,h:390,margin:42,top:74,step:68,detail:503,font:16,keys:'Tap an item to compare'},
  {w:390,h:844,margin:20,top:109,step:59,detail:366,font:17,keys:'Tap an item to compare'},
  {w:1024,h:768,margin:36,top:132,step:95,detail:640,font:22,keys:'Tap an item to compare'},
  {w:1920,h:1080,margin:96,top:188,step:168,detail:1188,font:35,keys:'D-pad   Select         A   Equip         B   Back'}
];

function deviceScreen(i,lo){
  const d=viewports[i], {w,h,margin:m,top,step,detail,font:f}=d;
  const portrait=i===2, compact=i===1, name=deviceCases[i][0];
  const mode=lo?'Lo-Fi':'Hi-Fi';
  const b=board((lo?'lo':'hi')+i,mode+' / INV-01 / '+name+' / Compare',lo?'#EEEEEE':'#E6EAF2');
  b.width=w;b.height=h;
  const dark=lo?'#242424':'#192843', white='#FFFFFF', action=lo?'#CACACA':'#FFE447';
  const put=(text,x,y,width,size,color=dark,align='LEFT')=>b.label(text,text,x,y,width,size,700,color,{display:!lo,align});
  const bar=portrait?68:top-18;
  b.box('Header',0,0,w,bar,dark);
  put('Equipment',m,bar/2-f,w/2,Math.floor(f*1.46),white);
  put('24 items',w/2,bar/2-f*.65,w/2-m,f,white,'RIGHT');
  const tile=step-Math.ceil(step*.115);
  for(let n=0;n<24;n++){
    const x=m+n%6*step,y=top+Math.floor(n/6)*step;
    if(n===2)b.box('Selected',x-4,y-4,tile+8,tile+8,lo?dark:'#FFBE00');
    if(lo){
      b.box('Slot '+(n+1),x,y,tile,tile,white);
      put(n===2?'Reef':n===3?'Lock':String(n+1),x,y+tile*.5-f*.6,tile,f,dark,'CENTER');
    }else{
      b.box('Item'+(n+1)+'_img',x,y,tile,tile,null,0,{image:'items',tile:n});
      if(n===3){
        b.box('Lock',x,y,tile,tile,dark,0,{opacity:0.8});
        put('Lv.12',x,y+tile*.5-f*.6,tile,f,white,'CENTER');
      }
    }
  }
  const x=portrait?m:detail, y=portrait?detail:top, dw=w-m-x,dh=portrait?367:step*4-Math.ceil(step*.115);
  const pad=Math.floor(f*1.1), buttonH=Math.max(46,Math.round(f*2.65));
  b.box('Comparison',x,y,dw,dh,white);
  b.box('Header band',x,y,dw,dh*.26,lo?'#D9D9D9':'#CDDAED');
  put('Reef Blade',x+pad,y+dh*.052,dw-2*pad,Math.floor(f*1.45));
  put('Rare',x+pad,y+dh*.158,dw-2*pad,f);
  for(const [index,key,value] of [[0,'ATK','18 → 24   +6'],[1,'SPD','12 → 10   −2']]){
    const row=y+dh*(index?0.51:0.33);
    put(key,x+pad,row,dw*.25,f);
    put(value,x+dw*.28,row,dw*.72-pad,f,lo?dark:index?'#B33232':'#12602D','RIGHT');
  }
  const by=y+dh-pad-buttonH;
  if(!lo)raised(b,'Equip_button',i===4?'A    Equip':'Equip',x+pad,by,dw-2*pad,buttonH,Math.floor(f*1.1),null);
  else {
  b.box('Button edge',x+pad,by,dw-2*pad,buttonH,dark);
  b.box('Button face',x+pad+2,by+2,dw-2*pad-4,buttonH-5,action);
  put(i===4?'A    Equip':'Equip',x+pad,by+(buttonH-f*1.45)/2,dw-2*pad,Math.floor(f*1.1),dark,'CENTER');
  }
  put(d.keys,m,portrait?772:compact?346:h-m-1.3*f,w-m*2,Math.floor(f*.9));
  return b;
}
