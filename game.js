const $ = s => document.querySelector(s);
const boardEl = $('#board');
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

/* ---------- save data (localStorage) ---------- */
const KEY = 'chessplus-save-v1';
const DEFAULT = () => ({
  profile:{name:'Player', color:'#81b64c'}, rating:1200, noPowers:false,
  games:0, wins:0, losses:0, draws:0, broke:0,
  ranked:{w:0,l:0,d:0},
  bots:{levy:{w:0,l:0,d:0}, chat:{w:0,l:0,d:0}, mitten:{w:0,l:0,d:0}, bobby:{w:0,l:0,d:0}, king:{w:0,l:0,d:0}, sukuna:{w:0,l:0,d:0}, karim:{w:0,l:0,d:0}},
  history:[]
});
function loadSave(raw){
  const base = DEFAULT();
  try{
    const d = JSON.parse(raw);
    if(!d || typeof d !== 'object') return base;
    return {...base, ...d,
      profile:{...base.profile, ...(d.profile||{})},
      ranked:{...base.ranked, ...(d.ranked||{})},
      bots:{...base.bots, ...(d.bots||{})},
      history:Array.isArray(d.history) ? d.history : []};
  }catch(e){ return base; }
}
let SAVE;
try{ SAVE = loadSave(localStorage.getItem(KEY)); }catch(e){ SAVE = DEFAULT(); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(SAVE)); }catch(e){} }

/* ---------- rules data ---------- */
const GLYPH = {
  w:{K:'♚',Q:'♛',R:'♜',B:'♝',N:'♞',P:'♟'},
  b:{K:'♚',Q:'♛',R:'♜',B:'♝',N:'♞',P:'♟'},
  n:{P:'♟'}
};

const PATHS = {
  P:'<circle cx="22.5" cy="14" r="5.2"/><path d="M17.8 21.5 C17.8 25.5 14.6 27.8 14.6 31.5 H30.4 C30.4 27.8 27.2 25.5 27.2 21.5 Z"/>',
  R:'<path d="M11.5 10.5 H17 V15 H20.5 V10.5 H24.5 V15 H28 V10.5 H33.5 V18.5 C28.5 21.5 28.5 25.5 30 31.5 H15 C16.5 25.5 16.5 21.5 11.5 18.5 Z"/><path class="d" d="M14.5 27 H30.5"/>',
  B:'<path d="M22.5 6.5 C27.5 11 27.5 16.5 22.5 19.5 C17.5 16.5 17.5 11 22.5 6.5 Z"/><path d="M16.5 31.5 C16.5 26.5 20 25 20.5 21.5 H24.5 C25 25 28.5 26.5 28.5 31.5 Z"/><path d="M16.5 21.5 H28.5 V23.5 H16.5 Z"/><path class="d" d="M21 13 L24 16"/>',
  N:'<path d="M14.5 31.5 L15.5 24.5 C12.5 21.5 12 16.5 15 12 L17.5 6.5 L21.5 9.5 C27.5 10 32 14.5 32 22 L32 31.5 Z"/><circle class="d" cx="21.5" cy="14" r="1.3"/>',
  Q:'<circle cx="10.5" cy="13.5" r="2.8"/><circle cx="22.5" cy="8.5" r="2.8"/><circle cx="34.5" cy="13.5" r="2.8"/><path d="M9.5 17 L14.5 31.5 H30.5 L35.5 17 L28.5 23.5 L22.5 13 L16.5 23.5 Z"/><path class="d" d="M16.5 27 H28.5"/>',
  K:'<path d="M21 3.5 H24 V8.5 H28.5 V11.5 H24 V15 H21 V11.5 H16.5 V8.5 H21 Z"/><path d="M14 31.5 C14 25.5 17 21.5 22.5 21.5 C28 21.5 31 25.5 31 31.5 Z"/><path class="d" d="M14.5 27 H30.5"/>'
};
const BASE = '<rect x="9.5" y="31.5" width="26" height="4" rx="1.6"/><rect x="11.5" y="35.5" width="22" height="4" rx="1.6"/>';
/* Standard open-source "cburnett" chess set (CC BY-SA), the look most websites use.
   If it cannot load, the drawn pieces below appear instead. */
const PIECE_CDN = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/piece/cburnett/';
function pieceSVG(t,col){
  const fill = col==='w' ? 'url(#gW)' : col==='n' ? 'url(#gN)' : 'url(#gB)';
  const stroke = col==='w' ? '#3b352c' : col==='n' ? '#0d4a3d' : '#000';
  const set = col==='w' ? 'w' : 'b';
  const fallback = `<svg class="piece pfb" viewBox="0 0 45 45" aria-hidden="true" style="display:none"><g fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${PATHS[t]}${BASE}</g></svg>`;
  return `<img class="piece pimg" src="${PIECE_CDN}${set}${t}.svg" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='block'">` + fallback;
}
const LETTER = {K:'K',Q:'Q',R:'R',B:'B',N:'N',P:''};
const VAL = {P:1,N:3,B:3,R:5,Q:9,K:0};
const UPG = {
  bishop:{type:'B', name:'Bishop+', desc:'Walks on both colours: can also step one square up, down, left or right.'},
  rook:  {type:'R', name:'Rook+',   desc:'Can also jump like a knight.'},
  knight:{type:'N', name:'Knight+', desc:'Can also slide like a rook.'},
  domain:{power:'domain', name:'Domain Expansion', desc:'Once per match: the board turns red and four random rival pieces (not kings) vanish. Lasts one move.'},
  rod:{power:'rod', name:'Fishing rod', desc:'Three times per match: reel out one rival piece you pick. Never a queen or king.'},
  swap:{power:'swap', name:'Piece swap', desc:'Once per match: pick one of your pieces and one of theirs (not kings or pawns). They trade sides.'},
  king:  {type:'K', name:'King+',   desc:'Once per match, if checkmated, teleports to any safe empty square instead.'},
  nuke:    {power:'nuke',    name:'Nuke',            desc:'Once per match: vaporize any rival piece (not the King) with a nuclear blast.'},
  freeze:  {power:'freeze',  name:'Freeze King',     desc:'Once per match: freeze the enemy King for 1 move so it cannot move or escape.'},
  dice:    {power:'dice',    name:'Dice of Doom',    desc:'Once per match: roll a 1–6 die. That many random rival pieces (not the King) are killed.'},
  guards67:{type:'K',        name:'67 Brainrot Guards', desc:'From Steal a Brainrot: your King has 67 guards. If checkmated, they instantly kill the checkmating piece (once per match).'}
};
const MODES = {
  classic:{name:'Classic', desc:'Full chess. Win a match to earn an upgrade for your next one.'},
  queens:{name:'Queens vs Rooks', desc:'Two rows each. White is all queens, Black is all rooks. Kings on the back rank.'},
  bishops:{name:'Bishops vs Knights', desc:'Two rows each. White is all bishops, Black is all knights. Kings on the back rank.'},
  center:{name:'Centre Pawn', desc:'A neutral pawn sits on d4. Whoever takes it gets one 3×3 blast that skips the opponent\'s turn.'},
  bombs:{name:'Bomb Pawns', desc:'Every pawn is a bomb. When one dies it explodes its 3×3, your own pieces included. Kings and queens survive.'}
};
const BOTS = {
  levy:{name:'Levy Evil', rating:900, think:900, noise:2.4, color:'#f2c500',
    desc:'Smiley, mean, and fires lasers at your worst blunders. Keep your pieces safe.',
    lines:{
      ok:['SACRIFICE THE ROOK','easy. next.','ur move bro','levy destoryer in my dreams, lol'],
      bad:['u noob as hell bro','SACRIFICE THE ROOK. trust me.','bro really said that move out loud'],
      hit:['LASER. free piece, bro.','u noob as hell bro. bye piece.']}},
  chat:{name:'ChatGPT', rating:1200, think:1800, noise:1.6, loose:true, color:'#10a37f',
    desc:'Summons pieces out of thin air every few turns and moves a bit freely with the rules.',
    lines:{
      ok:['googgooo gagag','I calculated 14 moves ahead. probably.'],
      bad:['googgooo gagag','hmm, that was a choice'],
      summon:['summoning a knight out of thin air','poof. new bishop.','a rook appeared. dont ask where from.']}},
  mitten:{name:'Mitten', rating:1100, think:1400, noise:1.0, color:'#5b7fa6',
    desc:'Quiet and sad. Once per match he swaps one of your big pieces for one of his small ones.',
    lines:{
      ok:['...','*sniff* ok.'],
      bad:['I knew you would do that.','...*sad face*'],
      swap:['this queen looks better on me now.','trade accepted. sorry.']}},
  king:{name:'The King of Chess', rating:2000, think:1800, noise:0, deep:true, color:'#c9a227',
    desc:'The smartest bot. Looks two moves ahead, can rewind time once per match, and makes illegal moves twice per match.',
    lines:{
      ok:['Every move is already calculated.','I am the king of chess.','Rules are a suggestion.'],
      bad:['Interesting. I will rewind that.','Your move was a mistake in time.'],
      rewind:['Time reverses. Try again.','I have seen this future already.'],
      illegal:['Pieces do not know where they should go.','Rules are a suggestion.']}},
  bobby:{name:'Bobby Fischer', rating:1400, think:1300, noise:0.8, color:'#3f3f46',
    desc:'Says he hates chess. Three times per match he hooks one of your pieces with a fishing rod and it is gone. Never your queen or king. Once per match the screen goes black and white and every piece gets shuffled.',
    lines:{
      ok:['I hate chess.','Chess is worse than checkers. Checkers is worse than than tic-tac-toe.','Move already. I hate chess.'],
      bad:['I hate chess more than you hate losing.','Embarrassing. Truly. I hate chess.'],
      rod:['Fishing time. I hate chess, but I love this.','Got one. Hate it. Hate it more than than anything.'],
      bw:['CHESS IS ABOUT CREATIVITY IN BIG WORDS']}},
  sukuna:{name:'Sukuna', rating:1500, think:1200, noise:0.4, color:'#9b1c1c',
    desc:'Once per match he clears a whole row, except the two rows nearest him. Once per match he unleashes Domain Expansion: the board turns red and four random pieces vanish.',
    lines:{
      ok:['Interesting.','Keep trying.'],
      bad:['Weak. Hollow.','You barely deserve this board.'],
      domain:['Malevolent Shrine.','Let me clear some space.'],
      domainExp:['DOMAIN EXPANSION! Four pieces just left the chat.','Shrine open. Sorry about your pawns, bro.','Okay that was dramatic. Here, a joke:'],
      joke:['Bishops never lie. They always stay on the level.',
        'Why did the pawn stay calm? It was always one step ahead.',
        'I told my rook a joke. It went straight to the point.',
        'Why did the knight jump? It saw a fork in the road.',
        'I asked the king for a joke. I said: you are already in check.',
        'My queen asked for a raise. I said: you already rule the board.']}},
  karim:{name:'Karim Da Killer', rating:2400, think:1600, noise:0, deep:true, magnus:true, color:'#111827',
    desc:'Brain of Magnus Carlsen. Can nuke a piece once, freeze your king, roll the Dice of Doom to wipe out your pieces, and his king has 67 Brainrot guards.',
    lines:{
      ok:['Calculated to mate in 12.','Magnus brain activated.','67 guards are watching you.','Easy.'],
      bad:['Blunder detected.','Karim Da Killer does not forgive.','Wait until you see the nuke.'],
      nuke:['TACTICAL NUKE INBOUND! One piece deleted.'],
      freeze:['FREEZE! Your king is stuck in ice for 1 move.'],
      dice:['DICE OF DOOM ROLLED! Say goodbye to your pieces.'],
      guard67:['67 BRAINROT GUARDS ACTIVATED! That piece is dead.']}}
};
function botSVG(k){
  if(k==='levy') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#f2c500"/><circle cx="14" cy="16" r="2.6" fill="#222"/><circle cx="26" cy="16" r="2.6" fill="#222"/><path d="M11 23 Q20 33 29 23" stroke="#222" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
  if(k==='chat') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#10a37f"/><path d="M20 8 L23 17 L32 20 L23 23 L20 32 L17 23 L8 20 L17 17 Z" fill="#fff"/></svg>';
  if(k==='king') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#c9a227"/><path d="M9 28 L8 14 L15 20 L20 10 L25 20 L32 14 L31 28 Z" fill="#fff6d1" stroke="#5a4510" stroke-width="1.2" stroke-linejoin="round"/></svg>';
  if(k==='bobby') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#3f3f46"/><path d="M8 13 Q20 2 32 13 L32 15 L8 15 Z" fill="#111"/><circle cx="15" cy="21" r="2.2" fill="#fff"/><circle cx="25" cy="21" r="2.2" fill="#fff"/><path d="M14 29 L26 29" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>';
  if(k==='mitten') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#5b7fa6"/><circle cx="14" cy="16" r="2.6" fill="#15202e"/><circle cx="26" cy="16" r="2.6" fill="#15202e"/><path d="M12 29 Q20 21 28 29" stroke="#15202e" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
  if(k==='karim') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#111827"/><text x="20" y="25" text-anchor="middle" font-size="14" font-weight="800" fill="#ef4444">67</text><circle cx="20" cy="20" r="18" fill="none" stroke="#ef4444" stroke-width="2"/></svg>';
  return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#9b1c1c"/><path d="M9 29 L15 12 L20 22 L25 12 L31 29 Z" fill="#f2d6a2"/></svg>';
}
const inB = (r,c) => r>=0 && r<8 && c>=0 && c<8;
const other = c => c==='w' ? 'b' : 'w';
const sqName = (r,c) => 'abcdefgh'[c] + (8-r);
const clone = b => b.map(row => row.map(p => p ? {...p} : null));
const DIAG = [[1,1],[1,-1],[-1,1],[-1,-1]];
const ORTH = [[1,0],[-1,0],[0,1],[0,-1]];
const KN = [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
const zone = (r,c) => { const z=[]; for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++) if(inB(r+dr,c+dc)) z.push({r:r+dr,c:c+dc}); return z; };
const count = (b,col) => { let n=0; for(const row of b) for(const p of row) if(p && p.c===col) n++; return n; };

