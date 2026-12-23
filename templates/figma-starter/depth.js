// Raised controls share a light direction and a stable hit rectangle.
function raised(b,name,text,x,y,w,h,size,to,state='Rest',tone='gold'){
  return b.box(name,x,y,w,h,null,3,{button:true,text,size,to,state,tone,weight:700,color:'#101421',align:'CENTER',display:true});
}
function surface(s){
  const down=s.state==='Pressed',over=s.state==='Hover',disabled=s.state==='Disabled';
  const colors=disabled?['#E4E7ED','#BFC8D7','#8B96A7']:s.tone==='blue'?
    ['#9BD9FF','#54ACFA','#176ABC']:over?['#FFF9B0','#FFE845','#D88100']:['#FFF47A','#FFDA25','#CB7906'];
  const depth=Math.max(2,Math.round(s.h*(down ? .025 : disabled ? .05 : over ? .14 : .11)));
  return {colors,depth,offset:down?5:over?-2:0,shadow:down?2:over?10:6};
}
function depthBoard(){
  const b=board('depth','Button depth');
  b.label('Heading','Button depth',62,68,1000,72,700);
  b.label('Subhead','Use one light source. Keep the label sharp and the activation area stable.',65,184,1308,27);
  ['Rest','Hover','Pressed','Disabled'].forEach((state,i)=>{
    const x=68+333*i;
    b.label('State',state,x,313,282,25,700,ink,{align:'CENTER'});
    raised(b,'State='+state,'Equip',x,392,282,86,37,null,state);
    b.label('Behavior',['Visible lower edge','Lift and brighten','Shorter shadow','Muted and inactive'][i],x,540,282,22,400,grey,{align:'CENTER'});
  });
  b.label('Contract','Preview the face, inset edge, outer shadow and editable label. Check native or raster output in the blueprint.',69,680,1295,23,400,ink,{h:80});
  footer(b,{id:'16',name:'Motion'});
  return b;
}
function drawRaised(f,parent,s,fonts,attach){
  const {colors,depth,offset,shadow}=surface(s);
  const host=attach(parent,f.createFrame(),s);
  host.fills=[]; host.clipsContent=false;
  const face=attach(host,f.createRectangle(),{name:'Face',x:0,y:offset,w:s.w,h:s.h});
  face.strokes=[paint('#10131D')];
  face.strokeWeight=Math.max(2,Math.round(s.h/30));
  face.strokeAlign='INSIDE';
  face.cornerRadius=3;
  face.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[0,1,0],[-1,0,1]],
    gradientStops:[{position:0,color:Object.assign({a:1},paint(colors[0]).color)},
      {position:1,color:Object.assign({a:1},paint(colors[1]).color)}]}];
  function shade(type,color,a,y,radius){
    return {type,color:Object.assign({a},paint(color).color),offset:{x:0,y},radius,spread:0,visible:true,blendMode:'NORMAL'};
  }
  face.effects=[shade('INNER_SHADOW','#FFFFFF',.72,4,1),
    shade('INNER_SHADOW',colors[2],1,-depth,0),shade('DROP_SHADOW','#101828',.38,shadow,shadow*.8)];
  const label=attach(host,f.createText(),{name:'Label',x:0,y:offset-depth*.25,w:s.w,h:s.h});
  label.fontName=fonts[2]||fonts[1];
  label.fontSize=s.size;
  label.textAutoResize='NONE';
  label.textAlignHorizontal='CENTER';label.textAlignVertical='CENTER';
  label.characters=s.text;
  label.fills=[paint(s.color)];
  for(const n of [face,label])n.constraints={horizontal:'STRETCH',vertical:'STRETCH'};
  return host;
}
