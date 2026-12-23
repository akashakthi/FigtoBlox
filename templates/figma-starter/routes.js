// Real background for each dialog when inspecting the static artboard.
const dialogContext={confirmBuy:'shop',bought:'shop',funds:'shop',confirmUpgrade:'upgrade',upgraded:'upgrade',short:'upgrade',reward:'daily'};
function fadeTransition(){return {type:'DISSOLVE',easing:{type:'EASE_IN_AND_OUT'},duration:.22}}
// One same-page graph serves Figma Present and the offline walkthrough.
const menuScreens={
  hud:'HUD-01 / City Watch',character:'CHR-01 / Character',upgrade:'UPG-01 / Upgrade',
  confirmUpgrade:'UPG-01 / Confirm',upgraded:'UPG-01 / Enhanced',short:'UPG-01 / Materials needed',
  daily:'DLY-01 / Daily quests',reward:'DLY-01 / Claim reward',claimed:'DLY-01 / Claimed',
  shop:'SHP-01 / Shop',confirmBuy:'SHP-01 / Confirm',bought:'SHP-01 / Purchase complete',
  funds:'SHP-01 / Not enough gems',victory:'HUD-01 / Training result'
};
for(let mask=0;mask<8;mask++)menuScreens['settings'+mask]='SET-01 / Preferences '+String(mask+1);
function gameScreen(id){
  const b=board(id,menuScreens[id],'#E5E8F0');
  b.width=1920;b.height=890;
  const dark='#101724', navy='#273959', white='#FFFFFF', gold='#FFE044', gray='#455675';
  const tag=[[3,0],[100,0],[97,100],[0,100]];
  const box=(name,x,y,w,h,fill,to=null,extra={})=>b.box(name,x,y,w,h,fill,0,Object.assign({to},extra));
  const txt=(s,x,y,w,size,color=dark,to=null,align='LEFT')=>b.label(s,s,x,y,w,size,700,color,{to,align,display:true});
  const center=(s,x,y,w,size,color=dark,to=null)=>txt(s,x,y,w,size,color,to,'CENTER');
  const btn=(s,x,y,w,to,tone='gold',h=78)=>raised(b,s.replace(/[^A-Za-z]/g,'')+'_button',s,x,y,w,h,34,to,tone==='off'?'Disabled':'Rest',tone);
  const icon=(tile,x,y,size,to=null)=>box('Icon'+tile,x,y,size,size,null,to,{image:'items',tile});
  function scene(){
    const y=id==='upgrade'||id==='character'?116:0;
    box('Skyline',0,y,1920,890-y,null,null,{image:'key',topCrop:true});
  }
  function header(title,back='hud'){
    box('Bar',0,0,1920,116,navy);
    box('Back_button',55,29,100,61,gold,back,{poly:[[0,50],[58,0],[50,29],[100,29],[100,72],[50,72],[58,100]]});
    box('Plate',190,19,510,78,dark,null,{poly:tag});
    txt(title,225,29,458,44,white);
    txt('City Watch',1436,35,430,33,white,null,'RIGHT');
  }
  function notice(title,body,primary,to,back,tile){
    scene();
    box('Dim',0,0,1920,890,dark,null,{opacity:.76});
    box('Edge',412,159,1096,585,dark);
    box('Window',416,163,1088,577,white);
    box('Band',416,163,1088,108,navy);
    center(title,454,184,1012,49,white);
    icon(tile,900,305,120);
    center(body,438,459,1044,34,gray);
    if(back){
      btn('Cancel',566,603,350,back,'blue');btn(primary,1004,603,350,to);
      center('×',1440,100,125,98,'#ED3924',back);
    }else btn(primary,750,603,420,to);
  }
  switch(id){
    case 'hud':{
      scene();
      box('Player plate',44,35,535,113,dark,null,{poly:tag});
      icon(6,65,43,96,'character');
      txt('Kira    /    Lv. 15',189,48,360,36,white,'character');
      box('XP',189,111,320,10,'#4E596C');
      box('XP progress',189,111,241,10,'#3CAFEB');
      box('Wallet',620,38,478,74,dark,null,{poly:tag});
      txt('Gold   98,335',653,54,221,31,gold);
      txt('Gems   2,400',890,54,203,31,'#8BD6FF');
      btn('Settings',1561,34,292,'settings0','blue');
      box('Mission',48,428,565,193,dark,null,{poly:tag,opacity:.94});
      txt('PATROL    /    01',93,452,425,28,gold);
      txt('Rooftop training',90,495,513,52,white);
      txt('Complete one practice battle',92,570,480,24,white);
      box('Nav',0,739,1920,151,dark,null,{opacity:.95});
      [['Bag',5,'browse'],['Character',6,'character'],['Upgrade',2,'upgrade'],['Daily',11,'daily'],['Shop',21,'shop']].forEach(([label,tile,target],i)=>{
        const x=86+i*283;
        icon(tile,x,764,93,target);
        txt(label,x+113,784,168,31,white,target);
      });
      btn('Fight!',1500,733,338,'victory','gold',103);
      break;
    }
    case 'character':
    case 'upgrade':{
      const upgrade=id==='upgrade';
      scene();
      header(upgrade?'Upgrade':'Character');
      box('Left sheet',75,166,841,655,white);
      box('Panel header',75,166,841,100,navy);
      txt(upgrade?'Reef Blade   /   Lv. 1':'Kira   /   Lv. 15',114,185,729,44,white);
      icon(2,123,304,166);
      txt(upgrade?'Lv. 1   →   Lv. 2':'Reef Blade',328,316,520,48);
      txt(upgrade?'ATK   24  →  28':'ATK   24          SPD   10',330,395,536,34,gray);
      if(upgrade){
        txt('Cost     500 gold   +   2 scrolls',122,510,716,34);
        txt('Available     98,335 gold   /   3 scrolls',122,570,717,27,gray);
        btn('Try shortage',120,680,324,'short','blue');
        btn('Enhance',484,680,384,'confirmUpgrade');
        txt('Character',135,757,300,30,navy,'character');
      }else{
        txt('Current loadout',122,507,612,30,gray);
        [2,12,14,17,22].forEach((n,i)=>icon(n,122+104*i,557,85,'browse'));
        btn('Bag',120,690,303,'browse','blue');
        btn('Upgrade',474,690,395,'upgrade');
      }
      break;
    }
    case 'daily':
    case 'claimed':{
      const done=id==='claimed';
      header('Daily quests');
      txt('Daily activity',128,156,640,49);
      txt(done?'50 / 100':'20 / 100',1530,162,260,36,navy,null,'RIGHT');
      box('Progress',130,239,1660,24,navy);
      box('Progress value',134,243,done?826:330,16,'#368EED');
      const tasks=[
        ['Patrol the city','1 / 1','+ 500 gold',done?'Claimed':'Claim',done?null:'reward',21],
        ['Improve a weapon','0 / 1','+ 1 scroll','Upgrade','upgrade',5],
        ['Practice battle','0 / 1','+ 50 gold','Fight!','victory',0]
      ];
      tasks.forEach(([task,count,value,action,target,tile],i)=>{
        const y=304+i*167;
        box('Quest row',128,y,1664,149,white);
        txt(task,170,y+44,528,38);
        txt(count,724,y+51,204,30,i===0?'#147339':gray);
        icon(tile,955,y+22,101);
        txt(value,1095,y+50,310,30,gray);
        btn(action,1428,y+34,308,target,target?(i?'blue':'gold'):'off');
      });
      break;
    }
    case 'shop':
      header('Supply shop');
      txt('Gold   98,335       Gems   2,400',120,159,1182,37);
      [['Training scroll','500 gold',5,'confirmBuy'],['Sun crest','3,000 gems',21,'funds']].forEach(([s,c,n,target],i)=>{
        const x=120+i*857;
        box('Offer',x,252,803,536,white);
        box('Offer band',x,252,803,93,navy);
        center(s,x,274,803,36,white);
        icon(n,x+302,377,198);
        center(c,x,591,803,34);
        btn('Buy',x+204,661,395,target);
      });
      break;
    case 'confirmBuy':notice('Confirm purchase','Buy one training scroll for 500 gold?','Buy','bought','shop',5);break;
    case 'bought':notice('Purchase complete','Training scroll +1     /     Gold remaining 97,835','Back to shop','shop',null,5);break;
    case 'funds':notice('Not enough gems','You need 600 more gems. Nothing was spent.','Back to shop','shop',null,21);break;
    case 'confirmUpgrade':notice('Confirm upgrade','Spend 500 gold and 2 scrolls on Reef Blade?','Enhance','upgraded','upgrade',2);break;
    case 'upgraded':notice('Successfully enhanced','Reef Blade   +1       /       ATK   24 → 28','Home','hud',null,2);break;
    case 'short':notice('More scrolls needed','Test case   /   1 of 2 training scrolls available.','Shop','shop','upgrade',5);break;
    case 'reward':notice('Reward obtained','Gold   +500       /       Daily activity   +30','Continue','claimed',null,21);break;
    case 'victory':
      scene();
      box('Result panel',0,0,918,890,'#191123',null,{poly:[[0,0],[100,0],[83,100],[0,100]],opacity:.93});
      txt('Victory!',90,102,709,115,gold);
      txt('Rooftop training',95,285,621,46,white);
      txt('Practice complete',95,391,629,37,white);
      txt('Demo battle   /   No live combat',95,458,626,30,'#D7DDED');
      btn('Home',99,652,275,'hud','blue');btn('Daily',394,652,285,'daily');
      break;
    default:{
      header('Settings');
      const mask=Number(id.slice(8));
      box('Preferences',235,192,1450,582,white);
      ['Music','Graphics','Reduced motion'].forEach((label,i)=>{
        const on=Boolean(mask&(1<<i)),y=260+i*126;
        txt(label,304,y+14,615,36);
        box('Divider',304,y+99,1305,2,'#D1D8E0');
        btn(i===1?(on?'Low':'High'):i===0?(on?'Off':'On'):(on?'On':'Off'),1140,y,448,'settings'+(mask^(1<<i)),'blue');
      });
      btn('Done',733,650,460,'hud');
    }
  }
  return b;
}

