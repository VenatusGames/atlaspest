(() => {
  const layer = document.querySelector('.roach-layer');
  const canvas = layer.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const target = document.querySelector('#roach');
  const shell = new Image();
  const splat = new Audio('media/splat.wav');
  const tau = Math.PI * 2;
  const random = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const prints = [];
  const printLife = 5.5;
  const respawnDelay = 4.5;

  let width, height, scale, hitSize, narrow;
  let course, segment, progress, pose;
  let lastFrame, time = 0, stride = 0, nextPrint = 0;
  let speed = 75, desired = 75, changeAt = 1.8, resting = false;
  let stain = null, entry = null;

  // Sample a smooth route between the waypoints. Each sample also gives us
  // the distance per unit of progress so the gait stays in sync on bends.
  function sample(index, t) {
    const n = course.length;
    const a = course[(index + n - 1) % n];
    const b = course[index];
    const c = course[(index + 1) % n];
    const d = course[(index + 2) % n];
    function axis(i) {
      const v = (c[i] - a[i]) / 2;
      const w = (d[i] - b[i]) / 2;
      const dist = c[i] - b[i];
      const q = 3 * dist - 2 * v - w;
      const r = v + w - 2 * dist;
      return [b[i] + t * (v + t * (q + t * r)), v + t * (2 * q + 3 * r * t)];
    }
    const [x, dx] = axis(0);
    const [y, dy] = axis(1);
    return {x, y, angle: Math.atan2(dy, dx) + Math.PI / 2, rate: Math.hypot(dx, dy)};
  }

  function route(direction) {
    // A shallow figure eight keeps the whole loop inside the strip below the footer.
    const mid = height / 2;
    const bend = height * .2;
    const end = Math.min(width * .16, 74 * scale);
    const turn = end + Math.min(bend, width * .08);
    const high = mid - bend, low = mid + bend;
    const flip = Math.random() < .5;
    course = [
      [end, mid], [turn, high], [width * .32, high], [width * .5, mid],
      [width * .68, low], [width - turn, low], [width - end, mid],
      [width - turn, high], [width * .68, high], [width * .5, mid],
      [width * .32, low], [turn, low]
    ].map(([x, y]) => [direction > 0 ? x : width - x, flip ? height - y : y]);
  }

  function start(first) {
    const direction = Math.random() < .5 ? 1 : -1;
    route(direction);
    segment = first ? 3 : 1;
    progress = first ? .42 : 0;
    pose = sample(segment, progress);
    entry = null;
    if (!first) {
      // Join the normal route tangentially, starting beyond the antenna tips.
      const sign = direction;
      const edge = sign === 1 ? 0 : width;
      entry = {sign, edge, end: pose, distance: -84, born: time};
      approach();
    }
    nextPrint = stride;
    resting = false;
    changeAt = time + 1.6;
    speed = desired = narrow ? 65 : 83;
    if (first) {
      // Show an established trail even on the first frame.
      let s = segment, t = progress, i = 0;
      for (let age = 0; age < printLife; age += .16) {
        const point = sample(s, t);
        stamp(point, time-age, i++ % 2 ? 1 : -1);
        t -= 14 * scale / point.rate;
        if (t < 0) {
          s = (s + course.length - 1) % course.length;
          t += 1;
        }
      }
      nextPrint += 14;
    }
    target.hidden = false;
  }

  function approach() {
    const {sign, edge, end, born, distance} = entry;
    const elapsed = time - born;
    const limit = Math.abs(end.x - edge) / scale;
    // Nose into view, freeze, back up a little and then commit.
    const steps = [[0,-84], [.83,-7], [1.38,-7], [1.63,-21], [1.94,-21]];
    let next = -21 + (elapsed - 1.94) * 94;
    for (let i = 1; i < steps.length; i++) {
      const [t, d] = steps[i], [prev, from] = steps[i-1];
      if (elapsed > t) continue;
      const u = (elapsed - prev) / (t - prev);
      next = from + (d - from) * u*u*(3-2*u);
      break;
    }
    entry.distance = Math.min(limit, next);
    stride += Math.abs(entry.distance - distance);
    const dx = sign * entry.distance * scale;
    const slope = -Math.cos(end.angle) / Math.sin(end.angle);
    const u = Math.max(0, entry.distance / limit);
    const y = end.y + slope * (dx + edge - end.x) * u*u;
    pose = {x: edge + dx, y, angle: sign * Math.PI/2 + Math.atan(slope * (3*u*u - 2*u))};
    if (entry.distance >= limit) {
      entry = null;
      pose = end;
      speed = desired = 94;
      changeAt = time + 1;
    }
  }

  function resize() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = clamp(Math.min(width / 1000, height / 168), .77, 1.12);
    hitSize = Math.max(72, 82 * scale);
    target.style.width = target.style.height = hitSize + 'px';
    narrow = width < 730;
    prints.length = 0;
    if (!stain) start(true);
  }

  function stamp(point, born, side) {
    const offset = side * random(11, 16) * scale;
    const back = 32 * scale;
    const c = Math.cos(point.angle), s = Math.sin(point.angle);
    prints.push({
      x: point.x + offset*c - back*s, y: point.y + offset*s + back*c,
      angle: point.angle + side * random(.21, .65), born, size: random(.8, 1.15)
    });
  }

  function drawTrail() {
    ctx.fillStyle = '#ad8a67';
    for (let i = prints.length - 1; i >= 0; i--) {
      const p = prints[i];
      const fade = 1 - (time - p.born) / printLife;
      if (fade <= 0) {
        prints.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.scale(scale*p.size, scale*p.size);
      ctx.globalAlpha = .59 * fade;
      // A dusty heel, three tiny toes and a few scattered grains.
      oval(0, 1, 2.15, 2.9);
      oval(-2.5, -1.8, .92, 1.65, -.45);
      oval(-.3, -3.1, 1, 1.75);
      oval(2, -2, .86, 1.35, .5);
      ctx.globalAlpha *= .62;
      oval(2.4, 3.3, .85, 1.2);
      oval(-1, 6.1, .7, .93);
      oval(-4, 2, .6, .7);
      ctx.restore();
    }
  }

  function move(dt) {
    if (entry) {
      approach();
      leavePrint();
      return;
    }
    if (time >= changeAt) {
      resting = !resting && Math.random() < .45;
      desired = resting ? 0 : random(58, narrow ? 110 : 145);
      changeAt = time + (resting ? random(.22, .68) : random(.6, 1.85));
    }
    speed += (desired - speed) * (1 - Math.exp(-12 * dt));
    const step = speed * dt;
    stride += step;
    progress += step * scale / Math.max(1, pose.rate);
    if (progress >= 1) {
      progress -= 1;
      segment = (segment + 1) % course.length;
    }
    pose = sample(segment, progress);
    leavePrint();
  }

  function leavePrint() {
    if (stride >= nextPrint) {
      stamp(pose, time, Math.round(nextPrint/14) % 2 ? 1 : -1);
      nextPrint += 14;
    }
  }

  function oval(x, y, rx, ry, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, tau);
    ctx.fill();
  }

  function stroke(width, color, ...coords) {
    ctx.beginPath();
    ctx.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) ctx.lineTo(coords[i], coords[i+1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function leg(x, y, kneeX, kneeY, footX, footY, reach, swing) {
    kneeY += swing * 2.8;
    footY += swing * 7;
    footX += 2 * (1 - Math.abs(swing));
    stroke(3.6, '#29120c', x,y, kneeX,kneeY);
    stroke(1.7, '#85421e', x,y-1, kneeX,kneeY-1);
    stroke(2.1, '#72401e', kneeX,kneeY, footX,footY);
    stroke(.85, '#995126', kneeX,kneeY, footX,footY);
    for (const n of [.33, .57, .82]) {
      const tx = kneeX + n*(footX-kneeX), ty = kneeY + n*(footY-kneeY);
      stroke(.78, '#31170b', tx,ty, tx+2.6,ty+reach*.23);
    }
    stroke(1.25, '#2b140a', footX,footY, footX+3,footY+reach*.72, footX+6,footY+reach);
  }

  function drawRoach() {
    const {x, y, angle} = pose;
    target.style.transform = `translate3d(${x-hitSize/2}px,${y-hitSize/2}px,0)`;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(48,24,8,.28)';
    ctx.shadowColor = 'rgba(40,18,3,.55)';
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 8;
    oval(0, 2, 15, 30);
    ctx.shadowColor = 'transparent';
    const phase = stride * tau / 28;
    for (const side of [1, -1]) {
      ctx.save();
      ctx.scale(side, 1);
      const swing = Math.sin(phase) * side;
      leg(7,-14, 16,-10, 19,-23, -7, swing);
      leg(9,-7, 20,-5, 24,5, 5, -swing);
      leg(9,1, 22,11, 20,25, 10, swing);

      const wave = Math.sin(time * 5 + side) * 7 + Math.sin(time * 11) * 2;
      ctx.strokeStyle = '#996843';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(4,-30);
      ctx.bezierCurveTo(9,-44, 25 + wave,-53, 22 + wave,-72 + wave*.6);
      ctx.stroke();
      stroke(1.3, '#28120b', 2,-30, 5,-35, 4,-38);
      ctx.restore();
    }
    ctx.rotate(.025 * Math.sin(phase));
    ctx.drawImage(shell, -18,-34,36,68);
    ctx.restore();
  }

  function squish() {
    if (stain) return;
    target.hidden = true;
    // Audio is optional if the browser blocks playback.
    splat.play().catch(() => {});
    const pool = new Path2D();
    const drops = [];
    const count = 24;
    for (let i = 0; i < count; i++) {
      const a = tau * i / count;
      const radius = i % 2 ? random(15, 23) : random(26, 44);
      const between = a + Math.PI / count;
      const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
      if (i === 0) pool.moveTo(x, y);
      const r = random(16, 23);
      pool.quadraticCurveTo(x, y, Math.cos(between)*r, Math.sin(between)*r);
      if (i % 2 === 0) drops.push({a, distance: radius + random(4, 21), size: random(1, 4)});
    }
    pool.closePath();
    stain = {...pose, born: time, pool, drops};
  }

  function drawStain() {
    const age = time - stain.born;
    const burst = 1 - Math.pow(1 - Math.min(age/.22, 1), 4);
    ctx.save();
    ctx.translate(stain.x, stain.y);
    ctx.rotate(stain.angle);
    ctx.scale(scale * (.55 + burst*.45), scale * (.6 + burst*.6));
    ctx.globalAlpha = Math.min(1, Math.max(0, (3.85-age) / 2.8));
    const goo = ctx.createRadialGradient(-4, -5, 0, 0, 0, 32);
    goo.addColorStop(0, '#59401d');
    goo.addColorStop(.67, '#99732e');
    goo.addColorStop(1, '#c2a13e');
    ctx.fillStyle = goo;
    ctx.fill(stain.pool);
    ctx.fillStyle = '#a98732';
    for (const drop of stain.drops) {
      const r = drop.distance * burst;
      oval(r*Math.cos(drop.a), r*Math.sin(drop.a), drop.size*1.38, drop.size, drop.a);
    }
    ctx.fillStyle = '#ffeda98c';
    oval(-12,-9, 5,1.6,-.84);
    oval(8,10, 3,1,-.54);
    if (age < .14) {
      ctx.globalAlpha *= 1 - age/.14;
      ctx.drawImage(shell, -24, -28, 48, 56);
    }
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(.05, (now - (lastFrame ?? now)) / 1000);
    lastFrame = now;
    time += dt;
    ctx.clearRect(0, 0, width, height);
    if (stain && time - stain.born >= respawnDelay) {
      stain = null;
      start(false);
    }
    if (!stain) move(dt);
    drawTrail();
    if (stain) drawStain();
    else drawRoach();
    animation = requestAnimationFrame(frame);
  }

  target.addEventListener('pointerdown', event => {
    // Touch taps unlock audio on release, so let the click handle those.
    if (event.pointerType === 'mouse' && event.button === 0) squish();
  });
  target.addEventListener('click', squish);
  let animation;
  shell.onload = () => {
    resize();
    new ResizeObserver(resize).observe(layer);
    new IntersectionObserver(([view]) => {
      cancelAnimationFrame(animation);
      if (view.isIntersecting) animation = requestAnimationFrame(frame);
    }).observe(layer);
  };
  shell.src = 'carapace.svg';
})();
