// The "Color" step: two kids at a table paint the cut-out figures. Needs film.js first.
// Usage: const c=new ColorScene(canvas); c.draw(p) with p from 0 to 1. Same size and look as Film (1360:620, transparent background on #E9E3F4).
class ColorScene {
  constructor(cv) {
    this.cv = cv;
    this.g = cv.getContext('2d');
    const o = (this.off = document.createElement('canvas'));
    o.width = 1360;
    o.height = 620;
    this.f = new Film(o);
    this.on = new Film(cv);
  }
  line(pts, w, c, g = this.g) {
    g.beginPath();
    g.moveTo(...pts[0]);
    if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]);
    else pts.slice(1).forEach((q) => g.lineTo(...q));
    g.lineWidth = w;
    g.strokeStyle = c;
    g.lineCap = g.lineJoin = 'round';
    g.stroke();
  }
  el(x, y, a, b, c, r = 0) {
    const g = this.g;
    g.beginPath();
    g.ellipse(x, y, a, b, r, 0, 7);
    g.fillStyle = c;
    g.fill();
  }
  rr(x, y, w, h, r, c) {
    const g = this.g;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = c;
    g.fill();
  }
  // back-and-forth strokes down the rows b ([y, left, right]), the part done by p, and where the tip is
  track(b, p) {
    const n = b.length - 1,
      pts = b.map((q, i) => [q[i % 2 ? 2 : 1], q[0]]),
      u = p * n,
      i = Math.min(n - 1, Math.floor(u)),
      k = u - i,
      e = k * k * (3 - 2 * k),
      tip = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * e, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * e];
    return { d: [...pts.slice(0, i + 1), tip], tip };
  }
  figure(n, m, b, p) {
    const g = this.g,
      o = this.f.g;
    this.on.piece(n, m, 0, 1.2);
    if (p <= 0) return;
    if (p >= 1) {
      this.on.piece(n, m, 1);
      return;
    }
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, 1360, 620);
    this.f.piece(n, m, 1);
    o.globalCompositeOperation = 'destination-in';
    this.line(this.track(b, p).d, 62, '#000', o);
    o.globalCompositeOperation = 'source-over';
    g.drawImage(this.off, 0, 0);
  }
  kid(x, k, look) {
    const g = this.g,
      y = 168;
    g.save();
    // body
    g.beginPath();
    g.moveTo(x - 88, 350);
    g.quadraticCurveTo(x - 92, 252, x - 34, 240);
    g.lineTo(x + 34, 240);
    g.quadraticCurveTo(x + 92, 252, x + 88, 350);
    g.closePath();
    g.fillStyle = k.shirt;
    g.fill();
    this.rr(x - 17, 212, 34, 40, 15, k.shade);
    g.translate(x + look * 5, y);
    g.rotate(look * 0.05);
    g.translate(-x, -y);
    if (k.puffs) {
      for (const s of [-1, 1]) {
        this.el(x + s * 72, y - 54, 37, 37, k.hair);
        this.el(x + s * 51, y - 38, 9, 9, '#AE96D4');
      }
    }
    this.el(x, y - 12, 74, 73, k.hair);
    for (const s of [-1, 1]) this.el(x + s * 67, y + 10, 12, 15, k.skin);
    // face
    g.beginPath();
    g.roundRect(x - 65, y - 60, 130, 128, 62);
    g.fillStyle = k.skin;
    g.fill();
    // fringe
    g.beginPath();
    if (k.puffs) {
      g.moveTo(x - 68, y - 2);
      g.quadraticCurveTo(x - 66, y - 76, x, y - 80);
      g.quadraticCurveTo(x + 66, y - 76, x + 68, y - 2);
      g.quadraticCurveTo(x + 44, y - 40, x, y - 46);
      g.quadraticCurveTo(x - 44, y - 40, x - 68, y - 2);
    } else {
      g.moveTo(x - 70, y + 2);
      g.quadraticCurveTo(x - 84, y - 84, x - 6, y - 88);
      g.quadraticCurveTo(x + 80, y - 92, x + 70, y + 2);
      g.quadraticCurveTo(x + 62, y - 24, x + 48, y - 34);
      g.quadraticCurveTo(x + 6, y - 22, x - 30, y - 46);
      g.quadraticCurveTo(x - 58, y - 30, x - 70, y + 2);
    }
    g.fillStyle = k.hair;
    g.fill();
    const d = look * 6;
    for (const s of [-1, 1]) {
      this.el(x + s * 25 + d, y + 12, 6.5, 7.5, '#38402A');
      this.el(x + s * 25 + d + 2, y + 9.5, 2, 2, '#FFFFFF');
      this.el(x + s * 42 + d * 0.6, y + 30, 10, 6.5, k.cheek);
    }
    g.beginPath();
    g.moveTo(x - 15 + d, y + 32);
    g.quadraticCurveTo(x + d, y + 50, x + 15 + d, y + 32);
    g.closePath();
    g.fillStyle = '#FFFFFF';
    g.fill();
    g.strokeStyle = '#38402A';
    g.lineWidth = 3.5;
    g.lineJoin = g.lineCap = 'round';
    g.stroke();
    g.restore();
  }
  arm(k, sx, sy, hx, hy, bend) {
    const g = this.g,
      ex = (sx + hx) / 2 + bend,
      ey = (sy + hy) / 2 + 18,
      q = 0.62,
      a = (1 - q) ** 2,
      b = 2 * q * (1 - q),
      c = q * q,
      mx = a * sx + b * ex + c * hx,
      my = a * sy + b * ey + c * hy;
    this.line(
      [
        [sx, sy],
        [ex, ey],
        [hx, hy],
      ],
      27,
      k.skin,
    );
    g.save();
    g.globalAlpha = 0.22;
    this.line(
      [
        [sx, sy],
        [sx + (ex - sx) * q, sy + (ey - sy) * q],
        [mx, my],
      ],
      48,
      '#38402A',
    );
    g.restore();
    this.line(
      [
        [sx, sy],
        [sx + (ex - sx) * q, sy + (ey - sy) * q],
        [mx, my],
      ],
      42,
      k.shirt,
    );
    this.line(
      [
        [mx, my],
        [mx + 0.1, my],
      ],
      46,
      k.cuff,
    );
  }
  hand(k, x, y) {
    this.el(x, y, 19, 18, k.skin);
    for (const i of [-1, 0, 1])
      this.line(
        [
          [x + i * 10, y + 4],
          [x + i * 9 - 2, y + 20],
        ],
        10,
        k.skin,
      );
  }
  tool(t, tip, hx, hy) {
    const a = Math.atan2(hy - tip[1], hx - tip[0]),
      c = Math.cos(a),
      s = Math.sin(a),
      at = (q) => [tip[0] + c * q, tip[1] + s * q];
    if (t.brush) {
      this.line([at(26), at(104)], 8, '#8C74B5');
      this.line([at(16), at(32)], 12, '#C9BEDD');
      this.line([at(5), at(14)], 13, t.ink);
    } else {
      this.line([at(20), at(94)], 17, '#C9BEDD');
      this.line([at(72), at(94)], 17, t.ink);
      this.line([at(4), at(20)], 7, t.ink);
    }
  }
  draw(p) {
    const g = this.g,
      K = this.cv.width / 1360;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    // everything is drawn in 1360 x 620 units; the figure mask is drawn at that size too
    g.setTransform(K, 0, 0, K, 0, 0);
    const A = {
        skin: '#C68E63',
        shade: '#AD7850',
        cheek: '#D98B6A',
        hair: '#4A3426',
        shirt: '#F99963',
        cuff: '#D97A45',
        puffs: 1,
      },
      B = {
        skin: '#F0C6A0',
        shade: '#DDAE86',
        cheek: '#F2A58C',
        hair: '#8A5A34',
        shirt: '#7F9A72',
        cuff: '#68724D',
      };
    const u = Math.max(0, Math.min(1, (p - 0.04) / 0.84)),
      w = Math.sin(p * 9);
    const a = [
        [384, 400, 545],
        [404, 385, 560],
        [432, 330, 560],
        [458, 265, 520],
        [484, 300, 510],
        [510, 345, 500],
        [538, 372, 490],
        [566, 372, 480],
      ],
      b = [
        [382, 935, 975],
        [398, 890, 1040],
        [418, 868, 1058],
        [440, 905, 1030],
        [466, 950, 980],
        [500, 950, 980],
        [536, 950, 980],
        [568, 950, 980],
      ],
      ta = this.track(a, u),
      tb = this.track(b, u);
    const la = (ta.tip[0] - 405) / 160,
      lb = (tb.tip[0] - 964) / 100;
    this.kid(405, A, la);
    this.kid(964, B, lb);
    // table
    this.rr(120, 336, 1120, 276, 34, '#C9BEDD');
    this.rr(120, 330, 1120, 270, 34, '#FFFFFF');
    // a finished palm, paint pots and a marker between them
    this.on.piece(2, [1.3, 0, 0, 1.24, 704, 586], 1, 1.2);
    [
      ['#7F9A72', 640],
      ['#F99963', 704],
      ['#AE96D4', 768],
    ].forEach(([c, x]) => {
      this.rr(x - 25, 372, 50, 44, 11, '#D9CFEC');
      this.el(x, 373, 25, 10, '#F4F0FA');
      this.el(x, 374, 19, 7, c);
    });
    // free hands hold the card still
    const fa = [2.05, 0, 0, 1.96, 410, 578],
      fb = [1.72, 0, 0, 1.64, 964, 582];
    this.figure(0, fa, a, u);
    this.figure(1, fb, b, u);
    const done = Math.max(0, Math.min(1, (p - 0.88) / 0.08)),
      up = done * done * (3 - 2 * done),
      rest = (t, q) => [t[0] + (q[0] - t[0]) * up, t[1] + (q[1] - t[1]) * up];
    this.arm(A, 330, 272, 232, 430, -64);
    this.hand(A, 232, 436);
    this.arm(B, 1040, 272, 1128, 430, 64);
    this.hand(B, 1128, 436);
    const t1 = rest(ta.tip, [596, 500]),
      h1 = [t1[0] + 34, t1[1] - 52],
      t2 = rest(tb.tip, [836, 500]),
      h2 = [t2[0] - 30, t2[1] - 52];
    this.arm(A, 480, 272, h1[0], h1[1], 56);
    this.tool({ brush: 1, ink: '#7F9A72' }, t1, ...h1);
    this.hand(A, ...h1);
    this.arm(B, 890, 272, h2[0], h2[1], -56);
    this.tool({ ink: '#AE96D4' }, t2, ...h2);
    this.hand(B, ...h2);
  }
}