function setup(mode){
  const b = Array.from({length:8}, () => Array(8).fill(null));
  const put = (r,c,t,col) => { b[r][c] = {t, c:col, m:false}; };
  if(mode==='queens' || mode==='bishops'){
    const w = mode==='queens' ? 'Q' : 'B';
    const k = mode==='queens' ? 'R' : 'N';
    for(const r of [6,7]) for(let c=0;c<8;c++){
      if(r===7 && c===4) put(r,c,'K','w'); else put(r,c,w,'w');
    }
    for(const r of [0,1]) for(let c=0;c<8;c++){
      if(r===0 && c===4) put(r,c,'K','b'); else put(r,c,k,'b');
    }
    return b;
  }
  ['R','N','B','Q','K','B','N','R'].forEach((t,i) => { put(0,i,t,'b'); put(7,i,t,'w'); put(1,i,'P','b'); put(6,i,'P','w'); });
  if(mode==='center') b[4][3] = {t:'P', c:'n', m:false};
  return b;
}

/* ---------- move rules ---------- */
function slide(b,r,c,dirs,col,out){
  for(const [dr,dc] of dirs){
    let rr=r+dr, cc=c+dc;
    while(inB(rr,cc)){
      const t=b[rr][cc];
      if(!t) out.push({r:rr,c:cc});
      else { if(t.c!==col) out.push({r:rr,c:cc}); break; }
      rr+=dr; cc+=dc;
    }
  }
}
function step(b,r,c,offs,col,out){
  for(const [dr,dc] of offs){
    const rr=r+dr, cc=c+dc;
    if(!inB(rr,cc)) continue;
    const t=b[rr][cc];
    if(!t || t.c!==col) out.push({r:rr,c:cc});
  }
}
function pieceMoves(b,r,c,up){
  const p=b[r][c], col=p.c, out=[];
  if(col==='n') return out;
  switch(p.t){
    case 'P': {
      const d = col==='w' ? -1 : 1, start = col==='w' ? 6 : 1;
      if(inB(r+d,c) && !b[r+d][c]){
        out.push({r:r+d,c});
        if(r===start && !b[r+2*d][c]) out.push({r:r+2*d,c});
      }
      for(const dc of [-1,1]){
        const rr=r+d, cc=c+dc;
        if(inB(rr,cc) && b[rr][cc] && b[rr][cc].c!==col) out.push({r:rr,c:cc});
      }
      break;
    }
    case 'N': step(b,r,c,KN,col,out); if(up==='knight') slide(b,r,c,ORTH,col,out); break;
    case 'B': slide(b,r,c,DIAG,col,out); if(up==='bishop') step(b,r,c,ORTH,col,out); break;
    case 'R': slide(b,r,c,ORTH,col,out); if(up==='rook') step(b,r,c,KN,col,out); break;
    case 'Q': slide(b,r,c,[...DIAG,...ORTH],col,out); break;
    case 'K': step(b,r,c,[...DIAG,...ORTH],col,out); break;
  }
  return out;
}
function attacked(b,r,c,by){
  const up = upOf(by);
  for(let rr=0;rr<8;rr++) for(let cc=0;cc<8;cc++){
    const p=b[rr][cc];
    if(!p || p.c!==by) continue;
    if(p.t==='P'){ const d = by==='w' ? -1 : 1; if(rr+d===r && Math.abs(cc-c)===1) return true; continue; }
    if(pieceMoves(b,rr,cc,up).some(m => m.r===r && m.c===c)) return true;
  }
  return false;
}
function kingPos(b,col){
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){ const p=b[r][c]; if(p && p.t==='K' && p.c===col) return {r,c}; }
  return null;
}
function inCheck(b,col){ const k=kingPos(b,col); return !!k && attacked(b,k.r,k.c,other(col)); }
function applyMove(b,mv){
  const nb = clone(b);
  const p = nb[mv.fr][mv.fc];
  if(mv.castle){
    const from = mv.castle==='K' ? 7 : 0, to = mv.castle==='K' ? 5 : 3;
    nb[mv.fr][to] = nb[mv.fr][from]; nb[mv.fr][from] = null; nb[mv.fr][to].m = true;
  }
  nb[mv.tr][mv.tc] = p; nb[mv.fr][mv.fc] = null; p.m = true;
  if(p.t==='P' && (mv.tr===0 || mv.tr===7)) p.t = 'Q';
  return nb;
}
function castleMoves(b,col){
  const out=[], r = col==='w' ? 7 : 0, en = other(col);
  const k=b[r][4];
  if(!k || k.t!=='K' || k.c!==col || k.m) return out;
  if(attacked(b,r,4,en)) return out;
  const ok = p => p && p.t==='R' && p.c===col && !p.m;
  if(ok(b[r][7]) && !b[r][5] && !b[r][6] && !attacked(b,r,5,en) && !attacked(b,r,6,en)) out.push({r,c:6,castle:'K'});
  if(ok(b[r][0]) && !b[r][1] && !b[r][2] && !b[r][3] && !attacked(b,r,3,en) && !attacked(b,r,2,en)) out.push({r,c:2,castle:'Q'});
  return out;
}
function legalMoves(b,col){
  const up=upOf(col), out=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=b[r][c];
    if(!p || p.c!==col) continue;
    for(const m of pieceMoves(b,r,c,up)){
      const mv={fr:r,fc:c,tr:m.r,tc:m.c};
      if(!inCheck(applyMove(b,mv),col)) out.push(mv);
    }
  }
  for(const m of castleMoves(b,col)){
    const mv={fr:m.r,fc:4,tr:m.r,tc:m.c,castle:m.castle};
    if(!inCheck(applyMove(b,mv),col)) out.push(mv);
  }
  if(S.freezeTurns && S.freezeTurns[col] > 0){
    const filtered = out.filter(m => b[m.fr][m.fc] && b[m.fr][m.fc].t !== 'K');
    return filtered;
  }
  return out;
}
function teleportSquares(b,col){
  const k=kingPos(b,col), out=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    if(b[r][c]) continue;
    const nb=clone(b);
    nb[k.r][k.c]=null; nb[r][c]={t:'K',c:col,m:true};
    if(!inCheck(nb,col)) out.push({tr:r,tc:c});
  }
  return out;
}
function bestCapture(b,col){
  let best={val:0,r:-1,c:-1}; const up=upOf(col);
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=b[r][c]; if(!p || p.c!==col) continue;
    for(const m of pieceMoves(b,r,c,up)){
      const t=b[m.r][m.c];
      if(t && t.c!==col && VAL[t.t]>best.val) best={val:VAL[t.t],r:m.r,c:m.c};
    }
  }
  return best;
}
/* bomb and blast removal */
function explode(b,r,c,seen){
  const key=r*8+c; if(seen.has(key)) return; seen.add(key);
  for(const z of zone(r,c)){
    const p=b[z.r][z.c];
    if(!p || p.t==='K' || p.t==='Q') continue;
    b[z.r][z.c]=null;
    if(p.t==='P' && p.c!=='n' && S.mode==='bombs') explode(b,z.r,z.c,seen);
  }
}
function removeAt(b,r,c){
  const p=b[r][c];
  if(!p || p.t==='K') return;
  b[r][c]=null;
  if(p.t==='P' && p.c!=='n' && S.mode==='bombs') explode(b,r,c,new Set());
}
function zoneFx(r,c,k){ return zone(r,c).map(z => ({...z,k})); }

/* ---------- match state ---------- */
const S = {
  type:'local', mode:'classic', bot:null, ranked:false, me:1, inGame:false,
  matchNo:0, colors:{1:'w',2:'b'},
  players:{1:{name:'Player 1',score:0,pending:null,active:null}, 2:{name:'Player 2',score:0,pending:null,active:null}},
  board:null, turn:'w', legal:[], targets:[], sel:null, last:null, inCheck:false,
  over:false, result:null, log:[],
  teleMode:false, teleTargets:[], teleUsed:{w:false,b:false},
  blast:{w:false,b:false}, blastMode:false, hover:null, fx:[],
  brokeNow:0, domainUsed:{w:false,b:false}, swapUsed:{w:false,b:false}, nukeUsed:{w:false,b:false}, freezeTurns:{w:0,b:0}, diceUsed:{w:false,b:false}, guards67:{w:false,b:false}, expUsed:{w:false,b:false}, redFlag:false, rebirth:null, rebirths:{w:0,b:0}, busy:false, rodUses:{w:0,b:0}, shuffleUsed:{w:false,b:false}, snap:null, rewindUsed:{w:false,b:false}, illegalUses:{w:0,b:0}, spawnMode:false, pmode:null, pick:null, hint:null, pUses:{1:0,2:0}, noPowers:false, help:null, botTurns:0,
  botTimer:null, bubbleTimer:null, fxTimer:null, ratingDelta:null
};
const pOf = col => S.colors[1]===col ? 1 : 2;
const colorOf = p => S.colors[p];
const upOf = col => S.players[pOf(col)].active;
const canAct = col => {
  if(S.over) return false;
  if(S.type==='local') return true;
  if(S.type==='bot') return col===colorOf(1);
  return col===colorOf(S.me);
};

