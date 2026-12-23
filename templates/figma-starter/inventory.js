// Editable English inventory example. Only the item illustrations and scene are raster.
const catalog=['Patrol Saber','Violet Lance','Reef Blade','Sun Bow','Wind Star','Seal Scroll',
  'Fox Mask','Oni Mask','Braided Cord','Prayer Beads','Wave Fan','Lucky Charm',
  'Iron Guard','White Coat','Gauntlet','War Helm','Red Scarf','Shadow Vest',
  'Azure Ring','Amber Drops','Blue Sash','Medallion','High Boots','Watch Flag'];
const filters={weapons:[0,1,2,3,4,5],armor:[6,7,12,13,14,15,16,17,22],charms:[8,9,10,11,18,19,20,21,23]};
function inventory(id){
  const b=board(id,id==='sample'?'Inventory_panel':'INV-01 / '+(states[id]?states[id][0]:id),'#E6E9EF');
  b.width=1920;b.height=890;
  const black='#0B101A',white='#FFFFFF',navy='#23324C',yellow='#FFE449',slate='#34425A';
  const save=id==='sample',accepted=id==='returned', start=id==='browse', busy=id==='pending';
  const modal=['success','rejected','locked'].includes(id);
  const blocked=modal||busy||save;
  function text(name,str,x,y,w,size,color=black,align='LEFT',to=null,extra={}){
    return b.label(name,str,x,y,w,size,700,color,Object.assign({align,to,display:true},extra));
  }
  function frame(name,x,y,w,h,fill,to=null,extra={}){
    return b.box(name,x,y,w,h,fill,0,Object.assign({to},extra));
  }
  function button(name,str,x,y,w,h,color,to,size=32){
    raised(b,name,str,x,y,w,h,size,to,color==='#ACB6C5'?'Disabled':'Rest',color==='#7EBEFF'?'blue':'gold');
  }
  function item(index,x,y,size,to){
    frame('Border '+(index+1),x-2,y-2,size+4,size+4,black,to);
    frame('Item'+(index+1)+'_img',x,y,size,size,null,to,{image:'items',tile:index});
  }
  const index=start?0:id==='locked'?3:filters[id]?filters[id][0]:2;
  const slots=filters[id]||catalog.map((_,i)=>i);
  frame('Category rail',0,0,245,890,navy);
  const slash=[[0,0],[100,78],[100,100],[0,22]];
  for(const y of [0,385,524])frame('Ink slash',0,y,239,315,'#354562',null,{poly:slash});
  frame('Rail stripe',224,0,21,890,'#354765');
  frame('Rail edge',239,0,6,890,black);
  const close=blocked?null:'hud';
  const arrow=[[0,50],[57,0],[48,27],[84,27],[81,12],[100,40],[96,76],[48,76],[57,100]];
  frame('Arrow shadow',60,34,124,75,black,close,{poly:arrow});
  frame('Close_button_close',55,24,124,75,yellow,close,{poly:arrow});
  const banner=[[4,0],[100,0],[96,100],[0,100]];
  frame('Title plate',280,22,327,69,black,null,{poly:banner});
  text('Title','Equipment',290,28,300,43,white,'CENTER');
  text('Count',slots.length+' items',662,39,300,31,slate);
  [['Credits','98,335'],['Gems','2,400']].forEach(([key,value],i)=>{
    const x=1330+i*257;
    frame('Wallet '+key,x,30,232,48,black);
    text('Unit',key,x+13,39,95,21,i?'#6AD9FF':yellow);
    text('Balance',value,x+99,35,112,28,white,'RIGHT');
  });
  [['All','compare'],['Weapons','weapons'],['Armor','armor'],['Charms','charms']].forEach(([label,dest],i)=>{
    const on=dest===(filters[id]?id:'compare'),target=blocked||dest===id?null:dest;
    const top=155+i*98;
    frame(label+' outline',40,top,222,80,on?'#49ACFC':black,target);
    frame(label+' background',46,top+6,210,68,on?'#132946':'#141B26',target);
    text(label+'_button',label,47,top+17,208,32,on?'#5CB8FF':'#D5DCE6','CENTER',target);
  });
  slots.forEach((n,i)=>{
    const x=316+i%6*165,y=146+Math.floor(i/6)*165;
    const to=blocked||n===index&&['browse','compare'].includes(id)?null:n===2?'compare':n===3?'locked':n===0?'browse':null;
    if(n===index){
      frame('Selected',x-9,y-9,162,162,yellow);
      frame('Gutter X',x+28,y-9,88,162,b.background);
      frame('Gutter Y',x-9,y+28,162,88,b.background);
    }
    item(n,x,y,144,to);
    if(n===3){
      frame('Lock shade',x,y,144,144,black,to,{opacity:0.64});
      text('Locked','Lv. 12',x,y+53,144,29,white,'CENTER',to);
    }
  });
  frame('Panel offset',1350,125,504,702,slate);
  frame('ItemDetails',1360,113,510,708,black);
  frame('Sheet',1363,116,504,702,white);
  frame('Item header',1364,117,502,194,'#D6DFEC');
  item(index,1391,141,141);
  text('ItemName',catalog[index],1556,149,298,34,black);
  text('Rarity',index===2?'Rare':'Equipment',1556,212,288,26,'#115BB4');
  if(index===2||start){
    text('Equipped','Current gear',1396,356,423,26,slate);
    text('Current item',accepted?'Reef Blade':'Patrol Saber',1396,397,417,35);
    [['ATK','18','24','+6'],['SPD','12','10','−2']].forEach(([key,from,to,delta],i)=>{
      const y=495+i*79;
      frame('Rule',1396,y-12,438,2,'#C4CAD4');
      text('Stat',key,1396,y,115,32,slate);
      text('Value',accepted?to:from,1520,y,84,34);
      if(!start&&!accepted){
        text('Arrow','→',1599,y,65,32);
        text('Next',to,1674,y,75,34,i?'#B82C25':'#13722C');
        text('Change',delta,1766,y+4,75,27,i?'#B82C25':'#13722C');
      }
    });
  }else text('Filter note','Select All to compare.',1393,363,450,29,slate);
  const action=busy?'Confirm equip':start?'Select Reef Blade':accepted?'Restart test':index!==2?'All items':'Equip';
  button('Equip_button',action,1398,696,430,85,busy?'#ACB6C5':yellow,blocked?null:start||index!==2?'compare':accepted?'browse':'pending',35);
  if(save){
    const names=new Set();
    for(const n of b.nodes){
      let key=n.name.replace(/ (\w)/g,(_,c)=>c.toUpperCase());
      if(names.has(key)){
        if(key==='Item3_img'||key==='Border3')key='Preview'+key;
        else{
          let i=2;
          while(names.has(key+i))i++;
          key+=i;
        }
      }
      n.name=key;names.add(key);
    }
    return b;
  }
  if(!busy&&!modal){
    text('Test cue',start?'Choose Reef Blade in slot 03.':accepted?'Reef Blade equipped. Slot 03 restored.':filters[id]?'Select All to return.':'Try Equip or the locked bow in slot 04.',316,821,830,24,slate);
    if(id==='returned')text('Character','Character',1060,818,230,25,navy,'RIGHT','character');
    if(id==='compare')text('Back','Back to browse',1060,818,230,25,slate,'RIGHT','browse');
  }
  if(busy||modal){
    frame('Scrim',0,0,1920,890,'#040813',null,{opacity:0.72});
    if(id==='success'){
      frame('Highlight',0,154,1920,558,'#211407',null,{opacity:0.88});
      for(const y of [150,710])frame('Gold rule',0,y,1920,7,'#FFB325');
      frame('Result edge',502,75,916,137,'#FFA222',null,{poly:banner});
      frame('Result plate',508,81,904,125,'#251407',null,{poly:banner});
      text('Result','Successfully Equipped',220,91,1480,86,'#FFDB46','CENTER');
      item(0,691,262,175,null);item(2,1054,262,175,null);
      text('Transfer','→',884,296,152,74,'#48BFFF','CENTER');
      text('Result name','Reef Blade',458,463,1004,42,white,'CENTER');
      text('Attack label','ATK   18   →',587,560,222,41,'#FFDA64','RIGHT');
      text('New attack','24',838,560,103,41,'#8DF378');
      text('Speed label','SPD   12   →',996,560,222,41,'#FFDA64','RIGHT');
      text('New speed','10',1244,560,103,41,'#FF977E');
      text('Continue','Tap to return to slot 03',380,770,1160,34,white,'CENTER','returned');
      frame('Continue hotspot',0,0,1920,890,black,'returned',{opacity:0.001});
    }else{
      frame('Window shadow',506,238,914,415,black);
      frame('Window',502,232,910,409,white);
      frame('Window title',502,232,910,92,'#314E79');
      text('Heading',busy?'Confirm equip':id==='locked'?'Item locked':'Could not equip',512,250,890,42,white,'CENTER');
      text('Message',busy?'Reef Blade   /   Simulate a server response.':id==='locked'?'Sun Bow unlocks at level 12.':'Patrol Saber is still equipped. Try again.',520,380,875,34,slate,'CENTER');
      if(busy){
        button('Cancel_button','Cancel',559,508,232,83,'#7EBEFF','compare');
        button('Reject','Reject',843,508,232,83,'#7EBEFF','rejected');
        button('Accept','Accept',1127,508,232,83,yellow,'success');
      }else{
        text('Dismiss','×',1340,186,119,88,'#FA4034','CENTER','compare');
        button('Return','Back to Reef Blade',722,512,470,82,yellow,'compare');
      }
    }
  }
  return b;
}
