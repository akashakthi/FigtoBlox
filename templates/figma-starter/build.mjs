import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const root=path.dirname(fileURLToPath(import.meta.url));
const output=path.resolve(root,'../../output/figtoblox-starter');
fs.mkdirSync(output,{recursive:true});
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const emit=(file,data)=>fs.writeFileSync(path.join(output,file),data);
const art={};
for(const key of ['a','b','c','key','items','menu']){
  art[key]=fs.readFileSync(path.join(root,'art',key+'.png')).toString('base64');
}
const shared=['layout.js','design.js','depth.js','devices.js','content.js','inventory.js','routes.js','skin.js','screens.js','figma.js','atomic.js'].map(read).join('\n');
const blob='const kitArt='+JSON.stringify(art)+';\n';
const plugin=shared+'\n'+blob+read('system.js')+'\n'+read('library.js')+'\n'+read('main.js');
new vm.Script(plugin);
emit('code.js',plugin);
emit('manifest.json',read('manifest.json'));
emit('preview.html',read('preview.html').replace('/*KIT_SOURCE*/',()=>blob+shared));
const names=vm.runInNewContext(read('inventory.js')+'\n;catalog');
emit('equipment.html',read('equipment.html').replace('/*NAMES*/',JSON.stringify(names)).replace('/*ITEMS*/',art.items));
emit('WORKFLOW.md',read('WORKFLOW.md'));
emit('SYSTEM.md',read('SYSTEM.md'));
emit('PRD.md',read('PRD.md'));
emit('README.md',read('README.md'));
console.log('Built '+output);