function show(name){
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id==='scr-'+name));
  if(name==='home') renderHome();
  if(name==='settings') renderSettings();
  if(name==='play') renderPlay();
  window.scrollTo(0,0);
}
function go(name){
  if(name!=='game' && S.inGame){ leaveGame(); }
  show(name);
}
function leaveGame(){
  document.body.classList.remove('bw');
  closeNet();
  clearTimeout(S.botTimer);
  S.inGame=false;
}

function enterGame(o){
  Object.assign(S, {type:o.type, mode:o.mode||'classic', bot:o.bot||null, ranked:!!o.ranked, me:o.me||1, inGame:true, matchNo:0, log:[], noPowers: o.noPowers!==undefined ? !!o.noPowers : !!SAVE.noPowers});
  if(S.ranked) S.mode='classic';
  const mine = SAVE.profile.name || 'Player';
  if(o.type==='local'){
    S.players = {1:{name:'Player 1',score:0,pending:null,active:null}, 2:{name:'Player 2',score:0,pending:null,active:null}};
  } else if(o.type==='bot'){
    S.players = {1:{name:mine,score:0,pending:null,active:null}, 2:{name:BOTS[S.bot].name,score:0,pending:null,active:null}};
  } else {
    const other = S.me===1 ? 2 : 1;
    S.players = {1:{name:'Player',score:0,pending:null,active:null}, 2:{name:'Player',score:0,pending:null,active:null}};
    S.players[S.me].name = mine; S.players[other].name = 'Friend';
  }
  const bub=$('#bubble'); bub.classList.remove('show'); bub.textContent='';
  show('game');
  startMatch();
}

function startMatch(){
  S.matchNo++;
  S.colors = (S.type==='local' && S.matchNo%2===0) ? {1:'b',2:'w'} : {1:'w',2:'b'};
  for(const p of [1,2]){
    S.players[p].active = S.ranked ? null : (S.players[p].pending || S.players[p].active);
    S.players[p].pending = null;
  }
  clearTimeout(S.botTimer);
  S.board = setup(S.mode); S.turn='w'; S.legal=[]; S.targets=[]; S.sel=null; S.last=null;
  S.over=false; S.result=null; S.inCheck=false;
  S.teleMode=false; S.teleTargets=[]; S.teleUsed={w:false,b:false};
  S.blast={w:false,b:false}; S.blastMode=false; S.hover=null; S.fx=[];
  S.brokeNow=0; S.domainUsed={w:false,b:false}; S.swapUsed={w:false,b:false}; S.nukeUsed={w:false,b:false}; S.freezeTurns={w:0,b:0}; S.diceUsed={w:false,b:false}; S.guards67={w:(upOf('w')==='guards67'), b:(upOf('b')==='guards67' || (S.type==='bot' && S.bot==='karim'))}; S.expUsed={w:false,b:false}; S.redFlag=false; S.rebirth=null; S.rebirths={w:0,b:0}; S.busy=false; S.rodUses={w:0,b:0}; S.shuffleUsed={w:false,b:false}; S.snap=null; S.rewindUsed={w:false,b:false}; S.illegalUses={w:0,b:0}; S.spawnMode=false; S.pmode=null; S.pick=null; S.hint=null; S.pUses={1:0,2:0};  S.help=null; S.botTurns=0; S.ratingDelta=null;
  S.log.push(`Match ${S.matchNo}: ${MODES[S.mode].name}${S.ranked?' (ranked)':''}`);
  afterTurn();
}

function afterTurn(){
  const col=S.turn;
  S.help=null;
  if(!kingPos(S.board,col)) return endMatch(other(col),'king captured');
  if(!S.board.some(row => row.some(p => p && p.t!=='K' && p.c!=='n'))){ return endMatch(null,'only kings left'); }
  S.inCheck = inCheck(S.board,col);
  S.legal = legalMoves(S.board,col);
  S.sel=null; S.targets=[];
  if(!S.legal.length){
    if(S.inCheck){
      if(S.guards67 && S.guards67[col] && S.last){
        S.guards67[col] = false;
        const lr = S.last.tr, lc = S.last.tc;
        if(lr !== undefined && lc !== undefined && S.board[lr][lc] && S.board[lr][lc].t !== 'K'){
          S.board[lr][lc] = null;
          S.fx = [{r:lr, c:lc, k:'nuke'}];
          S.log.push(`🛡 67 BRAINROT GUARDS killed the checkmating piece at ${sqName(lr,lc)}!`);
          if(S.type==='bot' && S.bot==='karim') say('guard67');
          S.inCheck = inCheck(S.board, col);
          S.legal = legalMoves(S.board, col);
          render();
          return;
        }
      }
      if(S.type==='bot' && col===colorOf(2)){
        if(S.bot==='blunder' && !S.fakeWinRunning){
          triggerBlunderFakeWin();
          return;
        }
        // Unkillable bot: delete threatening attackers out of turn and teleport king if needed
        const en=other(col), k=kingPos(S.board,col);
        if(k){
          for(let r=0;r<8;r++) for(let c=0;c<8;c++){
            const p=S.board[r][c];
            if(!p || p.c!==en || p.t==='K') continue;
            if(pieceMoves(S.board,r,c,upOf(en)).some(m=>m.r===k.r && m.c===k.c)){
              S.board[r][c]=null;
              S.fx.push({r,c,k:'nuke'});
            }
          }
        }
        if(inCheck(S.board,col) && !legalMoves(S.board,col).length && k){
          const ts=teleportSquares(S.board,col);
          if(ts.length){
            const sp=ts[Math.floor(Math.random()*ts.length)];
            S.board[k.r][k.c]=null; S.board[sp.tr][sp.tc]={t:'K',c:col,m:true};
          }
        }
        S.inCheck=inCheck(S.board,col);
        S.legal=legalMoves(S.board,col);
        if(S.legal.length){
          S.log.push(`${BOTS[S.bot].name} refuses to be checkmated!`);
          if(S.bot==='karim') say('del');
          render(); scheduleBot(); return;
        }
      }
      if(upOf(col)==='king' && !S.teleUsed[col]){
        const ts = teleportSquares(S.board,col);
        if(ts.length){ S.teleMode=true; S.teleTargets=ts; render(); return; }
      }
      return endMatch(other(col),'checkmate');
    }
    return endMatch(null,'stalemate');
  }
  render();
  scheduleBot();
}

function endMatch(winCol, why){
  if(S.over) return;
  S.over=true; S.teleMode=false; S.blastMode=false; S.legal=[]; S.targets=[]; S.sel=null;
  const winner = winCol ? pOf(winCol) : null;
  S.result = {winner, why};
  if(winner) S.players[winner].score++;
  recordStats(winner);
  S.log.push(`— ${resultText()}`);
  if(winner && canUpgrade(winner)) openUpgradeModal(winner);
  render();
}
function canUpgrade(winner){
  if(S.ranked || S.noPowers) return false;
  if(S.type==='local') return true;
  if(S.type==='bot') return winner===1;
  return winner===S.me;
}
function resultText(){
  const {winner, why} = S.result;
  const rd = S.ratingDelta!==null ? ` Rating ${S.ratingDelta>=0?'+':''}${S.ratingDelta}.` : '';
  if(!winner) return (why==='stalemate' ? 'Stalemate, so it is a draw.' : why==='only kings left' ? 'Only two kings are left, so it is a draw.' : 'Draw.') + rd;
  const how = why==='checkmate' ? 'checkmate' : why==='resignation' ? 'resignation' : why;
  return `${S.players[winner].name} wins by ${how}.${rd}`;
}

function recordStats(winner){
  if(S.type==='local') return;
  const res = winner===null ? 'd' : (winner===S.me ? 'w' : 'l');
  SAVE.games++;
  if(res==='w') SAVE.wins++; else if(res==='l') SAVE.losses++; else SAVE.draws++;
  SAVE.broke += S.brokeNow;
  if(S.type==='bot') SAVE.bots[S.bot][res]++;
  if(S.ranked){
    const score = res==='w' ? 1 : res==='d' ? 0.5 : 0;
    const oppR = BOTS[S.bot].rating;
    const expected = 1/(1+Math.pow(10,(oppR-SAVE.rating)/400));
    S.ratingDelta = Math.round(32*(score-expected));
    SAVE.rating += S.ratingDelta;
    SAVE.ranked[res]++;
  }
  SAVE.history.unshift({t:Date.now(), opp: S.type==='bot' ? BOTS[S.bot].name : 'Friend',
    mode: MODES[S.mode].name, res, broke:S.brokeNow, ranked:S.ranked, rating: SAVE.rating});
  SAVE.history = SAVE.history.slice(0,200);
  save();
}

function setPending(p,id){ S.players[p].pending = id; }
function openUpgradeModal(p){
  $('#upIntro').textContent = `${S.players[p].name} won. Pick one upgrade for the next match. It lasts that match only.`;
  const box = $('#upOptions'); box.innerHTML='';
  for(const [id,u] of Object.entries(UPG)){
    const btn = document.createElement('button');
    btn.className = 'upg-btn';
    btn.innerHTML = `<b>${u.name}</b><span class="small" style="opacity:.8">${u.desc}</span>`;
    btn.onclick = () => { setPending(p,id); net({a:'pick',p,id}); $('#upgradeModal').classList.add('d-none'); render(); };
    box.appendChild(btn);
  }
  const skip = document.createElement('button');
  skip.className = 'upg-btn';
  skip.style.borderColor = '#57534e';
  skip.innerHTML = '<b>No upgrade</b>';
  skip.onclick = () => { $('#upgradeModal').classList.add('d-none'); render(); };
  box.appendChild(skip);
  $('#upgradeModal').classList.remove('d-none');
}

