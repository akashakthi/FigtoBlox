/* Pure conversion decisions. No Figma/Roblox objects are mutated here. */
const FTBExportPolicy = (() => {
  const near = (a, b, epsilon = 0.75) => Math.abs(a - b) <= epsilon;
  const visible = node => (node.children || []).filter(c => c.visible !== false && c.getPluginData?.('figtoblox_override')!=='exclude' && !/_(exclude|ignore)(?:_|$)/i.test(c.name || ''));
  function inferGrid(children) {
    if (children.length < 3 || children.some(c => Math.abs(c.rotation || 0) > 0.01)) return null;
    const first = children[0];
    if (!first.width || !first.height || children.some(c => !near(c.width, first.width) || !near(c.height, first.height))) return null;
    const coordinates = axis => [...children.map(c => c[axis] || 0)].sort((a,b) => a-b).filter((v,i,a) => !i || !near(v,a[i-1]));
    const xs = coordinates('x'), ys = coordinates('y');
    const step = values => values.length < 2 ? 0 : values[1]-values[0];
    if (xs.some((v,i) => i && !near(v-xs[i-1], step(xs))) || ys.some((v,i) => i && !near(v-ys[i-1], step(ys)))) return null;
    if ((xs.length > 1 && step(xs) < first.width) || (ys.length > 1 && step(ys) < first.height)) return null;
    // Source order must already be row-major. Do not reorder semantic children.
    for (let i=0;i<children.length;i++) {
      if (!near(children[i].x || 0, xs[i%xs.length]) || !near(children[i].y || 0, ys[Math.floor(i/xs.length)])) return null;
    }
    return {columns: xs.length, width:first.width, height:first.height, gapX:Math.max(0,step(xs)-first.width), gapY:Math.max(0,step(ys)-first.height), left:xs[0],top:ys[0]};
  }
  function layout(node, tags = {}) {
    const children = visible(node), direction = node.layoutMode === 'HORIZONTAL' ? 'H' : 'V';
    const overflow = node.overflowDirection || 'NONE';
    const scroll = tags.isScroll || ['HORIZONTAL','VERTICAL','BOTH'].includes(overflow) || /SCROLLING/.test(overflow);
    const scrollAxis = tags.scrollAxis || (['HORIZONTAL','HORIZONTAL_SCROLLING'].includes(overflow) ? 'X' : ['BOTH','HORIZONTAL_AND_VERTICAL_SCROLLING'].includes(overflow) ? 'XY' : 'Y');
    const auto = ['HORIZONTAL','VERTICAL','GRID'].includes(node.layoutMode);
    const absolute = children.some(c => c.layoutPositioning === 'ABSOLUTE');
    const rotated = children.some(c => Math.abs(c.rotation || 0) > 0.01);
    const mask = children.some(c => c.isMask);
    const fallback = auto && (absolute || rotated || mask);
    const inferred = scroll && !auto && !mask ? inferGrid(children) : null;
    const wantGrid = tags.isGrid || node.layoutMode === 'GRID' || (node.layoutWrap === 'WRAP' && inferGrid(children));
    let grid = null;
    if (!fallback && (wantGrid || inferred)) {
      const first=children[0];
      grid=inferred || inferGrid(children);
      if (!grid && first && children.every(c=>near(c.width,first.width)&&near(c.height,first.height))) {
        const gx=Number(node.itemSpacing)||0,gy=Number(node.counterAxisSpacing??gx)||0;
        grid={columns:Math.max(1,Number(node.gridColumnCount)||Math.floor(((node.width||1)-(node.paddingLeft||0)-(node.paddingRight||0)+gx)/(first.width+gx))),width:first.width,height:first.height,gapX:gx,gapY:gy,left:node.paddingLeft||0,top:node.paddingTop||0};
      }
    }
    const list = !fallback && !grid && (tags.isList || ['HORIZONTAL','VERTICAL'].includes(node.layoutMode));
    return {scroll,scrollAxis,grid,list,direction,wrap:list&&node.layoutWrap==='WRAP',spaceBetween:node.primaryAxisAlignItems==='SPACE_BETWEEN',fallback: fallback ? 'absolute, rotated or masked children' : wantGrid&&!grid ? 'unequal grid cells' : null,children};
  }
  function geometry(node) {
    const w=Number(node.width)||0,h=Number(node.height)||0,t=node.relativeTransform;
    if (Array.isArray(t)&&t.length===2) {
      const [a,c,x]=t[0],[b,d,y]=t[1],sx=Math.hypot(a,b),sy=Math.hypot(c,d);
      return {x:x+a*w/2+c*h/2,y:y+b*w/2+d*h/2,w:w*sx,h:h*sy,rotation:Math.atan2(b,a)*180/Math.PI,anchor:[.5,.5],reflected:a*d-b*c<0,skew:Math.abs(a*c+b*d)>0.001};
    }
    return {x:Number(node.x)||0,y:Number(node.y)||0,w,h,rotation:-(Number(node.rotation)||0)};
  }
  function textCase(text, mode) {
    if(mode==='UPPER')return text.toUpperCase();
    if(mode==='LOWER')return text.toLowerCase();
    if(mode==='TITLE')return text.replace(/\b\p{L}/gu,c=>c.toUpperCase());
    return text;
  }
  const escape = text => String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function richText(segments, resolveFont) {
    return segments.map(s=>{
      const font=resolveFont(s.fontName?.family,s.fontName?.style),fill=(s.fills||[]).find(f=>f.visible!==false&&f.type==='SOLID');
      let text=escape(textCase(s.characters,s.textCase));
      if(s.textDecoration==='UNDERLINE')text='<u>'+text+'</u>';
      if(s.textDecoration==='STRIKETHROUGH')text='<s>'+text+'</s>';
      if(font.style==='Italic')text='<i>'+text+'</i>';
      const weight={Thin:100,ExtraLight:200,Light:300,Regular:400,Medium:500,SemiBold:600,Bold:700,ExtraBold:800,Heavy:900}[font.weight]||400;
      const color=fill?' color="rgb('+[fill.color.r,fill.color.g,fill.color.b].map(v=>Math.round(v*255)).join(',')+')"':'';
      return '<font family="'+escape(font.asset)+'" weight="'+weight+'" size="'+Math.max(1,Math.round(s.fontSize||16))+'"'+color+'>'+text+'</font>';
    }).join('');
  }
  return {visible,inferGrid,layout,geometry,textCase,escape,richText};
})();
if(typeof module!=='undefined')module.exports=FTBExportPolicy;
