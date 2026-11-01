/* Articulated vector interpretations of the two selected Vabes concepts. */
(() => {
  'use strict';
  const themes = Object.freeze([
    {id:'natural',ru:'Природная сова',en:'Natural owl',detailRu:'Классический образ Vabes',detailEn:'The original Vabes companion'},
    {id:'robot',ru:'Кибер-сова',en:'Cyber owl',detailRu:'Графит, титан и циан · без крыльев',detailEn:'Graphite, titanium and cyan · wingless'},
    {id:'hologram',ru:'Жемчужная голограмма',en:'Pearl hologram',detailRu:'Жемчужное оперение · световые грани',detailEn:'Pearl plumage · luminous feather edges'},
    {id:'hologram-classic',ru:'Световая голограмма',en:'Luminous hologram',detailRu:'Прежний образ · ясное лицо и световая шея',detailEn:'The earlier appearance · a clear face and luminous neck'}
  ]);
  const robot = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none" aria-hidden="true" class="vmt-art" data-material="titanium">
<defs>
  <linearGradient id="metal" x1="70" y1="50" x2="230" y2="230" gradientUnits="userSpaceOnUse"><stop stop-color="#fff9ed"/><stop offset=".25" stop-color="#e8e3db"/><stop offset=".53" stop-color="#a3a7ad"/><stop offset=".7" stop-color="#f1ebe1"/><stop offset="1" stop-color="#737a86"/></linearGradient>
  <linearGradient id="pearl" x1="95" y1="70" x2="215" y2="195" gradientUnits="userSpaceOnUse"><stop stop-color="#fffdf5"/><stop offset=".38" stop-color="#e5ded1"/><stop offset=".72" stop-color="#bcb9b3"/><stop offset="1" stop-color="#e3d9c8"/></linearGradient>
  <linearGradient id="graphite" x1="90" y1="80" x2="230" y2="253" gradientUnits="userSpaceOnUse"><stop stop-color="#69717c"/><stop offset=".25" stop-color="#343e4c"/><stop offset=".6" stop-color="#252d38"/><stop offset="1" stop-color="#0d1723"/></linearGradient>
  <linearGradient id="trim" x1="70" y1="70" x2="240" y2="250" gradientUnits="userSpaceOnUse"><stop stop-color="#fff2d2"/><stop offset=".3" stop-color="#c8a875"/><stop offset=".5" stop-color="#6b553e"/><stop offset=".66" stop-color="#f1d6a2"/><stop offset="1" stop-color="#9a7852"/></linearGradient>
  <radialGradient id="lens"><stop stop-color="#020d1b"/><stop offset=".47" stop-color="#061726"/><stop offset=".64" stop-color="#1bb6de"/><stop offset=".79" stop-color="#b4faff"/><stop offset=".89" stop-color="#167a9a"/><stop offset="1" stop-color="#071927"/></radialGradient>
  <radialGradient id="amber"><stop stop-color="#ffffdf"/><stop offset=".35" stop-color="#fff3a5"/><stop offset=".65" stop-color="#f2a943"/><stop offset="1" stop-color="#a56523"/></radialGradient>
  <radialGradient id="glass" cx=".3" cy=".1"><stop stop-color="#c3ebff" stop-opacity=".55"/><stop offset=".5" stop-color="#5686b6" stop-opacity=".03"/><stop offset="1" stop-color="#aeeeff" stop-opacity=".08"/></radialGradient>
  <filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="2.2"/></filter>
  <clipPath id="eye-left"><ellipse cx="111" cy="119" rx="33" ry="36"/></clipPath><clipPath id="eye-right"><ellipse cx="209" cy="119" rx="33" ry="36"/></clipPath>
</defs>
<ellipse data-part="shadow" cx="160" cy="279" rx="65" ry="6" fill="#08121e" opacity=".16"/>
<g data-part="feet-left"><path d="M112 247V262" stroke="url(#trim)" stroke-width="9"/><circle cx="112" cy="257" r="7" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/><path d="M109 263Q91 258 85 274Q95 278 105 271Q104 278 115 279Q125 275 122 270Q135 275 140 270Q137 260 119 262" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/><path d="M85 274Q83 266 91 264L96 273M109 277Q105 267 115 266Q121 268 119 276M129 272Q126 265 133 265" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.4"/></g>
<g data-part="feet-right"><path d="M207 247V262" stroke="url(#trim)" stroke-width="9"/><circle cx="207" cy="257" r="7" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/><path d="M202 263Q184 258 180 272Q190 277 200 271Q198 278 209 279Q219 277 218 271Q231 279 238 274Q235 262 215 262" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/><path d="M180 272Q181 265 187 264L192 273M204 277Q199 267 208 266Q215 267 213 276M229 274Q223 265 232 266L238 274" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.4"/></g>
<g data-part="torso">
  <path d="M103 163Q160 147 217 163Q244 184 235 217Q230 251 202 257Q158 265 114 254Q82 245 81 215Q75 180 103 163Z" fill="url(#graphite)" stroke="#0a1018" stroke-width="2"/>
  <path d="M104 164Q83 182 90 215Q92 238 113 249L130 209Z" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/>
  <path d="M216 164Q239 184 231 216Q228 239 208 250L190 210Z" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/>
  <path d="M106 174L130 208L117 249Q139 260 160 259Q181 259 204 250L189 208L214 174Q189 184 160 174Q132 184 106 174Z" fill="url(#graphite)" stroke="#69717b" stroke-width=".8"/>
  <path d="M112 168Q141 188 160 212Q178 187 208 169L184 218L160 243L136 220Z" fill="url(#trim)"/>
  <path d="M118 171Q142 187 160 202Q176 185 201 172L179 214L160 235L141 215Z" fill="url(#graphite)"/>
  <path d="M130 220Q142 232 147 254M190 220Q177 235 174 255M112 195Q104 215 109 229M208 195Q216 215 211 229" stroke="#8e969f" stroke-opacity=".24" stroke-width="1"/>
  <path d="M154 204L160 218L166 204L164 189H156Z" fill="#111a23" stroke="url(#trim)" stroke-width="1.6"/>
  <circle data-part="core-halo" cx="160" cy="213" r="12" fill="#ffce6b" opacity=".25" filter="url(#glow)"/>
  <circle cx="160" cy="213" r="10" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2"/><circle data-part="core" cx="160" cy="213" r="6.5" fill="url(#amber)"/>
  <path d="M160 228V235" stroke="#ffe0a0" stroke-width="2" stroke-linecap="round"/>
  <path d="M102 170Q90 181 90 195M214 169Q227 178 229 191" stroke="#fff3db" stroke-opacity=".65" stroke-width="1.2"/>
</g>
<g data-part="head-lift"><g data-part="head-yaw"><g data-part="head">
  <path d="M74 73L65 30Q94 38 108 58M213 59Q238 36 265 47L248 83" fill="url(#graphite)" stroke="url(#trim)" stroke-width="2.3"/>
  <path d="M77 47L81 63M246 58L235 69" stroke="#80ecff" stroke-width="3" stroke-linecap="round"/>
  <path d="M67 68Q95 41 147 47Q191 34 229 59Q267 81 266 122Q265 159 232 178Q201 196 160 190Q117 197 84 177Q50 157 53 117Q52 87 67 68Z" fill="url(#graphite)" stroke="#111924" stroke-width="3"/>
  <path d="M67 76Q99 55 136 72L161 102L184 72Q220 53 252 78Q275 112 250 153Q223 180 160 183Q96 181 69 154Q45 118 67 76Z" fill="url(#pearl)" stroke="url(#trim)" stroke-width="2"/>
  <path d="M65 86Q81 58 108 59Q135 59 160 82Q182 53 210 55Q237 56 254 79Q219 60 187 90L160 115L134 89Q100 64 65 86Z" fill="url(#metal)" stroke="url(#trim)" stroke-width="1.4"/>
  <path d="M139 51Q167 41 196 49L183 72L161 92L144 76Z" fill="url(#graphite)" stroke="#77808c" stroke-width=".7"/>
  <path d="M78 84Q110 71 137 90M183 88Q215 68 244 84" stroke="#fff5dc" stroke-opacity=".75" stroke-width="1.5"/>
  <g data-part="brow-left"><path d="M72 87Q106 70 140 88" stroke="url(#trim)" stroke-width="4" stroke-linecap="round"/></g>
  <g data-part="brow-right"><path d="M180 88Q213 70 248 87" stroke="url(#trim)" stroke-width="4" stroke-linecap="round"/></g>
  <ellipse cx="111" cy="119" rx="41" ry="44" fill="url(#trim)"/><ellipse cx="209" cy="119" rx="41" ry="44" fill="url(#trim)"/>
  <ellipse cx="111" cy="119" rx="37.5" ry="40.5" fill="#07131d" stroke="#adb8bd" stroke-width="1"/><ellipse cx="209" cy="119" rx="37.5" ry="40.5" fill="#07131d" stroke="#adb8bd" stroke-width="1"/>
  <g data-part="eye-left" clip-path="url(#eye-left)"><g data-part="gaze-left"><ellipse cx="111" cy="120" rx="32.7" ry="35.5" fill="url(#lens)"/><ellipse cx="111" cy="120" rx="26" ry="29" stroke="#92edff" stroke-width="2.2" stroke-dasharray=".65 2.5"/><ellipse cx="111" cy="120" rx="19" ry="22" fill="#031321" stroke="#20718c" stroke-width="1.2"/><ellipse cx="113" cy="121" rx="11" ry="15" fill="#000812"/><path d="M89 103Q97 84 115 88L124 101L109 106Z" fill="#b5dbff" opacity=".7"/><circle cx="122" cy="111" r="3.3" fill="#f2ffff"/><circle cx="105" cy="126" r="1.8" fill="#6be4f9"/></g><ellipse cx="111" cy="119" rx="33" ry="36" fill="url(#glass)"/></g>
  <g data-part="eye-right" clip-path="url(#eye-right)"><g data-part="gaze-right"><ellipse cx="209" cy="120" rx="32.7" ry="35.5" fill="url(#lens)"/><ellipse cx="209" cy="120" rx="26" ry="29" stroke="#92edff" stroke-width="2.2" stroke-dasharray=".65 2.5"/><ellipse cx="209" cy="120" rx="19" ry="22" fill="#031321" stroke="#20718c" stroke-width="1.2"/><ellipse cx="207" cy="121" rx="11" ry="15" fill="#000812"/><path d="M187 103Q195 84 213 88L222 101L207 106Z" fill="#b5dbff" opacity=".7"/><circle cx="220" cy="111" r="3.3" fill="#f2ffff"/><circle cx="203" cy="126" r="1.8" fill="#6be4f9"/></g><ellipse cx="209" cy="119" rx="33" ry="36" fill="url(#glass)"/></g>
  <g data-part="lid-left" opacity="0"><ellipse cx="111" cy="119" rx="34" ry="37" fill="url(#graphite)"/><path d="M80 123Q110 134 142 123" stroke="#78e9ff" stroke-width="1.5"/></g>
  <g data-part="lid-right" opacity="0"><ellipse cx="209" cy="119" rx="34" ry="37" fill="url(#graphite)"/><path d="M178 123Q209 134 240 123" stroke="#78e9ff" stroke-width="1.5"/></g>
  <ellipse data-part="mouth" cx="160" cy="155" rx="7" ry="9" fill="#0a1420" opacity="0"/><path data-part="jaw" d="M152 151L160 159L168 151L160 168Z" fill="url(#trim)"/><g data-part="beak"><path d="M160 126Q175 134 171 145L160 165L149 145Q144 134 160 126Z" fill="url(#trim)" stroke="#71604b" stroke-width="1.2"/><path d="M160 129L160 159L152 142Z" fill="#fff0c8"/><path d="M162 141L170 137L164 154Z" fill="#3b332c"/></g>
  <path d="M160 165V181M82 158L102 173M238 158L218 173" stroke="#6f6b66" stroke-opacity=".5" stroke-width=".8"/>
  <path d="M86 172L98 176M234 172L222 176" stroke="#f4bd69" stroke-width="2.4" stroke-linecap="round"/>
</g></g></g></svg>`;

  function hologram() {
    // The face, feather hierarchy and talons remain readable without an aura.
    const eye = (cx,side) => {
      const outline=`M${cx-31} 113C${cx-24} 94 ${cx-4} 89 ${cx+13} 99Q${cx+29} 107 ${cx+30} 122C${cx+24} 144 ${cx-8} 150 ${cx-24} 133Q${cx-31} 125 ${cx-31} 113Z`;
      const lash=side==='left'?`M${cx-30} 111Q${cx-37} 108 ${cx-39} 101M${cx-26} 105Q${cx-33} 100 ${cx-33} 96`:`M${cx+29} 112Q${cx+36} 108 ${cx+38} 101M${cx+24} 105Q${cx+31} 100 ${cx+32} 96`;
      return `<path d="${outline}" fill="#263052" stroke="#544d87" stroke-width="2.1"/>
 <g data-part="eye-${side}" clip-path="url(#eye-${side})"><path d="${outline}" fill="url(#eye-white)"/>
  <g data-part="gaze-${side}"><ellipse cx="${cx}" cy="120" rx="23.5" ry="28" fill="url(#iris)"/>
   <ellipse cx="${cx}" cy="121" rx="13.3" ry="20" fill="#111a3e"/><ellipse cx="${cx+1}" cy="122" rx="10" ry="16.8" fill="#080e29"/>
   <path d="M${cx-19} 127Q${cx-12} 144 ${cx+3} 144" stroke="#b1fcff" stroke-opacity=".8" stroke-width="1.4" stroke-linecap="round"/>
   <ellipse cx="${cx-7}" cy="107" rx="5.2" ry="6.5" fill="#f8ffff" transform="rotate(28 ${cx-7} 107)"/><circle cx="${cx+8}" cy="129" r="2.1" fill="#c5eaff"/>
  </g></g>
 <path d="M${cx-31} 113C${cx-24} 94 ${cx-4} 89 ${cx+13} 99Q${cx+25} 105 ${cx+30} 118" stroke="#343257" stroke-width="3.1" stroke-linecap="round"/>
 <path d="${lash}" stroke="#49416d" stroke-width="1.8" stroke-linecap="round"/>
 <g data-part="lid-${side}" opacity="0"><path d="${outline}" fill="url(#face-pearl)"/><path d="M${cx-29} 115Q${cx} 139 ${cx+28} 118" stroke="#504477" stroke-width="2.7" stroke-linecap="round"/></g>`;
    };
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none" aria-hidden="true" class="vmt-art" data-material="spectral-plumage" data-design="hologram-v3">
<defs>
 <linearGradient id="plumage" x1="103" y1="58" x2="220" y2="261" gradientUnits="userSpaceOnUse"><stop stop-color="#b7c4f5"/><stop offset=".32" stop-color="#746caa"/><stop offset=".7" stop-color="#524a84"/><stop offset="1" stop-color="#283e65"/></linearGradient>
 <linearGradient id="breast" x1="126" y1="165" x2="185" y2="260" gradientUnits="userSpaceOnUse"><stop stop-color="#edf6ff"/><stop offset=".32" stop-color="#c7c7ee"/><stop offset=".72" stop-color="#9797cf"/><stop offset="1" stop-color="#6d7fb3"/></linearGradient>
 <linearGradient id="wing" x1="99" y1="172" x2="129" y2="263" gradientUnits="userSpaceOnUse"><stop stop-color="#9ca6d8"/><stop offset=".35" stop-color="#6e66a5"/><stop offset=".8" stop-color="#3c426f"/><stop offset="1" stop-color="#6caac7" stop-opacity=".7"/></linearGradient>
 <linearGradient id="wing-light" x1="105" y1="177" x2="127" y2="246" gradientUnits="userSpaceOnUse"><stop stop-color="#e2e6ff"/><stop offset=".55" stop-color="#a8a3dc"/><stop offset="1" stop-color="#72d8ee" stop-opacity=".64"/></linearGradient>
 <linearGradient id="feather" x1="148" y1="174" x2="166" y2="260" gradientUnits="userSpaceOnUse"><stop stop-color="#f2f7ff"/><stop offset=".53" stop-color="#d0d0f3"/><stop offset="1" stop-color="#9cace0" stop-opacity=".78"/></linearGradient>
 <linearGradient id="edge" x1="84" y1="55" x2="231" y2="251" gradientUnits="userSpaceOnUse"><stop stop-color="#a7ecf9"/><stop offset=".35" stop-color="#e8e9ff"/><stop offset=".66" stop-color="#c2acff"/><stop offset="1" stop-color="#75e1f3"/></linearGradient>
 <linearGradient id="face-pearl" x1="111" y1="74" x2="181" y2="168" gradientUnits="userSpaceOnUse"><stop stop-color="#fafaff"/><stop offset=".38" stop-color="#e6e9ff"/><stop offset=".77" stop-color="#c8caf0"/><stop offset="1" stop-color="#a5b6db"/></linearGradient>
 <linearGradient id="face-shade" x1="95" y1="86" x2="151" y2="168" gradientUnits="userSpaceOnUse"><stop stop-color="#dceef9"/><stop offset=".6" stop-color="#c3c1eb"/><stop offset="1" stop-color="#9f9ecb"/></linearGradient>
 <linearGradient id="crest" x1="94" y1="40" x2="148" y2="111" gradientUnits="userSpaceOnUse"><stop stop-color="#e9ffff" stop-opacity=".78"/><stop offset=".4" stop-color="#a5cef4"/><stop offset=".7" stop-color="#a799e0"/><stop offset="1" stop-color="#706b9e"/></linearGradient>
 <linearGradient id="eye-white" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#e8ddfa"/><stop offset="1" stop-color="#c1d6ef"/></linearGradient>
 <radialGradient id="iris" cx=".43" cy=".37" r=".64"><stop stop-color="#0d1740"/><stop offset=".49" stop-color="#263f7b"/><stop offset=".63" stop-color="#5c7ed1"/><stop offset=".81" stop-color="#71deef"/><stop offset=".93" stop-color="#b4eff8"/><stop offset="1" stop-color="#5876b3"/></radialGradient>
 <linearGradient id="beak-crystal" x1="151" y1="132" x2="170" y2="155" gradientUnits="userSpaceOnUse"><stop stop-color="#f3ffff"/><stop offset=".4" stop-color="#9aeaf1"/><stop offset="1" stop-color="#638cb3"/></linearGradient>
 <linearGradient id="talon" x1="125" y1="260" x2="135" y2="280" gradientUnits="userSpaceOnUse"><stop stop-color="#d7e5f7"/><stop offset=".5" stop-color="#a4aed4"/><stop offset="1" stop-color="#6c82ae"/></linearGradient>
 <filter id="light" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".9" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <clipPath id="eye-left"><path d="M82 113C89 94 109 89 126 99Q142 107 143 122C137 144 105 150 89 133Q82 125 82 113Z"/></clipPath>
 <clipPath id="eye-right"><path d="M176 113C183 94 203 89 220 99Q236 107 237 122C231 144 199 150 183 133Q176 125 176 113Z"/></clipPath>
</defs>
<g data-part="anchor-light"><ellipse cx="160" cy="279" rx="47" ry="3" fill="#727ca8" opacity=".25"/></g>
<g data-part="hover">
 <path d="M142 244Q137 265 143 273L160 263L178 273Q183 257 177 243" fill="url(#plumage)" stroke="#7776a5" stroke-width="1.1"/>
 <g data-part="feet-left"><path d="M127 256L126 269M136 258L135 270" stroke="#a6b9dc" stroke-width="4.1" stroke-linecap="round"/><path d="M128 269Q117 264 111 271Q108 277 111 280Q114 272 121 274L125 276Q123 268 131 268Q139 269 137 279Q142 275 140 271Q150 269 151 276Q155 269 146 267Q138 264 128 269Z" fill="url(#talon)" stroke="#68799f" stroke-width="1"/><path d="M113 270Q119 267 124 271M129 269Q134 268 135 273M142 268L147 270" stroke="#effaff" stroke-width="1" stroke-linecap="round"/></g>
 <g data-part="feet-right"><path d="M184 258L184 270M194 256L195 269" stroke="#a6b9dc" stroke-width="4.1" stroke-linecap="round"/><path d="M184 269Q174 264 168 269Q164 272 168 278Q168 272 176 273L181 276Q179 268 187 268Q195 269 194 279Q200 275 198 271Q209 269 209 280Q214 274 208 269Q198 264 190 268Z" fill="url(#talon)" stroke="#68799f" stroke-width="1"/><path d="M170 270Q175 267 180 271M184 269Q190 268 192 273M201 269L207 271" stroke="#effaff" stroke-width="1" stroke-linecap="round"/></g>
 <g data-part="torso">
  <path data-part="body-core" d="M122 154Q160 142 198 154C223 174 228 210 211 237Q192 261 160 267Q128 261 109 237C92 210 97 174 122 154Z" fill="url(#plumage)" stroke="#656693" stroke-width="1.6"/>
  <path data-part="body-shell" d="M128 163Q160 156 192 163Q211 195 193 230Q181 251 160 260Q139 251 127 230Q109 195 128 163Z" fill="url(#breast)" stroke="#c8cdf0" stroke-width=".9"/>
  <g data-part="wing-left">
   <path d="M121 163C100 159 86 179 88 204Q91 240 123 262Q123 232 137 202Q144 179 121 163Z" fill="url(#wing)" stroke="#5e6594" stroke-width="1.6"/>
   <path d="M117 170Q96 175 95 195Q108 196 127 180Q132 174 117 170Z" fill="url(#wing-light)" stroke="#d2d8f3" stroke-width=".85"/>
   <path d="M127 183Q109 195 96 194Q93 207 103 218Q111 210 126 202Q138 191 127 183Z" fill="url(#wing)" stroke="#c7c7ec" stroke-width=".8"/>
   <path d="M130 198Q116 208 103 215Q101 231 114 241Q116 223 128 214Q136 205 130 198Z" fill="url(#wing-light)" fill-opacity=".72" stroke="#b9c6eb" stroke-width=".8"/>
   <path d="M128 213Q117 226 114 238L123 258Q122 238 132 224Z" fill="url(#wing)" stroke="#92d2e4" stroke-width="1"/>
   <path d="M94 188Q88 221 115 249" stroke="#a0f2f9" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round"/>
   <path d="M107 178Q102 184 101 188M116 195L110 203M123 214L119 221" stroke="#e0eaff" stroke-opacity=".6" stroke-width=".9" stroke-linecap="round"/>
   <g data-part="wing-screen" opacity="0.18">
    <rect x="98" y="188" width="34" height="22" rx="3" fill="#a0f2f9" fill-opacity=".35" stroke="#d2d8f3" stroke-width=".8"/>
    <g data-part="wing-screen-content" clip-path="inset(0)">
     <path d="M102 194H128" stroke="#e0eaff" stroke-width="1.2" stroke-linecap="round"/>
     <path d="M102 199H120" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".85"/>
     <path d="M102 204H124" stroke="#e0eaff" stroke-width="1" stroke-linecap="round" opacity=".7"/>
     <path d="M124 206L128 203L128 209Z" fill="#7dffb2" stroke="#5ecf96" stroke-width=".6"/>
    </g>
   </g>
  </g>
  <g data-part="wing-right">
   <path d="M199 163C220 159 234 179 232 204Q229 240 197 262Q197 232 183 202Q176 179 199 163Z" fill="url(#wing)" stroke="#5e6594" stroke-width="1.6"/>
   <path d="M203 170Q224 175 225 195Q212 196 193 180Q188 174 203 170Z" fill="url(#wing-light)" stroke="#d2d8f3" stroke-width=".85"/>
   <path d="M193 183Q211 195 224 194Q227 207 217 218Q209 210 194 202Q182 191 193 183Z" fill="url(#wing)" stroke="#c7c7ec" stroke-width=".8"/>
   <path d="M190 198Q204 208 217 215Q219 231 206 241Q204 223 192 214Q184 205 190 198Z" fill="url(#wing-light)" fill-opacity=".72" stroke="#b9c6eb" stroke-width=".8"/>
   <path d="M192 213Q203 226 206 238L197 258Q198 238 188 224Z" fill="url(#wing)" stroke="#92d2e4" stroke-width="1"/>
   <path d="M226 188Q232 221 205 249" stroke="#a0f2f9" stroke-opacity=".8" stroke-width="1.2" stroke-linecap="round"/>
   <path d="M213 178Q218 184 219 188M204 195L210 203M197 214L201 221" stroke="#e0eaff" stroke-opacity=".6" stroke-width=".9" stroke-linecap="round"/>
  </g>
  <path d="M128 167Q146 161 160 173Q174 161 192 167L182 192Q169 190 160 202Q151 190 138 192Z" fill="url(#feather)" stroke="#b3b5df" stroke-width=".85"/>
  <path d="M134 190Q150 185 160 199Q171 185 186 190L178 214Q169 210 160 225Q151 210 142 214Z" fill="url(#feather)" stroke="#abaed9" stroke-width=".85"/>
  <path d="M141 214Q153 211 160 224Q168 211 179 214L173 237Q166 234 160 247Q154 234 147 237Z" fill="url(#feather)" stroke="#a6add8" stroke-width=".8"/>
  <path d="M149 238Q160 232 171 238L160 258Z" fill="url(#feather)" stroke="#a5b4df" stroke-width=".8"/>
  <path d="M144 171L151 185M176 171L169 185M146 197L152 208M174 197L168 208M153 221L156 231M167 221L164 231" stroke="#f9faff" stroke-opacity=".5" stroke-width=".9" stroke-linecap="round"/>
  <g data-part="accessory"><circle cx="160" cy="188" r="4.5" fill="none" stroke="#ffce6b" stroke-width="1.1" opacity=".85"/><path d="M160 184L162 190L160 192L158 190Z" fill="#ffce6b" fill-opacity=".55"/></g>
  <g data-part="light-segments" stroke="url(#edge)" stroke-linecap="round">
   <g data-part="segment-upper"><path d="M138 191Q150 188 160 201Q170 188 182 191" stroke-width="1.35"/></g>
   <g data-part="segment-lower"><path d="M147 236Q155 235 160 246Q165 235 173 236" stroke-width="1.2"/></g>
  </g>
  <g data-part="light-flow"><path d="M160 198L164 205L160 212L156 205Z" fill="#e3ffff" stroke="#7cdce9" stroke-width=".7"/><path d="M159 200L159 206" stroke="#fff" stroke-width=".9"/></g>
  <g data-part="signal-light" opacity="0" filter="url(#light)"><path d="M96 201Q100 227 119 248M224 201Q220 227 201 248M140 191Q151 190 160 201Q169 190 180 191" stroke="#b6f8ff" stroke-width="1.8" stroke-linecap="round"/></g>
 </g>
 <g data-part="head-lift"><g data-part="head-yaw"><g data-part="head">
  <path d="M86 77Q83 56 111 53Q135 44 160 57Q187 44 210 54Q238 58 236 79C254 109 244 143 221 159Q197 178 160 173Q124 178 99 159C74 142 66 108 86 77Z" fill="url(#plumage)" stroke="#64658f" stroke-width="1.8"/>
  <g data-part="crest-left">
   <path d="M107 76C77 79 64 56 67 31Q77 50 96 48Q123 49 132 69L113 79Z" fill="url(#crest)" stroke="#7da8cf" stroke-width="1.2"/>
   <path d="M114 71C91 65 84 49 83 38Q93 51 109 52Q123 54 132 69" fill="#b4d9f2" fill-opacity=".73" stroke="#d5faff" stroke-width="1"/>
   <path d="M68 33Q73 61 107 71M84 42Q94 60 118 66" stroke="#d4fbff" stroke-width="1.1" stroke-linecap="round"/>
  </g>
  <g data-part="crest-right">
   <path d="M213 76C242 74 255 49 250 23Q242 44 224 46Q202 49 190 69L207 79Z" fill="url(#crest)" stroke="#7da8cf" stroke-width="1.2"/>
   <path d="M207 70Q231 60 233 35Q221 51 211 52Q198 55 190 69" fill="#c5c5ed" fill-opacity=".82" stroke="#d4eaff" stroke-width="1"/>
   <path d="M249 27Q247 57 214 70M232 39Q224 59 201 67" stroke="#ccfaff" stroke-width="1.1" stroke-linecap="round"/>
  </g>
  <path d="M88 82Q105 61 130 75Q149 86 160 107Q170 85 191 74Q217 61 235 83C249 107 235 141 208 154Q181 167 160 169Q137 165 112 154C85 140 72 106 88 82Z" fill="url(#face-shade)" stroke="url(#edge)" stroke-width="1.4"/>
  <path d="M89 88Q106 67 129 81Q146 91 152 113L153 149Q131 162 109 148Q85 135 82 113Q80 99 89 88Z" fill="url(#face-pearl)"/>
  <path d="M231 88Q214 67 191 81Q174 91 168 113L167 149Q189 162 211 148Q235 135 238 113Q240 99 231 88Z" fill="url(#face-pearl)"/>
  <path d="M123 64Q144 53 160 67Q178 52 198 64Q183 64 172 90L160 117L148 90Q138 68 123 64Z" fill="url(#crest)" stroke="#b6bedf" stroke-width=".8"/>
  <path d="M143 67Q154 71 160 91Q165 72 177 67L160 109Z" fill="#d8e4f8" fill-opacity=".65"/>
  <path d="M84 103Q80 131 104 147L121 154M236 103Q240 131 216 147L199 154" stroke="#f0f5ff" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M97 148L104 159L119 159L128 167L144 165L160 173L176 165L192 167L201 159L216 159L223 148Q198 161 173 151L160 144L147 151Q122 161 97 148Z" fill="url(#face-shade)" stroke="#a7aed9" stroke-width=".8"/>
  <path d="M112 156L121 160M130 161L139 163M208 156L199 160M190 161L181 163" stroke="#e3edff" stroke-width="1" stroke-linecap="round"/>
  <g data-part="brow-left"><path d="M79 103Q94 80 117 86Q132 88 140 99Q112 84 94 98L83 108Z" fill="#9f9ac8"/><path d="M82 102Q105 80 134 95" stroke="#f7f6ff" stroke-width="1.5" stroke-linecap="round"/></g>
  <g data-part="brow-right"><path d="M241 103Q226 80 203 86Q188 88 180 99Q208 84 226 98L237 108Z" fill="#9f9ac8"/><path d="M238 102Q215 80 186 95" stroke="#f7f6ff" stroke-width="1.5" stroke-linecap="round"/></g>
  ${eye(113,'left')}
  ${eye(207,'right')}
  <ellipse data-part="mouth" cx="160" cy="153" rx="5" ry="6" fill="#494c78" opacity="0"/>
  <path data-part="jaw" d="M153 149L160 161L167 149" fill="#8ba6cd" stroke="#6c86ab" stroke-width=".7"/>
  <g data-part="beak"><path d="M160 126Q168 130 171 139L160 158L149 139Q151 130 160 126Z" fill="url(#beak-crystal)" stroke="#7d9fbd" stroke-width="1"/><path d="M160 129L159 152L152 138Z" fill="#f4ffff" fill-opacity=".8"/><path d="M161 132L168 139L162 150Z" fill="#6baac3" fill-opacity=".6"/><path d="M154 136L157 133" stroke="#fff" stroke-width="1" stroke-linecap="round"/></g>
  <g data-part="sparkle" filter="url(#light)"><path d="M78 69V74M75.5 71.5H80.5M234 57V62M231.5 59.5H236.5" stroke="#e0faff" stroke-width=".8"/><circle cx="218" cy="151" r="1.2" fill="#e1e0ff"/></g>
 </g></g></g>
</g></svg>`;
  }
  function hologramClassic() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none" aria-hidden="true" class="vmt-art" data-material="light-volume" data-design="hologram-classic-face-v2">
<defs>
 <linearGradient id="volume" x1="88" y1="72" x2="233" y2="244" gradientUnits="userSpaceOnUse"><stop stop-color="#72e9ff" stop-opacity=".36"/><stop offset=".4" stop-color="#6b8fff" stop-opacity=".19"/><stop offset=".7" stop-color="#bd7aff" stop-opacity=".28"/><stop offset="1" stop-color="#21d6fd" stop-opacity=".3"/></linearGradient>
 <linearGradient id="feather" x1="0" y1="0" x2=".6" y2="1"><stop stop-color="#56deff" stop-opacity=".08"/><stop offset=".65" stop-color="#a585fa" stop-opacity=".25"/><stop offset="1" stop-color="#d0f7ff" stop-opacity=".55"/></linearGradient>
 <linearGradient id="edge"><stop stop-color="#e9fcff"/><stop offset=".4" stop-color="#58d7ff"/><stop offset=".7" stop-color="#c6a6ff"/><stop offset="1" stop-color="#9ff5ff"/></linearGradient>
 <radialGradient id="face"><stop stop-color="#e1f6ff"/><stop offset=".75" stop-color="#bdcdef"/><stop offset="1" stop-color="#a1bce2"/></radialGradient>
 <radialGradient id="iris"><stop stop-color="#010f33"/><stop offset=".5" stop-color="#05245a"/><stop offset=".58" stop-color="#19a4e4"/><stop offset=".85" stop-color="#83f6ff"/><stop offset="1" stop-color="#2874c8"/></radialGradient>
 <radialGradient id="aura"><stop stop-color="#92dfff" stop-opacity=".18"/><stop offset="1" stop-color="#69d8ff" stop-opacity="0"/></radialGradient>
 <filter id="light" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
 <clipPath id="eye-left"><ellipse cx="113" cy="119" rx="29" ry="33"/></clipPath><clipPath id="eye-right"><ellipse cx="207" cy="119" rx="29" ry="33"/></clipPath>
 <clipPath id="body-clip"><path d="M110 151Q160 137 210 151Q245 185 233 222Q219 254 160 263Q103 254 87 224Q73 185 110 151Z"/></clipPath>

 <radialGradient id="body-density" cx=".38" cy=".2" r=".85"><stop stop-color="#74dfff" stop-opacity=".88"/><stop offset=".37" stop-color="#386fa9" stop-opacity=".9"/><stop offset=".72" stop-color="#4f4c91" stop-opacity=".88"/><stop offset="1" stop-color="#163f66" stop-opacity=".84"/></radialGradient>
 <linearGradient id="body-glass" x1="94" y1="167" x2="222" y2="257" gradientUnits="userSpaceOnUse"><stop stop-color="#a4efff" stop-opacity=".52"/><stop offset=".35" stop-color="#6eb9ee" stop-opacity=".16"/><stop offset=".7" stop-color="#c4a3ff" stop-opacity=".43"/><stop offset="1" stop-color="#76e8ff" stop-opacity=".58"/></linearGradient>
 <radialGradient id="lumen" cx=".4" cy=".32"><stop stop-color="#e2fcff"/><stop offset=".35" stop-color="#85eaff"/><stop offset=".7" stop-color="#568dd9" stop-opacity=".78"/><stop offset="1" stop-color="#a6a6ff" stop-opacity=".16"/></radialGradient>
 <linearGradient id="segment" x1="110" x2="212" gradientUnits="userSpaceOnUse"><stop stop-color="#74e8ff" stop-opacity=".25"/><stop offset=".45" stop-color="#c0f6ff" stop-opacity=".92"/><stop offset="1" stop-color="#b9a3ff" stop-opacity=".45"/></linearGradient>
 <clipPath id="new-body-clip"><path d="M113 157Q160 144 207 157C231 173 238 193 231 216C224 239 195 255 160 260C125 255 96 239 89 216C82 193 89 173 113 157Z"/></clipPath>
 <linearGradient id="neck-density" x1="128" y1="158" x2="190" y2="193" gradientUnits="userSpaceOnUse"><stop stop-color="#8ddbee"/><stop offset=".46" stop-color="#7e8bc4"/><stop offset="1" stop-color="#676aa6"/></linearGradient>
<linearGradient id="head-surface" x1="88" y1="58" x2="226" y2="174" gradientUnits="userSpaceOnUse"><stop stop-color="#94d8ec"/><stop offset=".45" stop-color="#8298ca"/><stop offset="1" stop-color="#8a7dbd"/></linearGradient>
</defs>
<g data-part="aura"><ellipse cx="160" cy="155" rx="137" ry="145" fill="url(#aura)"/></g>
<g data-part="anchor-light" opacity=".5"><ellipse cx="160" cy="281" rx="33" ry="3.2" fill="#6dbdf4" opacity=".18"/><ellipse cx="160" cy="281" rx="25" ry="2.4" stroke="#74dfff" stroke-opacity=".55" stroke-width=".85"/></g>
<g data-part="hover">
<g data-part="torso">
 <path data-part="neck" d="M117 165Q160 154 203 165L208 187Q160 201 112 187Z" fill="url(#neck-density)"/>
 <path data-part="body-core" d="M123 170Q160 160 197 170C215 183 221 200 215 219C208 237 185 250 160 253C135 250 112 237 105 219C99 200 105 183 123 170Z" fill="url(#body-density)" stroke="#4c85bc" stroke-opacity=".75" stroke-width="1.4"/>
 <path data-part="body-shell" d="M113 157Q160 144 207 157C231 173 238 193 231 216C224 239 195 255 160 260C125 255 96 239 89 216C82 193 89 173 113 157Z" fill="url(#body-glass)" stroke="url(#edge)" stroke-width="1.5"/>
 <g clip-path="url(#new-body-clip)">
  <path d="M108 175C92 201 106 229 137 244M212 175C228 201 214 229 183 244" stroke="#d2faff" stroke-opacity=".55" stroke-width="1.25"/>
  <path d="M127 178Q160 194 193 178L185 217Q160 237 135 217Z" fill="#496fba" fill-opacity=".22" stroke="#a5e4ff" stroke-opacity=".21" stroke-width=".7"/>
  <path d="M115 184Q160 204 205 184M102 209Q160 232 218 209M115 235Q160 253 205 235" stroke="#3c5e94" stroke-opacity=".62" stroke-width="1"/>
  <g data-part="light-segments">
   <g data-part="segment-upper"><path d="M113 192Q160 212 207 192L204 196Q160 218 116 196Z" fill="url(#segment)"/><path d="M114 192Q160 212 206 192" stroke="#c8f8ff" stroke-opacity=".8" stroke-width=".8"/></g>
   <g data-part="segment-lower"><path d="M116 224Q160 244 204 224L201 228Q160 247 119 228Z" fill="url(#segment)"/><path d="M118 225Q160 243 202 225" stroke="#b8cbff" stroke-opacity=".7" stroke-width=".7"/></g>
  </g>
  <g data-part="light-flow"><path d="M160 187L169 205L160 226L151 205Z" fill="url(#lumen)" stroke="#d3fcff" stroke-opacity=".65" stroke-width=".7"/><path d="M160 193V215" stroke="#e7ffff" stroke-opacity=".75" stroke-width="1" stroke-linecap="round"/></g>
  <g data-part="signal-light" opacity="0"><path d="M95 205Q160 232 225 205" stroke="#b6f8ff" stroke-width="2.2"/><ellipse cx="160" cy="211" rx="35" ry="22" fill="url(#lumen)" opacity=".12"/></g>
 </g>
 <path d="M133 253Q160 264 187 253M145 265Q160 269 175 265" stroke="url(#segment)" stroke-width="1.2" stroke-linecap="round"/>
</g>
<g data-part="head-lift"><g data-part="head-yaw"><g data-part="head">
 <path d="M67 76Q74 42 118 46Q163 34 205 45Q246 48 254 79Q273 109 252 145Q228 176 160 178Q94 175 69 148Q48 115 67 76Z" fill="url(#head-surface)" stroke="#7293be" stroke-width="2"/>
 <path d="M79 76Q47 68 47 40Q60 55 78 51Q101 53 113 71Q79 64 64 54Q66 67 79 76Z" fill="url(#volume)" stroke="url(#edge)" stroke-width="1.2"/>
 <path d="M211 71Q244 62 249 26Q254 51 239 65Q229 74 211 78Q239 55 241 44" fill="url(#volume)" stroke="url(#edge)" stroke-width="1.3"/>
 <path d="M73 78Q100 55 132 79L160 108L188 79Q219 55 246 78Q263 113 237 140Q208 158 177 140L160 128L143 140Q111 158 82 140Q58 114 73 78Z" fill="url(#face)" stroke="#7591c0" stroke-opacity=".95" stroke-width="1.4"/>
 <path d="M67 93Q57 139 91 155Q119 167 145 161M253 93Q263 139 229 155Q201 167 175 161M100 48Q160 75 221 49M79 58Q160 90 244 58" stroke="#79deff" stroke-opacity=".4" stroke-width=".65"/>
 <g data-part="brow-left"><path d="M81 89Q111 73 140 93" stroke="#def6ff" stroke-width="2.5" stroke-linecap="round"/></g><g data-part="brow-right"><path d="M180 93Q209 73 239 89" stroke="#def6ff" stroke-width="2.5" stroke-linecap="round"/></g>
 <ellipse cx="113" cy="119" rx="32" ry="36" fill="#6556a0" fill-opacity=".45" stroke="#c5bdff" stroke-width="1.3"/><ellipse cx="207" cy="119" rx="32" ry="36" fill="#6556a0" fill-opacity=".45" stroke="#c5bdff" stroke-width="1.3"/>
 <g data-part="eye-left" clip-path="url(#eye-left)"><g data-part="gaze-left"><ellipse cx="113" cy="120" rx="28" ry="32" fill="url(#iris)"/><ellipse cx="113" cy="120" rx="23" ry="27" stroke="#92eeff" stroke-width="2" stroke-dasharray=".7 2.3"/><ellipse cx="113" cy="119" rx="16.5" ry="21" fill="#031030"/><ellipse cx="119" cy="108" rx="6" ry="6.5" fill="#fff"/><circle cx="104" cy="121" r="2" fill="#8dcfff"/></g></g>
 <g data-part="eye-right" clip-path="url(#eye-right)"><g data-part="gaze-right"><ellipse cx="207" cy="120" rx="28" ry="32" fill="url(#iris)"/><ellipse cx="207" cy="120" rx="23" ry="27" stroke="#92eeff" stroke-width="2" stroke-dasharray=".7 2.3"/><ellipse cx="207" cy="119" rx="16.5" ry="21" fill="#031030"/><ellipse cx="213" cy="108" rx="6" ry="6.5" fill="#fff"/><circle cx="198" cy="121" r="2" fill="#8dcfff"/></g></g>
 <g data-part="lid-left" opacity="0"><ellipse cx="113" cy="119" rx="30" ry="34" fill="url(#face)"/><path d="M86 121Q113 137 140 121" stroke="#7466b6" stroke-width="2.8" stroke-linecap="round"/></g><g data-part="lid-right" opacity="0"><ellipse cx="207" cy="119" rx="30" ry="34" fill="url(#face)"/><path d="M180 121Q207 137 234 121" stroke="#7466b6" stroke-width="2.8" stroke-linecap="round"/></g>
 <ellipse data-part="mouth" cx="160" cy="151" rx="7" ry="8" fill="#24326c" opacity="0"/><path data-part="jaw" d="M152 149L160 157L168 149L160 165Z" fill="url(#volume)" stroke="#b4eeff" stroke-width=".8"/><g data-part="beak"><path d="M160 126L173 139L160 160L147 139Z" fill="#56cfff" fill-opacity=".5" stroke="#c0f8ff" stroke-width="1.2"/><path d="M160 129L160 153L151 139Z" fill="#cefaff" fill-opacity=".5"/><circle cx="157" cy="137" r="1.5" fill="#eefeff"/></g>
 <g data-part="sparkle" opacity=".7" filter="url(#light)"><path d="M88 60V66M85 63H91M226 152V158M223 155H229" stroke="#c6fbff" stroke-width=".8"/><circle cx="160" cy="50" r="1.3" fill="#c7b2ff"/><circle cx="72" cy="119" r="1" fill="#8ff6ff"/></g>
</g></g></g></g></svg>`;
  }
  function svg(theme, namespace='vmt') {
    if (!['robot','hologram','hologram-classic'].includes(theme)) return null;
    const prefix = namespace.replace(/[^a-zA-Z0-9_-]/g,'');
    return (theme==='robot'?robot:theme==='hologram-classic'?hologramClassic():hologram()).replace(/id="([^"]+)"/g,(_,id)=>`id="${prefix}-${id}"`).replace(/url\(#([^)]+)\)/g,(_,id)=>`url(#${prefix}-${id})`);
  }
  const sharedParts=['head','head-yaw','head-lift','torso','eye-left','eye-right','gaze-left','gaze-right'];
  const rigs=Object.freeze({
    natural:Object.freeze({feet:true,hover:false,requiredParts:Object.freeze([])}),
    robot:Object.freeze({feet:true,hover:false,requiredParts:Object.freeze([...sharedParts,'feet-left','feet-right'])}),
    hologram:Object.freeze({feet:true,hover:true,requiredParts:Object.freeze([...sharedParts,'hover','feet-left','feet-right','wing-left','wing-screen','wing-screen-content','accessory','wing-right','body-core','body-shell','light-segments','segment-upper','segment-lower','anchor-light'])}),
    'hologram-classic':Object.freeze({feet:false,hover:true,requiredParts:Object.freeze([...sharedParts,'hover','neck','body-core','body-shell','light-segments','segment-upper','segment-lower','anchor-light'])})
  });
  const capabilities=theme=>rigs[theme]||null;
  globalThis.VabesThemeArt=Object.freeze({themes,svg,capabilities,version:4});
})();