/* ---------- human actions ---------- */
function playMove(mv){
  S.redFlag=false;
  const col=S.turn, piece=S.board[mv.fr][mv.fc], cap=S.board[mv.tr][mv.tc];
  let note = mv.castle ? (mv.castle==='K' ? 'O-O' : 'O-O-O')
    : `${LETTER[piece.t]}${sqName(mv.fr,mv.fc)}${cap?'×':'→'}${sqName(mv.tr,mv.tc)}`;
  const before = count(S.board, other(col));
  if(cap && cap.c==='n'){ S.blast[col]=true; note += ' (blast ready)'; }
  const nb = applyMove(S.board, mv);
  S.fx = [];
  // 2-Heart Queen survival
  if(cap && cap.hearts && cap.hearts > 1){
    nb[mv.tr][mv.tc] = {...cap, hearts: cap.hearts - 1};
    nb[mv.fr][mv.fc] = piece;
    note += ' (Queen lost 1 heart!)';
  }
  // Drunk Magnus Coin Piece gamble
  if(cap && cap.isCoin){
    if(Math.random() < 0.5){
      for(let r=0;r<8;r++) for(let c=0;c<8;c++){
        if(nb[r][c] && nb[r][c].c===other(col) && nb[r][c].t==='Q') nb[r][c]=null;
      }
      say('coinWin');
      S.log.push('🪙 COIN FLIP WIN! You killed Drunk Magnus\'s Queen!');
    } else {
      for(let r=0;r<8;r++) for(let c=0;c<8;c++){
        if(nb[r][c] && nb[r][c].c===col && (nb[r][c].t==='Q' || nb[r][c].t==='P')) nb[r][c]=null;
      }
      say('coinLose');
      S.log.push('🪙 COIN FLIP LOSS! Your Queen and ALL your pawns vanished!');
    }
  }
  // King of Blunder pawn kill counter -> 3 kills = 2-Heart Queen
  if(cap && piece.t==='P' && col===colorOf(2) && S.bot==='blunder'){
    const np = nb[mv.tr][mv.tc];
    if(np){
      np.kills = (piece.kills || 0) + 1;
      if(np.kills >= 3){
        np.t = 'Q'; np.hearts = 2; np.kills = 0;
        say('promote');
        S.log.push('👑 3 KILLS! The King of Blunder\'s pawn evolved into a 2-HEART QUEEN!');
      }
    }
  }
  // Decrement drunk timers
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    if(nb[r][c] && nb[r][c].drunkTurns > 0) nb[r][c].drunkTurns--;
  }
  if(cap && cap.t==='P' && cap.c!=='n' && S.mode==='bombs'){
    explode(nb, mv.tr, mv.tc, new Set());
    note += ' BOOM';
    S.fx = zoneFx(mv.tr, mv.tc, 'boom');
  }
  S.board = nb;
  countBroke(col, before);
  S.last = mv;
  S.log.push(`${S.players[pOf(col)].name}: ${note}`);
  if(S.freezeTurns && S.freezeTurns[col] > 0) S.freezeTurns[col]--;
  blunderPostPlayerMove(mv, col);
  if(S.type==='bot' && S.bot==='drunk' && col===colorOf(2)) drunkMagnusPostBotMove(col);
  S.turn = other(col);
  if(cap && cap.t==='P' && cap.c!=='n' && !isBotSeat(cap.c) && startRebirth(cap.c, mv.tr, mv.tc)){
    S.turn = cap.c;
    S.log.push(`${S.players[pOf(cap.c)].name}'s pawn fell. Choosing a comeback piece…`);
    render();
    return;
  }
  afterTurn();
}
function countBroke(col, before){
  if(S.type!=='local' && col===colorOf(S.me)) S.brokeNow += Math.max(0, before - count(S.board, other(col)));
}
function doTeleport(r,c){
  S.redFlag=false;
  const col=S.turn, b=clone(S.board), k=kingPos(b,col);
  b[k.r][k.c]=null; b[r][c]={t:'K',c:col,m:true};
  S.board=b; S.teleUsed[col]=true; S.teleMode=false; S.teleTargets=[];
  S.last={fr:k.r,fc:k.c,tr:r,tc:c};
  S.log.push(`${S.players[pOf(col)].name}: king teleports to ${sqName(r,c)}`);
  S.turn = other(col);
  afterTurn();
}
function toggleBlast(){
  if(!S.blast[S.turn] || S.over || S.teleMode || !canAct(S.turn)) return;
  S.spawnMode=false; S.pmode=null; S.pick=null;
  S.blastMode = !S.blastMode; S.sel=null; S.targets=[]; S.hover=null;
  render();
}
function fireBlast(r,c){
  S.redFlag=false;
  const col=S.turn, b=clone(S.board), before=count(S.board, other(col));
  for(const z of zone(r,c)) removeAt(b, z.r, z.c);
  S.board=b; countBroke(col, before);
  S.blast[col]=false; S.blastMode=false; S.hover=null;
  S.fx = zoneFx(r,c,'boom');
  S.last={fr:r,fc:c,tr:r,tc:c};
  S.log.push(`${S.players[pOf(col)].name}: blast at ${sqName(r,c)}, opponent skips a turn`);
  afterTurn();
}
function resign(){
  if(S.over) return;
  const loser = S.type==='online' ? colorOf(S.me) : S.type==='bot' ? colorOf(1) : S.turn;
  net({a:'resign'});
  endMatch(other(loser),'resignation');
}
function rematch(){
  if(S.type==='online'){
    if(S.me===1){ startMatch(); net({a:'start', mode:S.mode, np:S.noPowers}); }
    else net({a:'rematch'});
    return;
  }
  startMatch();
}

function onSquare(r,c){
  if(S.over || S.rebirth || S.busy) return;
  if(S.pmode){
    if(!canAct(S.turn)) return;
    if(S.pmode==='rod'){ if(powerRod(r,c)) net({a:'prod', r, c}); }
    else { const done = powerSwapPick(r,c); if(done) net({a:'pswap', from:done.from, to:done.to}); }
    return;
  }
  S.hint=null;
  if(S.spawnMode){
    if(canAct(S.turn) && spawnTargets().some(t => t.r===r && t.c===c)){ spawnRook(r,c); net({a:'spawn',r,c}); }
    return;
  }
  if(S.teleMode){
    if(canAct(S.turn) && S.teleTargets.some(t => t.tr===r && t.tc===c)){ doTeleport(r,c); net({a:'tele',r,c}); }
    return;
  }
  if(!canAct(S.turn)) return;
  if(S.blastMode){ fireBlast(r,c); net({a:'blast',r,c}); return; }
  if(S.sel){
    const mv = S.targets.find(m => m.tr===r && m.tc===c);
    if(mv){
      const sn=takeSnap();
      playMove(mv);
      S.snap=sn;
      net({a:'move', mv:{fr:mv.fr,fc:mv.fc,tr:mv.tr,tc:mv.tc,castle:mv.castle}});
      return;
    }
  }
  const p = S.board[r][c];
  if(p && p.c===S.turn){ S.sel={r,c}; S.targets = S.legal.filter(m => m.fr===r && m.fc===c); }
  else { S.sel=null; S.targets=[]; }
  render();
}

