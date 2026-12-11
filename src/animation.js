import { getCharInfo } from './index.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULTS = {
  width: 300,
  height: 300,
  padding: 5,
  strokeColor: '#333333',
  outlineColor: '#dddddd',
  showOutline: true,
  strokeAnimationSpeed: 1,
  delayBetweenStrokes: 200,
};
let nextId = 0;

/** Create a dependency-free SVG stroke animation in a browser. */
export async function createCharacterAnimation(target, char, options = {}) {
  if (typeof document === 'undefined') {
    throw new Error('createCharacterAnimation can only be used in a browser');
  }

  const container = typeof target === 'string' ? document.querySelector(target) : target;
  if (!container || typeof container.appendChild !== 'function') {
    throw new TypeError('target must be a DOM element or a valid selector');
  }

  const info = await getCharInfo(char);
  if (!info || info.strokes.length === 0) {
    throw new Error(`No stroke data is available for ${char}`);
  }

  return new CharacterAnimator(container, info, { ...DEFAULTS, ...options });
}

class CharacterAnimator {
  constructor(container, info, options) {
    validateOptions(options);
    this.container = container;
    this.options = options;
    this.animations = [];
    this.runId = 0;
    this.looping = false;
    this.destroyed = false;
    this.id = ++nextId;
    this.svg = createSvg(info.char, options);
    this.paths = createStrokes(this.svg, info, options, this.id);
    container.appendChild(this.svg);
  }

  animateCharacter() {
    return this.start(false);
  }

  loopCharacterAnimation() {
    this.start(true);
  }

  pauseAnimation() {
    for (const animation of this.animations) {
      if (animation.playState === 'running' || animation.playState === 'pending') {
        animation.pause();
      }
    }
  }

  resumeAnimation() {
    for (const animation of this.animations) {
      if (animation.playState === 'paused') animation.play();
    }
  }

  showCharacter() {
    this.stop();
    for (const item of this.paths) item.path.style.strokeDashoffset = '0';
  }

  hideCharacter() {
    this.stop();
    this.resetStrokes();
  }

  destroy() {
    this.stop();
    this.svg.remove();
    this.destroyed = true;
  }

  start(loop) {
    this.assertActive();
    this.stop();
    this.resetStrokes();
    this.looping = loop;
    const runId = this.runId;
    let delay = 0;

    this.animations = this.paths.map((item) => {
      const duration = Math.max(100, item.length / this.options.strokeAnimationSpeed);
      const animation = item.path.animate(
        [
          { strokeDashoffset: String(item.length) },
          { strokeDashoffset: '0' },
        ],
        { duration, delay, easing: 'linear', fill: 'forwards' },
      );
      delay += duration + this.options.delayBetweenStrokes;
      return animation;
    });

    return this.waitForAnimations(runId);
  }

  async waitForAnimations(runId) {
    const animations = this.animations;
    try {
      await Promise.all(animations.map((animation) => animation.finished));
      if (runId === this.runId && this.looping) this.start(true);
    } catch (error) {
      if (error?.name !== 'AbortError') throw error;
    }
  }

  stop() {
    this.runId += 1;
    this.looping = false;
    for (const animation of this.animations) animation.cancel();
    this.animations = [];
  }

  resetStrokes() {
    for (const item of this.paths) {
      item.path.style.strokeDashoffset = String(item.length);
    }
  }

  assertActive() {
    if (this.destroyed) throw new Error('This character animation has been destroyed');
  }
}

function createSvg(char, options) {
  const svg = createElement('svg');
  const padding = options.padding;
  svg.setAttribute('width', String(options.width));
  svg.setAttribute('height', String(options.height));
  svg.setAttribute(
    'viewBox',
    `${-padding} ${-padding} ${1024 + padding * 2} ${1024 + padding * 2}`,
  );
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${char}的笔顺动画`);
  return svg;
}

function createStrokes(svg, info, options, id) {
  const defs = createElement('defs');
  const outlines = createElement('g');
  const drawing = createElement('g');
  const transform = 'scale(1, -1) translate(0, -900)';
  outlines.setAttribute('transform', transform);
  outlines.setAttribute('fill', options.outlineColor);
  outlines.setAttribute('visibility', options.showOutline ? 'visible' : 'hidden');
  drawing.setAttribute('transform', transform);
  svg.append(defs, outlines, drawing);

  return info.strokes.map((stroke, index) => {
    const outline = createElement('path');
    outline.setAttribute('d', stroke);
    outlines.appendChild(outline);

    const clipId = `hanzi-spec-${id}-${index}`;
    const clip = createElement('clipPath');
    const clipStroke = createElement('path');
    clip.setAttribute('id', clipId);
    clip.setAttribute('clipPathUnits', 'userSpaceOnUse');
    clipStroke.setAttribute('d', stroke);
    clip.appendChild(clipStroke);
    defs.appendChild(clip);

    const clipped = createElement('g');
    clipped.setAttribute('clip-path', `url(#${clipId})`);
    const path = createElement('path');
    const medians = info.medians[index] ?? [];
    const length = medianLength(medians);
    path.setAttribute('d', medianPath(medians));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', options.strokeColor);
    path.setAttribute('stroke-width', '180');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('data-stroke-index', String(index));
    path.style.strokeDasharray = `${length} ${length}`;
    path.style.strokeDashoffset = String(length);
    clipped.appendChild(path);
    drawing.appendChild(clipped);
    return { path, length };
  });
}

function medianPath(points) {
  return points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
}

function medianLength(points) {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    length += Math.hypot(
      points[index][0] - points[index - 1][0],
      points[index][1] - points[index - 1][1],
    );
  }
  return Math.max(1, length);
}

function createElement(name) {
  return document.createElementNS(SVG_NS, name);
}

function validateOptions(options) {
  for (const key of ['width', 'height', 'padding', 'strokeAnimationSpeed', 'delayBetweenStrokes']) {
    if (!Number.isFinite(options[key]) || options[key] < 0) {
      throw new RangeError(`${key} must be a non-negative finite number`);
    }
  }
  if (options.strokeAnimationSpeed === 0) {
    throw new RangeError('strokeAnimationSpeed must be greater than 0');
  }
}
