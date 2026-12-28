import React, { useEffect, useRef } from 'react';
import { paintBinding } from './binding.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export default function Book3D({ book }) {
  const ref = useRef(null);
  useEffect(() => {
    const host = ref.current;
    let R;
    try {
      R = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      const fallback = document.createElement('canvas');
      fallback.width = 420;
      fallback.height = 640;
      paintBinding(fallback.getContext('2d'), book, 'front');
      fallback.className = 'flat-cover';
      host.appendChild(fallback);
      if (book.front) {
        const img = new Image();
        img.onload = () =>
          fallback.getContext('2d').drawImage(img, 0, 0, 420, 640);
        img.src = book.front;
      }
      return () => fallback.remove();
    }
    R.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    R.outputEncoding = THREE.sRGBEncoding;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.toneMappingExposure = 0.84;
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(R.domElement);
    const S = new THREE.Scene(),
      cam = new THREE.PerspectiveCamera(36, 1, 0.1, 50),
      g = new THREE.Group();
    S.add(g);
    const h = 3.5,
      w = Math.max(0.8, Math.min(3.8, (h * (+book.w || 14)) / (+book.h || 21))),
      d = Math.max(0.13, Math.min(1.6, (h * (+book.d || 3)) / (+book.h || 21))),
      cover = Math.min(0.065, d * 0.13),
      paperD = d - cover * 2;
    let dead = false;
    const loader = new THREE.TextureLoader();
    function tex(W, H, fn) {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      fn(c.getContext('2d'), W, H);
      const t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = 4;
      return t;
    }
    const bindingColor =
      book.design === 'ivory' ||
      (!book.design && ['demo0', 'demo4', 'demo9'].includes(book.id))
        ? '#a9875f'
        : book.color;
    const satin = book.material === 'satin',
      linen = book.material === 'linen';
    const roughness = satin ? 0.27 : linen ? 0.88 : 0.59;
    // A linear height field keeps the grain independent of the photo colours.
    let seed = 1337;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    function relief(map, side) {
      const width = map.image.width;
      const t = tex(width, 640, (ctx, W, H) => {
        ctx.drawImage(map.image, 0, 0);
        const pixels = ctx.getImageData(0, 0, W, H);
        for (let i = 0; i < W * H; i++) {
          const x = i % W,
            y = Math.floor(i / W);
          const foil =
            !book[side] &&
            pixels.data[i * 4] > 177 &&
            pixels.data[i * 4 + 2] < 166;
          const weave = linen
            ? ((x % 4 < 2 ? 1 : -1) + (y % 5 < 2 ? 1 : -1)) * 16
            : 0;
          const grain = (random() - 0.5) * (satin ? 9 : linen ? 28 : 62);
          const seam =
            side === 'spine'
              ? 0
              : Math.max(
                  0,
                  1 - Math.abs((side === 'back' ? W - x : x) - 21) / 6,
                ) * 68;
          const value = 123 + grain + weave + (foil ? 57 : 0) - seam;
          pixels.data[i * 4] =
            pixels.data[i * 4 + 1] =
            pixels.data[i * 4 + 2] =
              value;
        }
        ctx.putImageData(pixels, 0, 0);
      });
      t.encoding = THREE.LinearEncoding;
      return t;
    }
    const leather = new THREE.MeshStandardMaterial({
      color: bindingColor || '#65332d',
      roughness,
    });
    function covermat(side) {
      const map = tex(side === 'spine' ? 128 : 420, 640, (x) =>
        paintBinding(x, book, side),
      );
      const m = new THREE.MeshStandardMaterial({
        map,
        roughness,
        bumpMap: relief(map, side),
        bumpScale: satin ? 0.004 : 0.018,
      });
      if (book[side])
        loader.load(
          book[side],
          (t) => {
            if (dead) {
              t.dispose();
              return;
            }
            t.encoding = THREE.sRGBEncoding;
            t.anisotropy = 4;
            m.map.dispose();
            m.map = t;
            m.needsUpdate = true;
            draw();
          },
          undefined,
          () => {},
        );
      return m;
    }
    const paper = tex(512, 128, (x, W, H) => {
        x.fillStyle = '#e8dcc2';
        x.fillRect(0, 0, W, H);
        for (let i = 0; i < W; i += 1 + Math.floor(random() * 4)) {
          x.fillStyle = 'rgba(110,76,42,' + (0.08 + random() * 0.31) + ')';
          x.fillRect(i, 0, 1, H);
        }
      }),
      pm = new THREE.MeshStandardMaterial({
        map: paper,
        bumpMap: paper,
        bumpScale: 0.012,
        roughness: 0.96,
      });
    function mesh(geo, mat, x, y, z) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      return m;
    }
    const across = paper.clone();
    across.center.set(0.5, 0.5);
    across.rotation = Math.PI / 2;
    across.needsUpdate = true;
    const edges = new THREE.MeshStandardMaterial({
      map: across,
      bumpMap: across,
      bumpScale: 0.008,
      roughness: 0.94,
    });
    mesh(
      new RoundedBoxGeometry(w - 0.12, h - 0.12, paperD, 3, 0.018),
      [pm, pm, edges, edges, pm, pm],
      0.025,
      0,
      0,
    );
    const fm = covermat('front'),
      bm = covermat('back'),
      sm = covermat('spine');
    mesh(
      new RoundedBoxGeometry(w, h, cover, 3, 0.012),
      [leather, leather, leather, leather, fm, leather],
      0,
      0,
      d / 2 - cover / 2,
    );
    mesh(
      new RoundedBoxGeometry(w, h, cover, 3, 0.012),
      [leather, leather, leather, leather, leather, bm],
      0,
      0,
      -d / 2 + cover / 2,
    );
    // Convex spine with end caps, bound to the two cover boards.
    const radius = Math.min(0.105, d * 0.24);
    const spine = new THREE.CylinderGeometry(
      d / 2,
      d / 2,
      h,
      48,
      1,
      false,
      -Math.PI,
      Math.PI,
    );
    spine.scale(radius / (d / 2), 1, 1);
    mesh(spine, [sm, leather, leather], -w / 2, 0, 0);
    const band = new THREE.MeshStandardMaterial({
      color: 0xc09757,
      roughness: 0.51,
      metalness: 0.16,
    });
    for (const sign of [-1, 1]) {
      mesh(
        new RoundedBoxGeometry(0.045, 0.045, paperD, 3, 0.012),
        band,
        -w / 2 + 0.068,
        sign * (h / 2 - 0.05),
        0,
      );
    }
    S.add(new THREE.HemisphereLight(0xfff5dd, 0x483932, 0.92));
    const key = new THREE.DirectionalLight(0xffecd4, 1.32);
    key.position.set(-3, 5, 7);
    S.add(key);
    const rim = new THREE.DirectionalLight(0xffcb85, 1.15);
    rim.position.set(3, 2, -4);
    S.add(rim);
    g.rotation.set(0.075, 0.52, 0);
    let dx,
      dy,
      rx,
      ry,
      down = false;
    const canvas = R.domElement;
    canvas.onpointerdown = (e) => {
      down = true;
      dx = e.clientX;
      dy = e.clientY;
      rx = g.rotation.x;
      ry = g.rotation.y;
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      if (down) {
        g.rotation.y = ry + (e.clientX - dx) * 0.012;
        g.rotation.x = Math.max(
          -1.3,
          Math.min(1.3, rx + (e.clientY - dy) * 0.009),
        );
        draw();
      }
    };
    canvas.onpointerup = canvas.onpointercancel = () => (down = false);
    function draw() {
      if (!dead) R.render(S, cam);
    }
    function resize() {
      const W = host.clientWidth,
        H = host.clientHeight;
      if (!W || !H) return;
      R.setSize(W, H, false);
      cam.aspect = W / H;
      cam.position.set(
        0,
        0,
        (Math.max(h / 2, w / 2 / cam.aspect) /
          Math.tan((cam.fov * Math.PI) / 360)) *
          1.25,
      );
      cam.lookAt(0, 0, 0);
      cam.updateProjectionMatrix();
      draw();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();
    return () => {
      dead = true;
      ro.disconnect();
      S.traverse((o) => {
        o.geometry?.dispose();
        for (const m of o.material
          ? Array.isArray(o.material)
            ? o.material
            : [o.material]
          : []) {
          if (m.bumpMap !== m.map) m.bumpMap?.dispose();
          m.map?.dispose();
          m.dispose();
        }
      });
      R.dispose();
      canvas.remove();
    };
  }, [
    book.front,
    book.back,
    book.spine,
    book.h,
    book.w,
    book.d,
    book.title,
    book.author,
    book.color,
    book.design,
    book.material,
    book.id,
  ]);
  return <div className="physical-book" ref={ref} />;
}