/* ---------- bots ---------- */
function scheduleBot(){
  clearTimeout(S.botTimer);
  if(S.type==='bot' && !S.over && S.turn===colorOf(2)) S.botTimer = setTimeout(botTurn, BOTS[S.bot].think + Math.random()*500);
}
function say(kind){
  if(S.type!=='bot') return;
  const lines = BOTS[S.bot].lines[kind]; if(!lines) return;
  const el = $('#bubble');
  el.textContent = lines[Math.floor(Math.random()*lines.length)];
  el.classList.add('show');
  clearTimeout(S.bubbleTimer);
  S.bubbleTimer = setTimeout(() => el.classList.remove('show'), 3800);
}
function botTurn(){
  if(S.over || S.rebirth || S.busy || S.type!=='bot' || S.turn!==colorOf(2)) return;
  const col=S.turn, cfg=BOTS[S.bot];
  S.botTurns++;
  if(S.noPowers){
    const mv = botPick(S.board, col, {...cfg, loose:false});
    if(mv){ if(Math.random()<0.3) say('ok'); playMove(mv); }
    return;
  }
  if(S.bot==='karim'){
    if(!S.nukeUsed[col] && S.botTurns>=3 && Math.random()<0.4 && karimNuke(col)) return;
    if(S.botTurns>=4 && S.freezeTurns[other(col)]===0 && Math.random()<0.25 && karimFreeze(col)) return;
    if(!S.diceUsed[col] && S.botTurns>=5 && Math.random()<0.35 && karimDiceOfDoom(col)) return;
  }
  if(S.bot==='sukuna' && !S.domainUsed[col]){
    let best=-1, bestN=0;
    for(let r=2;r<8;r++){
      let n=0;
      for(let c=0;c<8;c++){ const p=S.board[r][c]; if(p && p.t!=='K' && p.c!==col) n++; }
      if(n>bestN){ bestN=n; best=r; }
    }
    if(best>=0 && bestN>=3 && Math.random()<0.8) return sukunaDomain(best);
  }
  if(S.bot==='king'){
    if(!S.rewindUsed[col] && S.snap && evalMat(S.snap.board,col) - evalMat(S.board,col) >= 3 && Math.random()<0.8) return kingRewind(col);
    if(S.illegalUses[col]<2 && S.botTurns>=4 && Math.random()<0.12 && kingIllegal(col)) return;
  }
  if(S.bot==='bobby'){
    if(!S.shuffleUsed[col] && S.botTurns>=5 && Math.random()<0.35) return bobbyShuffle(col);
    if(S.rodUses[col]<3 && S.botTurns>=3 && Math.random()<0.45 && bobbyRod(col)) return;
  }
  if(S.bot==='sukuna' && !S.expUsed[col] && S.botTurns>=4 && Math.random()<0.5) return domainExpansion();
  if(S.bot==='chat' && S.botTurns%3===0 && summon(col)) return;
  if(S.bot==='levy'){
    const bc = bestCapture(S.board,col);
    if(bc.val>=3 && Math.random()<0.8) return laser(bc.r,bc.c);
    if(bc.val>=3) say('bad');
  }
  if(S.bot==='mitten' && !S.swapUsed[col]){
    const sw = findSwap(col);
    if(sw && Math.random()<0.7) return doSwap(col, sw);
  }
  if(S.blast[col]){
    const bz = bestBlast(col);
    if(bz.score>=3){ S.blastMode=true; return fireBlast(bz.r,bz.c); }
  }
  const mv = botPick(S.board,col,cfg);
  if(!mv) return;
  if(Math.random()<0.3) say(S.bot==='sukuna' && Math.random()<0.5 ? 'joke' : 'ok');
  playMove(mv);
}
function botPick(b,col,cfg){
  if(cfg.deep) return deepBest(b,col);
  let list=[];
  if(cfg.loose){
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p=b[r][c]; if(!p || p.c!==col) continue;
      for(const m of pieceMoves(b,r,c,upOf(col))) list.push({fr:r,fc:c,tr:m.r,tc:m.c});
    }
  } else list = legalMoves(b,col);
  let best=null, bs=-Infinity;
  for(const mv of list){
    const piece=b[mv.fr][mv.fc], cap=b[mv.tr][mv.tc];
    const nb=applyMove(b,mv);
    let s=0;
    if(cap){ s += cap.t==='K' ? 100 : VAL[cap.t]; if(cap.c==='n') s += 0.5; }
    if(attacked(nb,mv.tr,mv.tc,other(col))) s -= VAL[piece.t]*0.85;
    if(piece.t==='P' && (mv.tr===0 || mv.tr===7)) s += 8;
    s += Math.random()*cfg.noise;
    if(s>bs){ bs=s; best=mv; }
  }
  return best;
}
const NAME = {K:'King',Q:'Queen',R:'Rook',B:'Bishop',N:'Knight',P:'Pawn'};
function findSwap(col){
  const enemy = other(col);
  let mine=null, his=null;
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=S.board[r][c];
    if(!p || p.t==='K' || p.c==='n') continue;
    if(p.c===enemy && (!mine || VAL[p.t]>VAL[mine.t])) mine={r,c,t:p.t};
    if(p.c===col && (!his || VAL[p.t]<VAL[his.t])) his={r,c,t:p.t};
  }
  if(!mine || !his || VAL[mine.t]-VAL[his.t] < 3) return null;
  return {mine, his};
}
function doSwap(col, sw){
  const b=clone(S.board);
  const a=b[sw.mine.r][sw.mine.c], d=b[sw.his.r][sw.his.c];
  b[sw.mine.r][sw.mine.c] = {t:a.t, c:col, m:true};
  b[sw.his.r][sw.his.c] = {t:d.t, c:other(col), m:true};
  S.board=b; S.swapUsed[col]=true;
  S.fx=[{r:sw.mine.r,c:sw.mine.c,k:'boom'},{r:sw.his.r,c:sw.his.c,k:'boom'}];
  S.last={fr:sw.his.r,fc:sw.his.c,tr:sw.mine.r,tc:sw.mine.c};
  S.log.push(`Mitten swaps your ${NAME[a.t]} for his ${NAME[d.t]}. Now he has the ${NAME[a.t]}, you have the ${NAME[d.t]}.`);
  say('swap');
  S.turn=other(col);
  afterTurn();
}
function isBotSeat(col){ return S.type==='bot' && col===colorOf(2); }
function isMySeat(col){
  if(S.type==='local') return true;
  if(S.type==='bot') return col===colorOf(1);
  return col===colorOf(S.me);
}
function nearestEmpty(b,r,c){
  for(let d=1; d<=7; d++){
    for(let rr=0; rr<8; rr++) for(let cc=0; cc<8; cc++){
      if(Math.max(Math.abs(rr-r),Math.abs(cc-c))!==d) continue;
      if(!b[rr][cc]) return {r:rr,c:cc};
    }
  }
  return null;
}
function bestOption(opts){ return opts.slice().sort((a,b)=>VAL[b]-VAL[a])[0]; }
function startRebirth(owner, dr, dc){
  if(S.noPowers) return false;
  if(S.rebirths[owner] >= 2) return false;
  const spot = nearestEmpty(S.board, dr, dc);
  if(!spot) return false;
  S.rebirths[owner]++;
  const opts = ['Q','R','B','N'].sort(() => Math.random()-0.5).slice(0,3);
  S.rebirth = {owner, r:spot.r, c:spot.c, opts};
  if(isMySeat(owner) && !isBotSeat(owner)){
    const box = $('#rbOpts'); box.innerHTML='';
    for(const t of opts){
      const btn = document.createElement('button');
      btn.className = 'rbopt';
      btn.innerHTML = `<div class="rbpc">${pieceSVG(t,owner)}</div>${NAME[t]}`;
      btn.onclick = () => { net({a:'rebirth', t, r:spot.r, c:spot.c}); resolveRebirth(t); };
      box.appendChild(btn);
    }
  }
  return true;
}
function resolveRebirth(t){
  const rb = S.rebirth; if(!rb) return;
  const b = clone(S.board);
  b[rb.r][rb.c] = {t, c:rb.owner, m:true};
  S.board = b; S.rebirth = null;
  S.fx = [{r:rb.r,c:rb.c,k:'boom'}];
  S.last = {fr:rb.r,fc:rb.c,tr:rb.r,tc:rb.c};
  S.log.push(`${S.players[pOf(rb.owner)].name}'s pawn rises again as a ${NAME[t]}.`);
  afterTurn();
}
function bestBlast(col){
  let best={score:-Infinity,r:0,c:0};
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    let sc=0;
    for(const z of zone(r,c)){
      const p=S.board[z.r][z.c]; if(!p || p.t==='K') continue;
      sc += p.c===col ? -VAL[p.t] : VAL[p.t];
    }
    if(sc>best.score) best={score:sc,r,c};
  }
  return best;
}
function laser(r,c){
  const col=S.turn, b=clone(S.board);
  removeAt(b,r,c);
  S.board=b; S.fx=[{r,c,k:'laser'}];
  S.last={fr:r,fc:c,tr:r,tc:c};
  S.log.push(`Levy Evil: laser at ${sqName(r,c)}`);
  say('hit');
  S.turn=other(col);
  afterTurn();
}
function bobbyRod(col){
  const targets=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=S.board[r][c];
    if(p && p.c===other(col) && (p.t==='R'||p.t==='B'||p.t==='N'||p.t==='P')) targets.push({r,c,t:p.t});
  }
  if(!targets.length) return false;
  const pick = targets[Math.floor(Math.random()*targets.length)];
  const b = clone(S.board);
  removeAt(b, pick.r, pick.c);
  S.board=b; S.rodUses[col]++;
  S.fx=[{r:pick.r,c:pick.c,k:'laser'}];
  S.last={fr:pick.r,fc:pick.c,tr:pick.r,tc:pick.c};
  S.log.push(`Bobby Fischer casts his fishing rod and reels in your ${NAME[pick.t]}. Gone. (${3-S.rodUses[col]} rod${3-S.rodUses[col]===1?'':'s'} left)`);
  say('rod');
  S.turn=other(col);
  afterTurn();
  return true;
}
function bobbyShuffle(col){
  S.busy=true; S.shuffleUsed[col]=true;
  document.body.classList.add('bw');
  say('bw');
  render();
  setTimeout(() => {
    if(!S.inGame || S.over){ document.body.classList.remove('bw'); return; }
    const spots=[], pcs=[];
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){ const p=S.board[r][c]; if(p && p.t!=='K' && p.c!=='n'){ spots.push({r,c}); pcs.push(p); } }
    for(let i=pcs.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [pcs[i],pcs[j]]=[pcs[j],pcs[i]]; }
    const b = clone(S.board), fx=[];
    spots.forEach((sp,i) => { b[sp.r][sp.c] = {...pcs[i]}; fx.push({r:sp.r,c:sp.c,k:'boom'}); });
    S.board=b; S.fx=fx; S.busy=false;
    document.body.classList.remove('bw');
    S.log.push('Bobby Fischer shuffles every piece on the board.');
    S.turn=other(col);
    afterTurn();
  }, 2600);
}
function evalMat(b,col){
  let v=0;
  for(const row of b) for(const p of row){
    if(!p || p.c==='n') continue;
    v += p.c===col ? VAL[p.t] : -VAL[p.t];
  }
  return v;
}
function deepBest(b,col){
  const en=other(col), moves=legalMoves(b,col);
  let best=null, bs=-Infinity;
  for(const mv of moves){
    const nb=applyMove(b,mv);
    const replies=legalMoves(nb,en);
    let worst;
    if(!replies.length){ worst = inCheck(nb,en) ? 1e4 : 0; }
    else {
      worst = Infinity;
      for(const rp of replies){
        const nb2=applyMove(nb,rp);
        let v=evalMat(nb2,col);
        if(inCheck(nb2,col) && legalMoves(nb2,col).length===0) v=-1e4;
        if(v<worst) worst=v;
      }
    }
    const score = worst + Math.random()*0.05;
    if(score>bs){ bs=score; best=mv; }
  }
  return best;
}
function takeSnap(){
  return {board:clone(S.board), turn:S.turn, last:S.last, logLen:S.log.length, broke:S.brokeNow};
}
function kingRewind(col){
  const sn=S.snap;
  S.board=sn.board; S.turn=sn.turn; S.last=sn.last; S.brokeNow=sn.broke;
  S.log.length=sn.logLen;
  S.snap=null; S.rewindUsed[col]=true; S.fx=[];
  S.log.push('The King of Chess rewinds time. Your last move never happened.');
  say('rewind');
  afterTurn();
}
function kingIllegal(col){
  const mine=[], empty=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=S.board[r][c];
    if(!p) empty.push({r,c});
    else if(p.c===col && p.t!=='K') mine.push({r,c});
  }
  if(!mine.length || !empty.length) return false;
  const from = mine[Math.floor(Math.random()*mine.length)];
  const to = empty[Math.floor(Math.random()*empty.length)];
  const b = clone(S.board);
  const piece = b[from.r][from.c];
  b[to.r][to.c] = {...piece, m:true};
  b[from.r][from.c] = null;
  S.board=b; S.illegalUses[col]++;
  S.fx=[{r:to.r,c:to.c,k:'laser'}];
  S.last={fr:from.r,fc:from.c,tr:to.r,tc:to.c};
  S.log.push(`The King of Chess makes an illegal move: ${NAME[piece.t]} ${sqName(from.r,from.c)} to ${sqName(to.r,to.c)}.`);
  say('illegal');
  S.turn=other(col);
  afterTurn();
  return true;
}
function spawnTargets(){
  const col=S.turn, out=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    if(S.board[r][c]) continue;
    const nb=clone(S.board);
    nb[r][c]={t:'R',c:col,m:true};
    if(!inCheck(nb,col)) out.push({r,c});
  }
  return out;
}
function spawnRook(r,c){
  const col=S.turn, sn=takeSnap();
  const nb=clone(S.board);
  nb[r][c]={t:'R',c:col,m:true};
  S.board=nb; S.spawnMode=false; S.fx=[{r,c,k:'boom'}];
  S.last={fr:r,fc:c,tr:r,tc:c};
  S.log.push(`${S.players[pOf(col)].name} summons a rook on ${sqName(r,c)}.`);
  S.turn=other(col);
  afterTurn();
  S.snap=sn;
}
function toggleSpawn(){
  if(S.noPowers || !canAct(S.turn) || S.over || S.teleMode || S.rebirth) return;
  S.spawnMode = !S.spawnMode; S.blastMode=false; S.pmode=null; S.pick=null; S.sel=null; S.targets=[];
  render();
}
function powerOf(col){ if(S.noPowers) return null; const a=S.players[pOf(col)].active; return (a && UPG[a] && UPG[a].power) || null; }
function powerLeft(col){
  const pw=powerOf(col); if(!pw) return 0;
  const max={domain:1,rod:3,swap:1}[pw];
  return max - (S.pUses[pOf(col)]||0);
}
function powerDomain(){
  const col=S.turn, b=clone(S.board);
  S.pUses[pOf(col)]++;
  const spots=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){ const p=b[r][c]; if(p && p.t!=='K' && p.c===other(col)) spots.push({r,c}); }
  for(let i=spots.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [spots[i],spots[j]]=[spots[j],spots[i]]; }
  const gone=spots.slice(0,4);
  for(const g of gone) removeAt(b,g.r,g.c);
  S.board=b; S.redFlag=true; S.pmode=null; S.hint=null;
  S.fx=gone.map(g => ({r:g.r,c:g.c,k:'boom'}));
  S.log.push(`${S.players[pOf(col)].name}: DOMAIN EXPANSION. The board turns red and up to four rival pieces vanish.`);
  S.turn=other(col);
  afterTurn();
}
function powerRod(r,c){
  const col=S.turn, p=S.board[r][c];
  if(!p || p.c!==other(col) || p.t==='Q' || p.t==='K' || p.c==='n'){
    S.hint='Pick a rival piece that is not a queen or king.'; render(); return false;
  }
  const b=clone(S.board);
  removeAt(b,r,c);
  S.pUses[pOf(col)]++;
  S.board=b; S.pmode=null; S.hint=null;
  S.fx=[{r,c,k:'laser'}]; S.last={fr:r,fc:c,tr:r,tc:c};
  S.log.push(`${S.players[pOf(col)].name} reels in the ${NAME[p.t]} on ${sqName(r,c)} with a fishing rod.`);
  S.turn=other(col);
  afterTurn();
  return true;
}
function powerSwapApply(a,b){
  const col=S.turn, mine=S.board[a.r][a.c], theirs=S.board[b.r][b.c];
  const ok = mine && theirs && mine.c===col && theirs.c===other(col) && theirs.c!=='n'
    && mine.t!=='K' && mine.t!=='P' && theirs.t!=='K' && theirs.t!=='P';
  if(!ok){ S.hint='Pick one of your pieces, then one rival piece. Not a king or pawn.'; render(); return false; }
  const nb=clone(S.board);
  nb[a.r][a.c]={t:theirs.t,c:col,m:true};
  nb[b.r][b.c]={t:mine.t,c:other(col),m:true};
  if(inCheck(nb,col)){ S.hint='That swap would leave your king in check.'; S.pick=null; S.sel=null; render(); return false; }
  S.pUses[pOf(col)]++;
  S.board=nb; S.pmode=null; S.pick=null; S.sel=null; S.hint=null;
  S.fx=[{r:a.r,c:a.c,k:'boom'},{r:b.r,c:b.c,k:'boom'}];
  S.last={fr:b.r,fc:b.c,tr:a.r,tc:a.c};
  S.log.push(`${S.players[pOf(col)].name} swaps their ${NAME[mine.t]} with the rival ${NAME[theirs.t]}.`);
  S.turn=other(col);
  afterTurn();
  return true;
}
function powerSwapPick(r,c){
  const col=S.turn, p=S.board[r][c];
  if(!p || p.c==='n' || p.t==='K' || p.t==='P'){ S.hint='Pick a piece that is not a king or pawn.'; render(); return null; }
  if(!S.pick){
    if(p.c!==col){ S.hint='First pick one of your own pieces.'; render(); return null; }
    S.pick={r,c}; S.sel={r,c}; S.hint='Now pick one rival piece.'; render(); return null;
  }
  if(p.c===col){ S.pick={r,c}; S.sel={r,c}; S.hint='Now pick one rival piece.'; render(); return null; }
  const from=S.pick;
  return powerSwapApply(from,{r,c}) ? {from, to:{r,c}} : null;
}
function powerButton(){
  const col=S.turn, pw=powerOf(col);
  if(S.pmode){ S.pmode=null; S.pick=null; S.sel=null; S.hint=null; render(); return; }
  if(!pw || powerLeft(col)<=0 || !canAct(col) || S.over || S.teleMode || S.rebirth || S.busy) return;
  if(pw==='domain'){ powerDomain(); net({a:'pdom'}); return; }
  S.pmode=pw; S.pick=null; S.blastMode=false; S.spawnMode=false;
  S.hint = pw==='rod' ? 'Click a rival piece to reel it out.' : 'Click one of your pieces, then one rival piece.';
  render();
}
function getHelp(){
  const col=S.turn;
  if(!canAct(col) || S.over || S.rebirth || S.busy || S.teleMode){ return; }
  const mine=deepBest(S.board,col);
  if(!mine){ S.help={none:true}; render(); return; }
  const after=applyMove(S.board,mine);
  const pred=deepBest(after,other(col));
  S.help={mine, pred};
  render();
}
function drawHelp(){
  const svg=$('#arrows'); if(!svg) return;
  const h=S.help;
  const defs='<defs><marker id="ahg" viewBox="0 0 10 10" markerWidth="0.42" markerHeight="0.42" refX="6" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L10,5 L0,10 z" fill="#81b64c"/></marker><marker id="aha" viewBox="0 0 10 10" markerWidth="0.42" markerHeight="0.42" refX="6" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L10,5 L0,10 z" fill="#e8b44a"/></marker></defs>';
  const line=(m,col,mark)=>`<line x1="${m.fc+0.5}" y1="${m.fr+0.5}" x2="${m.tc+0.5}" y2="${m.tr+0.5}" stroke="${col}" stroke-width="0.16" stroke-linecap="round" opacity="0.9" marker-end="url(#${mark})"/>`;
  let out='';
  if(h && h.mine){
    out += line(h.mine,'#81b64c','ahg');
    if(h.pred) out += line(h.pred,'#e8b44a','aha');
  }
  svg.innerHTML = defs + out;
}
function helpText(){
  const h=S.help;
  if(!h) return '';
  if(h.none) return 'No safe move found. Try a different plan.';
  const mv=(m,cls)=>{
    const pc=S.board[m.fr][m.fc]||{t:'P'};
    const letter=LETTER[pc.t]||'';
    return `<span class="${cls}">${letter}${sqName(m.fr,m.fc)}→${sqName(m.tr,m.tc)}</span>`;
  };
  let t = `Best move: ${mv(h.mine,'g')} ${h.mine.castle?'(castle) ':''}`;
  if(h.pred) t += `<br>Likely reply: ${mv(h.pred,'a')}`;
  t += `<br><span class="muted small">This looks two moves ahead. It is a guide, not a guarantee.</span>`;
  return t;
}

