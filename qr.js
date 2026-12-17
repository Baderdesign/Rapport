"use strict";
/* QR-Code-Generator: wird von der Haupt-App (index.html) und der Station (station.html) gemeinsam benutzt */
/* QR-Code (Byte-Modus, Korrektur M, Version 1–9) ohne Bibliothek */
function qrMatrix(text, forceMask) {
  const RS = [
    null,
    [1, 26, 16],
    [1, 44, 28],
    [1, 70, 44],
    [2, 50, 32],
    [2, 67, 43],
    [4, 43, 27],
    [4, 49, 31],
    [2, 60, 38, 2, 61, 39],
    [3, 58, 36, 2, 59, 37]
  ];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
  const bytes = [];
  const u = unescape(encodeURIComponent(text));
  for (var i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i));
  let ver = 0,
    dataCw;
  for (let v = 1; v <= 9; v++) {
    var r = RS[v],
      tot = 0,
      n = r.length / 3;
    for (var k = 0; k < n; k++) tot += r[k * 3] * r[k * 3 + 2];
    if (bytes.length * 8 + 4 + 8 + (v >= 10 ? 8 : 0) <= tot * 8) {
      ver = v;
      dataCw = tot;
      break;
    }
  }
  if (!ver) throw new Error("QR: Text zu lang");
  /* Daten */
  const bits = [];
  function put(val, len) {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  }
  put(4, 4);
  put(bytes.length, 8);
  bytes.forEach(function (b) {
    put(b, 8);
  });
  const cap = dataCw * 8;
  put(0, Math.min(4, cap - bits.length));
  while (bits.length % 8) bits.push(0);
  const cw = [];
  for (var i = 0; i < bits.length; i += 8) {
    let x = 0;
    for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j];
    cw.push(x);
  }
  for (let pad = 0; cw.length < dataCw; pad++) cw.push(pad % 2 ? 0x11 : 0xec);
  /* Reed-Solomon */
  const EXP = [],
    LOG = [];
  let xx = 1;
  for (var i = 0; i < 255; i++) {
    EXP[i] = xx;
    LOG[xx] = i;
    xx <<= 1;
    if (xx & 256) xx ^= 0x11d;
  }
  for (var i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  function gmul(a, b) {
    return a && b ? EXP[LOG[a] + LOG[b]] : 0;
  }
  var r = RS[ver],
    dBl = [],
    eBl = [],
    off = 0,
    maxD = 0,
    maxE = 0;
  for (let g = 0; g < r.length / 3; g++)
    for (var k = 0; k < r[g * 3]; k++) {
      const total = r[g * 3 + 1],
        dn = r[g * 3 + 2],
        en = total - dn,
        d = cw.slice(off, off + dn);
      off += dn;
      let gen = [1];
      for (var i = 0; i < en; i++) {
        const ng = new Array(gen.length + 1).fill(0);
        for (var j = 0; j < gen.length; j++) {
          ng[j] ^= gen[j];
          ng[j + 1] ^= gmul(gen[j], EXP[i]);
        }
        gen = ng;
      }
      const rem = d.concat(new Array(en).fill(0));
      for (var i = 0; i < dn; i++) {
        var c = rem[i];
        if (c) for (var j = 0; j < gen.length; j++) rem[i + j] ^= gmul(gen[j], c);
      }
      dBl.push(d);
      eBl.push(rem.slice(dn));
      maxD = Math.max(maxD, dn);
      maxE = Math.max(maxE, en);
    }
  const fin = [];
  for (var i = 0; i < maxD; i++)
    dBl.forEach(function (b) {
      if (i < b.length) fin.push(b[i]);
    });
  for (var i = 0; i < maxE; i++)
    eBl.forEach(function (b) {
      if (i < b.length) fin.push(b[i]);
    });
  /* Matrix */
  const N = ver * 4 + 17,
    M = [],
    F = [];
  for (var i = 0; i < N; i++) {
    M.push(new Array(N).fill(false));
    F.push(new Array(N).fill(false));
  }
  function setF(r2, c2, val) {
    M[r2][c2] = val;
    F[r2][c2] = true;
  }
  function finder(r0, c0) {
    for (let dr = -1; dr <= 7; dr++)
      for (let dc = -1; dc <= 7; dc++) {
        const rr = r0 + dr,
          cc = c0 + dc;
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) continue;
        const on =
          (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
          (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        setF(rr, cc, on);
      }
  }
  finder(0, 0);
  finder(N - 7, 0);
  finder(0, N - 7);
  const ap = ALIGN[ver];
  ap.forEach(function (ar) {
    ap.forEach(function (ac) {
      if (F[ar][ac]) return;
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) setF(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    });
  });
  for (var i = 8; i < N - 8; i++) {
    if (!F[6][i]) setF(6, i, i % 2 === 0);
    if (!F[i][6]) setF(i, 6, i % 2 === 0);
  }
  /* Format/Version reservieren */
  for (var i = 0; i < 9; i++) {
    if (!F[8][i]) F[8][i] = true;
    if (!F[i][8]) F[i][8] = true;
  }
  for (var i = 0; i < 8; i++) {
    F[8][N - 1 - i] = true;
    F[N - 1 - i][8] = true;
  }
  setF(N - 8, 8, true);
  if (ver >= 7) {
    let vb = ver << 12,
      g18 = 0x1f25;
    for (var i = 5; i >= 0; i--) if ((vb >>> (12 + i)) & 1) vb ^= g18 << i;
    vb &= 0xfff;
    const vi = (ver << 12) | vb;
    for (var i = 0; i < 18; i++) {
      const bt = ((vi >>> i) & 1) === 1;
      setF(Math.floor(i / 3), N - 11 + (i % 3), bt);
      setF(N - 11 + (i % 3), Math.floor(i / 3), bt);
    }
  }
  /* Daten platzieren */
  const seq = [];
  fin.forEach(function (b) {
    for (let i = 7; i >= 0; i--) seq.push((b >>> i) & 1);
  });
  let pos = [],
    up = true;
  for (var c = N - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (var k = 0; k < N; k++) {
      const rr = up ? N - 1 - k : k;
      for (let dc = 0; dc < 2; dc++) {
        const cc = c - dc;
        if (!F[rr][cc]) pos.push([rr, cc]);
      }
    }
    up = !up;
  }
  const MASK = [
    function (r, c) {
      return (r + c) % 2 === 0;
    },
    function (r) {
      return r % 2 === 0;
    },
    function (r, c) {
      return c % 3 === 0;
    },
    function (r, c) {
      return (r + c) % 3 === 0;
    },
    function (r, c) {
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    },
    function (r, c) {
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    },
    function (r, c) {
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    },
    function (r, c) {
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  ];
  function build(mask) {
    const Q = M.map(function (row) {
      return row.slice();
    });
    pos.forEach(function (p, i) {
      let bit = i < seq.length ? seq[i] === 1 : false;
      if (MASK[mask](p[0], p[1])) bit = !bit;
      Q[p[0]][p[1]] = bit;
    });
    let fmt = (0 << 3) | mask,
      d = fmt << 10;
    for (var i = 4; i >= 0; i--) if ((d >>> (i + 10)) & 1) d ^= 0x537 << i;
    const fb = ((fmt << 10) | d) ^ 0x5412;
    for (var i = 0; i < 15; i++) {
      const bt = ((fb >>> i) & 1) === 1;
      if (i < 6) Q[i][8] = bt;
      else if (i < 8) Q[i + 1][8] = bt;
      else Q[N - 15 + i][8] = bt;
      if (i < 8) Q[8][N - 1 - i] = bt;
      else if (i < 9) Q[8][7] = bt;
      else Q[8][15 - i - 1] = bt;
    }
    Q[N - 8][8] = true;
    return Q;
  }
  function penalty(Q) {
    let p = 0,
      i,
      j;
    for (let dir = 0; dir < 2; dir++)
      for (i = 0; i < N; i++) {
        let run = 1;
        for (j = 1; j < N; j++) {
          const a = dir ? Q[j][i] : Q[i][j],
            b = dir ? Q[j - 1][i] : Q[i][j - 1];
          if (a === b) run++;
          else {
            if (run >= 5) p += run - 2;
            run = 1;
          }
        }
        if (run >= 5) p += run - 2;
      }
    for (i = 0; i < N - 1; i++)
      for (j = 0; j < N - 1; j++) {
        const s = Q[i][j];
        if (s === Q[i][j + 1] && s === Q[i + 1][j] && s === Q[i + 1][j + 1]) p += 3;
      }
    const pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0],
      pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let dir2 = 0; dir2 < 2; dir2++)
      for (i = 0; i < N; i++)
        for (j = 0; j + 11 <= N; j++) {
          let m1 = true,
            m2 = true;
          for (let k = 0; k < 11; k++) {
            const v = (dir2 ? Q[j + k][i] : Q[i][j + k]) ? 1 : 0;
            if (v !== pat1[k]) m1 = false;
            if (v !== pat2[k]) m2 = false;
          }
          if (m1) p += 40;
          if (m2) p += 40;
        }
    let dark = 0;
    for (i = 0; i < N; i++) for (j = 0; j < N; j++) if (Q[i][j]) dark++;
    p += Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
    return p;
  }
  if (typeof forceMask === "number") return build(forceMask);
  let best = null,
    bp = 1e9;
  for (let m = 0; m < 8; m++) {
    const Q = build(m),
      pn = penalty(Q);
    if (pn < bp) {
      bp = pn;
      best = Q;
    }
  }
  return best;
}
