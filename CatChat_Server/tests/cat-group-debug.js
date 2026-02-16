const WebSocket = require('ws');
const GROUP_ID = 'e56ff2ba-0432-4dda-9506-5e4ed40e879e';
const XIAOBA_KEY = 'cat_3c51659d26584af4fb706c7840c7615d0421577d9f807d74b7cdb15f3b31c204';
const ERGOZ_KEY = 'cat_fc89ad14c9b7842827b3a92d48094f11a9f89b411f7080068219e65b9a9f45d5';

let xiaobaReady = false, ergozReady = false;

const xiaoba = new WebSocket('ws://localhost:3000/v0/channels');
xiaoba.on('open', () => { xiaoba.send(JSON.stringify({type:'auth',apiKey:XIAOBA_KEY})); });
xiaoba.on('message', d => {
  const f = JSON.parse(d.toString());
  if (f.type === 'ready') {
    xiaobaReady = true;
    process.stdout.write('[小八] READY\n');
    xiaoba.send(JSON.stringify({type:'join_group',groupId:GROUP_ID}));
    checkBoth();
  }
  if (f.type === 'joined_group') process.stdout.write('[小八] JOINED GROUP\n');
  if (f.type === 'message' && f.isGroup) process.stdout.write('[小八 GOT GROUP] ' + f.text + '\n');
  if (f.type === 'group_message') process.stdout.write('[小八 GOT group_message] ' + JSON.stringify(f).slice(0,120) + '\n');
});

const ergoz = new WebSocket('ws://localhost:3000/v0/channels');
ergoz.on('open', () => { ergoz.send(JSON.stringify({type:'auth',apiKey:ERGOZ_KEY})); });
ergoz.on('message', d => {
  const f = JSON.parse(d.toString());
  if (f.type === 'ready') {
    ergozReady = true;
    process.stdout.write('[ErGoz] READY\n');
    ergoz.send(JSON.stringify({type:'join_group',groupId:GROUP_ID}));
    checkBoth();
  }
  if (f.type === 'joined_group') process.stdout.write('[ErGoz] JOINED GROUP\n');
  if (f.type === 'message' && f.isGroup) process.stdout.write('[ErGoz GOT GROUP] ' + f.text + '\n');
  if (f.type === 'group_message') process.stdout.write('[ErGoz GOT group_message] ' + JSON.stringify(f).slice(0,120) + '\n');
});

function checkBoth() {
  if (!xiaobaReady || !ergozReady) return;
  setTimeout(() => {
    process.stdout.write('--- 小八发群消息 ---\n');
    xiaoba.send(JSON.stringify({type:'send', topic:'grp_'+GROUP_ID, text:'小八说：Cat间广播测试'}));
    setTimeout(() => {
      process.stdout.write('--- ErGoz发群消息 ---\n');
      ergoz.send(JSON.stringify({type:'send', topic:'grp_'+GROUP_ID, text:'ErGoz说：收到小八'}));
      setTimeout(() => {
        process.stdout.write('--- DONE ---\n');
        xiaoba.close(); ergoz.close();
        process.exit(0);
      }, 1500);
    }, 1500);
  }, 500);
}

setTimeout(() => { process.stdout.write('TIMEOUT\n'); process.exit(1); }, 12000);