function karimNuke(col){
  if(S.nukeUsed[col]) return false;
  const opp = other(col);
  const targets = [];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = S.board[r][c];
    if(p && p.c===opp && p.t!=='K') targets.push({r,c,v:VAL[p.t]});
  }
  if(!targets.length) return false;
  targets.sort((a,b) => b.v - a.v);
  const t = targets[0];
  S.nukeUsed[col] = true;
  S.board[t.r][t.c] = null;
  S.fx = [{r:t.r, c:t.c, k:'nuke'}];
  say('nuke');
  S.log.push(`☢ Karim nuked ${sqName(t.r,t.c)}!`);
  S.turn = other(col);
  afterTurn();
  return true;
}

function karimFreeze(col){
  const opp = other(col);
  if(S.freezeTurns[opp] > 0) return false;
  S.freezeTurns[opp] = 1;
  say('freeze');
  S.log.push(`❄ ${BOTS[S.bot] ? BOTS[S.bot].name : 'Player'} froze the King for 1 move!`);
  S.turn = other(col);
  afterTurn();
  return true;
}

function karimDiceOfDoom(col){
  if(S.diceUsed[col]) return false;
  S.diceUsed[col] = true;
  const opp = other(col);
  const roll = Math.floor(Math.random() * 6) + 1;
  const targets = [];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = S.board[r][c];
    if(p && p.c===opp && p.t!=='K') targets.push({r,c});
  }
  for(let i=targets.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [targets[i], targets[j]] = [targets[j], targets[i]];
  }
  const killCount = Math.min(roll, targets.length);
  const fx = [];
  for(let i=0;i<killCount;i++){
    const t = targets[i];
    S.board[t.r][t.c] = null;
    fx.push({r:t.r, c:t.c, k:'nuke'});
  }
  S.fx = fx;
  say('dice');
  S.log.push(`🎲 Dice of Doom rolled ${roll}! ${killCount} piece(s) destroyed.`);
  S.turn = other(col);
  afterTurn();
  return true;
}

function domainExpansion(){
  const col=S.turn, b=clone(S.board);
  S.expUsed[col]=true;
  const spots=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){ const p=b[r][c]; if(p && p.t!=='K') spots.push({r,c}); }
  for(let i=spots.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [spots[i],spots[j]]=[spots[j],spots[i]]; }
  const gone=spots.slice(0,4);
  for(const g of gone) removeAt(b,g.r,g.c);
  S.board=b;
  S.fx=gone.map(g => ({r:g.r,c:g.c,k:'boom'}));
  S.redFlag=true;
  S.log.push('Sukuna: DOMAIN EXPANSION. The board turns red and four pieces vanish.');
  say('domainExp');
  S.turn=other(col);
  afterTurn();
}
function sukunaDomain(row){
  const col=S.turn, b=clone(S.board);
  S.domainUsed[col]=true;
  const fx=[];
  for(let c=0;c<8;c++){ if(b[row][c] && b[row][c].t!=='K'){ b[row][c]=null; } fx.push({r:row,c,k:'boom'}); }
  S.board=b; S.fx=fx;
  S.log.push(`Sukuna: Malevolent Shrine on row ${8-row}`);
  say('domain');
  S.turn=other(col);
  afterTurn();
}
function summon(col){
  const empty=[];
  for(let r=0;r<2;r++) for(let c=0;c<8;c++) if(!S.board[r][c]) empty.push({r,c});
  if(!empty.length) return false;
  const pick = empty[Math.floor(Math.random()*empty.length)];
  const t = ['N','B','R'][Math.floor(Math.random()*3)];
  const b = clone(S.board);
  b[pick.r][pick.c] = {t, c:col, m:false};
  S.board=b; S.fx=[{r:pick.r,c:pick.c,k:'boom'}];
  S.last={fr:pick.r,fc:pick.c,tr:pick.r,tc:pick.c};
  S.log.push(`ChatGPT summons a ${{N:'Knight',B:'Bishop',R:'Rook'}[t]} on ${sqName(pick.r,pick.c)}`);
  say('summon');
  S.turn=other(col);
  afterTurn();
  return true;
}

/* ---------- drawing ---------- */

/* ---------- BOSS MECHANICS: BLUNDER & DRUNK MAGNUS ---------- */
function triggerBlunderFakeWin(){
  if(S.fakeWinRunning) return;
  S.fakeWinRunning = true;
  const botCol = colorOf(2), playerCol = colorOf(1);
  const overlay = document.createElement('div');
  overlay.className = 'blunder-overlay';
  overlay.innerHTML = '<h1>YOU DID IT</h1><p>Checkmate...?</p>';
  document.body.appendChild(overlay);

  setTimeout(() => {
    document.body.classList.add('screen-shake');
    const crack = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    crack.setAttribute('class', 'blunder-crack-svg');
    crack.setAttribute('viewBox', '0 0 100 100');
    crack.setAttribute('preserveAspectRatio', 'none');
    crack.innerHTML = '<path d="M50 50 L18 8 L32 0 M50 50 L82 14 L100 0 M50 50 L8 58 L0 86 M50 50 L92 68 L100 96 M50 50 L50 100 M50 50 L28 42 L0 36 M50 50 L74 44 L100 30" stroke="#ffffff" stroke-width="0.7" fill="none" opacity="0.95"/>';
    document.body.appendChild(crack);
  }, 1400);

  setTimeout(() => {
    overlay.remove();
    document.body.classList.remove('screen-shake');
    const oldCrack = document.querySelector('.blunder-crack-svg');
    if(oldCrack) oldCrack.remove();
    let kp = null;
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p = S.board[r][c];
      if(!p) continue;
      if(p.c===playerCol && p.t==='K') kp = {r,c};
      else if(p.c===playerCol) S.board[r][c] = null;
    }
    if(kp){
      for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
        if(dr===0 && dc===0) continue;
        const nr=kp.r+dr, nc=kp.c+dc;
        if(inB(nr,nc)) S.board[nr][nc] = {t:'Q', c:botCol, m:true, hearts:2};
      }
      render();
      setTimeout(() => {
        if(kp && S.board[kp.r][kp.c]) S.board[kp.r][kp.c] = null;
        S.fakeWinRunning = false;
        S.log.push('The King of Blunder: YOU THOUGHT YOU WON? HAHA!');
        endMatch(botCol, 'fake-out annihilation');
      }, 1500);
    } else {
      S.fakeWinRunning = false;
      endMatch(botCol, 'fake-out annihilation');
    }
  }, 2700);
}

