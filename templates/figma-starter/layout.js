// Page labels are public navigation. Board IDs stay stable across reorganizations.
const groups = [
  ["🖼️ 00 - Cover & Overview",["00 Cover","01 Start Here","02 PRD & GDD"]],
  ["🎨 01 - Moodboard & References",["03 Art Direction","04 References","08 Concepts"]],
  ["🔀 02 - User Flow & IA",["05 Feature Map","06 User Flow"]],
  ["📐 03 - Wireframes & Safe Zones",["07 Lo-Fi"]],
  ["🎨 04 - Foundations",["10 Foundations","11 Colors","12 Typography","13 Layout & Spacing","14 Iconography","15 Effects & Materials","16 Motion"]],
  ["🧩 05 - Components (UI Kit)",["17 Components","18 Patterns"]],
  ["✨ 06 - Hi-Fi UI Screens",["20 Desktop","21 Mobile Landscape","22 Mobile Portrait","23 Tablet","24 Console"]],
  ["▶️ 07 - Interactive Prototype",["30 Prototype","31 Interaction States","32 Motion Showcase","33 User Testing"]],
  ["📦 08 - Dev Handoff & Specs",["40 Roblox Export","41 Asset Library","42 Developer Handoff","43 QA","44 Changelog"]],
  ["🧪 99 - Sandbox & Archive",["99 Archive"]]
];
function pageFor(id){
  if(id==="prd")id="02";
  if(id==="map")id="06";
  return groups.find(row=>row[1].some(name=>name.slice(0,2)===id))[0];
}
function pageNumber(id){return pageFor(id).match(/[0-9]{2}/)[0]}
function planLayout(mode){
  if(mode!=='compact'&&mode!=='full')throw Error('Choose compact or full.');
  const compact=mode==='compact';
  const pages=compact?[{name:'FigtoBlox Design Kit',sections:[]}]:[];
  const topics=[];
  for(const [group,names] of groups){
    const section={name:group,topics:[]};
    if(compact)pages[0].sections.push(section);
    else pages.push({name:group,sections:[section]});
    for(const source of names){
      const id=source.slice(0,2),title=source.slice(3);
      const topic={id,title,name:title,group};
      topics.push(topic);
      section.topics.push(topic);
    }
  }
  return {mode,pages,topics};
}
