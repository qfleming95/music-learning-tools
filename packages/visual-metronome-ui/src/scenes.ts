export const scenes = {
  arc: ['Skipping Stones', 'Follow the ball. Each landing marks a beat.', 'M2 19Q7 -7 12 19Q17 -7 22 19M1 20h3m6 0h4m6 0h3'],
  pendulum: ['Pendulum', 'Count each time the arm changes direction.', 'M4 16Q12 24 20 16M12 3l6 11M9 3h6M21 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0'],
  orbit: ['Orbit Pulse', 'One lap per bar. Watch the satellite meet each planet.', 'M18 5a9 9 0 1 0 3 7M21 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0M13 12a1 1 0 1 1-2 0a1 1 0 1 1 2 0'],
  runway: ['Runway', 'Play when each stripe reaches the line nearest you.', 'M2 21L9 3h6l7 18M5 16h14M7 10h10M12 5v1m0 6v1m0 6v2'],
  bloom: ['Bloom', 'Each petal opens on a beat. A flower lasts one bar.', 'M12 12C-2 1 14 0 12 12C22 -2 24 14 12 12C26 23 10 24 12 12C2 26 0 10 12 12Z'],
  ripple: ['Ripples', 'Meet the shrinking rings as they touch the center.', 'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0a6 6 0 1 1 12 0M12 11v2'],
  skyline: ['Skyline', 'Each tower fills from the bottom and lights up on the beat.', 'M3 21V10h6v11M9 21V3h6v18M15 21V7h6v14M1 21h22'],
  count: ['Big Count', 'Read the beat number and follow the smaller pulses below.', 'M3 7l4-3v16m-4 0h8m2-13c1-5 10-4 8 2l-8 11h9'],
};

export type Mode = keyof typeof scenes;
export interface Display {
  mode: Mode;
  beats: number;
  microbeats: number;
  leftBarPrimary: string;
  rightBarPrimary: string;
  ballRadius: number;
  amplitude: number;
  showPath: boolean;
  canvasFlashEnabled: boolean;
}

const tau = Math.PI * 2;
const paper = '#fff9df';
const glass = '#cdf7e530';

