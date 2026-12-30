// Small drawings of what is found in each room, made for UnitLens. Used on the floor plan and at the top of each room.
const drawing=(w,h,body)=>`<svg class="art" viewBox="0 0 ${w} ${h}" style="--w:${w/h}" aria-hidden="true" fill="none" stroke="#1b2333" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const plant=(x,y)=>`<g transform="translate(${x} ${y})"><g class="sway"><path fill="#3f9a5b" d="M13-20C13-34 9-44 1-50c-3 12 1 24 12 30Z"/><path fill="#56b06f" d="M13-20c0-14 5-24 13-29 3 13-2 24-13 29Z"/><path fill="#7cc68d" d="M13-20c-1-14 0-26 1-36 6 10 6 26-1 36Z"/></g><path fill="#c8674a" d="M2-20h23l-3 20H5Z"/></g>`;
const art={
liv:drawing(204,100,`<path d="M24 97V40M13 97h22"/><path class="glow" fill="#ffd95e" d="M18 14h13l7 27H11Z"/>
 <path d="M60 90v7M150 90v7"/><rect x="54" y="34" width="102" height="44" rx="11" fill="#3e6aa8"/><rect x="59" y="62" width="92" height="28" rx="5" fill="#6c9ad6"/><path d="M105 62v28"/><rect x="45" y="53" width="19" height="37" rx="8" fill="#4d7cbc"/><rect x="146" y="53" width="19" height="37" rx="8" fill="#4d7cbc"/><rect x="69" y="45" width="20" height="20" rx="4" fill="#f6c927" transform="rotate(-9 79 55)"/>${plant(174,97)}`),
kit:drawing(128,112,`<rect x="5" y="8" width="47" height="98" rx="6" fill="#eef2f7"/><path d="M5 44h47M13 24v11M13 52v20M12 106v3M45 106v3"/>
 <rect x="60" y="54" width="62" height="52" rx="4" fill="#c9d2de"/><path d="M60 67h62"/><rect x="69" y="74" width="44" height="24" rx="3" fill="#3b465c"/><circle cx="72" cy="60.500" r="1.600" fill="#1b2333"/><circle cx="82" cy="60.500" r="1.600" fill="#1b2333"/><circle cx="92" cy="60.500" r="1.600" fill="#1b2333"/>
 <path d="M68 40h-6M106 40h6"/><path fill="#d4513f" d="M68 35h38v13a6 6 0 0 1-6 6H74a6 6 0 0 1-6-6Z"/><path d="M65 35h44M87 35v-5"/><path class="rise" d="M79 24c-4-5 4-8 0-13"/><path class="rise late" d="M95 24c-4-5 4-8 0-13"/>`),
ent:drawing(112,116,`<rect x="8" y="8" width="56" height="102" rx="3" fill="#c0573e"/><rect x="17" y="18" width="38" height="30" rx="2" fill="#dc7a5e"/><rect x="17" y="60" width="38" height="38" rx="2" fill="#dc7a5e"/><circle cx="56" cy="55" r="3" fill="#f6c927"/>
 <path d="M72 26h36M90 26v7"/><g class="sway hang"><path fill="#f2b705" d="M90 33c-5 3-11 5-13 9l-4 26 8 2v16h18V70l8-2-4-26c-2-4-8-6-13-9Z"/><path d="M90 36v50M81 70v-16M99 70V54"/></g><path d="M4 111h104"/>`),
bat:drawing(148,104,`<path d="M124 48V24a9 9 0 0 0-18 0v5"/><path d="M100 30h12"/>
 <circle class="rise" cx="38" cy="32" r="5" fill="#fff"/><circle class="rise late" cx="54" cy="24" r="3.500" fill="#fff"/><g class="bob"><path fill="#f6c927" d="M66 45c0-7 5-9 9-9a8 8 0 1 1 13 4c6 0 9-2 11-3 1 7-3 11-9 11H73c-4 0-7-1-7-3Z"/><path fill="#ee8434" d="M71 31l-7 2 6 3Z"/><circle cx="77" cy="30" r="1" fill="#1b2333"/></g>
 <path fill="#fff" d="M12 53h122l-6 31a11 11 0 0 1-11 9H29a11 11 0 0 1-11-9Z"/><rect x="6" y="46" width="134" height="9" rx="4.500" fill="#fff"/><path d="M34 93l-4 8M112 93l4 8"/>`),
bed:drawing(168,100,`<rect x="12" y="24" width="102" height="66" rx="9" fill="#8a5a3b"/><rect x="20" y="42" width="40" height="24" rx="8" fill="#fff"/><rect x="66" y="42" width="40" height="24" rx="8" fill="#fff"/><path fill="#5d4fa8" d="M7 66c0-4 3-6 7-6h98c4 0 7 2 7 6v24H7Z"/><path d="M7 71h112" stroke="#fff"/><path d="M14 90v7M112 90v7"/>
 <rect x="128" y="62" width="33" height="32" rx="3" fill="#b67b50"/><path d="M128 77h33M142 70h5M142 85h5M144.500 62v-11"/><path class="glow" fill="#ffd95e" d="M138 32h13l6 19h-25Z"/>`),
lau:drawing(118,100,`<rect x="6" y="8" width="50" height="86" rx="6" fill="#fff"/><path d="M6 25h50"/><path d="M13 16.500h12"/><circle cx="46" cy="16.500" r="2.500" fill="#f2b705"/><circle cx="31" cy="58" r="19" fill="#d7dfe9"/><g class="spin"><circle cx="31" cy="58" r="13" fill="#5aa9c9"/><path d="M22 60c4-6 7-2 9-4s4-6 9-3M25 66c4-3 8 1 12-3" stroke="#fff"/></g>
 <rect x="64" y="50" width="48" height="44" rx="5" fill="#f6c927"/><path d="M72 62v22M82 62v22M94 62v22M104 62v22"/><path fill="#6c9ad6" d="M67 50c1-9 9-14 17-10 5-6 16-5 18 2 5 0 8 4 8 8Z"/><path d="M63 50h50"/>`),
bal:drawing(196,100,`<g class="glow"><circle cx="166" cy="20" r="11" fill="#ffd95e"/></g><path d="M4 46h188M4 92h188"/>${[14,34,54,74,94,114,134,154,174].map(x=>`<path d="M${x} 46v46"/>`).join('')}
 <path d="M70 97l7-23M118 97l-7-23"/><rect x="72" y="30" width="44" height="36" rx="6" fill="#ee8434"/><path d="M83 38v20M94 38v20M105 38v20"/><rect x="66" y="66" width="56" height="10" rx="4" fill="#d96d1f"/>${plant(26,97)}${plant(140,97)}`)
};
// A loaded apartment may use other names, such as Hallway or Bedroom 2.
const kinds=[['bat',/bath|washroom|toilet|powder/i],['bed',/bed/i],['kit',/kitchen/i],['lau',/laundry/i],['bal',/balcony|patio|terrace|deck/i],['ent',/entr|hall|foyer/i],['liv',/living|family|den\b|lounge/i]];
const kindOf=r=>planArea[r]||kinds.find(k=>k[1].test(r))?.[0];
const roomArt=r=>art[kindOf(r)]||'';
// The main object alone, for small sizes.
const closeUp={liv:'42 31 126 69',kit:'2 5 124 104',ent:'4 4 64 110',bat:'2 11 142 92',bed:'3 20 120 80',lau:'2 4 58 94',bal:'62 26 64 74'};
const roomIcon=r=>`<span class="roomicon">${!roomArt(r)?swatch(r):roomArt(r).replace('class="art"','').replace(/viewBox="[^"]*"/,`viewBox="${closeUp[kindOf(r)]}"`).replace(/stroke-width="2.6"/,'stroke-width="3.4"')}</span>`;
