import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {encrypt,decrypt,hex,unhex} from '../dist/ascon.js';
const vectors=JSON.parse(readFileSync(new URL('./ascon-c-kat.json',import.meta.url)));
test('Mã hóa và giải mã toàn bộ vector tham chiếu độc lập',()=>{
  assert.ok(vectors.length>500);
  for(const {Count,Key,Nonce,PT,AD,CT} of vectors) {
    const common={key:unhex(Key),nonce:unhex(Nonce),aad:unhex(AD)};
    const {ciphertext,tag}=encrypt({...common,plaintext:unhex(PT)});
    assert.equal(hex(ciphertext)+hex(tag),CT,'KAT '+Count);
    const decoded=decrypt({...common,ciphertext,tag});
    assert.equal(decoded.valid,true,'KAT '+Count);
    assert.equal(hex(decoded.plaintext),PT,'KAT '+Count);
  }
});
const key=new Uint8Array(16), nonce=new Uint8Array(16);
for(const length of [0,15,16,17,32]) test('Bước vết và từ chối sửa gói, P='+length,()=>{
  const aad=Uint8Array.of(1,2,3,4,5),plaintext=Uint8Array.from({length},(_,i)=>i);
  const common={key,nonce,aad,trace:true};
  const sent=encrypt({...common,plaintext});
  const received=decrypt({...common,ciphertext:sent.ciphertext,tag:sent.tag});
  const data=r=>r.steps.filter(s=>s.phase==='data');
  assert.deepEqual(data(sent).map(s=>s.after),data(received).map(s=>s.after));
  assert.equal(data(sent).at(-1).block[length%16],1);
  assert.equal(data(sent).filter(s=>s.layers).length,Math.floor(length/16));
  assert.equal(sent.ciphertext.length,length);
  const original={...common,ciphertext:sent.ciphertext,tag:sent.tag};
  for(const field of ['aad','nonce','ciphertext','tag']) {
    if(!original[field].length) continue;
    const bytes=original[field].slice();
    bytes[0]^=1;
    const result=decrypt({...original,[field]:bytes});
    assert.equal(result.valid,false);
    assert.equal(result.plaintext,null);
  }
});
