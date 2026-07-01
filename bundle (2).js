(() => {
  const canvas = document.getElementById('game');
  const hint = document.getElementById('hint');
  canvas.tabIndex = 0;
  canvas.focus();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 40, 120);

  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a5a5a, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(60, 90, 30);
  scene.add(sun);

  // ---- Voxel world ----
  const BLOCK = 1;
  const WORLD_SIZE = 32; // 32x32 columns
  const BLOCK_TYPES = {
    grass: { top: 0x6abe30, side: 0x8a6a3d },
    dirt: { top: 0x8a6a3d, side: 0x8a6a3d },
    stone: { top: 0x9a9a9a, side: 0x9a9a9a },
    sand: { top: 0xe0d18b, side: 0xe0d18b },
    water: { top: 0x3f7fbf, side: 0x3f7fbf },
  };

  // ---- Pixel-art textures (Minecraft-style) ----
  function hexToRgb(hex) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  }

  function shade([r, g, b], amt) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }

  // deterministic pseudo-random per-pixel hash, so textures are stable but noisy
  function hash(x, y, seed) {
    const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
    return n - Math.floor(n);
  }

  function newCanvas(size) {
    const cnv = document.createElement('canvas');
    cnv.width = cnv.height = size;
    return { cnv, ctx: cnv.getContext('2d') };
  }

  function finishTexture(cnv, repeat) {
    const tex = new THREE.CanvasTexture(cnv);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeNoiseTexture(baseColor, seed = 0, spread = 40) {
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const rgb = hexToRgb(baseColor);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const noise = (hash(x, y, seed) - 0.5) * spread + (hash(x * 0.3, y * 0.3, seed + 50) - 0.5) * spread * 0.6;
        ctx.fillStyle = shade(rgb, noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return finishTexture(cnv, true);
  }

  function makeDirtTexture() {
    // brown base with lighter/darker clumps and speckled grey pebbles, like the reference
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const dirt = hexToRgb(BLOCK_TYPES.dirt.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const clump = (hash(x * 0.25, y * 0.25, 1) - 0.5) * 45;
        const fine = (hash(x, y, 11) - 0.5) * 18;
        ctx.fillStyle = shade(dirt, clump + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const r = hash(x, y, 5);
        if (r > 0.94) {
          ctx.fillStyle = 'rgba(150,150,150,0.85)';
          ctx.fillRect(x, y, 1, 1);
        } else if (r > 0.9) {
          ctx.fillStyle = 'rgba(100,75,50,0.6)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, true);
  }

  function makeGrassTopTexture() {
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const grass = hexToRgb(BLOCK_TYPES.grass.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const clump = (hash(x * 0.2, y * 0.2, 2) - 0.5) * 30;
        const fine = (hash(x, y, 12) - 0.5) * 20;
        ctx.fillStyle = shade(grass, clump + fine);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (hash(x, y, 6) > 0.8) {
          ctx.fillStyle = shade(grass, 45);
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, true);
  }

  function makeGrassSideTexture() {
    // dirt body with jagged grass blades hanging down from the top, like the reference
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const dirt = hexToRgb(BLOCK_TYPES.dirt.top);
    const grass = hexToRgb(BLOCK_TYPES.grass.top);
    const darkSeam = [40, 60, 25];
    for (let x = 0; x < size; x++) {
      const bladeLen = 4 + Math.floor(hash(x, 0, 3) * 8); // 4..11 px jagged blades
      for (let y = 0; y < size; y++) {
        const clump = (hash(x * 0.25, y * 0.25, 1) - 0.5) * 40;
        const fine = (hash(x, y, 11) - 0.5) * 16;
        const noise = clump + fine;
        if (y < bladeLen) {
          ctx.fillStyle = shade(grass, noise * 1.1);
        } else if (y < bladeLen + 2) {
          ctx.fillStyle = shade(darkSeam, noise * 0.5);
        } else {
          ctx.fillStyle = shade(dirt, noise);
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // grey pebbles in the dirt part
    for (let y = 6; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (hash(x, y, 5) > 0.94) {
          ctx.fillStyle = 'rgba(150,150,150,0.85)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return finishTexture(cnv, false);
  }

  function makeStoneTexture() {
    // mossy cobble: rounded grey/brown stones with highlight+shadow, green moss filling the gaps
    const size = 32;
    const { cnv, ctx } = newCanvas(size);
    const mossBase = [70, 100, 45];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const noise = (hash(x, y, 9) - 0.5) * 30;
        ctx.fillStyle = shade(mossBase, noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const stoneCenters = [
      [6, 6, 5], [22, 5, 6], [14, 12, 5], [26, 18, 6], [7, 20, 6], [20, 27, 5], [3, 29, 4],
    ];
    const stoneBase = hexToRgb(BLOCK_TYPES.stone.top);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        for (const [cx, cy, r] of stoneCenters) {
          const dx = x - cx, dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist <= r) {
            const rimShade = (r - dist) * -8; // darker toward the edge
            const lightDir = (-dx - dy) * 4; // fake directional highlight top-left
            const noise = (hash(x, y, 4) - 0.5) * 18;
            ctx.fillStyle = shade(stoneBase, rimShade + lightDir * 0.3 + noise);
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }
    return finishTexture(cnv, true);
  }

  // loads an image via Image()+canvas (reliable path, unlike THREE.TextureLoader
  // which rendered black under the local dev server); starts grey, swaps in once loaded
  function loadImageTexture(url) {
    const { cnv, ctx } = newCanvas(4);
    ctx.fillStyle = '#999';
    ctx.fillRect(0, 0, 4, 4);
    const tex = finishTexture(cnv, false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // draw into a fresh canvas rather than assigning the <img> directly —
      // this is the same approach the (working) procedural textures use
      const out = newCanvas(img.width);
      out.cnv.height = img.height;
      out.ctx.drawImage(img, 0, 0);
      // the placeholder was already uploaded to the GPU at 4x4; swapping to a
      // larger image without disposing first makes WebGL try a texSubImage2D
      // update at the old size, which overflows and silently fails (blank/white)
      tex.dispose();
      tex.image = out.cnv;
      tex.needsUpdate = true;
    };
    img.onerror = () => console.error('failed to load texture:', url);
    img.src = url;
    return tex;
  }

  const TEXTURES = {
    grassTop: makeGrassTopTexture(),
    grassSide: makeGrassSideTexture(),
    dirt: makeDirtTexture(),
    stone: loadImageTexture('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5OjcBCgoKDQwNGg8PGjclHyU3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3N//AABEIAJQBDgMBIgACEQEDEQH/xAAZAAADAQEBAAAAAAAAAAAAAAABAgMABAX/xAA0EAACAgECBQMDBAEDBAMAAAABAgADERIhEyIxQVEEYXEygZEUI0JSM5KhsUNTcsEkYmP/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/APDf01oYOWGwxKgVFeZMt3PvBZexUgJgHvErrVuthH2gKqjUC306tx7R7Wrr5kG3aMKE6C6Y0hNxZr9sQBQ/EDcPY943CqTZgS3f4mNS4GLih74kShxkOWMC7prGmnYjrmRSiyvAsxpPXeaix6mOqskGa2w2uMjTgeZA1y1BBw1IOf8AaCtEwdffpCtKkf5d43AHa6BI211koc4lyjWVqc5XG0UVLkKzBvJxBYmjpaSPHiA4WgHO8ldRZaOTGkHIyYjhwOTJ+0rX6grUFavcCBq0U7XbmTsCl8JMgFhOGK/eV/T/AP6iUKy1gAjsN4gsrt5RnMqfTkDPFB9oBUGYBcIfOBAFqLhSm2Os1CIw5yRvHPpz3uEDUEDItG0CVtTO2lMaQciWVVC4tOCfESm3hlsgtkdRBfcz2DCHGOsCjUoRis5bOYL7CMcXY9iJNdYOzYJlWpBXNpD+O8BEVH3diVkwo1DPTO8qtBO6vpHYZh/Tsf8AqL+YGZEr3qPOZOmm1SWKnB6zWKUOC+fgyv6kLXgKScQC1dJ31sPYTIhrDFQSD3M5qyzjuJdFtYY1jHgmBF7K321bxLkUKpQ7y70BeVNI/wDtJtQ+PrB+8DnREYEk4MhbWxOFUkDpOh6mUfXv8yIs0OdWTA9FwONwT9fiVempV5gc9t5N11/uKSH8ARa7dGeIpbxk94EBqDHLD8Sisx2G8qvqAVzwMfeKHLWn9sKMdYCvpxvmBLGT6WAlEUZG438waEW4OWBH9RIKhrLUyTmTqRb8kZIBwe0obQvKqnfx2kXR6yVRsqd8rA3qq0rr/bB1asHMmr6fGfiVHqAqgGvW3eN+oUj/AAj7wEQs2+FxEcKDhPqlKm1JkqV9oK7QrHVUT7kQGrvfptiUKM3NpG+/WT/UIrYNOB5ztFZ2diUJAJ2HtAapKrAxycL1kbFAuOn6BOlNPpzj6tRzttiJfosTC4U56wJKx7dfiMWYDcbR2QBVOoZx1ihT3O0omzE9dvtK+mqV0xa3NntDdTkIcgCWFtabisYHiBEIvEZEOSvWU1NUvQed5J1ZSbaz9R6DrMtwVCLFLmAtlrPgnH2jIRpOnOYRdSVGKcRUYPq0IUPvAHEcdQIhJ1qMbE7y9aZOCRmChRWzaxqB6QHsqrSo2Bjp6bmZazpDAbdcwuyWg0qMZ7npI67EOkNyg/7QHe9iNOFHxJKMsSSR95RvUUlsGkn4i2vWMaaSPtAzkgZGMe857HJHadFpArJwSB2EkLKSu9Jz8QJVILFbUd84AElZWKySemcCWN9eDoRkPbIkOe06SdhvvA9BLWADjGJNybWUnGc7YlKrUHVDj+phsdHZQiafiAay2rmGFj2216dIYbSYcFgp6ntKgpp5qwDjrjrAipTf9QcZ+nHiOF9O38mJgqCqGexC5zkDxM1idqyDIBaUpwa26+YDc6roOPxFd0PWsyi3V45kyYEUzxNSjfE6KyBk2cuO8kGGvKg48R63FnYkQGstR3yHH4lC9bJjUNQ6YgzUNuHEfTjZMQIvqYabB8w12NWAABgbTNYrLsCfeMj0hQGrye5gAPmwK+2qUNXp16sceZF7E1jKbjpvHWxR9S5HzAz/AKcDlsOrsMGIrEsB6jlTuZVjS6nTXv2MminWOLzr3GIFAnpznFhMzpVWmtWORMXoGy1bybuuDldvEApc+NQAwZNuaxG7jtKJZVp5kyO3tA7V61NdZUd4FKt2w+w/9xr7EYDS2WA8SeoHbB8yjcIq2lebGxlE6+G3+ZitngRxXS3SwxagiJquQs/mB7ac8qgfeBnZUfQhzkQPaxGCo+0Q2VcTON/mWV6dO6HMCVQKDlGc9zOmsqqklt+850fAOcjeVXQfrUmAA6hwS22d5P1OnTqQ5JljwCNqzOe0qv0rj2gclo/cRm2wIDaSoCgR3YM65BOOsVnpzshgdpu13kEjEYrYcEJgDfMrdTWg1quDJ/qDgqp9oChmb1C2BQSB0lDZYxw6AYPaSRwm/QwuWs/xsA3kwOkW5VthkDYROLeelYkqmFa49QCT5EZvUafoLASCj2sFy4AM56rGsBwAW6ACXrAv1axnHmJaEofCLp+BAUa6m1lMZ23i+mNlasUGrfv2hts1KASesyWqq4GfcQH1FuYjf2hNlpUgVgjEiRaxyrACMLtIIJPg+8BayRUakAOfzHXWoGsEDpEVwlmpcjHSO1gcYJJGc4MDem9RkEEAnOxlTZaOlQh4NVa6kTBAyNzJ/qWPVoFa7WKtrAUjoIVt5ubAHtIm2ojChtXkmTr1pYDaQU7gYgXNzljpQEDvNxXUFigGPMU3oP8AHlTNXbxXCMdSnqMQJcXXcwJAAjYtDByuw/BlLqaq8sq4J6yb+oypXJ/EAIXPqDaqgsRjHaU4jOQWTGD0kqrBWdQJ1eYHL2f4mA85Mo62t/bJAGrxiKttuf8AFJVOiLpu3bzCfUYOxOPiAbryqHUuGx3k0JdQQMnG4l1RPUKTYuo9MnI2k9SUWMqDHbzAmxYIamXZu57SlVj10qvDyP7RLLNbZY5h4o0hQTgdIBLEAtjfxI+pZ7awGTSAesJNnUsMRbbQy4YnECTM1mML9I3xJM2kbjBlFt0A6TgGTbTY2ptzA73XbqSfEdHZAc19s5Ii+osGj9nqZ1WqzKFHcQIL6oN1QY8wvarYwFG85imh+F/LrGC4OXG0C9l5HLoGPOJNAlgwx0CYhnYKneb9Naey/wCqAD6dUORYSD7waWDbDVLELWoFvU9IqOD6tVQ8mD/xINxuGMtUB23GIy3A76VEPqKmtGk9M5nKgLA47HEC5fJBGmNxgB9IJkMINidzAUIGe0Cw9SWOkVjMnYC2SUK7zUVamFqdpb1bWJWhA3zvAlwy2zOQp75jcFKhk2Bj4j66m5VPN2ER/T2a+iwNXbuQEBHxKNdt9IMlwrKz0XeYsfpH1QNqDsQcLMfTrsy25I7CSfl3bqdp01UOpGvYZgQdTjfJPiVR2RCeFt5MBZV9TZrPJjaVduMjCrcYwYCj1IPWtceZmsR2BAAKyQ9LYFAAGJhWUPPKK3XkjBrBU9TEVFtGGcL7RG1PsPpgqTW5C9VO8B+CKzpWwkRVDajtql3rYUOf5jpB6e5EXm+vG8AH1Gk4NOD8Rx6hSN0AiXU22kNgbDuYjUWJjIH2MBi4BzFf1C42QGA1jHXeSNDsM7fmApv15AryZy2BgemJ111WVk4xg9cSb2VE5Jgd1aqnMWVu2Iut1JAZj8QGtl+sYh9O7oHBXvtmAA+LAzISfJE2rU240g9MypsuP0VgiRuLuwF66P647mAxpc/uI+nH8RneKyvnHFb/AFSqNen1JgeYjrqYs3U+IEq82sQ7HI2BY5lyvCQorDV/YSK1sxbSCZmqZVyNm+YD8Vh/Y/7wowRCOCcnfOI9VjitRgZxCbPU42QYkEcrjLBdveMr4DftE5HiRt0O/wD8g6bD1AnQj+p0jkXHbbtARWZRha2AjIw1HXzZHRj9MfiWfyABkMM1jlhse4gaxNHMtmSN+WBNbcxtbH9cnaY1OFzpOBCqArtmA/CezmNp237wE46bsOnmUL2401gEY3keZLgVH73ZTAd31BRwtx3xBxHxp5gP+JUWep7oo+BFtssNTAadXiBtKWIFyoI/l5kGyjYRiNXUiFKmZBtzdxmY1MjAMMZlDIr4xxmJ/wDIxuCyczOTr6gw1qEYMvaG3jupLAaRvtAVXAcFUz8QajqZlrK58CGhrVGKArV9cyuu9fqUCBJWbWCSceGPWGytTl9Q3/iNotpd7RsNPczcB+oXI+YEkLvnnYBduplRS9oxxGx85iIuQQZdTYi6UxAUrkac4PTMhZU9YxxGwO+cS5S/OrAzEtax10WYgcNpdCOdmB9zNwgd9YHtmNcoGAIrUPn6R+YHoE2sMFvvCvp78HU4O/UmRvV8gKrMAe06ETUnOxQ56GAeFeo2cAexhel3ALvusR/TgDlsLe0L2YVVbkHv3gOA7qeec4DNc1Yfde/aMFFh5bCF8iSsUqxAz7GA1ZdQdLd42myw41gH3MY0qqhlftnEji7jcQIxB9pBYUW/9xfyY613ZGbBj2M2gMgLPpJ7RRWUYMjF8eIBegOxZgpJ7kxilgACuFHjMm9vPzsA3jMZw9mnIYe+IGNNp62Ln5kzTchybAQe2ZQUqp3tbPvIepSwnlR2GdiIDMbdLKW2itqSkWa9iekqlYsGXYqRtJOulyinK9oHSgKoG1dRmBayzcTID+ZNqwqq2snyIa7BrAQhj48wHKW5/wAo/MRqLCDi0b+8Jqy5Zyy5hKBVOhizdoE9FiHSbBkeDFbWzopbJPeDTatrOysAZY0oFJ1nPt5gIFI9Rwi+fftLMGTA1jB7Cc9aam5s47mOdNROW295RQUstZCOFH3mNNjdbh+YEYvUVTceZuDWNzY3xAVvT2DmNw27Zi6nxjXtGvRtJFQZ8jrEprwBXZlcQMFYh3LfTvjzKemy6B9WMnGD1k70VCAjE5EYVrp1EkN4gOzPqI1yPq1xUz6skDtMbExjWMxWrBTVq5vBgc7qQitq6j8SebD0sb7GURA7EOTEtHDP7ffzA9Ki1VzxDFvvBcBD2gFeknO8ccNVy1YJ8wER7QQVxkx3qsuwbQNumJKxwx5V0/EdWYJktkeIAWhxtWOX5hNN5GCo/MAv0+QJN7bAdnMgo62r9WAAI9XqEVAGJz8TNSxBJsJ+0RQByEZgI12u1grAjtKI1vRMY8Qs6KoHD3+JIvqYYysCremNhLWbufeF+OqgHHiAE46n5k2Y5GSTiAGsZTv/AMS6epThgE748REtQkK1QP4mcKN9IUHoICoHsbl3Eb9PaOmnPzCvpywyX0/aSd3W0prY475OIFTRbjcD33gT05Vg9Y5h0OYvFbpk/mMWOjY4gZzccqxG0ml+iwaj+IQ2kknmlhYr17Vrn4ga+9XA0lvuJNa7XXIxj5mdeUauXfvHanSmoWHGNhnrKAKLgMAr+YGoOBxhsemDI12t1yfzKcQsdx094FRVbSMV4CSTswOXxnzNZk9SfiGuzQPpB+YB9P6pVU6yevYQWObLCUP5lHOvfSAB4ipXxWJB+46QNwLGUEldu+YeBb1ysneppZQrsxOc4PSBbGA/l9zAJpXPYtA1Fp3JUGEucdJF7GI7j7wA1Fgycg5nLZqBwTuJasGxmVmIAGc5i3VKhAL9oHcpagtyZDHO8cPXaubWCHpiDXWy/uZJHTtOdwC+30QOgV+n/wC4YtejfQ2Zq0RzoQb47yr1JUMIAM9d4Ev22sC2NpELJ6YDBsMoPTo9YbTz567yDrXkhk3HvArZeK8cEhhFqybRe4wvTMjSQD+5vg7fEq1tZGkA6OwzIKutT5OrPwZz1VsVJZSJZabSmQRiEVXYI1gZ7QJHUDgDaHhFlLDqIj2ipijZJHUiXFNuMh1AIgJQiBQbNnjXoLVArySm+B2m/T2/2ERXNTkdWH1Y7wCvqGZlVyuknfaMf0zMRrI9hJWtW3+NNMRMBOZAW84lFXFII0MTnzM5CoS3SWSlNIYqvTb2iooZtLYIgIg9KVBLNkw66K1PDY5HSa2pUAOlSM4xIMBr5QFx194FGd/UgIQD32l81sqq2crttJcZQORMN5E1acXJU4x13gK1Wb8J9GJihXYdRKiiwdHES7VVzMdZPXHaBlQuOm8CV6b2W0YQdMQ0q1/OraMbYMf9OzdbOvvAZ2q0NWpOW2GZEO/pxwhgAdoWU0lckHPSY2KVwyjUO+IBaz0+2rJPcAd4GPp1XUNUin1MWGcnYeJ00Vo41MFG/QwJHcAgcp8ydlRZCU6ytzCs8qjBOMCY0nG1wwYHOioqAtnVjeSvr/UEaB9O0s3p8f8AUyJzF8fTmB3Wfx+Iq/VNNAuNskbbSDMSdyZpoBrJDAZOJUjJJO5gmgRHf5hu2pGJpoVQZKDc9JOwbHc/mGaEZdqx/wAxUHuevmaaBYbL1Mmg53O800BmQaIa/pzNNAYjWwyT9pjSoGQW/M00DYxEdQbMe000B+GqDIz95OkBWbHfrNNAslIcaizZ9jJXoPT5dCST2bpNNAPpal9U4ZyVI/rLGhU3DMfkzTQOd0BZSc7dJbgock5zNNAkgw7CVVBYcNmaaBP1KChQUJOfMB9LWBtnffrNNAhYoQlV6TmCgMcTTQP/2Q=='),
    bedrock: loadImageTexture('data:image/png;base64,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'),
    sand: makeNoiseTexture(BLOCK_TYPES.sand.top, 7, 25),
    water: makeNoiseTexture(BLOCK_TYPES.water.top, 8, 20),
  };

  function makeMaterial(tex) {
    return new THREE.MeshLambertMaterial({ map: tex });
  }

  // BoxGeometry face order: +x, -x, +y (top), -y (bottom), +z, -z
  const MATERIAL_SETS = {
    grass: [
      makeMaterial(TEXTURES.grassSide), makeMaterial(TEXTURES.grassSide),
      makeMaterial(TEXTURES.grassTop), makeMaterial(TEXTURES.dirt),
      makeMaterial(TEXTURES.grassSide), makeMaterial(TEXTURES.grassSide),
    ],
    dirt: makeMaterial(TEXTURES.dirt),
    stone: makeMaterial(TEXTURES.stone),
    bedrock: makeMaterial(TEXTURES.bedrock),
    sand: makeMaterial(TEXTURES.sand),
    water: makeMaterial(TEXTURES.water),
  };

  const geo = new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK);
  const world = new Map(); // key "x,y,z" -> mesh
  function key(x, y, z) { return `${x},${y},${z}`; }

  function heightAt(x, z) {
    return Math.floor(
      4 +
      Math.sin(x * 0.18) * 2 +
      Math.cos(z * 0.15) * 2 +
      Math.sin((x + z) * 0.08) * 1.5
    );
  }

  const WORLD_BOTTOM = -34; // deepest layer; surface sits around y=4..8, so this is ~30-35 blocks down
  const BEDROCK_LEVEL = WORLD_BOTTOM + 2; // y <= this is unbreakable stone at the bottom of the world

  function addBlock(x, y, z, type, unbreakable = false) {
    const k = key(x, y, z);
    if (world.has(k)) return;
    const mesh = new THREE.Mesh(geo, MATERIAL_SETS[type]);
    mesh.position.set(x, y, z);
    mesh.userData.unbreakable = unbreakable;
    scene.add(mesh);
    world.set(k, mesh);
  }

  function removeBlock(x, y, z) {
    const k = key(x, y, z);
    const mesh = world.get(k);
    if (!mesh || mesh.userData.unbreakable) return;
    scene.remove(mesh);
    world.delete(k);
  }

  const half = WORLD_SIZE / 2;
  for (let x = -half; x < half; x++) {
    for (let z = -half; z < half; z++) {
      const h = heightAt(x, z);
      for (let y = WORLD_BOTTOM; y <= h; y++) {
        let type = 'stone';
        if (y === h) type = h <= 3 ? 'sand' : 'grass';
        else if (y >= h - 2) type = 'dirt';
        else if (y <= BEDROCK_LEVEL) type = 'bedrock';
        addBlock(x, y, z, type, type === 'bedrock');
      }
    }
  }

  // test block: stone sitting on top of the grass at spawn, to compare lighting
  addBlock(0, heightAt(0, 0) + 1, 0, 'stone');

  // ---- Player (first person) ----
  const player = {
    pos: new THREE.Vector3(0, heightAt(0, 0) + 2, 0),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    onGround: false,
    height: 1.7,
    speed: 6,
  };

  const GRAVITY = -20;
  const JUMP_SPEED = 8;

  const CODE_TO_KEY = {
    KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Space: ' ',
  };
  const CHAR_TO_KEY = {
    w: 'w', a: 'a', s: 's', d: 'd', ' ': ' ',
    ц: 'w', ф: 'a', ы: 's', в: 'd',
  };
  const KEYCODE_TO_KEY = {
    87: 'w', 65: 'a', 83: 's', 68: 'd', 32: ' ',
  };
  function resolveKey(e) {
    return CODE_TO_KEY[e.code] || CHAR_TO_KEY[(e.key || '').toLowerCase()] || KEYCODE_TO_KEY[e.keyCode] || null;
  }
  const keys = {};
  const keydebugEl = document.getElementById('keydebug');
  function renderKeyDebug() {
    if (!keydebugEl) return;
    const pressed = Object.keys(keys).filter(k => keys[k]);
    keydebugEl.textContent = 'keys: ' + (pressed.length ? pressed.join(',') : '—');
  }
  window.addEventListener('keydown', (e) => {
    const k = resolveKey(e);
    if (!k) return;
    keys[k] = true;
    e.preventDefault();
    renderKeyDebug();
  });
  window.addEventListener('keyup', (e) => {
    const k = resolveKey(e);
    if (!k) return;
    keys[k] = false;
    e.preventDefault();
    renderKeyDebug();
  });

  canvas.addEventListener('click', () => {
    canvas.focus();
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock();
    }
  });
  document.addEventListener('pointerlockchange', () => {
    hint.style.display = document.pointerLockElement === canvas ? 'none' : 'block';
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
  });

  const MOUSE_SENS = 0.0022;
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== canvas) return;
    player.yaw -= e.movementX * MOUSE_SENS;
    player.pitch -= e.movementY * MOUSE_SENS;
    const limit = Math.PI / 2 - 0.05;
    player.pitch = Math.max(-limit, Math.min(limit, player.pitch));
  });

  function solidAt(x, y, z) {
    return world.has(key(Math.round(x), Math.round(y), Math.round(z)));
  }

  function raycastBlock() {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const origin = camera.position.clone();
    const step = 0.1;
    const maxDist = 6;
    let prev = null;
    for (let d = 0; d < maxDist; d += step) {
      const p = origin.clone().addScaledVector(dir, d);
      const bx = Math.round(p.x), by = Math.round(p.y), bz = Math.round(p.z);
      if (world.has(key(bx, by, bz))) {
        return { hit: { x: bx, y: by, z: bz }, prev };
      }
      prev = { x: bx, y: by, z: bz };
    }
    return null;
  }

  canvas.addEventListener('mousedown', (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) breakBlock();
    else if (e.button === 2) placeBlock();
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function breakBlock() {
    const result = raycastBlock();
    if (!result) return;
    removeBlock(result.hit.x, result.hit.y, result.hit.z);
  }

  function placeBlock() {
    const result = raycastBlock();
    if (!result || !result.prev) return;
    addBlock(result.prev.x, result.prev.y, result.prev.z, 'dirt');
  }

  function update(dt) {
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    const forward = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.sin(player.yaw + Math.PI / 2), 0, Math.cos(player.yaw + Math.PI / 2));

    let move = new THREE.Vector3();
    if (keys['w']) move.sub(forward);
    if (keys['s']) move.add(forward);
    if (keys['a']) move.sub(right);
    if (keys['d']) move.add(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(player.speed * dt);

    player.pos.x += move.x;
    player.pos.z += move.z;

    player.vel.y += GRAVITY * dt;
    if (keys[' '] && player.onGround) {
      player.vel.y = JUMP_SPEED;
      player.onGround = false;
    }
    player.pos.y += player.vel.y * dt;

    const groundY = groundHeightBelow(player.pos.x, player.pos.z, player.pos.y);
    const feetY = player.pos.y - player.height;
    if (feetY <= groundY) {
      player.pos.y = groundY + player.height;
      player.vel.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    camera.position.copy(player.pos);
  }

  function groundHeightBelow(x, z, fromY) {
    for (let y = Math.floor(fromY); y >= WORLD_BOTTOM; y--) {
      if (solidAt(x, y, z)) return y + 0.5;
    }
    return WORLD_BOTTOM;
  }

  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame((t) => { last = t; loop(t); });
})();
