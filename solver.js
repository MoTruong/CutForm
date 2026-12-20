// Bộ giải giác sơ đồ, port từ notebook bai02_ghep_cap.ipynb (Python: shapely + pyclipper) sang JavaScript.
//
// Ý tưởng (xem notebook để biết chi tiết):
//  * Đổi bài toán: với n cho trước, xếp n bộ lên dải rộng W dài vô hạn, n khả thi nếu chiều dài dùng ≤ L.
//  * Khe 1 mm: mỗi mảnh được bọc đa giác đệm nở g/2 + 0,03 mm; hai đa giác đệm không chồng ⇒ khe > 1 mm.
//  * No-Fit Polygon NFP(A,B) = A ⊕ (−B) (Clipper MinkowskiSum); vùng đặt được = cửa sổ − hợp các NFP.
//  * Tham lam trái nhất rồi thấp nhất; thử 2/4/8 góc xoay; ghép cặp hai mảnh cùng loại xoay 180°.
//  * Pha 1: nhảy bước gấp đôi + chia đôi trên n với các cấu hình cố định.
//    Pha 2: tìm kiếm cục bộ trên cấu hình (thứ tự loại, tập góc, tiêu chí, bật/tắt ghép cặp) để ép thêm 1 bộ;
//    kẹt PATIENCE giây thì khởi động lại từ cấu hình khác. Dừng khi hết thời gian.
//  * Mỗi lần tăng n: kiểm tra bằng Geometry.check, bỏ bộ vi phạm, giữ lời giải hợp lệ tốt nhất.
//
// API (giữ nguyên giao diện cũ):
//  Solver.solve(job, opts)        chạy đồng bộ đến hết giờ (Node, kiểm thử) → {items, limited, n, log, ms}
//  Solver.start(job, opts)        chạy từng lát thời gian, không chặn giao diện → {promise, stop()}
//  opts: {timeLimit (giây, mặc định 110), patience (45), seed (0), pairing (true), onImprove(result), onLog(t,msg)}
//  Solver.DEFAULTS sửa được (vd. run-batch.js --time, kiểm thử dùng hạn ngắn).
//  Mỗi item: {type, set, x, y, angle} như Geometry (x, y là tâm khung bao gốc sau khi đặt, angle là độ ngược kim đồng hồ).
const Solver = (() => {
  const CL = typeof ClipperLib !== 'undefined' ? ClipperLib : require('./vendor/clipper.js');
  const G = typeof Geometry !== 'undefined' ? Geometry : require('./geometry');
  const C = CL.Clipper;
  const SUBJ = CL.PolyType.ptSubject, CLIP = CL.PolyType.ptClip;
  const NONZERO = CL.PolyFillType.pftNonZero;

  const SCALE = 1000;              // 1 đơn vị nguyên = 1 µm khi đưa vào Clipper
  const GAP = 1, MARGIN = 0.03, SIMPLIFY = 0.25;
  const STRIP_L = 1e6;             // dải "vô hạn" (mm)
  const WINDOW = 300 * SCALE;      // bề rộng cửa sổ tìm kiếm theo x
  const MAX_PIECES = 3000;         // giới hạn hiển thị của ứng dụng
  const DEFAULTS = {timeLimit: 110, patience: 45, seed: 0, pairing: true, pairRatio: 0.97};
  const TIMEOUT = {};
  const now = () => (typeof performance !== 'undefined' ? performance : Date).now();

  // ---------- hình học cơ bản (mm, số thực) ----------
  const rot = (v, a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return v.map(([x, y]) => [x * c - y * s, x * s + y * c]);
  };
  const minXY = v => [Math.min(...v.map(p => p[0])), Math.min(...v.map(p => p[1]))];
  const maxXY = v => [Math.max(...v.map(p => p[0])), Math.max(...v.map(p => p[1]))];
  const shift = (v, [dx, dy]) => v.map(([x, y]) => [x + dx, y + dy]);
  const toPath = v => v.map(([x, y]) => ({X: Math.round(x * SCALE), Y: Math.round(y * SCALE)}));
  const fromPath = p => p.map(q => [q.X / SCALE, q.Y / SCALE]);
  const area = v => v.reduce((s, [x, y], i) => {
    const [u, w] = v[(i + 1) % v.length];
    return s + x * w - u * y;
  }, 0) / 2;

  function hull(points) {                       // monotone chain, ngược chiều kim đồng hồ
    const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) {
      while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
      lo.push(q);
    }
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i];
      while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
      up.push(q);
    }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  // Hình chữ nhật bao nhỏ nhất (xoay tự do) qua các cạnh bao lồi; angle đưa cạnh dài về nằm ngang.
  function minRect(points) {
    const h = hull(points);
    let best = {area: Infinity, angle: 0};
    for (let i = 0; i < h.length; i++) {
      const [x0, y0] = h[i], [x1, y1] = h[(i + 1) % h.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      if (!(len > 0)) continue;
      const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (const [x, y] of h) {
        const u = x * ux + y * uy, n = -x * uy + y * ux;
        if (u < a) a = u; if (u > b) b = u; if (n < c) c = n; if (n > d) d = n;
      }
      const ar = (b - a) * (d - c);
      if (ar < best.area) {
        const e = b - a >= d - c ? [ux, uy] : [-uy, ux];
        best = {area: ar, angle: -Math.atan2(e[1], e[0])};
      }
    }
    return {...best, hullArea: h.length >= 3 ? area(h) : 0};
  }

  // Douglas-Peucker trên vòng kín (giữ hai đỉnh xa nhau làm mốc).
  function simplifyRing(ring, tol) {
    if (ring.length <= 4) return ring;
    const seg = (p, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
      return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
    };
    const dp = pts => {
      const keep = new Uint8Array(pts.length);
      keep[0] = keep[pts.length - 1] = 1;
      const stack = [[0, pts.length - 1]];
      while (stack.length) {
        const [i, j] = stack.pop();
        let k = -1, dmax = tol;
        for (let m = i + 1; m < j; m++) {
          const d = seg(pts[m], pts[i], pts[j]);
          if (d > dmax) { dmax = d; k = m; }
        }
        if (k >= 0) { keep[k] = 1; stack.push([i, k], [k, j]); }
      }
      return pts.filter((_, i) => keep[i]);
    };
    let far = 0, fd = -1;
    for (let i = 1; i < ring.length; i++) {
      const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
      if (d > fd) { fd = d; far = i; }
    }
    const a = dp(ring.slice(0, far + 1)), b = dp(ring.slice(far).concat([ring[0]]));
    return a.slice(0, -1).concat(b.slice(0, -1));
  }

  // Vòng ngoài lớn nhất (CCW) của một tập path Clipper.
  function outer(paths) {
    let best = null, ba = 0;
    for (const p of paths) {
      const a = Math.abs(C.Area(p));
      if (a > ba) { ba = a; best = p; }
    }
    if (best && !C.Orientation(best)) best = best.slice().reverse();
    return best;
  }

  // Đa giác đệm (µm, nguyên): chứa trọn v (mm) nở ra `half` mm, đã giản lược Douglas-Peucker dung sai `simp` mm.
  // Đỉnh cung tròn của phép nở nằm trên đường tròn nên dây cung lõm vào: chia cos(π/32) để đa giác ngoại tiếp cung
  // (bước cung π/16, như quad_segs=8 của shapely).
  function padPolygon(v, half, simp) {
    const delta = (half + simp) / Math.cos(Math.PI / 32) * SCALE;
    const co = new CL.ClipperOffset(2, delta * (1 - Math.cos(Math.PI / 32)));
    co.AddPath(toPath(v), CL.JoinType.jtRound, CL.EndType.etClosedPolygon);
    const sol = new CL.Paths();
    co.Execute(sol, delta);
    let ring = outer(sol).map(q => [q.X, q.Y]);
    ring = simplifyRing(ring, simp * SCALE);
    const clean = outer(C.SimplifyPolygon(ring.map(([X, Y]) => ({X, Y})), NONZERO));
    return clean;
  }

  // ---------- tách đa giác thành các mảnh lồi (tam giác hóa tai + gộp tham lam kiểu Hertel–Mehlhorn) ----------
  // Tọa độ nguyên (µm) nên mọi phép tích có hướng là chính xác. Trả null nếu gặp trường hợp suy biến.
  const crs = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function convexDecompose(path) {
    let pts = path.map(q => [q.X, q.Y]);
    for (let changed = true; changed && pts.length > 3;) {            // bỏ đỉnh thẳng hàng / trùng
      changed = false;
      for (let i = 0; i < pts.length && pts.length > 3; i++) {
        const a = pts[(i - 1 + pts.length) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
        if (crs(a, b, c) === 0) { pts.splice(i, 1); changed = true; i--; }
      }
    }
    const n = pts.length;
    if (n < 3) return null;
    const idx = pts.map((_, i) => i), tris = [];
    const inTri = (p, a, b, c) => crs(a, b, p) >= 0 && crs(b, c, p) >= 0 && crs(c, a, p) >= 0;
    while (idx.length > 3) {
      let cut = false;
      for (let i = 0; i < idx.length; i++) {
        const L = idx.length, a = idx[(i - 1 + L) % L], b = idx[i], c = idx[(i + 1) % L];
        const t = crs(pts[a], pts[b], pts[c]);
        if (t < 0) continue;
        if (t === 0) { idx.splice(i, 1); cut = true; break; }      // đỉnh thẳng hàng mới phát sinh
        let ear = true;
        for (const j of idx) {
          if (j === a || j === b || j === c) continue;
          if (inTri(pts[j], pts[a], pts[b], pts[c])) { ear = false; break; }
        }
        if (ear) { tris.push([a, b, c]); idx.splice(i, 1); cut = true; break; }
      }
      if (!cut) return null;
    }
    if (crs(pts[idx[0]], pts[idx[1]], pts[idx[2]]) > 0) tris.push(idx.slice());
    // gộp hai mảnh chung cạnh nếu kết quả vẫn lồi
    let polys = tris.map(t => t.slice());
    const convex = p => p.every((b, i) => crs(pts[p[(i - 1 + p.length) % p.length]], pts[b], pts[p[(i + 1) % p.length]]) >= 0);
    for (let merged = true; merged;) {
      merged = false;
      const owner = new Map();
      polys.forEach((p, k) => p.forEach((u, i) => owner.set(u * 65536 + p[(i + 1) % p.length], k)));
      outer: for (let k = 0; k < polys.length; k++) {
        const P = polys[k];
        for (let i = 0; i < P.length; i++) {
          const u = P[i], v = P[(i + 1) % P.length], m = owner.get(v * 65536 + u);
          if (m === undefined || m === k) continue;
          const Q = polys[m];
          const pr = P.slice(i + 1).concat(P.slice(0, i + 1));      // [v, ..., u]
          const qi = Q.indexOf(u);
          const qr = Q.slice(qi).concat(Q.slice(0, qi));             // [u, ..., v]
          const M = pr.concat(qr.slice(1, -1));
          if (convex(M)) {
            polys[k] = M;
            polys.splice(m, 1);
            merged = true;
            break outer;
          }
        }
      }
    }
    // kiểm tra: tổng diện tích các mảnh = diện tích đa giác
    const ar = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
    const parts = polys.map(p => p.map(i => pts[i]));
    if (Math.abs(parts.reduce((s, p) => s + ar(p), 0) - ar(pts)) > 1e-6 * Math.abs(ar(pts)) + 1) return null;
    return parts;
  }
  const partsCache = new WeakMap();
  const partsOf = path => {
    if (!partsCache.has(path)) partsCache.set(path, convexDecompose(path));
    return partsCache.get(path);
  };

  // Convolution của đa giác đơn P (CCW) với đa giác lồi Q (CCW): một vòng khép kín (có thể tự cắt) mà vùng có
  // winding number khác 0 đúng bằng P ⊕ Q (Guibas–Ramshaw–Stolfi; Kaul et al. 1991). Duyệt cạnh P, xoay con trỏ
  // đỉnh Q tới đỉnh có nón pháp tuyến chứa hướng cạnh (tiến khi P rẽ trái, lùi khi rẽ phải).
  function convolve(P, Q) {
    const n = P.length, m = Q.length;
    const d = P.map((p, i) => [P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1]]);
    const E = Q.map((q, j) => [Q[(j + 1) % m][0] - q[0], Q[(j + 1) % m][1] - q[1]]);
    const cr = (a, b) => a[0] * b[1] - a[1] * b[0];
    // nón nửa mở: hướng song song cạnh E[j] thuộc đỉnh j+1, nên mỗi hướng ứng đúng một đỉnh (vòng khép kín)
    const inCone = (v, j) => cr(E[(j - 1 + m) % m], v) >= 0 && cr(v, E[j]) > 0;
    let j = 0;
    while (j < m && !inCone(d[0], j)) j++;
    if (j === m) return null;
    let x = P[0][0] + Q[j][0], y = P[0][1] + Q[j][1];
    const out = [{X: x, Y: y}];
    let guard = 4 * (n + m) * m;
    for (let i = 0; i <= n; i++) {
      const v = d[i % n];
      if (i > 0) {
        const left = cr(d[i - 1], v) >= 0;
        while (!inCone(v, j)) {
          if (--guard < 0) return null;
          if (left) { x += E[j][0]; y += E[j][1]; j = (j + 1) % m; }
          else { j = (j - 1 + m) % m; x -= E[j][0]; y -= E[j][1]; }
          out.push({X: x, Y: y});
        }
      }
      if (i === n) break;
      x += v[0]; y += v[1];
      out.push({X: x, Y: y});
    }
    const end = out.pop();                       // điểm cuối phải trùng điểm đầu
    return end.X === out[0].X && end.Y === out[0].Y ? out : null;
  }

  // NFP(A, B) = A ⊕ (−B) = ∪_j conv(A, −Bj) với Bj là các mảnh lồi của B (hoặc đổi vai, tách bên ít mảnh hơn).
  // Nhanh hơn nhiều so với MinkowskiSum của Clipper (hàng nghìn tứ giác) trên JS. Suy biến → cách cũ.
  function noFitPolygon(A, B) {
    const pa = partsOf(A), pb = partsOf(B);
    if (!pa || !pb) return noFitPolygonClipper(A, B);
    const a = A.map(q => [q.X, q.Y]), nb = B.map(q => [-q.X, -q.Y]);
    // tách bên ít mảnh lồi hơn; −B vẫn ngược chiều kim đồng hồ (phép đối xứng tâm giữ hướng)
    const [P, parts] = pb.length <= pa.length
      ? [a, pb.map(p => p.map(([x, y]) => [-x, -y]))]
      : [nb, pa];
    const c = new C();
    for (const q of parts) {
      const cyc = convolve(P, q);
      if (!cyc) return noFitPolygonClipper(A, B);
      c.AddPath(cyc, SUBJ, true);
    }
    const res = new CL.Paths();
    c.Execute(CL.ClipType.ctUnion, res, NONZERO, NONZERO);
    return C.SimplifyPolygons(res, NONZERO).filter(p => C.Orientation(p));
  }

  // NFP bằng MinkowskiSum của Clipper (cách của notebook); dùng khi không tách được mảnh lồi.
  function noFitPolygonClipper(A, B) {
    const nB = B.map(p => ({X: -p.X, Y: -p.Y}));
    const ms = C.MinkowskiSum(nB, A, true);
    const c = new C();
    c.AddPaths(ms, SUBJ, true);
    c.AddPath(A.map(p => ({X: p.X + nB[0].X, Y: p.Y + nB[0].Y})), SUBJ, true);   // lấp phần trong A
    c.AddPath(nB.map(p => ({X: p.X + A[0].X, Y: p.Y + A[0].Y})), SUBJ, true);   // lấp phần trong −B
    const res = new CL.Paths();
    c.Execute(CL.ClipType.ctUnion, res, NONZERO, NONZERO);
    // Clipper đôi khi trả vòng ngoài tự chạm (vết rạch bề rộng 0 vào lòng NFP): làm sạch thành đa giác hợp lệ.
    return C.SimplifyPolygons(res, NONZERO).filter(p => C.Orientation(p));
  }

  const bbox = path => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const {X, Y} of path) {
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
    return [x0, y0, x1, y1];
  };

  // ---------- các hình đã xoay ----------
  // Mỗi hình: {t, w, h, pad, bb, rel, parts:[{ang, off}]}; đỉnh thật của phần j đặt tại d (mm) là
  // rot(type.v, ang) + off + d. Hình tròn: parts = [{circle:true}], tâm = d + r.
  function makeShapes(job, nRot) {
    const shapes = [], byType = [];
    const half = GAP / 2 + MARGIN;
    for (const [ti, t] of job.types.entries()) {
      const ids = [];
      if (t.r) {
        const k = 32, R = (t.r + half) / Math.cos(Math.PI / k);
        const pad = Array.from({length: k}, (_, i) => [t.r + R * Math.cos(2 * Math.PI * i / k), t.r + R * Math.sin(2 * Math.PI * i / k)]);
        const p = toPath(pad);
        shapes.push({t: ti, w: 2 * t.r, h: 2 * t.r, pad: p, bb: bbox(p), rel: null, parts: [{circle: true}]});
        ids.push(shapes.length - 1);
      } else {
        const a0 = minRect(t.v).angle;
        for (let k = 0; k < nRot; k++) {
          const a = a0 + k * 2 * Math.PI / nRot;
          let v = rot(t.v, a);
          const mn = minXY(v);
          v = shift(v, [-mn[0], -mn[1]]);
          const [w, h] = maxXY(v);
          const p = padPolygon(v, half, SIMPLIFY);
          shapes.push({t: ti, w, h, pad: p, bb: bbox(p), rel: v, parts: [{ang: a, off: [-mn[0], -mn[1]]}]});
          ids.push(shapes.length - 1);
        }
      }
      byType.push(ids);
    }
    return {shapes, byType};
  }

  // Mảnh đôi: hai mảnh cùng loại, mảnh thứ hai xoay 180°, đặt chạm nhau trên biên NFP của hai đa giác đệm sao cho
  // hình chữ nhật bao nhỏ nhất của cặp nhỏ nhất (hòa thì bao lồi nhỏ nhất). Thêm 8 hình xoay của cặp vào shapes.
  function makePairShapes(job, shapes, by8, nRot = 8, close = 0.05) {
    const pairBy8 = [], ratio = [];
    for (const [ti, t] of job.types.entries()) {
      const ids = by8[ti];
      if (t.r || ids.length < 8) { pairBy8.push([]); ratio.push(1); continue; }
      const A = shapes[ids[0]], B = shapes[ids[nRot / 2]];
      const hA = hull(A.rel), hB = hull(B.rel);
      let best = null;
      for (const ring of noFitPolygon(A.pad, B.pad)) {
        const r = fromPath(ring);
        for (let i = 0; i < r.length; i++) {
          const [x0, y0] = r[i], [x1, y1] = r[(i + 1) % r.length];
          for (const f of [0, 0.25, 0.5, 0.75]) {
            const c = [x0 + f * (x1 - x0), y0 + f * (y1 - y0)];
            const m = minRect(hA.concat(shift(hB, c)));
            const key = [Math.round(m.area * 1000) / 1000, m.hullArea];
            if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && key[1] < best.key[1])) best = {key, c, area: m.area};
          }
        }
      }
      if (!best) { pairBy8.push([]); ratio.push(1); continue; }
      const c = best.c;
      ratio.push(best.area / (2 * A.w * A.h));
      const baseParts = [A.parts[0], {ang: B.parts[0].ang, off: [B.parts[0].off[0] + c[0], B.parts[0].off[1] + c[1]]}];
      const allv = A.rel.concat(shift(B.rel, c));
      // đa giác đệm của cặp = hợp hai đa giác đệm, đóng khe tiếp xúc bằng nở/co góc vát (không sinh thêm đỉnh), bỏ lỗ
      const cu = new C();
      cu.AddPath(A.pad, SUBJ, true);
      cu.AddPath(B.pad.map(p => ({X: p.X + Math.round(c[0] * SCALE), Y: p.Y + Math.round(c[1] * SCALE)})), SUBJ, true);
      let u = new CL.Paths();
      cu.Execute(CL.ClipType.ctUnion, u, NONZERO, NONZERO);
      for (const d of [close, -close]) {
        const co = new CL.ClipperOffset(10, 0.25);
        co.AddPaths(u, CL.JoinType.jtMiter, CL.EndType.etClosedPolygon);
        const sol = new CL.Paths();
        co.Execute(sol, d * SCALE);
        u = sol;
      }
      const outers = u.filter(p => C.Orientation(p));
      let padv = outers.length === 1 ? fromPath(outers[0]) : hull(u.flat().map(q => [q.X / SCALE, q.Y / SCALE]));
      if (area(padv) < 0) padv = padv.reverse();
      const c0 = minRect(allv).angle;
      const pids = [];
      for (let j = 0; j < nRot; j++) {
        const a = c0 + j * 2 * Math.PI / nRot;
        const R = rot(allv, a), mn = minXY(R);
        const [w, h] = maxXY(shift(R, [-mn[0], -mn[1]]));
        const p = toPath(shift(rot(padv, a), [-mn[0], -mn[1]]));
        const parts = baseParts.map(({ang, off}) => {
          const [o] = rot([off], a);
          return {ang: ang + a, off: [o[0] - mn[0], o[1] - mn[1]]};
        });
        shapes.push({t: ti, w, h, pad: p, bb: bbox(p), rel: null, parts, pair: true});
        pids.push(shapes.length - 1);
      }
      pairBy8.push(pids);
    }
    return {pairBy8, ratio};
  }

  // ---------- bộ xếp tham lam trên NFP ----------
  class Layout {
    constructor(job, shapes, cache, L, stop) {
      this.job = job; this.shapes = shapes; this.cache = cache; this.L = L; this.stop = stop;
      this.items = [];                     // [sid, sets, x, y] (µm)
      this.bb = []; this.pos = []; this.sid = [];
      this.lb = new Map();
    }
    nfp(a, b) {
      const key = a * 100000 + b;
      let r = this.cache.get(key);
      if (!r) {
        if (this.stop && this.stop()) throw TIMEOUT;     // một lần đặt có thể cần nhiều NFP mới
        r = noFitPolygon(this.shapes[a].pad, this.shapes[b].pad);
        this.cache.set(key, r);
      }
      return r;
    }
    // Vị trí trái nhất rồi thấp nhất của hình s (cửa sổ 300 mm theo x, trượt dần sang phải).
    find(sId) {
      const s = this.shapes[sId];
      const xmax = Math.floor((this.L - s.w) * SCALE), ymax = Math.floor((this.job.W - s.h) * SCALE);
      if (xmax < 0 || ymax < 0) return null;
      const [bx0, by0, bx1, by1] = s.bb;
      let x0 = this.lb.get(sId) || 0;
      while (x0 < xmax) {
        const x1 = Math.min(x0 + WINDOW, xmax);
        const idx = [];
        for (let i = 0; i < this.bb.length; i++) {
          const b = this.bb[i];
          if (b[0] - bx1 < x1 && b[2] - bx0 > x0 && b[1] - by1 < ymax && b[3] - by0 > 0) idx.push(i);
        }
        if (!idx.length) { this.lb.set(sId, x0); return [x0, 0]; }
        const c = new C();
        c.AddPath([{X: x0, Y: 0}, {X: x1, Y: 0}, {X: x1, Y: ymax}, {X: x0, Y: ymax}], SUBJ, true);
        const paths = [];
        for (const i of idx) {
          const [dx, dy] = this.pos[i];
          for (const p of this.nfp(this.sid[i], sId)) paths.push(p.map(q => ({X: q.X + dx, Y: q.Y + dy})));
        }
        c.AddPaths(paths, CLIP, true);
        const res = new CL.Paths();
        c.Execute(CL.ClipType.ctDifference, res, NONZERO, NONZERO);
        if (res.length) {
          let bx = Infinity, byv = Infinity;
          for (const r of res) for (const {X, Y} of r) if (X < bx || (X === bx && Y < byv)) { bx = X; byv = Y; }
          this.lb.set(sId, bx);
          return [bx, byv];
        }
        x0 = x1;
        this.lb.set(sId, x0);
      }
      return null;
    }
    add(sId, sets, x, y) {
      const b = this.shapes[sId].bb;
      this.bb.push([b[0] + x, b[1] + y, b[2] + x, b[3] + y]);
      this.pos.push([x, y]);
      this.sid.push(sId);
      this.items.push([sId, sets, x, y]);
    }
    place(ids, sets, score) {
      let best = null;
      for (const sId of ids) {
        const p = this.find(sId);
        if (!p) continue;
        const key = score(this.shapes[sId], p);
        if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && key[1] < best.key[1])) best = {key, sId, p};
      }
      if (!best) return false;
      this.add(best.sId, sets, best.p[0], best.p[1]);
      return true;
    }
  }

  const SCORES = {
    left: (s, p) => [p[0], p[1]],                         // trái nhất rồi thấp nhất
    right: (s, p) => [p[0] + s.w * SCALE, p[1]],          // mép phải nhỏ nhất
    center: (s, p) => [p[0] + s.w * SCALE / 2, p[1]],     // tâm khung bao trái nhất
  };

  function rng32(seed) {                                  // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Chuyển một bố trí (µm) sang item của Geometry.
  function toItems(job, shapes, lay) {
    const items = [];
    for (const [sId, sets, x, y] of lay.items) {
      const s = shapes[sId], type = job.types[s.t], d = [x / SCALE, y / SCALE];
      s.parts.forEach((p, j) => {
        const set = Array.isArray(sets) ? sets[j] : sets;
        if (p.circle) items.push({type, set, x: d[0] + type.r, y: d[1] + type.r, angle: 0});
        else items.push({type, set, x: p.off[0] + d[0], y: p.off[1] + d[1], angle: ((p.ang * 180 / Math.PI) % 360 + 360) % 360});
      });
    }
    return items;
  }

  // ---------- tìm n lớn nhất (generator: nhường lượt sau mỗi lần đặt mảnh) ----------
  function* search(job, o, state) {
    const t0 = now(), deadline = t0 + o.timeLimit * 1000;
    const rng = rng32(o.seed);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const note = msg => o.onLog && o.onLog((now() - t0) / 1000, msg);
    const stop = () => state.stopped || now() > deadline;
    const k = job.types.length;
    const typeArea = job.types.map(t => t.r ? Math.PI * t.r * t.r : area(t.v));
    const nArea = Math.floor(job.L * job.W / job.area + 1e-9);
    const nCap = Math.floor(MAX_PIECES / job.count);
    const nUpper = Math.min(nArea, nCap);
    state.nUpper = nUpper; state.limitedAt = nCap < nArea ? nCap : Infinity;

    const {shapes, byType: by8} = makeShapes(job, 8);
    yield;
    const sub = (ids, r) => ids.length === 1 ? ids : ids.filter((_, i) => i % (8 / r) === 0);
    const rotSets = {2: by8.map(ids => sub(ids, 2)), 4: by8.map(ids => sub(ids, 4)), 8: by8};
    const tooBig = job.types.filter((t, i) => !by8[i].some(s => shapes[s].w <= job.L && shapes[s].h <= job.W));
    if (tooBig.length || nUpper < 1) { note('mảnh không vừa tấm vải ở mọi góc thử -> n = 0'); return; }
    const {pairBy8, ratio} = o.pairing ? makePairShapes(job, shapes, by8) : {pairBy8: by8.map(() => []), ratio: null};
    yield;
    const prot = {};
    for (const r of [2, 4, 8]) prot[r] = pairBy8.map(ids => ids.filter((_, i) => i % (8 / r) === 0));
    const pairOk = pairBy8.map(ids => ids.length > 0);
    const pairDef = pairBy8.map((ids, t) => ids.length > 0 && ratio[t] < o.pairRatio);
    const cache = new Map();
    const areaOrder = job.types.map((_, i) => i).sort((a, b) => typeArea[b] - typeArea[a]);
    const cfgOf = (order, rots, score, pair) => ({
      order, rots, score, pair: pair ? pair.slice() : rots.map(() => false),
      cand: rots.map((r, t) => rotSets[r][t]), pcand: rots.map((r, t) => prot[r][t]),
    });

    function* strip(n, cfg) {
      const lay = new Layout(job, shapes, cache, STRIP_L, stop), sc = SCORES[cfg.score];
      for (const t of cfg.order) {
        const qty = job.types[t].quantity;
        if (cfg.pair[t]) {                         // xếp theo cặp; hai mảnh trong cặp có thể thuộc hai bộ
          const sets = [];
          for (let s = 1; s <= n; s++) for (let q = 0; q < qty; q++) sets.push(s);
          for (let i = 0; i + 1 < sets.length; i += 2) {
            if (!lay.place(cfg.pcand[t], [sets[i], sets[i + 1]], sc)) return {lay, len: Infinity};
            if (stop()) throw TIMEOUT;
            yield;
          }
          if (sets.length % 2 && !lay.place(cfg.cand[t], sets[sets.length - 1], sc)) return {lay, len: Infinity};
          continue;
        }
        for (let s = 1; s <= n; s++) for (let q = 0; q < qty; q++) {
          if (!lay.place(cfg.cand[t], s, sc)) return {lay, len: Infinity};   // mảnh không vừa bề rộng W
          if (stop()) throw TIMEOUT;
          yield;
        }
      }
      let len = 0;
      for (const [sId, , x] of lay.items) len = Math.max(len, x / SCALE + shapes[sId].w);
      return {lay, len};
    }

    // Lời giải mới: kiểm tra bằng Geometry.check, bỏ bộ vi phạm, giữ nếu tốt hơn lời giải đã lưu.
    function improved(lay) {
      let items = toItems(job, shapes, lay);
      const rep = G.check(job, items);
      if (rep.errors.length) {
        const bad = new Set([...rep.bad].map(i => items[i].set));
        const keep = [...new Set(items.map(p => p.set))].filter(s => !bad.has(s)).sort((a, b) => a - b);
        const renum = new Map(keep.map((s, i) => [s, i + 1]));
        items = items.filter(p => renum.has(p.set)).map(p => ({...p, set: renum.get(p.set)}));
        note('checker báo lỗi, bỏ ' + bad.size + ' bộ vi phạm');
      }
      const n = new Set(items.map(p => p.set)).size;
      if (n > state.best.n) {
        state.best = {n, items, ms: now() - t0};
        o.onImprove && o.onImprove({...state.best, limited: n >= state.limitedAt});
      }
    }

    let seeds = [cfgOf(areaOrder, Array(k).fill(2), 'left')]
      .concat(['left', 'center', 'right'].map(sc => cfgOf(areaOrder, Array(k).fill(4), sc)));
    if (pairDef.some(Boolean)) {                  // cấu hình ghép cặp được thử trước
      note('ghép cặp: ' + job.types.filter((_, t) => pairDef[t]).map(t => t.id).join(', '));
      seeds = [cfgOf(areaOrder, Array(k).fill(2), 'left', pairDef)]
        .concat(['left', 'center', 'right'].map(sc => cfgOf(areaOrder, Array(k).fill(4), sc, pairDef)), seeds);
    }
    let bestN = 0, bestCfg = seeds[0];
    const failed = new Map();

    function* trySeeds(n) {
      const order = [bestCfg].concat(seeds.filter(c => c !== bestCfg));
      const scored = [];
      for (const cfg of order) {
        const {lay, len} = yield* strip(n, cfg);
        scored.push([len, cfg]);
        if (len <= job.L) {
          bestN = n; bestCfg = cfg;
          note(`n=${n} hợp lệ (dài ${len.toFixed(0)} mm)`);
          improved(lay);
          return {ok: true, scored};
        }
      }
      note(`n=${n}: ngắn nhất ${Math.min(...scored.map(x => x[0])).toFixed(0)} mm > L`);
      failed.set(n, scored);
      return {ok: false, scored};
    }

    function* bisect(lo, n) {                     // nhảy bước gấp đôi + chia đôi
      let hi = nUpper + 1, step = 1;
      while (lo + 1 < hi) {
        n = Math.min(Math.max(n, lo + 1), hi - 1);
        if ((yield* trySeeds(n)).ok) {
          lo = n;
          n = hi > nUpper ? n + step : Math.floor((lo + hi) / 2);
        } else {
          hi = n;
          n = lo > 0 ? Math.floor((lo + hi) / 2) : n - step;
        }
        step *= 2;
      }
      return lo;
    }

    function mutate(cfg) {
      const order = cfg.order.slice(), rots = cfg.rots.slice(), pair = cfg.pair.slice();
      let score = cfg.score;
      const r = rng();
      if (pairOk.some(Boolean) && r < 0.15) {      // bật/tắt ghép cặp của một loại
        const i = pick(pairOk.map((ok, t) => ok ? t : -1).filter(t => t >= 0));
        pair[i] = !pair[i];
      } else if (r < 0.5 && k > 1) {               // đổi chỗ hai loại mảnh gần nhau
        const i = Math.floor(rng() * (k - 1)), j = Math.min(k - 1, i + 1 + Math.floor(rng() * 3));
        [order[i], order[j]] = [order[j], order[i]];
      } else if (r < 0.85) {                       // đổi tập góc xoay của một loại
        const i = Math.floor(rng() * k);
        rots[i] = pick([2, 4, 8].filter(x => x !== rots[i]));
      } else {                                     // đổi tiêu chí chọn vị trí
        score = pick(Object.keys(SCORES).filter(x => x !== score));
      }
      return cfgOf(order, rots, score, pair);
    }

    try {
      const n0 = Math.max(1, Math.min(nUpper, Math.floor(0.75 * job.L * job.W / job.area)));
      note(`cận trên n <= ${nUpper}, bắt đầu n=${n0}`);
      yield* bisect(0, n0);                        // Pha 1
      while (bestN < nUpper) {                     // Pha 2
        const n = bestN + 1;
        const r = failed.has(n) ? {ok: false, scored: failed.get(n)} : yield* trySeeds(n);
        if (!r.ok) {
          let [curLen, cur] = r.scored.reduce((a, b) => (b[0] < a[0] ? b : a));
          note(`n=${n}: tìm kiếm cục bộ, xuất phát từ dài ${curLen.toFixed(0)} mm`);
          let last = now();
          while (bestN < n) {
            if (stop()) throw TIMEOUT;
            if (now() - last > o.patience * 1000) {  // kẹt: khởi động lại từ một cấu hình khởi đầu khác
              [curLen, cur] = pick(r.scored);
              note(`   n=${n}: khởi động lại từ dải ${curLen.toFixed(0)} mm`);
              last = now();
            }
            const cand = mutate(cur);
            const {lay, len} = yield* strip(n, cand);
            if (len <= curLen) {
              if (len < curLen) { note(`   n=${n}: dài ${len.toFixed(0)} mm`); last = now(); }
              cur = cand; curLen = len;
            }
            if (len <= job.L) {
              bestN = n; bestCfg = cand;
              note(`n=${n} hợp lệ (dài ${len.toFixed(0)} mm)`);
              improved(lay);
            }
          }
        }
        yield* bisect(bestN, bestN + 1);           // cấu hình mới có thể vượt thêm nhiều bộ
      }
      note('đạt cận trên');
    } catch (e) {
      if (e !== TIMEOUT) throw e;
      note(state.stopped ? 'dừng theo yêu cầu' : 'dừng: hết thời gian');
    }
  }

  function setup(job, opts) {
    const o = {...DEFAULTS};
    for (const [k, v] of Object.entries(opts)) if (v !== undefined) o[k] = v;   // bỏ qua tùy chọn undefined
    const state = {best: {n: 0, items: [], ms: 0}, stopped: false, limitedAt: Infinity};
    const t0 = now();
    const result = () => ({items: state.best.items, n: state.best.n, ms: now() - t0,
      limited: state.best.n >= state.limitedAt});
    return {o, state, gen: search(job, o, state), result};
  }

  function solve(job, opts = {}) {
    const {gen, result} = setup(job, opts);
    while (!gen.next().done) { /* chạy một mạch */ }
    return result();
  }

  // Chạy từng lát ~slice ms rồi nhường giao diện; stop() dừng sớm và trả lời giải tốt nhất hiện có.
  function start(job, opts = {}) {
    const {gen, state, result} = setup(job, opts);
    const slice = opts.slice || 40;
    // nhường lượt qua MessageChannel (setTimeout bị kẹp ≥ 4 ms); đóng kênh khi xong để Node thoát được
    const ch = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;
    let next;
    if (ch) ch.port1.onmessage = () => next();
    const later = f => { next = f; ch ? ch.port2.postMessage(0) : setTimeout(f, 0); };
    const close = () => { if (ch) { ch.port1.close(); ch.port2.close(); } };
    const promise = new Promise((resolve, reject) => {
      const step = () => {
        try {
          const end = now() + slice;
          while (now() < end) if (gen.next().done) { close(); return resolve(result()); }
          later(step);
        } catch (e) { close(); reject(e); }
      };
      later(step);
    });
    return {promise, stop: () => { state.stopped = true; }};
  }

  return {solve, start, DEFAULTS};
})();
if (typeof module !== 'undefined') module.exports = Solver;
