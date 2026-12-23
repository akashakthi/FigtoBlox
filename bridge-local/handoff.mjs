import {zipSync,strToU8} from 'fflate';
import Review from '../shared/review-core.cjs';
import {processArtwork} from './artwork.mjs';
import {advancedFiles} from './advanced.mjs';
export function checkVersions(blueprint) {
  for(const key of ['schemaVersion','motionVersion']) {
    if(blueprint[key]!==undefined && blueprint[key]!==1)
      throw Error('Unsupported '+key+'. Update FigtoBlox or re-export version 1.');
  }
}
export function makeHandoff(blueprint,images={},advanced) {
  checkVersions(blueprint);
  const files={},manifest=[];
  if(advanced) Object.assign(files,advancedFiles(advanced));
  for(const [key,image]of Object.entries(images)){
    if(!image?.base64)continue;
    const rendered=processArtwork(Buffer.from(image.base64,'base64'),image);
    const file='images/'+rendered.hash+'.png';
    files[file]=rendered.bytes;
    manifest.push({key,name:image.name,nodeId:image.nodeId,file,sha256:rendered.hash,assetId:''});
  }
  files['blueprint.json']=strToU8(JSON.stringify({...blueprint,imageManifest:manifest},null,2));
  files['images-manifest.json']=strToU8(JSON.stringify(manifest,null,2));
  const {report,text}=Review.handoff(blueprint,manifest);
  files['handoff.json']=strToU8(JSON.stringify(report,null,2));
  files['HANDOFF.txt']=strToU8(text);
  files['README.txt']=strToU8('Generated handoff · Review HANDOFF.txt for asset gaps, bindings and reimport policy.\nFigtoBlox handoff\n1. Upload images/ through Roblox Asset Manager.\n2. Open FigtoBlox > Assets and paste blueprint.json.\n3. Scan inserted images or assign asset IDs to placeholders, then copy the mapped blueprint.\n4. Import mapped JSON using Merge / Keep Both / Replace.\nImages are deduplicated by SHA-256. No credentials are included.\n');
  return zipSync(files,{level:6});
}
