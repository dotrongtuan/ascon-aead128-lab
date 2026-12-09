// Ascon-AEAD128, NIST SP 800-232 §3–4. Byte-aligned educational implementation.
const MASK = (1n << 64n) - 1n;
const IV = 0x00001000808c0001n;
const RC = [0xf0n,0xe1n,0xd2n,0xc3n,0xb4n,0xa5n,0x96n,0x87n,0x78n,0x69n,0x5an,0x4bn];
const SHIFTS = [[19,28],[61,39],[1,6],[10,17],[7,41]];
const rotate = (word,n) => (word >> BigInt(n)) | ((word << BigInt(64-n)) & MASK);
export const hex = bytes => Array.from(bytes,b => b.toString(16).padStart(2,'0')).join('').toUpperCase();
export const wordHex = word => word.toString(16).padStart(16,'0').toUpperCase();
export function unhex(text) {
  const compact = text.replace(/\s/g,'');
  if (!/^(?:[0-9a-f]{2})*$/i.test(compact)) throw new Error('Hex phải gồm các cặp ký tự 0–9, A–F.');
  return Uint8Array.from(compact.match(/../g) ?? [], x => Number.parseInt(x,16));
}
function load(bytes, offset) {
  let word = 0n;
  for (let i=0;i<8;i++) word |= BigInt(bytes[offset+i] ?? 0) << BigInt(8*i);
  return word;
}
function store(word, bytes, offset, length=8) {
  for (let i=0;i<length;i++) bytes[offset+i] = Number((word >> BigInt(8*i)) & 255n);
}
function substitute(s) {
  let [a,b,c,d,e] = s;
  a ^= e; e ^= d; c ^= b;
  const x = [a,b,c,d,e];
  const [u,v,w,y,z] = x.map((word,i) => word ^ ((~x[(i+1)%5]) & x[(i+2)%5]));
  return [u^z,v^u,w^MASK,y^w,z];
}
function pad(block) {
  const padded = new Uint8Array(16);
  padded.set(block);
  padded[block.length] = 1;
  return padded;
}
function xorRate(s, bytes) {
  s[0] ^= load(bytes,0);
  s[1] ^= load(bytes,8);
}
function readRate(s) {
  const out = new Uint8Array(16);
  store(s[0],out,0);
  store(s[1],out,8);
  return out;
}
function xorBytes(a,b) {
  return a.map((byte,i) => byte ^ b[i]);
}
function requireLength(bytes, length, label) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== length) throw new Error(label+' phải dài '+length+' byte.');
}
export function encrypt({key,nonce,aad,plaintext,trace=false}) {
  return run({key,nonce,aad,input:plaintext,trace});
}
export function decrypt({key,nonce,aad,ciphertext,tag,trace=false}) {
  requireLength(tag,16,'Thẻ T');
  return run({key,nonce,aad,input:ciphertext,tag,trace});
}
function run({key,nonce,aad,input,tag,trace}) {
  requireLength(key,16,'Khóa K');
  requireLength(nonce,16,'Nonce N');
  const decoding = tag !== undefined;
  const [k0,k1] = [load(key,0),load(key,8)];
  const s = [0n,0n,0n,0n,0n];
  const output = new Uint8Array(input.length);
  const steps = [];
  let phase = 'init';
  function step(title,detail,operation) {
    const before = trace ? [...s] : null;
    const extra = operation();
    if(trace) steps.push({phase,title,detail,before,after:[...s],...extra});
  }
  function permute(rounds) {
    step('Hoán vị p['+rounds+']','Cập nhật cả năm từ trạng thái.',() => {
      const layers = [];
      for (let i=12-rounds;i<12;i++) {
        const before = trace ? [...s] : null;
        s[2] ^= RC[i];
        const constant = trace ? [...s] : null;
        const sub = substitute(s);
        for(let j=0;j<5;j++) {
          const [a,b] = SHIFTS[j];
          s[j] = sub[j] ^ rotate(sub[j],a) ^ rotate(sub[j],b);
        }
        if(trace) layers.push({round:i+1,rc:RC[i],before,constant,sub,after:[...s]});
      }
      return trace ? {layers} : undefined;
    });
  }
  step('Nạp IV, K và N','S₀ nhận IV. S₁–S₂ nhận khóa. S₃–S₄ nhận nonce.',() => {
    s.splice(0,5,IV,k0,k1,load(nonce,0),load(nonce,8));
  });
  permute(12);
  step('XOR khóa sau khởi tạo','S₃ ⊕ K₀ và S₄ ⊕ K₁.',() => {s[3]^=k0; s[4]^=k1;});
  phase = 'aad';
  function absorb(block,padded,index) {
    step('Hấp thụ khối A'+index,padded?'XOR khối đệm của A vào rate.':'XOR khối đầy của A vào rate.',() => {
      xorRate(s,block);
      return trace ? {block,padded} : undefined;
    });
    permute(8);
  }
  if(aad.length) {
    const full = Math.floor(aad.length/16);
    for(let i=0;i<full;i++) absorb(aad.slice(i*16,i*16+16),false,i);
    absorb(pad(aad.slice(full*16)),true,full);
  }
  step('Lật bit phân miền','Lật bit 63 của S₄. A rỗng vẫn thực hiện bước này.',() => {s[4]^=1n<<63n;});
  phase = 'data';
  const full = Math.floor(input.length/16);
  for(let i=0;i<full;i++) {
    const block = input.slice(i*16,i*16+16);
    step((decoding?'Giải mã':'Mã hóa')+' khối '+i,decoding?'Pᵢ = R ⊕ Cᵢ. Gán R = Cᵢ trước p[8].':'R ← R ⊕ Pᵢ. Xuất Cᵢ = R trước p[8].',() => {
      if(decoding) {
        output.set(xorBytes(readRate(s),block),i*16);
        s[0]=load(block,0); s[1]=load(block,8);
      } else {
        xorRate(s,block);
        output.set(readRate(s),i*16);
      }
      return trace ? {block,cipherBytes:(i+1)*16} : undefined;
    });
    permute(8);
  }
  const tail = input.slice(full*16);
  step('Xử lý phần dư '+tail.length+' byte',decoding?
    'Khôi phục phần dư bằng XOR, thay các byte đầu của rate bằng bản mã và lật bit đệm kế tiếp.':
    'XOR phần dư đã đệm và xuất đúng '+tail.length+' byte bản mã. Chuyển thẳng sang tạo thẻ.',() => {
    let block;
    if(decoding) {
      const rate = readRate(s);
      output.set(xorBytes(rate.slice(0,tail.length),tail),full*16);
      rate.set(tail);
      rate[tail.length] ^= 1;
      s[0]=load(rate,0); s[1]=load(rate,8);
      block=tail;
    } else {
      block=pad(tail);
      xorRate(s,block);
      output.set(readRate(s).slice(0,tail.length),full*16);
    }
    return trace ? {block,padded:!decoding,cipherBytes:input.length} : undefined;
  });
  phase = 'final';
  step('XOR khóa trước kết thúc','S₂ ⊕ K₀ và S₃ ⊕ K₁.',() => {s[2]^=k0; s[3]^=k1;});
  permute(12);
  const calculated = new Uint8Array(16);
  step(decoding?'Tính thẻ T′':'Xuất thẻ T','Lấy (S₃ ‖ S₄) ⊕ K theo thứ tự byte little-endian.',() => {
    store(s[3]^k0,calculated,0);
    store(s[4]^k1,calculated,8);
    return {tagReady:true};
  });
  if(!decoding) return {ciphertext:output,tag:calculated,steps};
  let difference=0;
  for(let i=0;i<16;i++) difference |= tag[i]^calculated[i];
  const valid = difference===0;
  step('So sánh T′ và T','Chỉ trả bản rõ khi hai thẻ khớp.',() => ({tagReady:true,verdict:valid}));
  if(!valid) output.fill(0);
  return {valid,plaintext:valid?output:null,calculated,steps};
}
