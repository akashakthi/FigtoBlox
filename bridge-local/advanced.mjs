import {readFileSync} from 'node:fs';
import {strToU8} from 'fflate';

// Everything derived from a document is data, including all table keys.
const quote = s => '"' + s.replace(/["\\\x00-\x1f\x7f]/g, c => '\\'+String(c.charCodeAt(0)).padStart(3,'0')) + '"';
function literal(v, depth=0) {
  if (depth>16) throw Error('Advanced ZIP data nested too deeply');
  if (typeof v==='string') return quote(v);
  if (typeof v==='boolean' || Number.isFinite(v)) return String(v);
  if (!v || typeof v!=='object') throw Error('Invalid advanced value');
  const indent = '  '.repeat(depth);
  const fields = Array.isArray(v) ? v.map(x=>literal(x,depth+1))
    : Object.keys(v).sort().map(k=>'['+quote(k)+'] = '+literal(v[k],depth+1));
  return fields.length ? '{\n'+indent+'  '+fields.join(',\n'+indent+'  ')+'\n'+indent+'}' : '{}';
}

export function advancedFiles(data) {
  if(data.version!==1 || !Array.isArray(data.issues)) throw Error('Unsupported advanced ZIP format. Update the plugin and bridge.');
  const files={}, versions={};
  for(const name of ['Theme','Buttons','Routes']) {
    if(!Object.hasOwn(data,name)) continue;
    if(data[name]?.version!==1) throw Error('Unsupported '+name+' version. Re-export with a compatible plugin.');
    versions[name]=1;
    files['advanced/'+name+'.luau']=strToU8('-- Generated data. Keep application logic separate.\nreturn '+literal(data[name])+'\n');
  }
  if(!Object.keys(versions).length) throw Error('Select an advanced module');
  files['advanced/AdvancedRuntime.luau']=readFileSync(new URL('./AdvancedRuntime.luau',import.meta.url));
  files['advanced/report.json']=strToU8(JSON.stringify({runtime:1,modules:versions,issues:data.issues},null,2));
  return files;
}