function gameBrief(){
  const b=board('prd','City Watch UI brief');
  brand(b);
  b.label('Title','City Watch   /   UI brief',64,129,1312,60,700);
  b.label('Scope','Help a returning player prepare for a patrol and collect a daily reward.',66,228,1304,29);
  [['Player goal','Compare gear, equip a weapon and understand the upgrade cost.'],
   ['Scope','HUD, Bag, Character, Upgrade, Settings, Daily quests and Shop.'],
   ['Actions','Review → confirm → result. Keep the selected item on recovery.'],
   ['Ownership','Prototype values are simulated. The game server owns inventory, rewards and purchases.'],
   ['Acceptance','Every route returns home. Claim only once on the claimed screen. Cancel spends nothing.']
  ].forEach(([k,v],i)=>{
    const y=326+i*89;
    b.box('Rule',64,y,1312,1,line);
    b.label('Requirement',k,65,y+18,278,24,700);
    b.label('Description',v,354,y+18,1021,23,400,ink,{h:68});
  });
  footer(b,{name:'Route map',id:'map'});
  return b;
}
function flowMap(){
  const b=board('map','Prototype routes');
  brand(b);
  b.label('Title','City Watch   /   Prototype routes',64,135,1334,58,700);
  [['HUD','hud','Fight → Victory → Home or Daily'],
   ['Bag','browse','Compare → Locked or Equip → Reject or Accept → Return'],
   ['Character','character','Current gear → Bag or Upgrade'],
   ['Upgrade','upgrade','Enhance → Confirm → Result   /   Shortage → Shop'],
   ['Daily','daily','Claim → Reward → Claimed   /   Upgrade or Fight'],
   ['Shop','shop','Buy → Cancel or Purchase   /   Insufficient gems → Shop'],
   ['Settings','settings0','Change music, graphics or motion → Done']
  ].forEach(([label,id,route],i)=>{
    const y=246+i*77;
    b.box('Rule',64,y,1312,1,line);
    b.link(label+'  ↗',id,66,y+19,270,25);
    b.label('Path',route,349,y+19,1020,25);
  });
  footer(b,{name:'Lo-Fi',id:'07'});
  return b;
}
