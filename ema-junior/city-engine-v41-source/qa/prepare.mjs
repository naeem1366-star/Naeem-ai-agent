import fs from 'node:fs';import {randomBytes} from 'node:crypto';
const userFile=process.env.IMA_OPERATORS||'data/operators.local.json';fs.mkdirSync('data',{recursive:true});
const out=['owner','finance','review','audit'].map((role,i)=>({id:'operator'+(i+1),role,code:randomBytes(30).toString('base64url')}));
fs.writeFileSync(userFile,JSON.stringify(out,null,2),{flag:'wx',mode:0o600});console.log('Local sandbox operator file created. Keep it private:',userFile);
