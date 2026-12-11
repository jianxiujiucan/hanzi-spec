import assert from 'node:assert/strict';
import test from 'node:test';
import { createCharacterAnimation } from '../src/index.js';

class FakeAnimation {
  constructor() {
    this.playState = 'running';
    this.finished = new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
  }

  pause() {
    this.playState = 'paused';
  }

  play() {
    this.playState = 'running';
  }

  cancel() {
    this.playState = 'idle';
    const error = new Error('Cancelled');
    error.name = 'AbortError';
    this.reject(error);
  }
}

class FakeElement {
  constructor(name) {
    this.name = name;
    this.children = [];
    this.attributes = {};
    this.style = {};
    this.animations = [];
    this.removed = false;
  }

  setAttribute(name, value) {
    this.attributes[name] = value;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  append(...children) {
    this.children.push(...children);
  }

  animate() {
    const animation = new FakeAnimation();
    this.animations.push(animation);
    return animation;
  }

  remove() {
    this.removed = true;
  }
}

test('creates and controls a dependency-free SVG animation', async () => {
  const container = new FakeElement('div');
  globalThis.document = {
    createElementNS: (_namespace, name) => new FakeElement(name),
    querySelector: (selector) => selector === '#character' ? container : null,
  };

  try {
    const animator = await createCharacterAnimation('#character', '重');
    assert.equal(container.children.length, 1);
    assert.equal(animator.svg.attributes.role, 'img');
    assert.equal(animator.paths.length, 9);

    const playing = animator.animateCharacter();
    assert.equal(animator.animations.length, 9);
    animator.pauseAnimation();
    assert.ok(animator.animations.every((animation) => animation.playState === 'paused'));
    animator.resumeAnimation();
    assert.ok(animator.animations.every((animation) => animation.playState === 'running'));

    animator.showCharacter();
    assert.ok(animator.paths.every((item) => item.path.style.strokeDashoffset === '0'));
    await playing;

    animator.hideCharacter();
    assert.ok(animator.paths.every((item) => Number(item.path.style.strokeDashoffset) > 0));
    animator.destroy();
    assert.equal(animator.svg.removed, true);
    assert.throws(() => animator.animateCharacter(), /destroyed/);
  } finally {
    delete globalThis.document;
  }
});

test('animation API rejects non-browser use and invalid targets', async () => {
  await assert.rejects(createCharacterAnimation('#character', '重'), /browser/);

  globalThis.document = {
    createElementNS: (_namespace, name) => new FakeElement(name),
    querySelector: () => null,
  };
  try {
    await assert.rejects(createCharacterAnimation('#missing', '重'), /target/);
  } finally {
    delete globalThis.document;
  }
});
