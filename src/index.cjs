'use strict';

let esm;

async function load() {
  esm ||= import('./index.js');
  return esm;
}

module.exports = {
  async getCharInfo(char) {
    return (await load()).getCharInfo(char);
  },
  async createCharacterAnimation(target, char, options) {
    return (await load()).createCharacterAnimation(target, char, options);
  },
};