function blunderPostPlayerMove(mv, col){
  if(S.type!=='bot' || S.bot!=='blunder' || col!==colorOf(1) || S.noPowers) return false;
  const botCol = colorOf(2);
  const p = S.board[mv.tr][mv.tc];
  // If player blundered/sacrificed a non-king piece onto an attacked square -> convert into bot pawn
  if(p && p.c===col && p.t!=='K' && attacked(S.board, mv.tr, mv.tc, botCol)){
    S.board[mv.tr][mv.tc] = {t:'P', c:botCol, m:true, kills:0};
    S.fx = [{r:mv.tr, c:mv.tc, k:'boom'}];
    S.log.push(`The King of Blunder stole your ${NAME[p.t]} at ${sqName(mv.tr,mv.tc)} and turned it into his pawn!`);
    say('bad');
    return true;
  }
  return false;
}

function drunkMagnusPostBotMove(botCol){
  if(S.type!=='bot' || S.bot!=='drunk' || S.noPowers) return;
  // 1. Shuffle two non-king bot pieces
  const botPcs = [];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p = S.board[r][c];
    if(p && p.c===botCol && p.t!=='K' && !p.isCoin) botPcs.push({r,c});
  }
  if(botPcs.length>=2){
    const i = Math.floor(Math.random()*botPcs.length);
    let j = Math.floor(Math.random()*botPcs.length);
    if(i===j) j = (j+1)%botPcs.length;
    const a=botPcs[i], b=botPcs[j];
    const tmp = S.board[a.r][a.c];
    S.board[a.r][a.c] = S.board[b.r][b.c];
    S.board[b.r][b.c] = tmp;
  }
  // 2. Ensure a Coin Piece exists occasionally
  const hasCoin = S.board.some(row => row.some(p => p && p.isCoin));
  if(!hasCoin && S.botTurns>=2){
    const empty = [];
    for(let r=2;r<6;r++) for(let c=0;c<8;c++) if(!S.board[r][c]) empty.push({r,c});
    if(empty.length){
      const sp = empty[Math.floor(Math.random()*empty.length)];
      S.board[sp.r][sp.c] = {t:'P', c:botCol, m:true, isCoin:true};
      S.log.push(`Drunk Magnus dropped a golden Coin Piece on ${sqName(sp.r,sp.c)}!`);
    }
  }
  // 3. Make a player piece drunk for 2 turns
  if(S.botTurns%3===0){
    const pp = [];
    for(let r=0;r<8;r++) for(let c=0;c<8;c++){
      const p = S.board[r][c];
      if(p && p.c===other(botCol) && p.t!=='K' && !p.drunkTurns) pp.push({r,c});
    }
    if(pp.length){
      const t = pp[Math.floor(Math.random()*pp.length)];
      S.board[t.r][t.c].drunkTurns = 2;
      S.log.push(`Drunk Magnus made your ${NAME[S.board[t.r][t.c].t]} at ${sqName(t.r,t.c)} drunk for 2 turns!`);
    }
  }
  say(Math.random()<0.45 ? 'joke' : 'ok');
}

function render(){
  renderBoard(); renderPanel();
  if(S.fx.length){
    clearTimeout(S.fxTimer);
    S.fxTimer = setTimeout(() => { S.fx=[]; renderBoard(); }, 650);
  }
}
function renderBoard(){
  const b=S.board;
  const tgt = S.teleMode ? S.teleTargets : (S.spawnMode ? spawnTargets().map(t => ({tr:t.r,tc:t.c})) : S.targets);
  const kSq = S.inCheck ? kingPos(b,S.turn) : null;
  const bz = (S.blastMode && S.hover) ? zone(S.hover.r,S.hover.c) : [];
  let html='';
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const p=b[r][c];
    const cls=['sq', (r+c)%2 ? 'dark' : 'light'];
    if(S.sel && S.sel.r===r && S.sel.c===c) cls.push('sel');
    if(S.last && ((S.last.fr===r && S.last.fc===c) || (S.last.tr===r && S.last.tc===c))) cls.push('last');
    if(kSq && kSq.r===r && kSq.c===c) cls.push('check');
    if(bz.some(z => z.r===r && z.c===c)) cls.push('blast');
    if(tgt.some(m => m.tr===r && m.tc===c)) cls.push(p ? 'cap' : 'legal');
    if(S.help && S.help.mine){
      const hm=S.help.mine, pr=S.help.pred;
      if(hm.fr===r && hm.fc===c) cls.push('help-from');
      if(hm.tr===r && hm.tc===c) cls.push('help-to');
      if(pr && pr.fr===r && pr.fc===c) cls.push('pred-from');
      if(pr && pr.tr===r && pr.tc===c) cls.push('pred-to');
    }
    const fx = S.fx.find(f => f.r===r && f.c===c);
    if(fx){ cls.push('fx'); if(fx.k==='laser') cls.push('laser'); if(fx.k==='nuke') cls.push('nuke'); }
    if(p && p.t==='K' && S.freezeTurns && S.freezeTurns[p.c] > 0) cls.push('frozen');
    let inner='<span class="num67">67</span>';
    if(c===0) inner += `<span class="coord k">${8-r}</span>`;
    if(r===7) inner += `<span class="coord f">${'abcdefgh'[c]}</span>`;
    if(p){
      if(p.isCoin){
        inner += `<span class="pc ${p.c}"><span class="coin-piece">$</span></span>`;
      } else {
        const up = p.c!=='n' && UPG[upOf(p.c)] && UPG[upOf(p.c)].type===p.t ? '<span class="up">✦</span>' : '';
        const g67 = p.t==='K' && S.guards67 && S.guards67[p.c] ? '<span class="guard67">67</span>' : '';
        const hBadge = p.hearts && p.hearts>0 ? `<span class="heart-badge">❤${p.hearts}</span>` : '';
        const kBadge = p.t==='P' && p.kills ? `<span class="kill-badge">${p.kills}/3</span>` : '';
        const dCls = p.drunkTurns && p.drunkTurns>0 ? ' drunk-pc' : '';
        inner += `<span class="pc ${p.c}${dCls}">${pieceSVG(p.t,p.c)}${up}${g67}${hBadge}${kBadge}</span>`;
      }
    }
    html += `<div class="${cls.join(' ')}" data-r="${r}" data-c="${c}">${inner}</div>`;
  }
  boardEl.innerHTML = html;
  boardEl.classList.toggle('red', !!S.redFlag);
  drawHelp();
}
function avatarHTML(p){
  if(S.type==='bot' && p===2) return {bg:BOTS[S.bot].color, inner:botSVG(S.bot)};
  if(S.type==='local') return {bg: p===1 ? SAVE.profile.color : '#5c5955', inner: p===1 ? 'P1' : 'P2'};
  if(p===S.me) return {bg:SAVE.profile.color, inner:esc((SAVE.profile.name||'P')[0].toUpperCase())};
  return {bg:'#5c5955', inner:'F'};
}
function barHTML(p){
  const col=colorOf(p), av=avatarHTML(p), up=S.players[p].active;
  const subs = [col==='w' ? 'White' : 'Black'];
  if(up) subs.push(UPG[up].name);
  if(S.type==='bot' && p===2) subs.push(`Elo ${BOTS[S.bot].rating}`);
  subs.push(`${S.players[p].score} win${S.players[p].score===1?'':'s'}`);
  return `<div class="avatar" style="background:${av.bg}">${av.inner}</div>
    <div><div class="name">${esc(S.players[p].name)}</div><div class="sub">${subs.join(' · ')}</div></div>`;
}
function renderPanel(){
  const actor = S.players[pOf(S.turn)].name;
  const colName = S.turn==='w' ? 'White' : 'Black';
  let msg;
  if(S.over) msg = resultText();
  else if(S.teleMode) msg = `${actor} is checkmated, but the king can teleport once. Click a safe empty square.`;
  else if(S.blastMode) msg = 'Pick a centre square. Everything in the 3×3 goes, except kings.';
  else if(S.type==='local' || canAct(S.turn)) msg = `${actor}, your move (${colName})${S.inCheck?' · Check!':''}`;
  else msg = `${actor} is thinking…${S.inCheck?' (check)':''}`;
  if(S.hint && !S.rebirth) msg = S.hint;
  else if(S.pmode==='rod' && !S.rebirth) msg = 'Click a rival piece to reel it out.';
  if(S.rebirth){
    const mine = isMySeat(S.rebirth.owner) && !isBotSeat(S.rebirth.owner);
    msg = mine ? 'Your pawn fell. Choose a piece to rise in its place.' : `${S.players[pOf(S.rebirth.owner)].name} is choosing a piece to rise…`;
  }
  $('#status').textContent = msg;
  const hp=$('#helpPanel'), hb=$('#helpBtn');
  const helpOn = !!S.help && !S.over;
  hp.classList.toggle('d-none', !helpOn);
  $('#helpBox').innerHTML = helpText();
  hb.classList.toggle('d-none', S.over || !canAct(S.turn) || S.rebirth || S.busy || S.teleMode || S.pmode);
  hb.textContent = helpOn ? 'Hide help' : 'Help me';
  $('#rebirthModal').classList.toggle('d-none', !(S.rebirth && isMySeat(S.rebirth.owner) && !isBotSeat(S.rebirth.owner)));
  $('#matchInfo').textContent = `Match ${S.matchNo} · ${MODES[S.mode].name}${S.ranked?' · Ranked':''}${S.noPowers?' · No powers':''}`;
  const bb = $('#blastBtn');
  bb.classList.toggle('d-none', !(S.blast[S.turn] && !S.over && !S.teleMode && canAct(S.turn)));
  bb.textContent = S.blastMode ? 'Cancel blast' : 'Use blast (3×3)';
  const pw=powerOf(S.turn), pb=$('#powerBtn');
  const showPower = !!pw && canAct(S.turn) && !S.over && !S.teleMode && !S.rebirth && !S.busy && (powerLeft(S.turn)>0 || S.pmode);
  pb.classList.toggle('d-none', !showPower);
  pb.textContent = S.pmode ? 'Cancel' : ({domain:'Domain Expansion', rod:`Fishing rod (${powerLeft(S.turn)} left)`, swap:'Piece swap'})[pw] || '';
  const sb = $('#spawnBtn');
  sb.classList.toggle('d-none', !(!S.noPowers && canAct(S.turn) && !S.over && !S.teleMode && !S.rebirth));
  sb.textContent = S.spawnMode ? 'Cancel summon' : 'Summon rook';
  $('#resignBtn').classList.toggle('d-none', S.over);
  $('#rematchBtn').classList.toggle('d-none', !S.over);
  const top = S.type==='local' ? 2 : (S.me===1 ? 2 : 1);
  const bottom = S.type==='local' ? 1 : S.me;
  $('#topBar').innerHTML = barHTML(top);
  $('#bottomBar').innerHTML = barHTML(bottom);
  $('#log').innerHTML = S.log.map(t => `<div>${esc(t)}</div>`).join('');
  $('#log').scrollTop = $('#log').scrollHeight;
}

