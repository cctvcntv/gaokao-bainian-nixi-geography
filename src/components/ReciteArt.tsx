// 地理图景配图：为每条背记卡生成有冲击力的原创 SVG 画面（27 种地理场景 + 三色配色 + 大字水印 + 画面文案）
import { useId } from 'react';

export const ART_SCENES = [
  'earth', 'solar', 'atmosphere', 'monsoon', 'cyclone', 'ocean', 'watercycle', 'river', 'karst', 'danxia',
  'desert', 'glacier', 'volcano', 'terrace', 'city', 'port', 'factory', 'windfarm', 'forest', 'polar',
  'loess', 'grassland', 'saltlake', 'canyon', 'satellite', 'contour', 'soil',
] as const;

const DEF_PALETTES: Record<string, string[]> = {
  earth: ['#06122a', '#1e6fd9', '#ffd166'], solar: ['#0a0f1f', '#ff8c42', '#ffe8a3'], atmosphere: ['#081428', '#3fa9f5', '#ffd166'],
  monsoon: ['#0a1a24', '#ff9a3c', '#9fe3d0'], cyclone: ['#07121f', '#3b6ea5', '#f2d388'], ocean: ['#041220', '#1a76b8', '#ffd27a'],
  watercycle: ['#061824', '#1f8fb3', '#a7e8ff'], river: ['#071820', '#2c7da0', '#f2e9c9'], karst: ['#081a1c', '#2fa08a', '#f1e2a8'],
  danxia: ['#1a0d0c', '#c94f2c', '#ffd38a'], desert: ['#1a120a', '#d9963a', '#ffe1a1'], glacier: ['#0a1a2a', '#6fb8d6', '#eef7ff'],
  volcano: ['#100a0a', '#c0432a', '#ffd166'], terrace: ['#0d1a12', '#4f9d6a', '#ffe2a0'], city: ['#0a1322', '#2f78b0', '#ffd27a'],
  port: ['#081624', '#3178b5', '#ffd27a'], factory: ['#0e141a', '#4a7da3', '#ffcf70'], windfarm: ['#07182a', '#4a9cc7', '#ffe08a'],
  forest: ['#06170f', '#2e9b69', '#e9f2a8'], polar: ['#08182a', '#6aaed6', '#ffffff'], loess: ['#14100a', '#a5763c', '#eccf8e'],
  grassland: ['#12140d', '#b9913f', '#ffe3a0'], saltlake: ['#0a141f', '#4fb3bf', '#ffe7b0'], canyon: ['#0c1620', '#3d8fa8', '#f0d9a0'],
  satellite: ['#050b1a', '#2f7ff0', '#ffcf5c'], contour: ['#0a1420', '#3a7fa8', '#ffd166'], soil: ['#14100a', '#8a5a2b', '#e7c98a'],
};

interface Props {
  scene?: string;
  palette?: string[];
  caption?: string;
  glyph?: string;
  className?: string;
  rounded?: boolean;
  showCaption?: boolean;
  compact?: boolean;
}

function clampHex(hex: string, fallback: string) {
  return /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex : fallback;
}
function shade(hex: string, factor: number) {
  const h = clampHex(hex, '#0a1420').slice(1);
  const r = Math.round(parseInt(h.slice(0, 2), 16) * factor);
  const g = Math.round(parseInt(h.slice(2, 4), 16) * factor);
  const b = Math.round(parseInt(h.slice(4, 6), 16) * factor);
  return `#${[r, g, b].map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('')}`;
}
function seeded(seed: number) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function splitCaption(text: string, max = 22): string[] {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s) return [];
  if (s.length <= max) return [s];
  return [s.slice(0, max), s.slice(max, max * 2 - 1) + (s.length > max * 2 - 1 ? '…' : '')];
}

