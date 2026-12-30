import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
mkdirSync('public/media',{recursive:true});
cpSync('site','public',{recursive:true,filter:f=>!/(^|[/\\])admin\.(js|html|css)$/.test(f)});
cpSync('media/malayalam.mp4','public/media/malayalam.mp4');
const file='public/index.html';
writeFileSync(file,readFileSync(file,'utf8').replace(/<a href="admin.html".*?<\/a>/,''));
