import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('public/media',{recursive:true});
cpSync('site','public',{recursive:true});
cpSync('media/malayalam.mp4','public/media/malayalam.mp4');
