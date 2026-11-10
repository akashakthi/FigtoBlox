// Exporter helpers: appearance decisions and diagnostics live beside conversion.
function ftbWarn(ctx,node,code,detail,extra={}) {
  ctx.warnings ||= [];
  if(!ctx.warnings.some(w=>w.nodeId===node.id&&w.code===code))ctx.warnings.push({code,nodeId:node.id,severity:'warning',detail,...extra});
}
function ftbLayoutModifiers(node,tags) {
  const plan=FTBExportPolicy.layout(node,tags),mods=[];
  if(plan.grid){
    const g=plan.grid;
    mods.push({className:'UIGridLayout',properties:{Cols:g.columns,FigmaCellW:g.width,FigmaCellH:g.height,FigmaGapX:g.gapX,FigmaGapY:g.gapY,FigmaWinW:node.width,FTB_DynamicLayout:true}});
  } else if(plan.list){
    const horizontal=plan.direction==='H',axis=Math.max(1,horizontal?node.width-(node.paddingLeft||0)-(node.paddingRight||0):node.height-(node.paddingTop||0)-(node.paddingBottom||0));
    mods.push({className:'UIListLayout',properties:{FigmaListDir:plan.direction,FTB_NativeLayout:true,FigmaListMainAlign:node.primaryAxisAlignItems==='CENTER'?'Center':node.primaryAxisAlignItems==='MAX'?'End':'Start',FigmaListAlign:node.counterAxisAlignItems==='CENTER'?'Center':node.counterAxisAlignItems==='MAX'?'End':'Start',FigmaGap:node.itemSpacing||0,FigmaGapS:Math.round((node.itemSpacing||0)/axis*1e6)/1e6,Wraps:plan.wrap,HorizontalFlex:horizontal&&plan.spaceBetween?'SpaceBetween':'None',VerticalFlex:!horizontal&&plan.spaceBetween?'SpaceBetween':'None'}});
  }
  if(plan.list||plan.grid){
    const p={FigmaPadL:plan.grid?.left??node.paddingLeft??0,FigmaPadR:node.paddingRight||0,FigmaPadT:plan.grid?.top??node.paddingTop??0,FigmaPadB:node.paddingBottom||0};
    if(Object.values(p).some(v=>v))mods.push({className:'UIPadding',properties:p});
  }
  const parentPlan=node.parent?FTBExportPolicy.layout(node.parent):null;
  if(parentPlan?.list&&((parentPlan.direction==='H'&&node.layoutSizingHorizontal==='FILL')||(parentPlan.direction==='V'&&node.layoutSizingVertical==='FILL')))mods.push({className:'UIFlexItem',properties:{FlexMode:'Fill'}});
  return mods;
}
function ftbAppearance(node){
  const reasons=[],fills=getVisibleFills(node),effects=getVisibleEffects(node);
  if(fills.some(f=>!['SOLID','GRADIENT_LINEAR','IMAGE'].includes(f.type)))reasons.push('non-linear gradient');
  if(fills.some(f=>f.blendMode&&!['NORMAL','PASS_THROUGH'].includes(f.blendMode))||(node.blendMode&&!['NORMAL','PASS_THROUGH'].includes(node.blendMode)))reasons.push('blend mode');
  if(effects.some(e=>e.type.includes('BLUR')||e.type==='NOISE'||e.type==='TEXTURE'))reasons.push('blur/texture');
  const g=FTBExportPolicy.geometry(node);if(g.skew||g.reflected)reasons.push('skew/reflection');
  if(node.type==='ELLIPSE'&&((node.arcData?.innerRadius||0)>0||Math.abs((node.arcData?.endingAngle??Math.PI*2)-(node.arcData?.startingAngle||0)-Math.PI*2)>.001||Math.abs(node.width-node.height)>.1))reasons.push('ellipse/arc');
  if((node.cornerSmoothing||0)>0)reasons.push('smoothed corner');
  return reasons;
}
function ftbSimpleMask(child){
  return (child.type==='RECTANGLE'&&child.cornerRadius!==figma.mixed||child.type==='ELLIPSE'&&Math.abs(child.width-child.height)<.1)&&!child.rotation&&(child.opacity??1)===1&&getVisibleFills(child).some(f=>f.type==='SOLID'&&(f.opacity??1)===1)&&child.maskType!=='LUMINANCE';
}
function ftbRequiresGroupRaster(node){
  if((node.children||[]).some(c=>c.visible!==false&&c.isMask&&!ftbSimpleMask(c)))return true;
  // Backdrop blending is only reproducible with its sibling context present.
  return (node.children||[]).some(c=>c.visible!==false&&ftbAppearance(c).some(r=>r==='blend mode'));
}
function ftbRenderBounds(node){
  const w=node.width||1,h=node.height||1;
  let left=0,top=0,right=w,bottom=h;
  for(const e of getVisibleEffects(node))if(e.type==='DROP_SHADOW'){
    const pad=Math.ceil((e.radius||0)*2+Math.max(0,e.spread||0));
    left=Math.min(left,(e.offset?.x||0)-pad);top=Math.min(top,(e.offset?.y||0)-pad);
    right=Math.max(right,w+(e.offset?.x||0)+pad);bottom=Math.max(bottom,h+(e.offset?.y||0)+pad);
  }
  return {x:left,y:top,w:right-left,h:bottom-top};
}
function ftbRasterHolder(spec,node,b){
  if(Math.abs(b.x)<.01&&Math.abs(b.y)<.01&&Math.abs(b.w-node.width)<.01&&Math.abs(b.h-node.height)<.01)return spec;
  const outer={...spec.properties};delete outer.Image;delete outer.ScaleType;delete outer.ImageColor3;
  const modifiers=spec.modifiers||[];spec.modifiers=[];
  spec.properties={...spec.properties,Size:{w:b.w,h:b.h},Position:{x:b.x,y:b.y},AnchorPoint:[0,0],Rotation:0,ScaleType:'Stretch'};
  return {name:spec.name+' Bounds',className:'Frame',properties:outer,attributes:{FigmaNodeId:node.id+'::bounds',FTB_RasterHolder:true},modifiers,children:[spec]};
}
async function ftbContentShadow(node,spec,ctx){
  if(spec.properties.Image||spec.attributes?.FigmaNodeId?.endsWith('::bounds')||!getVisibleEffects(node).some(e=>e.type==='DROP_SHADOW'))return spec;
  const b=ftbRenderBounds(node),key='__FIGTOBLOX_IMG_'+node.id.replace(/[^a-zA-Z0-9]/g,'_')+'_shadow__';
  if(ctx.exportImages){
    let frame,copy;
    try{
      frame=figma.createFrame();frame.resize(b.w,b.h);frame.fills=[];frame.clipsContent=true;frame.x=100000;frame.y=100000;
      copy=node.clone();frame.appendChild(copy);copy.rotation=0;copy.x=-b.x;copy.y=-b.y;copy.visible=true;
      if(spec.className==='CanvasGroup')copy.opacity=1;
      const settings={format:'PNG',constraint:{type:'SCALE',value:ctx.exportScale||2},useAbsoluteBounds:true};
      const composite=await frame.exportAsync(settings);
      copy.effects=copy.effects.filter(e=>e.type!=='DROP_SHADOW');
      const foreground=await frame.exportAsync(settings);
      ctx.images[key]={nodeId:node.id,name:node.name+' Shadow',base64:figma.base64Encode(composite),shadowForegroundBase64:figma.base64Encode(foreground),hash:hashBytes(composite),cleanEdges:true};
    }finally{if(frame)frame.remove();else if(copy)copy.remove();}
  }else ctx.imageCount=(ctx.imageCount||0)+1;
  const foreground=spec.attributes?.FTB_VisualCarrier?spec.children[spec.children.length-1]:spec;
  foreground.modifiers=foreground.modifiers.filter(m=>m.className!=='UIShadow'||m.properties.Inset);
  const layer={name:'Content Shadow',className:'ImageLabel',properties:{Size:{w:b.w,h:b.h},Position:{x:b.x,y:b.y},AnchorPoint:[0,0],BackgroundTransparency:1,Image:key,ScaleType:'Stretch',ZIndex:1},attributes:{FigmaNodeId:node.id+'::shadow'},modifiers:[],children:[]};
  ftbWarn(ctx,node,'CONTENT_SHADOW_IMAGE','Shadow silhouette is baked separately; foreground text and controls stay editable. Re-export after changing their silhouette.');
  if(spec.attributes?.FTB_VisualCarrier){for(const c of spec.children)c.properties.ZIndex=(c.properties.ZIndex||1)+1;spec.children.unshift(layer);return spec;}
  return ftbCarrier(spec,[layer]);
}
function ftbTextProperties(node,properties,ctx){
  let segments=[];
  if(typeof node.getStyledTextSegments==='function'){
    try{segments=node.getStyledTextSegments(['fontName','fontSize','fills','textCase','textDecoration']);}
    catch(err){ftbWarn(ctx,node,'TEXT_RUNS_UNAVAILABLE','Text styles could not be read: '+err.message);}
  }
  if(segments.length>1||node.textDecoration&&node.textDecoration!=='NONE'){
    if(!segments.length)segments=[{characters:node.characters,fontSize:node.fontSize,fontName:node.fontName,fills:getVisibleFills(node),textDecoration:node.textDecoration,textCase:node.textCase}];
    if(properties.PlaceholderText!==undefined)ftbWarn(ctx,node,'TEXTBOX_PLAIN_PLACEHOLDER','TextBox placeholder uses plain text; mixed styling is omitted.');
    else {properties.Text=FTBExportPolicy.richText(segments,(family,style)=>resolveRobloxFont(family,style,ctx.warnings,node.id));properties.RichText=true;}
    if(segments.some(s=>(s.fills||[]).some(f=>f.type!=='SOLID'||(f.opacity??1)<1)))ftbWarn(ctx,node,'TEXT_RUN_FILL_APPROXIMATION','RichText runs retain solid colors; gradient or partial-opacity runs use the label appearance.');
  } else if(properties.Text!==undefined)properties.Text=FTBExportPolicy.textCase(properties.Text,node.textCase);
  if(properties.PlaceholderText!==undefined)properties.PlaceholderText=FTBExportPolicy.textCase(properties.PlaceholderText,node.textCase);
  const size=typeof node.fontSize==='number'?node.fontSize:segments[0]?.fontSize||16;
  if(node.lineHeight?.unit==='PIXELS')properties.LineHeight=Math.max(1,Math.min(3,node.lineHeight.value/size));
  if(node.lineHeight?.unit==='PERCENT')properties.LineHeight=Math.max(1,Math.min(3,node.lineHeight.value/100));
  if(node.textTruncation==='ENDING')properties.TextTruncate='AtEnd';
  if(node.letterSpacing&&node.letterSpacing.value)ftbWarn(ctx,node,'LETTER_SPACING_APPROXIMATION','Roblox native text does not retain custom letter spacing. Use Image override for exact decorative text.');
}
function ftbSizing(node,plan,spec,ctx){
  const p=spec.properties;
  const x=node.layoutSizingHorizontal||(node.layoutMode==='HORIZONTAL'&&node.primaryAxisSizingMode==='AUTO'?'HUG':'FIXED');
  const y=node.layoutSizingVertical||(node.layoutMode==='VERTICAL'&&node.primaryAxisSizingMode==='AUTO'?'HUG':'FIXED');
  p.FTB_SizingX=x;p.FTB_SizingY=y;
  const hugX=x==='HUG'||node.type==='TEXT'&&node.textAutoResize==='WIDTH_AND_HEIGHT';
  const hugY=y==='HUG'||node.type==='TEXT'&&['WIDTH_AND_HEIGHT','HEIGHT'].includes(node.textAutoResize);
  if(hugX||hugY){
    // Uniform Scale preserves the resolved design; pixel/constraint modes may reflow.
    if(ctx.sizingMode==='offset'||ctx.layoutPolicy==='constraints'){
      p.AutomaticSize=hugX&&hugY?'XY':hugX?'X':'Y';
      if(p.AnchorPoint){p.Position.x-=p.Size.w*p.AnchorPoint[0];p.Position.y-=p.Size.h*p.AnchorPoint[1];}p.AnchorPoint=[0,0];
    }
    else ftbWarn(ctx,node,'HUG_SCALED_SNAPSHOT','Hug uses its measured design size in proportional Scale. Choose Offset or Figma constraints for dynamic Hug.');
  }
  if(plan.fallback)ftbWarn(ctx,node,'LAYOUT_MEASURED','Layout uses measured positions because of '+plan.fallback+'; new items will need placement.');
  if(plan.wrap&&node.counterAxisSpacing!==undefined&&node.counterAxisSpacing!==node.itemSpacing)ftbWarn(ctx,node,'WRAP_GAP_APPROXIMATION','Unequal-size wrapped items use native flex wrapping; independent row gap is approximated.');
  if(plan.scroll){
    p.ScrollingDirection=plan.scrollAxis;
    if(plan.list||plan.grid){
      delete p.CanvasSize;p.AutomaticCanvasSize=plan.scrollAxis;p.FTB_DynamicCanvas=true;
      if(plan.grid){p.FWGridScroll=true;p.FTB_GridAxis=plan.scrollAxis;}
    }
    const saved=node.getPluginData?.('figtoblox_scroll_fix');
    if(saved){try{const fix=JSON.parse(saved);if(fix.sourceW===node.width&&fix.sourceH===node.height){p.Size={w:fix.w,h:fix.h};ftbWarn(ctx,node,'SCROLL_FIX_APPLIED','Exported scroll window is limited to its parent. Reset restores the authored window.',{action:'scroll-reset',severity:'info'});}else ftbWarn(ctx,node,'SCROLL_FIX_STALE','Scroll fix no longer matches the source size. Reset or apply Fix again.',{action:'scroll-reset'});}catch{}}
    if(!saved&&node.parent?.width&&node.parent?.height&&(node.x+node.width>node.parent.width+1||node.y+node.height>node.parent.height+1)&&node.x>=0&&node.y>=0)ftbWarn(ctx,node,'SCROLL_OUTSIDE_PARENT','Scroll window extends past its parent. Fix limits the exported window to the parent bounds.',{action:'scroll-fix'});
  }
}
function ftbCarrier(spec, layers) {
  if(!layers.length)return spec;
  const properties={...spec.properties,BackgroundTransparency:1,ClipsDescendants:false};
  const grouped=spec.className==='CanvasGroup';
  delete properties.Image;delete properties.Text;if(!grouped)delete properties.GroupTransparency;
  // A FillParent child cannot drive an AutomaticSize parent: keep the measured
  // visual holder and let its content retain its native intrinsic-size contract.
  delete properties.AutomaticSize;
  const flex=(spec.modifiers||[]).filter(m=>m.className==='UIFlexItem');
  spec.modifiers=(spec.modifiers||[]).filter(m=>m.className!=='UIFlexItem');
  spec.properties={...spec.properties,Position:{x:0,y:0},AnchorPoint:[0,0],Rotation:0,FTB_FillParent:true,ZIndex:layers.length+1};
  if(grouped)spec.properties.GroupTransparency=0;
  return {name:spec.name+' Visual',className:grouped?'CanvasGroup':'Frame',properties,attributes:{FigmaNodeId:spec.attributes.FigmaNodeId+'::visual',FTB_VisualCarrier:true},modifiers:flex,children:[...layers,spec]};
}
async function ftbRaster(node,ctx,suffix,configure){
  const key='__FIGTOBLOX_IMG_'+(node.id+'_'+suffix).replace(/[^a-zA-Z0-9]/g,'_')+'__';
  if(ctx.exportImages){
    let copy;
    try{
      copy=node.clone();figma.currentPage.appendChild(copy);copy.x=100000;copy.y=100000;copy.visible=true;
      if(configure)await configure(copy);
      const data=await copy.exportAsync({format:'PNG',constraint:{type:'SCALE',value:ctx.exportScale||2}});
      ctx.images[key]={nodeId:node.id,name:node.name+' '+suffix,base64:figma.base64Encode(data),hash:hashBytes(data),cleanEdges:true};
    }catch(err){throw new Error('Artwork render failed for '+node.name+': '+err.message);}
    finally{if(copy)copy.remove();}
  }else ctx.imageCount=(ctx.imageCount||0)+1;
  return key;
}
async function ftbPaintLayers(node,spec,ctx){
  const fills=getVisibleFills(node),reasons=ftbAppearance(node),layers=[];
  if(node.type==='TEXT'||spec.properties.Image||spec.attributes?.FTB_RasterHolder)return spec;
  const complex=reasons.length>0||fills.some(f=>f.type==='IMAGE');
  if(fills.length<2&&!complex)return spec;
  const make=(name,i)=>({name,className:'Frame',properties:{Size:{w:node.width,h:node.height},Position:{x:0,y:0},AnchorPoint:[0,0],FTB_FillParent:true,BackgroundTransparency:1,ZIndex:i+1},attributes:{FigmaNodeId:node.id+'::paint:'+i},modifiers:(spec.modifiers||[]).filter(m=>m.className==='UICorner'),children:[]});
  if(complex){
    const layer=make('Artwork',0);layer.className='ImageLabel';
    layer.properties.Image=await ftbRaster(node,ctx,'appearance',copy=>{
      for(const c of [...(copy.children||[])])c.remove();
      copy.effects=[];copy.strokes=[];copy.rotation=0;if(spec.className==='CanvasGroup')copy.opacity=1;
    });layer.properties.ScaleType='Stretch';layers.push(layer);
    ftbWarn(ctx,node,'APPEARANCE_LAYER','The layer appearance uses an image; child controls remain editable. Blend colors depend on the original backdrop and may need an explicit grouped image.');
  }else{
    // Figma paints and Roblox siblings are both applied back-to-front.
    for(const [i,fill]of fills.entries()){
      const layer=make('Fill '+(i+1),i);
      layer.properties.BackgroundTransparency=1-(fill.opacity??1)*(spec.className==='CanvasGroup'?1:node.opacity??1);
      if(fill.type==='SOLID')layer.properties.BackgroundColor3=rgb255(fill.color);
      else{layer.properties.BackgroundColor3=[255,255,255];layer.modifiers=[...layer.modifiers,extractGradientModifier({...fill,opacity:1})].filter(Boolean);}
      layers.push(layer);
    }
  }
  spec.properties.BackgroundTransparency=1;
  spec.modifiers=spec.modifiers.filter(m=>m.className!=='UIGradient');
  return ftbCarrier(spec,layers);
}
async function ftbConvertChildren(node,ctx){
  const output=[];let carrier=null,mask=null;
  for(const [index,child]of (node.children||[]).entries()){
    if(child.isMask&&child.visible!==false){
      mask=child;
      const radius=typeof child.cornerRadius==='number'?child.cornerRadius:0;
      const simple=ftbSimpleMask(child);
      if(simple){
        carrier={name:child.name+' Clip',className:'CanvasGroup',properties:{Size:{w:child.width,h:child.height},Position:{x:child.x,y:child.y},AnchorPoint:[0,0],BackgroundTransparency:1,GroupTransparency:0,ClipsDescendants:true,ZIndex:index+1,LayoutOrder:index+1},attributes:{FigmaNodeId:child.id+'::clip'},modifiers:radius||child.type==='ELLIPSE'?[{className:'UICorner',properties:{CornerRadius:{scale:child.type==='ELLIPSE'?.5:0,offset:radius}}}]:[],children:[]};
        output.push(carrier);
      }else{
        carrier=null;ftbWarn(ctx,child,'MASK_RASTER_REQUIRED','Complex mask cannot clip editable controls natively. Use Image override on the masked group for exact clipping.');
      }
      continue;
    }
    const spec=await convertNode(child,node,ctx,index+1);if(!spec)continue;
    spec.properties.LayoutOrder=index+1;
    if(carrier){spec.properties.Position.x-=mask.x;spec.properties.Position.y-=mask.y;carrier.children.push(spec);}else output.push(spec);
  }
  return output;
}
async function convertNode(node,parent,ctx,zIndex){
  const parsed=parseLayerTags(node.name,node.getPluginData('figtoblox_override')||'auto');
  if(parsed.tags.exclude){ftbWarn(ctx,node,'EXCLUDED_LAYER','Layer excluded from export. Remove the _exclude/_ignore tag or reset its override to include it.',{severity:'info',...(node.getPluginData('figtoblox_override')==='exclude'?{action:'include-layer'}:{})});return null;}
  let spec=await convertBaseNode(node,parent,ctx,zIndex);
  if(!spec)return null;
  const raster=Boolean(spec.properties.Image||spec.attributes?.FTB_RasterHolder);
  spec.attributes.FTB_ExportDecision=raster?'artwork':'native';
  if(raster&&(node.children||[]).length){
    const controls=[];
    const collect=n=>{if(n!==node&&n.visible!==false){const t=parseLayerTags(n.name,n.getPluginData('figtoblox_override')||'auto').tags;const inferred=/(?:^|[ _-])(button|btn|claim|close|submit|confirm|cancel)(?:$|[ _-])/i.test(n.name);if(t.isButton||t.isTextBox||t.isScroll||t.action||t.bind||inferred||(n.reactions||[]).length)controls.push(n.name);}for(const c of n.children||[])if(c.visible!==false)collect(c);};collect(node);
    if(controls.length)ftbWarn(ctx,node,'FLATTENED_CONTROLS',controls.length+' interactive layer(s) become artwork: '+controls.slice(0,5).join(', ')+'. Keep them outside this baked group.',{severity:'error'});
  }
  const tags=parsed.tags,plan=FTBExportPolicy.layout(node,tags);
  if(!spec.properties.Image){
    ftbSizing(node,plan,spec,ctx);
    if(node.type==='TEXT'&&!spec.attributes?.FTB_RasterHolder)ftbTextProperties(node,spec.properties,ctx);
  }
  if(node.type==='ELLIPSE'&&!raster){spec.modifiers=spec.modifiers.filter(m=>m.className!=='UICorner');spec.modifiers.push({className:'UICorner',properties:{CornerRadius:{scale:.5,offset:0}}});}
  for(const reason of ftbAppearance(node))ftbWarn(ctx,node,'APPEARANCE_'+reason.replace(/[^a-z]/gi,'_').toUpperCase(),raster?'Artwork uses an image for '+reason+'.':'Native approximation for '+reason+'; use Image override for exact artwork.');
  if(node.type==='TEXT'&&raster)ftbWarn(ctx,node,'TEXT_AS_IMAGE','Decorative text is exported as an image by explicit override.');
  if(ftbRequiresGroupRaster(node))ftbWarn(ctx,node,'GROUP_APPEARANCE_IMAGE','Complex masks or backdrop blend modes are flattened with their sibling context. Controls inside this group are artwork; move interactive controls outside it to keep them native.');
  spec=await ftbPaintLayers(node,spec,ctx);
  return ftbContentShadow(node,spec,ctx);
}
