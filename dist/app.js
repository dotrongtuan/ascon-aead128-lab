import {encrypt,decrypt,hex,unhex,wordHex} from './ascon.js';

const $ = id => document.getElementById(id);
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const phases = {init:'Khởi tạo',aad:'Dữ liệu liên kết',data:'Xử lý khối',final:'Kết thúc'};
const names = {nonce:'Nonce N',aad:'Dữ liệu liên kết A',ciphertext:'Bản mã C',tag:'Thẻ T'};
const maxBytes = 1024;
const used = new Map();
let session, packet, receiver;
let encIndex=0, decIndex=0;
let timer;
const grouped = bytes => hex(bytes).match(/../g)?.join(' ') || '∅';
function page(id) {
  stop();
  document.querySelectorAll('.screen').forEach(el => {el.hidden=el.id!==id;});
  document.querySelectorAll('[data-page]').forEach(el => {
    if(el.dataset.page===id) el.setAttribute('aria-current','page');
    else el.removeAttribute('aria-current');
  });
}
function stop() {
  clearInterval(timer);
  timer=undefined;
  document.querySelectorAll('[data-play]').forEach(b => {b.textContent='Phát';});
}
function decodeField(input,mode) {
  const bytes=$(mode).value==='Hex'?unhex($(input).value):encoder.encode($(input).value);
  if(bytes.length>maxBytes) throw new Error('Mỗi trường A và P nhận tối đa '+maxBytes+' byte.');
  return bytes;
}
function count() {
  for(const [letter,input] of [['a','aad'],['p','plain']]) {
    try {
      const bytes=decodeField(input,letter+'-mode');
      $(letter+'-count').textContent=bytes.length+' byte · Hex '+grouped(bytes);
    } catch(error) {$(letter+'-count').textContent=error.message;}
  }
}
function preset() {
  const choice=$('preset').value;
  $('key').value='000102030405060708090A0B0C0D0E0F';
  $('nonce').value=choice==='17'?'202122232425262728292A2B2C2D2E2F':choice==='empty'?'303132333435363738393A3B3C3D3E3F':'101112131415161718191A1B1C1D1E1F';
  $('a-mode').value=$('p-mode').value='UTF-8';
  $('aad').value=choice==='empty'?'':'ID=07';
  $('plain').value=choice==='empty'?'':'TEMP=27.50C;OK=1'+(choice==='17'?'!':'');
  count();
}
function markWord(word,previous) {
  const now=wordHex(word), old=wordHex(previous);
  return now.match(/../g).map((part,i)=>part===old.slice(i*2,i*2+2)?part:'<span class="changed">'+part+'</span>').join('');
}
function stateTable(before,after) {
  return '<table class="states"><thead><tr><th scope="col">Từ</th><th scope="col">Trước</th><th scope="col">Sau</th></tr></thead><tbody>'+
    after.map((w,i)=>'<tr><th scope="row" class="'+(i<2?'rate':'cap')+'">S'+i+'</th><td class="word">'+wordHex(before[i])+'</td><td class="word">'+markWord(w,before[i])+'</td></tr>').join('')+'</tbody></table>';
}
function stateList(words,other=words) {
  return words.map((w,i)=>'<div class="mono"><b class="'+(i<2?'rate':'cap')+'">S'+i+'</b> '+markWord(w,other[i])+'</div>').join('');
}
function blocks(label,bytes) {
  const count=Math.floor(bytes.length/16);
  const rows=Array.from({length:count},(_,i)=>'<p>'+label+i+' · 16 byte</p><code>'+grouped(bytes.slice(i*16,i*16+16))+'</code>');
  rows.push('<p>Phần dư '+label+' · '+(bytes.length%16)+' byte</p><code>'+grouped(bytes.slice(count*16))+'</code>');
  return rows.join('');
}
function rounds(layers) {
  if(!layers) return '';
  return '<section class="rounds"><h3>Vòng hoán vị</h3>'+layers.map((layer,i)=>'<details><summary>Vòng '+(i+1)+' · hằng số 0x'+layer.rc.toString(16).toUpperCase()+'</summary><div class="round-layout">'+[
    ['Hằng số vòng',layer.constant,layer.before],['S-box',layer.sub,layer.constant],['Khuếch tán',layer.after,layer.sub]
  ].map(([label,values,prev])=>'<div class="panel"><h3>'+label+'</h3>'+stateList(values,prev)+'</div>').join('')+
  '</div><label>Vị trí bit của S-box <input data-bit type="number" min="0" max="63" value="0"></label><p data-bit-result></p></details>').join('')+'</section>';
}
function renderTrace(isDec) {
  const host=$(isDec?'dec-trace':'enc-trace');
  const result=isDec?receiver:session?.result;
  if(!result) {host.replaceChildren();return;}
  const {steps}=result;
  const index=isDec?decIndex:encIndex;
  const step=steps[index];
  const activePacket=isDec?packet:{...session.inputs,ciphertext:result.ciphertext,tag:result.tag};
  const data=isDec?activePacket.ciphertext:session.inputs.plaintext;
  const displayed=steps.slice(0,index+1).reduce((size,entry)=>entry.cipherBytes ?? size,0);
  const comparable=isDec && step.phase==='data' && !step.layers;
  const dataIndex=steps.slice(0,index+1).filter(entry=>entry.phase==='data'&&entry.block).length-1;
  const other=comparable?session.result.steps.filter(entry=>entry.phase==='data'&&entry.block)[dataIndex]:null;
  const match=other&&other.after.every((word,i)=>word===step.after[i]);
  host.innerHTML='<div class="phases">'+Object.entries(phases).map(([phase,label])=>'<button data-phase="'+phase+'" class="'+(phase===step.phase?'active':'')+'">'+label+'</button>').join('')+'</div>'+
    '<div class="panel trace-panel"><div class="controls"><button data-prev '+(index===0?'disabled':'')+'>Bước trước</button><button data-next '+(index===steps.length-1?'disabled':'')+'>Bước tiếp</button><button data-play>'+(timer?'Dừng':'Phát')+'</button><input data-slider aria-label="Bước mô phỏng" type="range" min="0" max="'+(steps.length-1)+'" value="'+index+'"><b>'+(index+1)+' / '+steps.length+'</b></div></div>'+
    '<div class="trace-columns"><div class="panel"><h3>Khối đầu vào</h3><div class="data-group">'+blocks('A',activePacket.aad)+blocks(isDec?'C':'P',data)+'</div></div>'+
    '<div class="panel state-panel"><div class="trace-detail"><small>'+phases[step.phase]+'</small><h3>'+step.title+'</h3><p>'+step.detail+'</p></div><div class="trace-heading"><small class="rate">Rate · S₀–S₁</small><small class="cap">Capacity · S₂–S₄</small></div>'+
    stateTable(step.before,step.after)+'<small>Hex của từ 64 bit. Byte tô vàng đã thay đổi.</small>'+rounds(step.layers)+'</div>'+
    '<div class="panel"><h3>Thao tác và đầu ra</h3>'+
    (step.block?'<p>'+(step.padded?'Khối đã đệm':'Khối dữ liệu')+'</p><code>'+grouped(step.block)+'</code>':'')+
    '<p>'+(isDec?'Bản mã đã xử lý':'Bản mã đã xuất')+' · '+displayed+' byte</p><code>'+grouped(activePacket.ciphertext.slice(0,displayed))+'</code>'+
    (step.tagReady?'<p>'+(isDec?'Thẻ tính lại T′':'Thẻ T')+'</p><code>'+grouped(isDec?result.calculated:result.tag)+'</code>':'')+
    (step.verdict!==undefined?'<p class="'+(step.verdict?'ok':'bad')+'">'+(step.verdict?'Hai thẻ khớp':'Hai thẻ khác nhau')+'</p>':'')+
    '</div></div>'+
    (other?'<div class="panel comparison"><h3>Đối chiếu trạng thái sau cập nhật khối</h3><p class="'+(match?'ok':'bad')+'">'+(match?'Hai trạng thái trùng nhau.':'Hai trạng thái đang khác nhau.')+'</p><div class="grid"><div><h3>Bên gửi</h3>'+stateList(other.after)+'</div><div><h3>Bên nhận</h3>'+stateList(step.after,other.after)+'</div></div></div>':'');
  function go(to) {
    const bounded=Math.max(0,Math.min(steps.length-1,to));
    if(isDec) decIndex=bounded;
    else encIndex=bounded;
    renderTrace(isDec);
  }
  host.querySelector('[data-prev]').onclick=()=>{stop();go(index-1);host.querySelector('[data-prev]:not(:disabled), [data-next]:not(:disabled)')?.focus();};
  host.querySelector('[data-next]').onclick=()=>{stop();go(index+1);(host.querySelector('[data-next]:not(:disabled)')??host.querySelector('[data-prev]')).focus();};
  host.querySelector('[data-slider]').onchange=event=>{stop();go(Number(event.target.value));host.querySelector('[data-slider]').focus();};
  host.querySelectorAll('[data-phase]').forEach(button=>button.onclick=()=>{
    stop();go(steps.findIndex(entry=>entry.phase===button.dataset.phase));
    host.querySelector('[data-phase="'+button.dataset.phase+'"]').focus();
  });
  host.querySelector('[data-play]').onclick=()=>{
    if(timer) {stop();return;}
    timer=setInterval(()=>{
      const current=isDec?decIndex:encIndex;
      if(current>=steps.length-1) {stop();return;}
      go(current+1);
    },700);
    if(index===steps.length-1) go(0);
    else host.querySelector('[data-play]').textContent='Dừng';
  };
  host.querySelectorAll('[data-bit]').forEach((input,i)=>{
    const layer=step.layers[i];
    const explain=()=>{
      const bit=Number(input.value);
      if(!input.value||!Number.isInteger(bit)||bit<0||bit>63) {
        input.nextElementSibling.textContent='Chọn vị trí từ 0 đến 63.';
        return;
      }
      const column=words=>words.map(w=>String((w>>BigInt(bit))&1n)).join(' ');
      input.nextElementSibling.textContent='S₀ đến S₄: '+column(layer.constant)+' → '+column(layer.sub);
    };
    input.oninput=explain;
    explain();
  });
}
function resetReceiver() {
  stop();
  receiver=undefined;
  decIndex=0;
  $('receipt').replaceChildren();
  renderTrace(true);
}
function showPacket() {
  $('packet').innerHTML=Object.entries(names).map(([field,label])=>'<div><small>'+label+'</small><code>'+grouped(packet[field])+'</code></div>').join('');
}
function openReceiver() {
  if(!session) return;
  if(!packet) {
    const {nonce,aad}=session.inputs;
    const {ciphertext,tag}=session.result;
    packet={nonce:nonce.slice(),aad:aad.slice(),ciphertext:ciphertext.slice(),tag:tag.slice()};
    showPacket();
  }
  page('receive');
}
$('setup-form').onsubmit=event=>{
  event.preventDefault();
  try {
    const inputs={key:unhex($('key').value),nonce:unhex($('nonce').value),aad:decodeField('aad','a-mode'),plaintext:decodeField('plain','p-mode')};
    const id=hex(inputs.key)+hex(inputs.nonce), contents=hex(inputs.aad)+':'+hex(inputs.plaintext);
    if(used.has(id) && used.get(id)!==contents) throw new Error('Cặp K và N đã dùng cho bản tin khác trong phiên. Chọn Sinh nonce mới.');
    const result=encrypt({...inputs,trace:true});
    used.set(id,contents);
    session={inputs,result};
    packet=undefined; encIndex=0;
    resetReceiver();
    $('tamper-msg').textContent='';
    $('setup-msg').className='';
    $('setup-msg').textContent='Chỉ dùng dữ liệu mẫu trong phòng thực hành.';
    ['encrypt','receive'].forEach(id=>document.querySelector('[data-page="'+id+'"]').disabled=false);
    page('encrypt');renderTrace(false);
  } catch(error) {
    $('setup-msg').className='bad';
    $('setup-msg').textContent=error.message;
  }
};
$('send').onclick=openReceiver;
$('verify').onclick=()=>{
  const result=decrypt({key:session.inputs.key,...packet,trace:true});
  resetReceiver();
  receiver=result;
  $('receipt').innerHTML='<div class="receipt"><strong class="'+(result.valid?'ok':'bad')+'">'+(result.valid?'Xác thực thành công':'Xác thực thất bại')+'</strong>'+
    (result.valid?'<p id="verified-plain"></p><code>'+grouped(result.plaintext)+'</code>':'<p>Thẻ tính lại khác thẻ nhận. Bản rõ bị giữ kín.</p>')+'</div>';
  if(result.valid) $('verified-plain').textContent=result.plaintext.length?'UTF-8: '+decoder.decode(result.plaintext):'Bản rõ rỗng.';
  renderTrace(true);
};
$('flip').onclick=()=>{
  const field=$('field').value, idx=Number($('offset').value), bytes=packet[field];
  if(!$('offset').value||!Number.isInteger(idx)||idx<0||idx>=bytes.length) {
    $('tamper-msg').textContent=bytes.length?'Vị trí phải từ 0 đến '+(bytes.length-1)+'.':'Trường rỗng. Hãy chọn trường khác.';
    return;
  }
  const prev=hex(bytes.slice(idx,idx+1));
  bytes[idx]^=1;
  resetReceiver();showPacket();
  $('tamper-msg').textContent=names[field]+' · byte '+idx+' đổi từ '+prev+' thành '+hex(bytes.slice(idx,idx+1))+'. Chạy xác thực để xem kết quả.';
};
$('restore').onclick=()=>{packet=undefined;resetReceiver();openReceiver();$('tamper-msg').textContent='Đã khôi phục gói tin gốc.';};
$('random').onclick=()=>{$('nonce').value=hex(crypto.getRandomValues(new Uint8Array(16)));$('setup-msg').className='';$('setup-msg').textContent='Đã sinh nonce mới.';};
$('preset').onchange=preset;
['aad','plain','a-mode','p-mode'].forEach(id=>$(id).addEventListener('input',count));
document.querySelectorAll('[data-page]').forEach(button=>{
  const id=button.dataset.page;
  button.disabled=['encrypt','receive'].includes(id);
  button.onclick=()=>id==='receive'?openReceiver():page(id);
});
const questions=[
  ['Với P dài 16 byte, khối đệm cuối sinh bao nhiêu byte bản mã?',['0 byte','1 byte','16 byte'],0,'Phần dư rỗng nên khối đệm chỉ cập nhật trạng thái.'],
  ['Nếu đổi mã thiết bị trong A và giữ nguyên C, T, bài demo cho kết quả gì?',['Xác thực thành công','Xác thực thất bại','Thẻ không được kiểm tra'],1,'A tham gia vào trạng thái dùng để tính lại thẻ.'],
  ['Trước p[8], bên nhận đưa giá trị nào vào rate sau khi xử lý khối đầy?',['Pᵢ','K','Cᵢ'],2,'Rate sau XOR của bên gửi chính là Cᵢ.']
];
$('quiz-form').innerHTML=questions.map(([q,options],i)=>'<fieldset><legend>'+(i+1)+'. '+q+'</legend>'+options.map((option,j)=>'<label><input type="radio" name="q'+i+'" value="'+j+'" required>'+option+'</label>').join('')+'<p id="answer-'+i+'"></p></fieldset>').join('')+'<button class="primary">Chấm bài</button><p id="score" role="status"></p>';
$('quiz-form').onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(event.target);
  let score=0;
  questions.forEach(([,options,answer,why],i)=>{
    const correct=Number(data.get('q'+i))===answer;
    score+=Number(correct);
    const target=$('answer-'+i);
    target.className=correct?'ok':'bad';
    target.textContent=(correct?'Đúng. ':'Đáp án: '+options[answer]+'. ')+why;
  });
  $('score').textContent='Kết quả '+score+' / '+questions.length;
};
preset();page('setup');
if('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.())
  navigator.serviceWorker.register('./sw.js').catch(error=>console.warn('Offline:',error.message));
