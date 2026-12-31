import { networkInterfaces } from 'node:os';
import { BlockList, isIPv4 } from 'node:net';
import { execFileSync } from 'node:child_process';
import { campusServer } from './local.mjs';

// Share the game only on the approved private IPv4 network. The management
// listener remains on loopback. No stage key is loaded into the guest listener.
const port=8061;
const subnet=new BlockList();
subnet.addSubnet('192.168.18.0',24);
const allows=ip=>isIPv4(ip) && subnet.check(ip);
const files=new Set([
  '/src/youtube.js','/src/voice.js','/assets/dusk.png','/welcome.css','/src/visitors.js','/src/crowd-motion.js','/src/transport.js','/src/finish.js','/src/surfaces.js','/src/modes.js',
  '/src/quiz.js','/src/quiz-signs.js','/src/quiz-spots.js','/quiz.css','/media/malayalam.mp4',
  '/src/college.js','/src/front-rooms.js','/src/rear-hall.js','/src/drive-rules.js',
  '/','/index.html','/style.css',
  ...['campus.bin','entrance.png','academy.png','event.png'].map(name=>'/assets/'+name),
  ...['BufferGeometryUtils','GLTFLoader','three.core','three.module'].map(name=>'/vendor/'+name+'.js'),
  ...['gardens','audience','ceremony','chat','chaya','collision','conference','districts','library','main','night','people','relocation','tea-guests',
    'labels','minimap','multiplayer','pond-layout','roads','swim','drive-zone','race-courses','racing','race-markers','climate',
    'rides','seats','stage-items','tour','venue','world'].map(name=>'/src/'+name+'.js')
]);

function findAddress(){
  const candidates=Object.values(networkInterfaces()).flat().filter(a=>
    a.family==='IPv4' && !a.internal && allows(a.address) && a.netmask==='255.255.255.0');
  if(process.platform!=='win32' || !candidates.length)return;
  const network=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',
    "Get-NetConnectionProfile | Where-Object NetworkCategory -EQ 'Private' | ForEach-Object { (Get-NetIPAddress -InterfaceIndex $_.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue).IPAddress }"
  ],{windowsHide:true,encoding:'utf8',timeout:20000}).trim().split(/\s+/);
  return candidates.find(a=>network.includes(a.address))?.address;
}

function listen(server,address){
  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,address,()=>{server.off('error',reject);resolve()});
  });
}

const address=findAddress();
if(!address)throw Error('Connect this computer to the private 192.168.18.x network and try again.');
const admin=await campusServer();
try {
  await listen(admin,'127.0.0.1');
} catch(error) {
  if(error.code!=='EADDRINUSE')throw error;
  // Both listeners must share chat, player positions and vehicle ownership.
  console.error('A campus server is already running. If it is the solo game, close its window first, then start Shared Campus.');
  process.exit(1);
}
const shared=await campusServer(undefined,{address,allows,files});
try {
  await listen(shared,address);
} catch(error) {
  if(admin.listening)admin.close();
  if(error.code!=='EADDRINUSE')throw error;
  console.error('The shared port is already in use. Check http://'+address+':8061/');
  process.exit(1);
}
console.log('Darul Falah Campus  |  Private network');
console.log('For other computers and phones on this network: http://'+address+':8061/');
console.log('Stage controls on this PC only: http://127.0.0.1:8061/admin.html');
console.log('Keep the key in admin-key.txt private. Leave this window open. Press Ctrl+C to stop.');