export function render(c: CanvasRenderingContext2D, w: number, h: number, s: Display, beat: number, playing: boolean) {
  const { beats: n, microbeats: m, leftBarPrimary: gold, rightBarPrimary: mint, showPath } = s;
  const index = Math.floor(beat) % n;
  const t = beat % 1;
  const sub = Math.floor(t * m);
  const pulse = playing ? Math.exp(-7 * (t * m % 1)) : 0;
  const hit = playing ? Math.exp(-6 * t) : 0;
  const x = w / 2, y = h / 2;
  const u = Math.min(w, h);
  const size = u * (.019 + s.ballRadius / 2600);
  const span = .55 + s.amplitude / 800;
  const color = (i: number) => i % n === 0 ? gold : mint;

  function dot(a: number, b: number, r: number, ink: string, stroke = 0, ry = r) {
    c.beginPath();
    c.ellipse(a, b, r, ry, 0, 0, tau);
    if (stroke) {
      c.lineWidth = stroke;
      c.strokeStyle = ink;
      c.stroke();
    } else {
      c.fillStyle = ink;
      c.fill();
    }
  }
  function line(a: number, b: number, d: number, e: number, ink: string, width = 2) {
    c.beginPath();
    c.moveTo(a,b);
    c.lineTo(d,e);
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke();
  }
  function label(value: number, a: number, b: number, font: number, ink = paper) {
    c.fillStyle = ink;
    c.font = '700 ' + font + 'px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(String(value), a, b);
  }
  function orb(a: number, b: number, r = size, ink = gold) {
    c.shadowColor = ink;
    c.shadowBlur = r * .9;
    dot(a,b,r,ink);
    c.shadowBlur = 0;
    dot(a - r * .25,b - r * .32,r * .24,'#ffffff90');
  }

  c.save();
  const sky = c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#102529');
  sky.addColorStop(.72,'#204947');
  sky.addColorStop(1,'#102c30');
  c.fillStyle = sky;
  c.fillRect(0,0,w,h);
  for (let i = 1; i < w * h / 3000; i++) {
    dot(w * (i * .618 % 1), h * (i * i * .1373 % 1), .55 + i % 4 * .29, '#ffffdd42');
  }
  if (s.canvasFlashEnabled && hit) {
    c.globalAlpha = hit * .12;
    c.fillStyle = color(index);
    c.fillRect(0,0,w,h);
    c.globalAlpha = 1;
  }

  switch (s.mode) {
    case 'arc': {
      const water = h * .76;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(0,water);
        for (let i = 0; i <= 100; i++) {
          const q = i / 100;
          c.lineTo(q*w, water - h * (.19 - k*.053 + .054*Math.sin(10*q + k*4) + .022*Math.cos(26*q+k)));
        }
        c.lineTo(w,water);
        c.fillStyle = ['#31605a','#214a49','#15383a'][k];
        c.fill();
      }
      line(0,water,w,water,glass);
      for (let i = 1; i < 54; i++) {
        const a = w*(i*.3819%1), b = water + h*.23*(i*i*.0347%1);
        line(a,b,a+w*.044,b,'#ade6d516',1.5);
      }
      // Travel back across the stones on alternate bars without teleporting.
      const step = .81*w/n;
      const reverse = Math.floor(beat/n)%2 === 1;
      const px = (i: number) => w*.095 + (reverse ? n-i : i)*step;
      const r = Math.min(size*1.35,step*.35);
      const lift = Math.min(h*.53*span, step*1.25);
      const py = (p: number) => water-r-4-lift*4*p*(1-p);
      for (let i = 0; i <= n; i++) {
        const a = px(i);
        if (i < n && showPath) {
          c.beginPath();
          c.moveTo(a,py(0));
          c.quadraticCurveTo(px(i+.5),py(0)-2*lift,px(i+1),py(1));
          c.strokeStyle = i===index ? paper : '#ffffff59';
          c.lineWidth = 2;
          c.setLineDash([4,7]);
          c.stroke();
          c.setLineDash([]);
          for (let j=1;j<m;j++) dot(px(i+j/m),py(j/m),4,mint);
        }
        dot(a,water,Math.min(step*.41,u*.09),color(i),0,4);
        label(i%n+1,a,water+h*.103,Math.min(19,step*.61,h*.065),color(i));
      }
      if (hit) {
        c.globalAlpha = hit;
        dot(px(index),water,step*(.25+t),color(index),2,4+t*20);
        c.globalAlpha = 1;
      }
      orb(px(index+t),py(t),r*(1+.09*pulse));
      break;
    }
    case 'pendulum': {
      const angle = (p: number) => -1.04*span*Math.cos(Math.PI*p);
      const length = Math.min(h*.72,w*.42/Math.sin(1.04*span));
      const top = (h-length)/2;
      const ax = (p: number) => x+length*Math.sin(angle(p));
      const ay = (p: number) => top+length*Math.cos(angle(p));
      if (showPath) {
        for (let i=0;i<=60;i++) dot(ax(i/60),ay(i/60),1.6,glass);
        for (let i=0;i<=m;i++) dot(ax(i/m),ay(i/m),i%m ? 5 : size*1.6,i ? mint : gold,2);
      }
      line(x,top,ax(beat),ay(beat),paper,4);
      dot(x,top,8,paper);
      orb(ax(beat),ay(beat),size*(1.38+.26*pulse),Math.round(beat)%2 ? mint : gold);
      break;
    }
    case 'orbit': {
      const r = .37*u*span;
      if (showPath) {
        dot(x,y,r,glass,3);
        dot(x,y,r*.78,glass,1);
      }
      for (let i=0;i<n*m;i++) {
        const a = tau*i/(n*m);
        if (i%m && !showPath) continue;
        dot(x+r*Math.sin(a),y-r*Math.cos(a),i%m ? 3 : Math.min(size,r*2/n),color(Math.floor(i/m)),i%m ? 0 : 3);
      }
      for (let i=18;i>=0;i--) {
        const a = tau*(beat-i*.018)/n;
        c.globalAlpha = 1-i/19;
        dot(x+r*Math.sin(a),y-r*Math.cos(a),size*(1-i/22),gold);
      }
      c.globalAlpha = 1;
      label(index+1,x,y,u*(.19+.035*pulse));
      break;
    }
    case 'runway': {
      const horizon = h*.18;
      const depth = (d: number) => Math.pow(1-d/5,2);
      const width = (z: number) => w*(.045+.38*z);
      const height = (z: number) => horizon+z*h*.62;
      if (showPath) for (let i=-2;i<=2;i++) line(x+i*width(0)/2,horizon,x+i*width(1)/2,height(1),glass);
      line(x-width(1),height(1),x+width(1),height(1),paper,4+hit*10);
      for (let i=5*m;i>=0;i--) {
        const d = i/m-t;
        if (d<0) continue;
        const z = depth(d), a = width(z), b = height(z);
        const k = (index+Math.floor(i/m))%n;
        line(x-a,b,x+a,b,i%m ? glass : color(k),i%m ? 2 : 2+size*z);
        if (!(i%m) && z>.13) label(k+1,x,b-u*.09*z, u*.105*z);
      }
      break;
    }
    case 'bloom': {
      const r = u*.19*span;
      for (let i=0;i<n;i++) {
        c.save();
        c.translate(x,y);
        c.rotate(tau*i/n);
        const open = i<index ? 1 : i===index ? .87+.13*hit : .32;
        c.globalAlpha = i<=index ? .88 : .32;
        dot(0,-r*open,r*Math.min(.54,2.6/n)*open,color(i),0,r*open);
        if (showPath) line(0,0,0,-r*1.85,paper,1);
        c.restore();
      }
      orb(x,y,size*(1.65+.44*pulse));
      break;
    }
    case 'ripple': {
      for (let i=3*m;i>=0;i--) {
        const distance = i/m-t;
        if (distance<0) continue;
        c.globalAlpha = 1-distance/3;
        dot(x,y,size+u*.135*distance,i%m ? paper : color(index+Math.floor(i/m)),i%m ? 1 : 5);
      }
      c.globalAlpha = 1;
      orb(x,y,size*(1+.38*pulse),color(index));
      break;
    }
    case 'skyline': {
      const step = Math.min(w*.87/n,u*.48);
      for (let i=0;i<n;i++) {
        const a = x+step*(i-n/2+.1);
        const height = h*(.47+.23*(i*7%5)/4);
        const bottom = h*.84;
        const fill = n===1 ? Math.max(t,hit) : i===index ? 1 : i===(index+1)%n ? t : 0;
        c.fillStyle = glass;
        c.fillRect(a,bottom-height,step*.8,height);
        c.fillStyle = i===index && hit>.6 ? paper : color(i);
        c.fillRect(a,bottom-height*fill, step*.8,height*fill);
        if (showPath) for (let j=1;j<m;j++) line(a,bottom-height*j/m,a+step*.8,bottom-height*j/m,'#173639');
        label(i+1,a+step*.4,bottom-height-22,Math.min(22,step*.6));
      }
      break;
    }
    case 'count': {
      label(index+1,x,y*.93,u*(.54+.06*hit),color(index));
      for (let i=0;i<m;i++) dot(x+(i-(m-1)/2)*u*.13,h*.86,size*.76,i===sub ? paper : glass);
      break;
    }
  }
  c.restore();
}
