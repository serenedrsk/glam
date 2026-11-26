import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function buildAvailability(root){
 const source=path.join(root,'app/_source');
 const css=fs.readFileSync(path.join(source,'availability.css'),'utf8');
 const digest=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,12);
 const cssName='availability-'+digest(css)+'.css';
 const js=fs.readFileSync(path.join(source,'availability.mjs'),'utf8').replace('__AVAILABILITY_CSS__',cssName);
 const jsName='availability-'+digest(js)+'.js';
 fs.writeFileSync(path.join(root,'assets',cssName),css);fs.writeFileSync(path.join(root,'assets',jsName),js);
 const filename=path.join(root,'index.html');let html=fs.readFileSync(filename,'utf8');
 const block=`<!-- availability:start --><script type="module" src="/assets/${jsName}"></script><!-- availability:end -->`;
 if(html.includes('<!-- availability:start -->'))html=html.replace(/<!-- availability:start -->[\s\S]*?<!-- availability:end -->/,block);
 else html=html.replace('</head>',block+'\n</head>');
 fs.writeFileSync(filename,html);
 return jsName;
}