export default function ReciteArt({ scene = 'earth', palette, caption = '', glyph = '', className = '', rounded = true, showCaption = true, compact = false }: Props) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const def = DEF_PALETTES[scene] || DEF_PALETTES.earth;
  const bg = clampHex(palette?.[0] || '', def[0]);
  const a = clampHex(palette?.[1] || '', def[1]);
  const l = clampHex(palette?.[2] || '', def[2]);
  const deep = shade(bg, 0.35);
  const pale = shade(bg, 0.62);
  const R = seeded(String(scene).length * 137 + 29);

  const stars = (n: number, maxY = 220, color = l, minR = 0.5, maxR = 1.7) => Array.from({ length: n }, (_, i) => (
    <circle key={`st${i}`} cx={Math.round(R() * 640)} cy={Math.round(R() * maxY)} r={(minR + R() * (maxR - minR)).toFixed(1)} fill={color} opacity={(0.25 + R() * 0.6).toFixed(2)} />
  ));
  const birds = (x: number, y: number, n = 3, color = '#0b0f12', s = 1, op = 0.8) => Array.from({ length: n }, (_, i) => (
    <path key={`bd${i}`} d={`M${x + i * 26 * s} ${y + (i % 2) * 11 * s} q${7 * s} ${-7 * s} ${14 * s} 0 q${7 * s} ${-7 * s} ${14 * s} 0`} fill="none" stroke={color} strokeWidth={1.7 * s} strokeLinecap="round" opacity={op} />
  ));
  const cloud = (x: number, y: number, s = 1, color = '#ffffff', op = 0.22) => (
    <g opacity={op} fill={color}>
      <ellipse cx={x} cy={y} rx={34 * s} ry={13 * s} />
      <ellipse cx={x - 20 * s} cy={y + 4 * s} rx={22 * s} ry={9 * s} />
      <ellipse cx={x + 22 * s} cy={y + 3 * s} rx={24 * s} ry={10 * s} />
      <ellipse cx={x + 4 * s} cy={y - 10 * s} rx={20 * s} ry={11 * s} />
    </g>
  );
  const pine = (x: number, y: number, s = 1, color = '#06110c') => (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={color}>
      <rect x="-2.5" y="-10" width="5" height="14" />
      <polygon points="0,-62 15,-28 -15,-28" />
      <polygon points="0,-46 19,-10 -19,-10" />
      <polygon points="0,-30 22,4 -22,4" />
    </g>
  );
  const wave = (y: number, amp: number, len: number, color: string, op = 0.35, offset = 0, bottom = 400) => {
    let d = `M0 ${y}`;
    for (let x = 0; x < 640; x += len) {
      const dir = ((x / len) % 2 === 0) ? 1 : -1;
      d += ` q${len / 2} ${dir * amp + offset} ${len} 0`;
    }
    d += ` L640 ${bottom} L0 ${bottom} Z`;
    return <path d={d} fill={color} opacity={op} />;
  };
  const arrow = (x1: number, y1: number, x2: number, y2: number, color: string, w = 3, op = 0.9, dash = false) => {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const h = 7 + w * 1.4;
    const p1 = `${x2},${y2}`;
    const p2 = `${x2 - h * Math.cos(ang - 0.42)},${y2 - h * Math.sin(ang - 0.42)}`;
    const p3 = `${x2 - h * Math.cos(ang + 0.42)},${y2 - h * Math.sin(ang + 0.42)}`;
    return (
      <g opacity={op}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash ? '7 6' : undefined} />
        <polygon points={`${p1} ${p2} ${p3}`} fill={color} />
      </g>
    );
  };

  let art: React.ReactNode = null;
  switch (scene) {
    case 'earth':
      art = (
        <g>
          {stars(46, 300)}
          <ellipse cx="250" cy="240" rx="300" ry="120" fill="none" stroke={l} strokeWidth="1.2" strokeDasharray="5 9" opacity="0.35" transform="rotate(-18 250 240)" />
          <circle cx="530" cy="80" r="46" fill={l} opacity="0.95" />
          <circle cx="530" cy="80" r="110" fill={`url(#${uid}-glow)`} />
          <circle cx="320" cy="222" r="128" fill={a} />
          <circle cx="320" cy="222" r="128" fill={`url(#${uid}-earth)`} />
          <circle cx="320" cy="222" r="128" fill="none" stroke={l} strokeWidth="3" opacity="0.55" />
          <path d="M238 168 q28 -36 66 -18 q22 10 12 34 q-16 26 -48 18 q-34 -8 -30 -34 Z" fill={l} opacity="0.5" />
          <path d="M350 236 q42 -14 66 14 q16 22 -8 40 q-30 20 -56 -2 q-24 -24 -2 -52 Z" fill={l} opacity="0.42" />
          <path d="M232 262 q22 10 34 32 q-24 8 -40 -10 q-8 -12 6 -22 Z" fill={l} opacity="0.38" />
          <ellipse cx="406" cy="150" rx="54" ry="22" fill="#ffffff" opacity="0.13" transform="rotate(-28 406 150)" />
          <circle cx="120" cy="120" r="16" fill="#cfd8ea" opacity="0.9" />
          <circle cx="120" cy="120" r="34" fill={`url(#${uid}-glow)`} />
          {!compact && birds(40, 70, 3, '#8fb8ff', 0.8, 0.5)}
        </g>
      );
      break;
    case 'solar':
      art = (
        <g>
          <circle cx="430" cy="228" r="150" fill={`url(#${uid}-glow)`} />
          {Array.from({ length: 12 }, (_, i) => {
            const ang = (-165 + i * 14) * Math.PI / 180;
            return <line key={i} x1={430 + Math.cos(ang) * 86} y1={228 + Math.sin(ang) * 86} x2={430 + Math.cos(ang) * 150} y2={228 + Math.sin(ang) * 150} stroke={l} strokeWidth="2.6" opacity={(0.28 + (i % 3) * 0.14).toFixed(2)} strokeLinecap="round" />;
          })}
          <circle cx="430" cy="228" r="64" fill={l} />
          <circle cx="430" cy="228" r="64" fill={`url(#${uid}-sun)`} />
          <path d="M0 300 Q120 262 240 290 Q360 316 470 284 Q560 260 640 284 L640 400 L0 400 Z" fill={deep} />
          <path d="M0 328 Q140 300 280 328 Q420 354 640 314 L640 400 L0 400 Z" fill="#05070c" opacity="0.92" />
          <line x1="150" y1="322" x2="150" y2="230" stroke="#05070c" strokeWidth="5" strokeLinecap="round" />
          <path d="M150 322 L350 350 L150 356 Z" fill="#05070c" opacity="0.5" />
          {cloud(150, 130, 1.25, '#ffffff', 0.16)}{cloud(520, 100, 0.9, '#ffffff', 0.14)}
          {birds(250, 120, 3, '#231409', 0.9, 0.6)}
        </g>
      );
      break;
    case 'atmosphere':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="400" fill={`url(#${uid}-sky)`} />
          {stars(26, 70, l, 0.4, 1.1)}
          <path d="M0 96 Q160 64 320 90 Q480 116 640 86 L640 104 Q480 132 320 108 Q160 84 0 114 Z" fill={a} opacity="0.35" />
          <path d="M0 190 Q160 170 320 190 Q480 210 640 186 L640 204 Q480 226 320 204 Q160 184 0 206 Z" fill={a} opacity="0.28" />
          {cloud(140, 140, 1.1, '#ffffff', 0.28)}{cloud(430, 152, 1.4, '#ffffff', 0.24)}{cloud(560, 126, 0.8, '#ffffff', 0.2)}
          <g transform="translate(420 132) rotate(-12)"><polygon points="-34,0 30,0 46,7 30,12 -34,10" fill="#e8eef7" opacity="0.9" /><polygon points="0,2 18,0 26,7 6,10" fill={a} /><polygon points="-14,12 -2,26 10,12" fill="#cfd8e8" opacity="0.8" /></g>
          <path d="M90 400 L220 236 L286 306 L332 262 L430 400 Z" fill={deep} />
          <path d="M220 236 L248 270 L232 276 L256 306 L236 312 L258 338 L230 400 L236 400 L286 306 Z" fill={a} opacity="0.5" />
          <path d="M260 236 L292 262 L278 268 L300 292 L286 298 L306 318 L288 400 L430 400 L332 262 Z" fill="#ffffff" opacity="0.16" />
          {cloud(240, 330, 1.5, '#ffffff', 0.22)}
          <path d="M0 400 Q320 330 640 400 Z" fill="#04080f" />
          {!compact && birds(140, 210, 2, '#0a1016', 0.8, 0.7)}
        </g>
      );
      break;
    case 'monsoon':
      art = (
        <g>
          <circle cx="440" cy="96" r="110" fill={`url(#${uid}-glow)`} />
          <circle cx="440" cy="96" r="42" fill={l} opacity="0.92" />
          <path d="M330 250 L430 150 L500 220 L570 160 L640 240 L640 290 L330 290 Z" fill={deep} />
          <path d="M430 150 L452 178 L438 184 L464 214 L448 220 L470 250 L440 290 L500 220 Z" fill={a} opacity="0.45" />
          <path d="M0 268 Q160 250 330 266 L640 266 L640 400 L0 400 Z" fill={deep} />
          <rect x="0" y="286" width="330" height="114" fill={a} opacity="0.82" />
          {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${20 + i * 18} ${306 + i * 14} q40 -12 80 0 q40 12 80 0`} fill="none" stroke={l} strokeWidth="2" opacity="0.35" />)}
          {cloud(430, 108, 1.7, '#e9f4f4', 0.36)}{cloud(530, 140, 1.2, '#e9f4f4', 0.3)}
          {Array.from({ length: 14 }, (_, i) => <line key={i} x1={380 + R() * 180} y1={170 + R() * 30} x2={366 + R() * 180} y2={212 + R() * 30} stroke={l} strokeWidth="2" opacity="0.55" strokeLinecap="round" />)}
          {arrow(120, 300, 250, 200, l, 5, 0.95)}
          {arrow(240, 330, 340, 240, l, 5, 0.95)}
          {arrow(300, 180, 170, 250, '#ffffff', 3, 0.45, true)}
          {!compact && birds(560, 70, 2, '#0b0f12', 0.8, 0.5)}
        </g>
      );
      break;
    case 'cyclone':
      art = (
        <g>
          <circle cx="320" cy="190" r="170" fill={`url(#${uid}-glow)`} />
          {Array.from({ length: 7 }, (_, i) => {
            const r = 30 + i * 22;
            return <path key={i} d={`M${320 - r} 190 A ${r} ${r * 0.86} 0 0 1 ${320 + r * 0.2} ${190 - r * 0.84}`} fill="none" stroke={l} strokeWidth={i < 2 ? 5 : 8} opacity={(0.75 - i * 0.07).toFixed(2)} strokeLinecap="round" transform={`rotate(${i * 42} 320 190)`} />;
          })}
          {Array.from({ length: 5 }, (_, i) => {
            const r = 74 + i * 26;
            return <path key={`b${i}`} d={`M${320 + r} 190 A ${r} ${r * 0.8} 0 0 1 ${320 + r * 0.1} ${190 + r * 0.82}`} fill="none" stroke={a} strokeWidth="5" opacity={(0.45 - i * 0.05).toFixed(2)} strokeLinecap="round" transform={`rotate(${i * 30 - 90} 320 190)`} />;
          })}
          <circle cx="320" cy="190" r="17" fill="#071019" />
          <circle cx="320" cy="190" r="26" fill="none" stroke={l} strokeWidth="2" opacity="0.5" />
          <path d="M0 326 Q80 306 160 326 T320 326 T480 326 T640 326 L640 400 L0 400 Z" fill="#04101a" opacity="0.95" />
          {wave(352, 7, 44, a, 0.4)}
          {wave(374, 6, 56, l, 0.18)}
          {!compact && <path d="M120 300 l-8 26 l16 -6 l-4 22 l14 -30 l-12 4 Z" fill={l} opacity="0.75" />}
        </g>
      );
      break;
    case 'ocean':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="150" fill={`url(#${uid}-sky)`} />
          <circle cx="500" cy="80" r="88" fill={`url(#${uid}-glow)`} />
          <circle cx="500" cy="80" r="34" fill={l} opacity="0.9" />
          <path d="M0 150 Q160 128 320 150 T640 150 L640 400 L0 400 Z" fill={a} opacity="0.9" />
          <path d="M0 150 Q160 128 320 150 T640 150 L640 400 L0 400 Z" fill={`url(#${uid}-sea)`} />
          <path d="M0 220 Q160 250 320 214 Q480 184 640 220" fill="none" stroke={l} strokeWidth="26" opacity="0.28" strokeLinecap="round" />
          <path d="M-20 300 Q160 258 360 286 Q500 306 660 272" fill="none" stroke={l} strokeWidth="18" opacity="0.22" strokeLinecap="round" />
          {arrow(70, 220, 250, 208, l, 4, 0.85)}
          {arrow(380, 214, 600, 204, l, 4, 0.85)}
          {arrow(560, 286, 300, 290, '#ffffff', 3, 0.55, true)}
          {Array.from({ length: 5 }, (_, i) => <g key={i} transform={`translate(${70 + i * 96} ${300 + (i % 2) * 28})`}><ellipse cx="0" cy="0" rx="15" ry="6" fill={deep} opacity="0.85" /><polygon points="13,0 25,-7 25,7" fill={deep} opacity="0.85" /></g>)}
          {wave(350, 5, 50, l, 0.2)}
          {wave(376, 4, 64, '#ffffff', 0.12)}
          {!compact && birds(370, 66, 3, '#0a1420', 0.9, 0.6)}
        </g>
      );
      break;
    case 'watercycle':
      art = (
        <g>
          <circle cx="540" cy="70" r="80" fill={`url(#${uid}-glow)`} />
          <circle cx="540" cy="70" r="32" fill={l} opacity="0.92" />
          <path d="M0 400 L0 300 Q90 290 170 250 L280 170 L380 250 Q470 300 640 292 L640 400 Z" fill={deep} />
          <path d="M280 170 L318 232 L300 238 L338 280 L316 288 L350 330 L280 400 L280 170 Z" fill={a} opacity="0.4" />
          <path d="M0 324 Q160 300 320 324 T640 318 L640 400 L0 400 Z" fill={a} opacity="0.72" />
          <path d="M250 200 Q300 260 360 320 Q440 350 560 344" fill="none" stroke={l} strokeWidth="4" opacity="0.8" strokeLinecap="round" />
          {cloud(210, 120, 1.9, '#eaf6fb', 0.32)}{cloud(120, 150, 1.1, '#eaf6fb', 0.24)}{cloud(440, 128, 1.4, '#eaf6fb', 0.24)}
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1={150 + i * 12} y1={150 + (i % 3) * 10} x2={144 + i * 12} y2={182 + (i % 3) * 10} stroke={l} strokeWidth="2" opacity="0.6" strokeLinecap="round" />)}
          {arrow(540, 250, 540, 96, l, 4, 0.9)}
          {arrow(520, 96, 330, 110, '#ffffff', 3.5, 0.7)}
          {arrow(214, 196, 214, 280, l, 3.5, 0.85)}
          {arrow(380, 316, 520, 330, l, 3.5, 0.8)}
          {arrow(300, 300, 300, 350, '#ffffff', 2.5, 0.5, true)}
          {!compact && birds(70, 90, 2, '#0a1420', 0.8, 0.5)}
        </g>
      );
      break;
    case 'river':
      art = (
        <g>
          <circle cx="470" cy="96" r="110" fill={`url(#${uid}-glow)`} />
          <circle cx="470" cy="96" r="40" fill={l} opacity="0.9" />
          <path d="M0 300 L120 190 L210 250 L300 150 L400 236 L500 176 L640 260 L640 400 L0 400 Z" fill={deep} />
          <path d="M0 330 Q120 280 260 310 Q420 344 640 292 L640 400 L0 400 Z" fill="#0a1a1c" />
          <path d="M300 150 L640 400 L300 400 Q360 320 320 250 Q300 210 300 150 Z" fill={a} opacity="0.85" />
          <path d="M360 262 Q300 300 390 336 Q480 370 380 400 L520 400 Q560 356 470 330 Q380 300 440 262 Z" fill={l} opacity="0.55" />
          <path d="M410 300 Q470 330 420 360 Q380 378 450 400 L520 400 Q560 350 470 326 Q410 306 410 300 Z" fill="#ffffff" opacity="0.5" />
          <path d="M340 300 Q280 330 360 360 Q430 384 350 400 L280 400 Q330 360 270 330 Q240 314 300 300 Z" fill="#0a2022" opacity="0.8" />
          <ellipse cx="120" cy="360" rx="86" ry="18" fill={a} opacity="0.35" />
          <ellipse cx="120" cy="360" rx="52" ry="9" fill={l} opacity="0.25" />
          {pine(70, 300, 1.05, '#04100d')}{pine(120, 312, 0.7, '#04100d')}{pine(560, 270, 0.9, '#04100d')}
          {!compact && birds(180, 110, 3, '#0a1420', 0.9, 0.6)}
        </g>
      );
      break;
    case 'karst':
      art = (
        <g>
          <circle cx="330" cy="150" r="150" fill={`url(#${uid}-glow)`} />
          <circle cx="330" cy="150" r="64" fill={l} opacity="0.32" />
          {[{ x: 90, w: 80, h: 190 }, { x: 190, w: 74, h: 235 }, { x: 282, w: 96, h: 270 }, { x: 398, w: 78, h: 220 }, { x: 488, w: 86, h: 200 }, { x: 574, w: 60, h: 150 }].map((p, i) => (
            <g key={i}>
              <path d={`M${p.x} ${330 - p.h + 40} Q${p.x + p.w * 0.18} ${330 - p.h} ${p.x + p.w * 0.5} ${330 - p.h - 4} Q${p.x + p.w * 0.86} ${330 - p.h} ${p.x + p.w} ${330 - p.h + 44} Q${p.x + p.w * 0.9} ${330 - p.h * 0.4} ${p.x + p.w} 330 L${p.x} 330 Q${p.x + p.w * 0.1} ${330 - p.h * 0.4} ${p.x} ${330 - p.h + 40} Z`} fill={shade(bg, 0.52)} />
              <path d={`M${p.x + p.w * 0.12} ${330 - p.h * 0.55} Q${p.x + p.w * 0.2} ${330 - p.h * 0.86} ${p.x + p.w * 0.45} ${330 - p.h * 0.96} L${p.x + p.w * 0.5} 330 L${p.x + p.w * 0.3} 330 Z`} fill={a} opacity="0.34" />
              <path d={`M${p.x + p.w * 0.5} ${330 - p.h - 4} Q${p.x + p.w * 0.86} ${330 - p.h} ${p.x + p.w} ${330 - p.h + 44} Q${p.x + p.w * 0.9} ${330 - p.h * 0.4} ${p.x + p.w} 330`} fill="none" stroke={l} strokeWidth="2.6" opacity="0.62" />
            </g>
          ))}
          {[0, 1, 2].map((i) => <ellipse key={i} cx={200 + i * 120} cy={210 + i * 26} rx="180" ry="16" fill="#e8fff6" opacity={(0.14 - i * 0.03).toFixed(2)} />)}
          <rect x="0" y="330" width="640" height="70" fill={a} opacity="0.78" />
          <rect x="0" y="330" width="640" height="70" fill={`url(#${uid}-sea)`} opacity="0.8" />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${70 + i * 140} 350 q40 -8 80 0 q40 8 80 0`} fill="none" stroke={l} strokeWidth="2" opacity="0.3" />)}
          <g transform="translate(520 352) scale(0.8) rotate(180)"><path d="M0 0 Q20 -64 44 -40 Q66 -18 60 20 Q30 32 0 24 Z" fill={deep} opacity="0.42" /></g>
          {!compact && birds(420, 90, 3, '#04100f', 0.8, 0.6)}
        </g>
      );
      break;
    case 'danxia':
      art = (
        <g>
          <circle cx="500" cy="110" r="130" fill={`url(#${uid}-glow)`} />
          <circle cx="500" cy="110" r="52" fill={l} opacity="0.85" />
          <path d="M0 330 L0 220 L90 214 L120 190 L230 186 L250 214 L360 208 L392 160 L520 154 L548 190 L640 196 L640 400 L0 400 Z" fill={deep} />
          <path d="M120 190 L230 186 L250 214 L360 208 L392 160 L520 154 L548 190 L640 196 L640 250 L520 240 L392 246 L250 250 L120 244 Z" fill={a} opacity="0.72" />
          {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${40 + i * 6} ${212 + i * 16} Q320 ${196 + i * 16} ${600 - i * 6} ${206 + i * 15}`} fill="none" stroke={l} strokeWidth="2" opacity={(0.35 - i * 0.035).toFixed(2)} />)}
          <path d="M120 244 L120 340 L300 358 L380 330 L250 270 Z" fill={l} opacity="0.18" />
          <path d="M392 246 L430 330 L640 322 L640 250 Z" fill="#ffffff" opacity="0.08" />
          <path d="M0 334 Q160 312 320 332 T640 322 L640 400 L0 400 Z" fill="#120807" />
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${30 + i * 122} 372 q30 -26 64 0 q30 -18 58 2`} fill="none" stroke={a} strokeWidth="2" opacity="0.35" />)}
          {!compact && birds(120, 96, 3, '#2a0f0a', 0.9, 0.55)}
        </g>
      );
      break;
    case 'desert':
      art = (
        <g>
          <circle cx="470" cy="150" r="130" fill={`url(#${uid}-glow)`} />
          <circle cx="470" cy="150" r="56" fill={l} opacity="0.9" />
          <path d="M0 250 Q120 214 230 238 Q330 262 420 246 Q520 228 640 250 L640 400 L0 400 Z" fill={a} opacity="0.55" />
          <path d="M0 300 Q120 246 250 286 Q330 312 400 296 Q460 280 520 300 Q580 318 640 300 L640 400 L0 400 Z" fill={a} opacity="0.86" />
          <path d="M0 300 Q120 246 250 286 Q330 312 400 296 Q460 280 520 300 Q580 318 640 300 L640 326 Q560 342 480 330 Q400 322 330 340 Q200 368 0 322 Z" fill={deep} opacity="0.92" />
          <path d="M250 286 Q330 312 400 296 Q460 280 520 300" fill="none" stroke={l} strokeWidth="2.4" opacity="0.8" />
          {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${40 + i * 96} ${338 + (i % 2) * 26} q34 -16 70 -4`} fill="none" stroke={l} strokeWidth="1.6" opacity="0.22" />)}
          <g transform="translate(150 326)" fill="#1a0f08">
            <path d="M0 0 q2 -28 14 -38 q10 -10 20 0 q8 10 8 26 l-6 0 q0 -14 -6 -20 q-6 -6 -12 2 q-8 10 -8 30 Z" />
            <path d="M-4 0 q16 -10 34 0 l-4 8 l-26 0 Z" />
          </g>
          <g transform="translate(240 326) scale(0.82)" fill="#1a0f08">
            <path d="M0 0 q2 -28 14 -38 q10 -10 20 0 q8 10 8 26 l-6 0 q0 -14 -6 -20 q-6 -6 -12 2 q-8 10 -8 30 Z" />
            <path d="M-4 0 q16 -10 34 0 l-4 8 l-26 0 Z" />
          </g>
          <g transform="translate(320 338) scale(0.6)" fill="#1a0f08">
            <path d="M0 0 q2 -28 14 -38 q10 -10 20 0 q8 10 8 26 l-6 0 q0 -14 -6 -20 q-6 -6 -12 2 q-8 10 -8 30 Z" />
            <path d="M-4 0 q16 -10 34 0 l-4 8 l-26 0 Z" />
          </g>
        </g>
      );
      break;
    case 'glacier':
      art = (
        <g>
          {stars(30, 120, '#ffffff', 0.4, 1.2)}
          <circle cx="470" cy="86" r="92" fill={`url(#${uid}-glow)`} />
          <circle cx="470" cy="86" r="34" fill="#ffffff" opacity="0.8" />
          <path d="M120 300 L300 70 L380 180 L430 126 L560 300 Z" fill={deep} />
          <path d="M300 70 L380 180 L350 190 L300 120 L250 190 L222 176 Z" fill="#ffffff" opacity="0.86" />
          <path d="M300 70 L300 120 L350 190 L380 180 Z" fill={a} opacity="0.5" />
          <path d="M430 126 L560 300 L470 300 L430 176 L396 216 L380 180 Z" fill="#ffffff" opacity="0.72" />
          <path d="M230 300 Q250 240 310 220 Q360 204 420 230 Q470 252 480 300 Z" fill={a} opacity="0.85" />
          <path d="M262 300 Q280 252 330 242 Q380 234 414 256 Q442 276 448 300 Z" fill="#ffffff" opacity="0.75" />
          {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${300 + i * 16} ${232 + i * 8} l10 34`} stroke={deep} strokeWidth="2.2" opacity="0.4" />)}
          <path d="M0 320 Q160 292 320 316 T640 308 L640 400 L0 400 Z" fill="#0a1c2c" />
          {wave(348, 5, 54, l, 0.16)}
          {wave(374, 4, 68, '#ffffff', 0.1)}
          {!compact && birds(140, 110, 2, '#0a1a2a', 0.8, 0.55)}
        </g>
      );
      break;
    case 'volcano':
      art = (
        <g>
          {stars(20, 120, '#ffb36b', 0.4, 1.3)}
          <circle cx="320" cy="160" r="170" fill={`url(#${uid}-glow)`} />
          <path d="M0 330 L140 250 L210 270 L320 110 L440 270 L520 242 L640 320 L640 400 L0 400 Z" fill={deep} />
          <path d="M320 110 L360 176 L336 186 L376 240 L346 248 L390 302 L320 400 L320 110 Z" fill={a} opacity="0.4" />
          <path d="M320 110 Q330 60 370 40 Q410 24 450 34 Q420 48 410 74 Q400 104 372 118 Q346 128 320 110 Z" fill="#2a1410" opacity="0.85" />
          <ellipse cx="322" cy="112" rx="30" ry="9" fill={l} opacity="0.95" />
          <path d="M320 112 Q300 170 270 210 Q250 240 286 262 Q308 240 304 210 Q310 172 330 116 Z" fill={l} opacity="0.85" />
          <path d="M332 116 Q370 160 398 196 Q420 226 388 252 Q372 228 380 200 Q360 170 326 120 Z" fill="#ff7a3a" opacity="0.8" />
          {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={Math.round(240 + R() * 330)} cy={Math.round(36 + R() * 150)} r={(1 + R() * 2.4).toFixed(1)} fill={l} opacity={(0.4 + R() * 0.55).toFixed(2)} />)}
          <path d="M0 344 Q160 322 320 344 T640 336 L640 400 L0 400 Z" fill="#070505" />
          {wave(360, 5, 44, a, 0.25)}
        </g>
      );
      break;
    case 'terrace':
      art = (
        <g>
          <circle cx="470" cy="100" r="120" fill={`url(#${uid}-glow)`} />
          <circle cx="470" cy="100" r="46" fill={l} opacity="0.9" />
          <path d="M0 250 Q120 176 250 212 Q380 248 490 190 Q570 152 640 180 L640 400 L0 400 Z" fill={deep} />
          {Array.from({ length: 9 }, (_, i) => {
            const y = 190 + i * 24;
            const amp = 22 + i * 5;
            return <path key={i} d={`M0 ${y} Q110 ${y - amp} 230 ${y - 4} Q360 ${y + amp * 0.7} 480 ${y - 10} Q570 ${y - amp * 0.8} 640 ${y - 6} L640 ${y + 26} Q560 ${y + 8} 480 ${y + 18} Q360 ${y + amp * 0.7 + 24} 230 ${y + 20} Q110 ${y - amp + 26} 0 ${y + 26} Z`} fill={i % 2 === 0 ? a : shade(a, 0.78)} opacity={(0.86 - i * 0.045).toFixed(2)} />
            ;
          })}
          {Array.from({ length: 8 }, (_, i) => <path key={`h${i}`} d={`M0 ${196 + i * 24} Q110 ${196 + i * 24 - (24 + i * 5)} 230 ${202 + i * 24} Q360 ${218 + i * 24 + i * 4} 480 ${192 + i * 24} Q570 ${176 + i * 24} 640 ${196 + i * 24}`} fill="none" stroke={l} strokeWidth="1.8" opacity={(0.5 - i * 0.045).toFixed(2)} />)}
          <g transform="translate(520 232)"><rect x="-30" y="-10" width="60" height="24" fill="#1a2018" /><polygon points="-40,-10 0,-32 40,-10" fill="#2a2018" /><rect x="-8" y="0" width="14" height="14" fill={l} opacity="0.7" /></g>
          {pine(90, 250, 0.9, '#07140e')}{pine(130, 264, 0.7, '#07140e')}{pine(60, 280, 0.6, '#07140e')}
          {cloud(180, 84, 1.2, '#ffffff', 0.18)}{cloud(380, 64, 0.8, '#ffffff', 0.14)}
          {!compact && birds(300, 108, 3, '#0b1a10', 0.8, 0.55)}
        </g>
      );
      break;
    case 'city':
      art = (
        <g>
          {stars(30, 150, l, 0.4, 1.1)}
          <circle cx="500" cy="88" r="70" fill={`url(#${uid}-glow)`} />
          <circle cx="500" cy="88" r="28" fill={l} opacity="0.9" />
          {[{ x: 20, w: 52, h: 130 }, { x: 84, w: 40, h: 180 }, { x: 134, w: 64, h: 110 }, { x: 208, w: 46, h: 220 }, { x: 264, w: 58, h: 150 }, { x: 334, w: 42, h: 250 }, { x: 386, w: 62, h: 170 }, { x: 460, w: 50, h: 200 }, { x: 522, w: 44, h: 140 }, { x: 576, w: 54, h: 178 }].map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={320 - b.h} width={b.w} height={b.h} fill={i % 2 === 0 ? deep : shade(bg, 0.5)} />
              <rect x={b.x + b.w * 0.2} y={320 - b.h - 6} width={b.w * 0.6} height="6" fill={a} opacity="0.6" />
              {Array.from({ length: Math.floor(b.h / 26) }, (_, j) => <rect key={j} x={b.x + 7} y={320 - b.h + 12 + j * 24} width={b.w - 14} height="4" fill={l} opacity={((Math.round(R() * 3) + 1) * 0.16).toFixed(2)} />)}
            </g>
          ))}
          <rect x="0" y="320" width="640" height="80" fill={a} opacity="0.42" />
          <rect x="0" y="320" width="640" height="80" fill={`url(#${uid}-sea)`} opacity="0.75" />
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={36 + i * 126} y={332 + (i % 2) * 16} width={60} height="4" fill={l} opacity="0.35" />)}
          {wave(370, 4, 58, l, 0.16)}
        </g>
      );
      break;
    case 'port':
      art = (
        <g>
          <circle cx="520" cy="120" r="120" fill={`url(#${uid}-glow)`} />
          <circle cx="520" cy="120" r="44" fill={l} opacity="0.88" />
          <rect x="0" y="290" width="640" height="110" fill={a} opacity="0.7" />
          <rect x="0" y="290" width="640" height="110" fill={`url(#${uid}-sea)`} opacity="0.8" />
          {[{ x: 90, h: 170 }, { x: 300, h: 200 }, { x: 500, h: 150 }].map((c, i) => (
            <g key={i} stroke={deep} strokeWidth="6" fill="none" strokeLinecap="round">
              <line x1={c.x} y1="300" x2={c.x} y2={300 - c.h} />
              <line x1={c.x + 60} y1="300" x2={c.x + 60} y2={300 - c.h} />
              <line x1={c.x - 10} y1={300 - c.h} x2={c.x + 110} y2={300 - c.h} />
              <line x1={c.x + 10} y1={300 - c.h} x2={c.x + 110} y2={300 - c.h + 50} strokeWidth="4" />
            </g>
          ))}
          {[['#c94f2c', 0], ['#2f8f8f', 1], ['#d9a441', 2], ['#3f6fb0', 3]].map(([c, i]) => <rect key={i} x={150 + Number(i) * 46} y={262 - (Number(i) % 2) * 22} width="44" height="22" fill={String(c)} opacity="0.9" />)}
          <path d="M60 330 L500 330 L470 372 L96 372 Z" fill={deep} />
          <rect x="130" y="304" width="70" height="26" fill={shade(a, 0.7)} /><rect x="230" y="298" width="60" height="32" fill={shade(a, 0.7)} /><rect x="360" y="306" width="86" height="24" fill={shade(a, 0.7)} />
          {[0, 1, 2, 3].map((i) => <rect key={i} x={160 + i * 70} y={310} width="36" height="10" fill={l} opacity="0.6" />)}
          {wave(380, 4, 52, l, 0.2)}
        </g>
      );
      break;
    case 'factory':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="400" fill={`url(#${uid}-sky)`} />
          <circle cx="480" cy="130" r="120" fill={`url(#${uid}-glow)`} />
          <path d="M0 300 L0 236 L70 236 L70 214 L140 214 L140 236 L200 236 L200 196 L260 226 L260 196 L320 226 L320 196 L380 226 L380 236 L640 236 L640 400 L0 400 Z" fill={deep} />
          {[110, 180, 240, 470, 540].map((x, i) => (
            <g key={i}>
              <rect x={x} y={130 + (i % 2) * 24} width="20" height={140 - (i % 2) * 24} fill={shade(bg, 0.55)} />
              {[0, 1, 2, 3].map((j) => <ellipse key={j} cx={x + 10 + j * 12} cy={118 - j * 20 + (i % 2) * 24} rx={20 + j * 7} ry={13 + j * 4} fill="#cfd6dd" opacity={(0.24 - j * 0.045).toFixed(2)} />)}
            </g>
          ))}
          {Array.from({ length: 6 }, (_, i) => <rect key={i} x={40 + i * 72} y={262} width="26" height="16" fill={l} opacity="0.55" />)}
          <rect x="0" y="300" width="640" height="100" fill="#080b0f" />
          <line x1="40" y1="322" x2="600" y2="322" stroke={l} strokeWidth="2" strokeDasharray="14 16" opacity="0.4" />
          <g transform="translate(300 322)"><rect x="-34" y="-12" width="68" height="16" rx="4" fill={a} /><rect x="-20" y="-24" width="40" height="14" rx="4" fill={shade(a, 0.8)} /><circle cx="-20" cy="8" r="7" fill="#05070a" /><circle cx="20" cy="8" r="7" fill="#05070a" /></g>
        </g>
      );
      break;
    case 'windfarm':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="400" fill={`url(#${uid}-sky)`} />
          <circle cx="160" cy="120" r="130" fill={`url(#${uid}-glow)`} />
          <circle cx="160" cy="120" r="46" fill={l} opacity="0.88" />
          {cloud(420, 90, 1.4, '#ffffff', 0.18)}{cloud(560, 130, 1, '#ffffff', 0.14)}
          <path d="M0 280 Q140 230 280 266 Q440 304 640 250 L640 400 L0 400 Z" fill={deep} />
          <path d="M0 322 Q160 280 330 316 Q480 348 640 300 L640 400 L0 400 Z" fill={shade(a, 0.55)} opacity="0.85" />
          {[{ x: 130, y: 258, s: 0.72 }, { x: 232, y: 238, s: 0.92 }, { x: 356, y: 268, s: 0.68 }, { x: 460, y: 246, s: 0.86 }, { x: 566, y: 280, s: 0.6 }].map((t, i) => (
            <g key={i} transform={`translate(${t.x} ${t.y}) scale(${t.s})`}>
              <line x1="0" y1="0" x2="0" y2="-96" stroke="#eef6fb" strokeWidth="5" strokeLinecap="round" />
              {[0, 120, 240].map((ang) => <line key={ang} x1="0" y1="-92" x2={Math.cos((ang - 90) * Math.PI / 180) * 66} y2={-92 + Math.sin((ang - 90) * Math.PI / 180) * 66} stroke="#eef6fb" strokeWidth="5" strokeLinecap="round" opacity="0.94" />)}
              <circle cx="0" cy="-92" r="6.5" fill={a} />
            </g>
          ))}
          <path d="M0 360 Q160 340 320 358 T640 350 L640 400 L0 400 Z" fill="#0a1a12" opacity="0.8" />
          {wave(376, 4, 46, l, 0.14)}
          {!compact && birds(400, 120, 3, '#0a1a24', 0.8, 0.6)}
        </g>
      );
      break;
    case 'forest':
      art = (
        <g>
          {stars(14, 100, '#eaffd0', 0.4, 1)}
          <circle cx="520" cy="96" r="120" fill={`url(#${uid}-glow)`} />
          {Array.from({ length: 5 }, (_, i) => {
            const x0 = 180 + i * 64;
            return <polygon key={i} points={`${x0},0 ${x0 + 120 + i * 12},0 ${x0 + 396},400 ${x0 + 280},400`} fill={l} opacity={(0.07 - i * 0.008).toFixed(3)} />;
          })}
          <path d="M0 360 Q120 300 220 330 Q360 372 500 310 Q580 276 640 300 L640 400 L0 400 Z" fill="#04100b" />
          {[{ x: 70, s: 1.3 }, { x: 120, s: 1.7 }, { x: 50, s: 1.1 }, { x: 180, s: 1.5 }].map((t, i) => <path key={`l${i}`} d={`M${t.x - 30 * t.s} 400 Q${t.x - 14 * t.s} ${400 - 80 * t.s} ${t.x - 10 * t.s} ${400 - 150 * t.s} Q${t.x - 22 * t.s} ${400 - 210 * t.s} ${t.x - 4 * t.s} ${400 - 246 * t.s} Q${t.x + 2 * t.s} ${400 - 210 * t.s} ${t.x + 4 * t.s} ${400 - 150 * t.s} Q${t.x + 26 * t.s} ${400 - 90 * t.s} ${t.x + 40 * t.s} 400 Z`} fill={deep} />)}
          {[{ x: 520, s: 1.5 }, { x: 570, s: 1.9 }, { x: 620, s: 1.2 }].map((t, i) => <path key={`r${i}`} d={`M${t.x - 34 * t.s} 400 Q${t.x - 14 * t.s} ${400 - 70 * t.s} ${t.x - 8 * t.s} ${400 - 150 * t.s} Q${t.x - 12 * t.s} ${400 - 208 * t.s} ${t.x} ${400 - 226 * t.s} Q${t.x + 14 * t.s} ${400 - 196 * t.s} ${t.x + 10 * t.s} ${400 - 140 * t.s} Q${t.x + 30 * t.s} ${400 - 80 * t.s} ${t.x + 44 * t.s} 400 Z`} fill={shade(a, 0.35)} />)}
          {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={330 + i * 30} cy={318 - i * 10} rx={150} ry={12} fill="#d8ffe8" opacity={(0.12 - i * 0.015).toFixed(3)} />)}
          {pine(250, 352, 1.15, '#03100a')}{pine(300, 366, 0.9, '#03100a')}{pine(210, 372, 0.8, '#03100a')}
          {!compact && birds(360, 130, 3, '#04110c', 0.9, 0.55)}
        </g>
      );
      break;
    case 'polar':
      art = (
        <g>
          {stars(40, 180, '#ffffff', 0.4, 1.4)}
          <path d="M0 120 Q160 50 300 110 Q420 162 520 96 Q580 60 640 86 L640 132 Q560 170 440 150 Q320 190 180 150 Q80 176 0 152 Z" fill={a} opacity="0.6" />
          <path d="M0 96 Q140 150 280 100 Q400 58 540 118 Q600 144 640 128 L640 164 Q560 190 440 166 Q320 122 200 158 Q90 186 0 140 Z" fill={l} opacity="0.45" />
          <path d="M0 290 L96 210 L160 250 L240 180 L330 262 L410 214 L500 270 L580 226 L640 266 L640 400 L0 400 Z" fill="#dcecf6" opacity="0.92" />
          <path d="M96 210 L120 246 L106 252 L132 280 L118 292 L150 330 L96 400 L96 210 Z" fill={a} opacity="0.5" />
          <path d="M240 180 L272 232 L254 240 L288 276 L270 288 L306 332 L240 400 L240 180 Z" fill={a} opacity="0.45" />
          <rect x="0" y="332" width="640" height="68" fill={a} opacity="0.62" />
          <rect x="0" y="332" width="640" height="68" fill={`url(#${uid}-sea)`} opacity="0.8" />
          {wave(352, 5, 50, l, 0.22)}
          {[0, 1, 2].map((i) => <g key={i} transform={`translate(${150 + i * 46} ${346}) scale(${0.85 - i * 0.12})`} fill="#0a1420"><ellipse cx="0" cy="0" rx="12" ry="20" /><circle cx="0" cy="-24" r="10" /><polygon points="8,-24 26,-20 8,-17" fill={l} /><ellipse cx="-12" cy="4" rx="4" ry="14" transform="rotate(22 -12 4)" /><ellipse cx="12" cy="4" rx="4" ry="14" transform="rotate(-22 12 4)" /></g>)}
        </g>
      );
      break;
    case 'loess':
      art = (
        <g>
          <circle cx="520" cy="100" r="120" fill={`url(#${uid}-glow)`} />
          <circle cx="520" cy="100" r="42" fill={l} opacity="0.82" />
          <path d="M0 240 L140 232 L200 236 L280 230 L360 236 L460 230 L560 236 L640 230 L640 400 L0 400 Z" fill={a} opacity="0.86" />
          <path d="M0 240 L140 232 L200 236 L280 230 L360 236 L460 230 L560 236 L640 230 L640 252 L560 256 L460 250 L360 258 L280 250 L200 258 L140 252 L0 258 Z" fill={l} opacity="0.4" />
          {[190, 320, 470].map((x, i) => (
            <g key={i}>
              <path d={`M${x} 236 L${x + 30} 400 L${x - 30} 400 Z`} fill={deep} opacity="0.9" />
              <path d={`M${x + 6} 350 L${x + 24} 350 L${x + 28} 400 L${x + 2} 400 Z`} fill="#2a1c10" opacity="0.65" />
            </g>
          ))}
          {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${30 + i * 44} ${300 + (i % 3) * 34} q40 -10 84 0`} fill="none" stroke={l} strokeWidth="2" opacity="0.35" />)}
          {[0, 1, 2].map((i) => <g key={i} transform={`translate(${80 + i * 30} ${286 + i * 12})`}><path d="M0 0 q22 -26 44 0 Z" fill="#2a1c10" /><rect x="14" y="-2" width="16" height="26" fill="#1a120a" /></g>)}
          <path d="M0 356 Q160 340 320 358 T640 350 L640 400 L0 400 Z" fill="#100c08" />
          {!compact && birds(140, 120, 3, '#2a1c0e', 0.9, 0.55)}
        </g>
      );
      break;
    case 'grassland':
      art = (
        <g>
          <circle cx="480" cy="100" r="110" fill={`url(#${uid}-glow)`} />
          {cloud(170, 96, 1.6, '#ffffff', 0.3)}{cloud(360, 70, 1.1, '#ffffff', 0.22)}{cloud(560, 130, 1, '#ffffff', 0.2)}
          <path d="M0 250 Q120 212 250 240 Q400 270 640 226 L640 400 L0 400 Z" fill={shade(a, 0.6)} />
          <path d="M0 294 Q160 262 330 290 Q470 314 640 276 L640 400 L0 400 Z" fill={shade(a, 0.78)} />
          <path d="M0 336 Q180 310 340 334 Q500 356 640 324 L640 400 L0 400 Z" fill={shade(a, 0.45)} />
          <path d="M320 400 Q280 352 380 330 Q450 314 420 288 Q400 270 460 276" fill="none" stroke={l} strokeWidth="10" opacity="0.5" strokeLinecap="round" />
          <path d="M320 400 Q280 352 380 330 Q450 314 420 288 Q400 270 460 276" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.45" strokeLinecap="round" />
          {[{ x: 140, y: 312, s: 1 }, { x: 210, y: 330, s: 0.8 }].map((y, i) => <g key={i} transform={`translate(${y.x} ${y.y}) scale(${y.s})`}><path d="M-34 0 Q-34 -32 0 -34 Q34 -32 34 0 Z" fill="#f4efe0" /><path d="M-24 -2 Q-24 -24 0 -26 Q24 -24 24 -2 Z" fill={a} opacity="0.45" /><rect x="-4" y="-46" width="8" height="14" fill="#3a2a1a" /><polygon points="0,-56 26,-50 0,-44" fill="#c94f2c" /></g>)}
          {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={Math.round(60 + R() * 520)} cy={Math.round(340 + R() * 40)} r={(1.6 + R() * 1.6).toFixed(1)} fill="#f7f2e4" opacity="0.82" />)}
          {Array.from({ length: 18 }, (_, i) => <path key={`g${i}`} d={`M${20 + i * 36} ${378 + (i % 3) * 6} q4 -16 10 -22`} fill="none" stroke={l} strokeWidth="1.6" opacity="0.35" />)}
          {!compact && birds(240, 110, 3, '#0c1210', 0.9, 0.6)}
        </g>
      );
      break;
    case 'saltlake':
      art = (
        <g>
          {stars(26, 110, l, 0.4, 1.2)}
          <circle cx="320" cy="200" r="150" fill={`url(#${uid}-glow)`} />
          <circle cx="320" cy="176" r="42" fill={l} opacity="0.85" />
          <path d="M0 200 L100 152 L170 178 L250 136 L330 174 L410 144 L500 180 L580 158 L640 190 L640 200 Z" fill={deep} />
          <rect x="0" y="200" width="640" height="200" fill={a} opacity="0.5" />
          <rect x="0" y="200" width="640" height="200" fill={`url(#${uid}-sea)`} opacity="0.7" />
          <g transform="translate(0 400) scale(1 -1)" opacity="0.55">
            <path d="M0 200 L100 152 L170 178 L250 136 L330 174 L410 144 L500 180 L580 158 L640 190 L640 200 Z" fill={a} />
            <circle cx="320" cy="176" r="42" fill={l} />
          </g>
          <rect x="0" y="200" width="640" height="3" fill={l} opacity="0.5" />
          {Array.from({ length: 6 }, (_, i) => <line key={i} x1={0 + i * 10} y1={206 + i * 6} x2={640 - i * 64} y2={206 + i * 6} stroke="#ffffff" strokeWidth="1.4" opacity={(0.2 - i * 0.025).toFixed(2)} />)}
          {Array.from({ length: 7 }, (_, i) => <line key={`c${i}`} x1={40 + i * 92} y1={330} x2={10 + i * 92} y2={400} stroke={l} strokeWidth="1.5" opacity="0.28" />)}
          {Array.from({ length: 4 }, (_, i) => <line key={`d${i}`} x1={20} y1={344 + i * 16} x2={620} y2={344 + i * 16} stroke={l} strokeWidth="1.2" opacity="0.16" />)}
        </g>
      );
      break;
    case 'canyon':
      art = (
        <g>
          <circle cx="320" cy="100" r="130" fill={`url(#${uid}-glow)`} />
          <polygon points="300,0 340,0 430,400 370,400" fill={l} opacity="0.12" />
          <path d="M0 0 L250 0 L300 120 L240 200 L310 300 L260 400 L0 400 Z" fill={deep} />
          <path d="M250 0 L300 120 L240 200 L310 300 L260 400 L240 400 L282 300 L212 200 L272 120 L226 0 Z" fill={a} opacity="0.55" />
          <path d="M640 0 L420 0 L380 130 L440 210 L370 310 L410 400 L640 400 Z" fill={shade(bg, 0.5)} />
          <path d="M420 0 L380 130 L440 210 L370 310 L410 400 L392 400 L350 310 L416 210 L358 130 L396 0 Z" fill={a} opacity="0.42" />
          {Array.from({ length: 7 }, (_, i) => <path key={i} d={`M${30 + (i % 2) * 30} ${120 + i * 34} Q${140} ${130 + i * 34} ${262 - i * 4} ${140 + i * 34}`} fill="none" stroke={l} strokeWidth="2" opacity={(0.34 - i * 0.03).toFixed(2)} />)}
          {Array.from({ length: 7 }, (_, i) => <path key={`r${i}`} d={`M${610 - (i % 2) * 20} ${130 + i * 34} Q${500} ${140 + i * 34} ${392 + i * 4} ${148 + i * 34}`} fill="none" stroke={l} strokeWidth="2" opacity={(0.3 - i * 0.025).toFixed(2)} />)}
          <path d="M270 400 Q300 330 320 400 Z" fill={a} opacity="0.9" />
          <path d="M296 400 Q316 344 344 400 Z" fill={l} opacity="0.42" />
          <path d="M356 400 Q376 350 404 400 Z" fill={l} opacity="0.25" />
          {!compact && <g transform="translate(330 128)"><path d="M0 0 q16 -12 34 -4 q-12 2 -16 10 q-10 -2 -18 -6 Z" fill="#0a141c" /><path d="M0 0 q10 -18 18 -26 q2 16 -6 28 Z" fill="#0a141c" /></g>}
        </g>
      );
      break;
    case 'satellite':
      art = (
        <g>
          {stars(50, 320, l, 0.4, 1.5)}
          <circle cx="320" cy="470" r="240" fill={a} />
          <circle cx="320" cy="470" r="240" fill={`url(#${uid}-earth)`} />
          <circle cx="320" cy="470" r="244" fill="none" stroke={l} strokeWidth="5" opacity="0.55" />
          <path d="M0 300 Q200 340 380 300 Q520 270 640 300" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.2" strokeDasharray="6 8" />
          <g transform="translate(400 150) rotate(-18)">
            <rect x="-18" y="-22" width="36" height="44" rx="5" fill="#dbe6f2" />
            <rect x="-52" y="-46" width="42" height="28" fill={a} opacity="0.9" /><rect x="10" y="-46" width="42" height="28" fill={a} opacity="0.9" />
            <rect x="-52" y="18" width="42" height="28" fill={a} opacity="0.9" /><rect x="10" y="18" width="42" height="28" fill={a} opacity="0.9" />
            <line x1="-10" y1="-24" x2="-24" y2="-38" stroke="#dbe6f2" strokeWidth="2.5" /><line x1="10" y1="-24" x2="24" y2="-38" stroke="#dbe6f2" strokeWidth="2.5" />
            <circle cx="0" cy="6" r="8" fill={l} />
            <path d="M0 26 q-10 14 -26 18" fill="none" stroke={l} strokeWidth="2.5" strokeLinecap="round" /><circle cx="-28" cy="45" r="3" fill={l} />
          </g>
          <path d="M390 190 Q300 250 220 300" fill="none" stroke={l} strokeWidth="1.6" strokeDasharray="4 7" opacity="0.5" />
          {[0, 1, 2].map((i) => <circle key={i} cx={360 - i * 38} cy={212 + i * 26} r={10 + i * 7} fill="none" stroke={l} strokeWidth="1.4" opacity={(0.4 - i * 0.1).toFixed(2)} />)}
        </g>
      );
      break;
    case 'contour':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="400" fill={deep} opacity="0.6" />
          {Array.from({ length: 9 }, (_, i) => <line key={`g${i}`} x1={i * 72} y1="0" x2={i * 72} y2="400" stroke={l} strokeWidth="0.8" opacity="0.1" />)}
          {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="0" y1={i * 72} x2="640" y2={i * 72} stroke={l} strokeWidth="0.8" opacity="0.1" />)}
          {[128, 106, 86, 68, 52, 38, 26, 16, 8].map((r, i) => (
            <ellipse key={i} cx={252} cy={188} rx={r * 1.3} ry={r * 0.92} fill="none" stroke={i % 2 === 0 ? l : a} strokeWidth={i < 2 ? 3 : 2} opacity={(0.78 - i * 0.055).toFixed(2)} transform={`rotate(-14 252 188)`} />
          ))}
          {[60, 46, 32, 20].map((r, i) => <ellipse key={i} cx={500} cy={282} rx={r * 1.25} ry={r * 0.85} fill="none" stroke={a} strokeWidth="1.8" opacity={(0.6 - i * 0.1).toFixed(2)} transform={`rotate(18 500 282)`} />)}
          <path d="M80 360 Q190 306 250 300 Q330 292 380 236 Q430 180 520 160 Q580 148 640 120" fill="none" stroke={l} strokeWidth="3.4" opacity="0.9" />
          <path d="M80 360 Q190 306 250 300 Q330 292 380 236 Q430 180 520 160 Q580 148 640 120" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.5" />
          <g transform="translate(252 188)"><polygon points="0,-16 14,10 -14,10" fill={l} /><polygon points="0,-16 4,10 0,6 -4,10" fill={deep} opacity="0.5" /></g>
          <g transform="translate(500 282)"><circle r="7" fill={a} /><circle r="13" fill="none" stroke={l} strokeWidth="1.2" opacity="0.6" /></g>
          {[80, 150, 220, 292, 360].map((x, i) => <polygon key={i} points={`${x + 20},${340 - i * 36} ${x + 28},${354 - i * 36} ${x + 12},${354 - i * 36}`} fill={l} opacity="0.6" />)}
          <text x="40" y="52" fontSize="20" fontFamily="monospace" fontWeight="700" fill={l} opacity="0.65">CONTOUR MAP · 100m</text>
          <g transform="translate(566 62)"><circle r="22" fill="none" stroke={l} strokeWidth="1.6" opacity="0.6" /><polygon points="0,-16 5,2 0,-2 -5,2" fill={l} opacity="0.8" /><polygon points="0,16 5,-2 0,2 -5,-2" fill={a} opacity="0.6" /></g>
        </g>
      );
      break;
    case 'soil':
      art = (
        <g>
          <rect x="0" y="0" width="640" height="120" fill={`url(#${uid}-sky)`} />
          <circle cx="510" cy="66" r="82" fill={`url(#${uid}-glow)`} />
          {pine(110, 128, 1.4, '#04100b')}{pine(170, 128, 1, '#04100b')}
          <rect x="0" y="120" width="640" height="280" fill={a} opacity="0.88" />
          <rect x="0" y="120" width="640" height="22" fill="#3f6f3a" />
          {Array.from({ length: 34 }, (_, i) => <path key={i} d={`M${i * 20} 122 q3 -16 8 -22`} fill="none" stroke="#7ebc63" strokeWidth="2" opacity="0.8" />)}
          <path d="M0 148 Q160 138 320 150 T640 144 L640 192 Q480 202 320 190 T0 194 Z" fill="#241a10" />
          <path d="M0 198 Q140 190 320 200 T640 194 L640 244 Q480 256 320 242 T0 248 Z" fill="#6a4a2a" />
          <path d="M0 252 Q180 244 340 254 T640 248 L640 304 Q500 316 340 302 T0 308 Z" fill="#a8632f" />
          <path d="M0 312 Q160 304 320 314 T640 308 L640 400 L0 400 Z" fill="#5f5546" />
          {Array.from({ length: 9 }, (_, i) => <ellipse key={i} cx={70 + i * 66} cy={330 + (i % 3) * 20} rx={20 + (i % 3) * 8} ry={12 + (i % 2) * 5} fill="#8e8576" opacity="0.7" />)}
          <g stroke="#c9a06a" strokeWidth="2" fill="none" opacity="0.75"><path d="M110 128 Q108 170 96 198 M110 128 Q116 160 132 180 M112 150 Q90 160 76 150" /><path d="M170 128 Q172 166 186 190 M170 128 Q166 158 154 172" /></g>
          <g transform="translate(330 214)"><path d="M0 0 q14 -10 28 -2 q10 6 6 14 q-10 12 -26 8 q-16 -6 -8 -20 Z" fill="#d98c7a" opacity="0.8" /><circle cx="8" cy="4" r="1.6" fill="#3a1e14" /><circle cx="20" cy="6" r="1.6" fill="#3a1e14" /></g>
          {Array.from({ length: 8 }, (_, i) => <circle key={`p${i}`} cx={Math.round(60 + R() * 520)} cy={Math.round(168 + R() * 60)} r={(1 + R() * 1.6).toFixed(1)} fill="#e6c88f" opacity="0.4" />)}
        </g>
      );
      break;
    default:
      art = (
        <g>
          {stars(30, 200)}
          <circle cx="320" cy="200" r="130" fill={`url(#${uid}-glow)`} />
          <circle cx="320" cy="200" r="80" fill={a} opacity="0.8" />
          <path d="M0 320 Q160 280 320 310 T640 300 L640 400 L0 400 Z" fill={deep} />
        </g>
      );
  }

  const capLines = showCaption ? splitCaption(caption) : [];
  const capW = Math.min(560, Math.max(170, ...capLines.map((s) => s.length * 24 + 44)));
  const capH = capLines.length > 1 ? 68 : 44;
  const g = String(glyph || '').trim().slice(0, 1);

  return (
    <div className={`recite-art ${rounded ? 'rounded' : ''} ${className}`}>
      <svg viewBox="0 0 640 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label={caption || scene}>
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0%" stopColor={shade(bg, 1.25)} />
            <stop offset="55%" stopColor={bg} />
            <stop offset="100%" stopColor={deep} />
          </linearGradient>
          <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={shade(bg, 0.6)} />
            <stop offset="60%" stopColor={a} stopOpacity="0.55" />
            <stop offset="100%" stopColor={l} stopOpacity="0.5" />
          </linearGradient>
          <radialGradient id={`${uid}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={l} stopOpacity="0.6" />
            <stop offset="42%" stopColor={a} stopOpacity="0.3" />
            <stop offset="100%" stopColor={a} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-sun`} cx="42%" cy="38%" r="62%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="55%" stopColor={l} stopOpacity="0.7" />
            <stop offset="100%" stopColor={a} stopOpacity="0.5" />
          </radialGradient>
          <radialGradient id={`${uid}-earth`} cx="34%" cy="30%" r="78%">
            <stop offset="0%" stopColor="#7fd2ff" stopOpacity="0.5" />
            <stop offset="55%" stopColor={a} stopOpacity="0.2" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.62" />
          </radialGradient>
          <linearGradient id={`${uid}-sea`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="35%" stopColor={a} stopOpacity="0.1" />
            <stop offset="100%" stopColor={deep} stopOpacity="0.75" />
          </linearGradient>
          <linearGradient id={`${uid}-vig`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#000" stopOpacity="0.06" />
            <stop offset="66%" stopColor="#000" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.62" />
          </linearGradient>
        </defs>
        <rect width="640" height="400" fill={`url(#${uid}-bg)`} />
        {g && (
          <text x="618" y="270" textAnchor="end" fontSize="252" fontFamily="'STKaiti','KaiTi','Songti SC','Noto Serif SC',serif" fontWeight="800" fill={l} opacity="0.085">{g}</text>
        )}
        {art}
        <rect width="640" height="400" fill={`url(#${uid}-vig)`} />
        {capLines.length > 0 && (
          <g>
            <rect x="20" y={400 - 22 - capH} width={capW} height={capH} rx="10" fill="#05070d" opacity="0.66" />
            <rect x="20" y={400 - 22 - capH} width="5" height={capH} rx="2.5" fill={a} />
            {capLines.map((line, i) => (
              <text key={i} x="38" y={400 - 22 - capH + 28 + i * 26} fontSize="18.5" fontFamily="'Noto Serif SC','Songti SC','STZhongsong','SimSun',serif" fontWeight="700" fill="#fff8ec" opacity="0.97">{line}</text>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
}