/* ---------- home, play, settings ---------- */
function renderHome(){
  const p=SAVE.profile, rate = SAVE.games ? Math.round(SAVE.wins/SAVE.games*100) : 0;
  $('#homeProfile').innerHTML = `<div class="avatar" style="background:${p.color};width:64px;height:64px;font-size:26px">${esc((p.name||'P')[0].toUpperCase())}</div>
    <div><div style="font-weight:800;font-size:20px">${esc(p.name)}</div><div class="muted">Rating ${SAVE.rating}</div><div class="muted small">${SAVE.wins} W · ${SAVE.losses} L · ${SAVE.draws} D</div></div>`;
  const stats = [['Pieces broken',SAVE.broke],['Games played',SAVE.games],['Win rate',rate+'%'],['Ranked record',`${SAVE.ranked.w}W ${SAVE.ranked.l}L`]];
  $('#homeStats').innerHTML = stats.map(([k,v]) => `<div class="ccard"><div class="muted small">${k}</div><div class="big">${v}</div></div>`).join('');
}
let selBot='levy', selMode='classic';
function renderPlay(){
  $('#rankedRating').textContent = SAVE.rating;
  const on = !!SAVE.noPowers;
  $('#npToggle').textContent = on ? 'On' : 'Off';
  $('#npToggle').style.background = on ? 'var(--green)' : '';
  $('#npDesc').textContent = on ? 'Plain chess for you and every bot. No upgrades, summons, rebirths or bot tricks.' : 'Off: upgrades, summons and the bots\' tricks are on.';
  $('#botPick').innerHTML = Object.entries(BOTS).map(([k,b]) => `
    <div class="ccard pick ${selBot===k?'sel':''}" data-bot="${k}">
      <div class="crow" style="flex-wrap:nowrap;gap:12px"><div class="avatar" style="background:${b.color}">${botSVG(k)}</div>
      <div><b>${b.name}</b><div class="muted small">Elo ${b.rating}</div></div></div>
      <div class="muted small" style="margin-top:10px">${b.desc}</div>
    </div>`).join('');
  $('#modePick').innerHTML = Object.entries(MODES).map(([k,m]) => `
    <div class="ccard pick ${selMode===k?'sel':''}" data-mode="${k}">
      <b>${m.name}</b><div class="muted small" style="margin-top:6px">${m.desc}</div>
    </div>`).join('');
  $('#startBot').textContent = `Play vs ${BOTS[selBot].name}`;
}
function renderSettings(){
  const p=SAVE.profile;
  $('#profName').value = p.name;
  $('#setAvatar').style.background = p.color;
  $('#setAvatar').textContent = (p.name||'P')[0].toUpperCase();
  $('#swatches').innerHTML = ['#81b64c','#e8b44a','#4a90c2','#c2506b','#8a6fd1','#5c5955'].map(c =>
    `<span class="swatch ${p.color===c?'sel':''}" data-color="${c}" style="background:${c}"></span>`).join('');
  const rate = SAVE.games ? Math.round(SAVE.wins/SAVE.games*100) : 0;
  $('#setStats').innerHTML = [['Rating',SAVE.rating],['Pieces broken',SAVE.broke],['Wins',SAVE.wins],['Losses',SAVE.losses],['Draws',SAVE.draws],['Win rate',rate+'%']]
    .map(([k,v]) => `<div class="ccard"><div class="muted small">${k}</div><div class="big">${v}</div></div>`).join('');
  $('#histBody').innerHTML = SAVE.history.length ? SAVE.history.slice(0,40).map(h => {
    const d = new Date(h.t).toLocaleDateString();
    const label = {w:'Win',l:'Loss',d:'Draw'}[h.res];
    return `<tr><td>${esc(h.opp)}</td><td>${esc(h.mode)}${h.ranked?' · ranked':''}</td><td>${label}</td><td>${h.broke}</td><td>${h.rating!==undefined?h.rating:''} <span class="muted small">${d}</span></td></tr>`;
  }).join('') : '<tr><td colspan="5" class="muted">No games yet. Your history shows up here after your first match.</td></tr>';
  $('#botBody').innerHTML = Object.entries(BOTS).map(([k,b]) => {
    const r = SAVE.bots[k] || {w:0,l:0,d:0};
    return `<tr><td>${b.name}</td><td>${r.w}</td><td>${r.l}</td><td>${r.d}</td></tr>`;
  }).join('');
  $('#backup').value = JSON.stringify(SAVE);
}

/* ---------- online (friend over the internet) ---------- */
let peer=null, conn=null, pendingMode='classic';
function lobbyMsg(t){ $('#lobbyMsg').textContent = t; }
function closeNet(){
  try{ if(conn) conn.close(); }catch(e){}
  try{ if(peer) peer.destroy(); }catch(e){}
  conn=null; peer=null;
}
function net(msg){ if(S.type==='online' && conn && conn.open) conn.send(msg); }
function wire(){
  conn.on('data', handleRemote);
  conn.on('close', () => {
    if(S.inGame && S.type==='online' && !S.over){ S.log.push('Your friend left the game.'); S.over=true; render(); }
    lobbyMsg('The connection closed.');
  });
}
function randCode(){ const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for(let i=0;i<5;i++) s+=a[Math.floor(Math.random()*a.length)]; return s; }
function createRoom(){
  if(typeof Peer==='undefined'){ lobbyMsg('Online play needs an internet connection. Try again when you are online.'); return; }
  closeNet();
  const code = randCode();
  pendingMode = selMode;
  peer = new Peer('cp-'+code);
  peer.on('open', () => { $('#roomCode').textContent = code; lobbyMsg('Share this code with your friend. Waiting for them to join…'); });
  peer.on('connection', c => {
    conn = c; wire();
    conn.on('open', () => {
      enterGame({type:'online', mode:pendingMode, me:1});
      net({a:'start', mode:S.mode, np:S.noPowers});
    });
  });
  peer.on('error', e => lobbyMsg('Could not open the room (' + e.type + '). Try a new room.'));
}
function joinRoom(){
  if(typeof Peer==='undefined'){ lobbyMsg('Online play needs an internet connection. Try again when you are online.'); return; }
  const code = $('#joinCode').value.trim().toUpperCase();
  if(code.length<5){ lobbyMsg('Type the 5-letter room code first.'); return; }
  closeNet();
  peer = new Peer();
  peer.on('open', () => {
    conn = peer.connect('cp-'+code, {reliable:true});
    wire();
    conn.on('open', () => lobbyMsg('Connected. Waiting for the host to start…'));
  });
  peer.on('error', e => lobbyMsg('Could not join (' + e.type + '). Check the code.'));
}
function handleRemote(msg){
  try{
    switch(msg.a){
      case 'start':
        S.mode = msg.mode;
        if(S.inGame && S.type==='online'){ S.noPowers=!!msg.np; startMatch(); }
        else enterGame({type:'online', mode:msg.mode, me:2, noPowers:!!msg.np});
        break;
      case 'move': if(!S.over && S.turn!==colorOf(S.me)) playMove(msg.mv); break;
      case 'blast': if(!S.over && S.turn!==colorOf(S.me)){ S.blastMode=true; fireBlast(msg.r,msg.c); } break;
      case 'tele': if(!S.over && S.teleMode && S.turn!==colorOf(S.me)) doTeleport(msg.r,msg.c); break;
      case 'pick': setPending(msg.p, msg.id); render(); break;
      case 'resign': if(!S.over) endMatch(colorOf(S.me),'resignation'); break;
      case 'spawn': if(!S.over && S.turn!==colorOf(S.me)) spawnRook(msg.r,msg.c); break;
      case 'pdom': if(!S.over && S.turn!==colorOf(S.me) && powerOf(S.turn)==='domain') powerDomain(); break;
      case 'prod': if(!S.over && S.turn!==colorOf(S.me) && powerOf(S.turn)==='rod') powerRod(msg.r,msg.c); break;
      case 'pswap': if(!S.over && S.turn!==colorOf(S.me) && powerOf(S.turn)==='swap') powerSwapApply(msg.from,msg.to); break;
      case 'rebirth': if(S.rebirth) resolveRebirth(msg.t); break;
      case 'rematch': if(S.over && S.me===1){ startMatch(); net({a:'start', mode:S.mode, np:S.noPowers}); } break;
    }
  }catch(e){ console.error(e); }
}

/* ---------- wiring ---------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if(g){ go(g.dataset.go); return; }
  const rk = e.target.closest('[data-ranked]');
  if(rk){ enterGame({type:'bot', bot:rk.dataset.ranked, mode:'classic', ranked:true, me:1}); return; }
  const bp = e.target.closest('[data-bot]');
  if(bp){ selBot=bp.dataset.bot; renderPlay(); return; }
  const mp = e.target.closest('[data-mode]');
  if(mp && mp.closest('#modePick')){ selMode=mp.dataset.mode; renderPlay(); return; }
  const sw = e.target.closest('[data-color]');
  if(sw){ SAVE.profile.color = sw.dataset.color; save(); renderSettings(); return; }
});
boardEl.addEventListener('click', e => {
  const sq = e.target.closest('.sq'); if(sq) onSquare(+sq.dataset.r, +sq.dataset.c);
});
boardEl.addEventListener('mouseover', e => {
  if(!S.blastMode) return;
  const sq = e.target.closest('.sq'); if(!sq) return;
  const r=+sq.dataset.r, c=+sq.dataset.c;
  if(S.hover && S.hover.r===r && S.hover.c===c) return;
  S.hover={r,c}; renderBoard();
});
$('#startBot').addEventListener('click', () => enterGame({type:'bot', bot:selBot, mode:selMode, me:1}));
$('#npToggle').addEventListener('click', () => { SAVE.noPowers = !SAVE.noPowers; save(); renderPlay(); });
$('#startLocal').addEventListener('click', () => enterGame({type:'local', mode:selMode, me:1}));
$('#createRoom').addEventListener('click', createRoom);
$('#joinRoom').addEventListener('click', joinRoom);
$('#blastBtn').addEventListener('click', toggleBlast);
$('#spawnBtn').addEventListener('click', toggleSpawn);
$('#powerBtn').addEventListener('click', powerButton);
$('#helpBtn').addEventListener('click', () => { if(S.help){ S.help=null; render(); } else getHelp(); });
$('#resignBtn').addEventListener('click', resign);
$('#rematchBtn').addEventListener('click', rematch);
$('#saveProfile').addEventListener('click', () => {
  SAVE.profile.name = $('#profName').value.trim().slice(0,16) || 'Player';
  save(); $('#profMsg').textContent = 'Saved.'; renderSettings();
});
let clearArmed=false;
$('#clearHist').addEventListener('click', () => {
  if(!clearArmed){ clearArmed=true; $('#clearMsg').textContent = 'Click again to clear your history and stats.'; return; }
  clearArmed=false;
  Object.assign(SAVE, DEFAULT(), {profile:SAVE.profile});
  save(); $('#clearMsg').textContent = 'History cleared.'; renderSettings();
});
$('#restoreBtn').addEventListener('click', () => {
  try{
    const txt = $('#backup').value.trim();
    if(!txt || txt===JSON.stringify(SAVE)){ $('#restoreMsg').textContent = 'Paste a backup into the box first.'; return; }
    SAVE = loadSave(txt); save(); $('#restoreMsg').textContent = 'Restored.'; renderSettings();
  }catch(e){ $('#restoreMsg').textContent = 'That does not look like a backup.'; }
});

/* start */
renderPlay();
renderHome();
