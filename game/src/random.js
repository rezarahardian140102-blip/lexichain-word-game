export function createRandom(seed) {
  let value = seed >>> 0;
  const random = function nextRandom() {
    value = (value + 0x6d2b79f5) | 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  random.snapshot = () => value >>> 0;
  random.restore = (snapshot) => { value = snapshot | 0; };
  return random;
}

export function chooseWeighted(random, options) {
  const total = options.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [value, weight] of options) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return options[options.length - 1][0];
}

export function choose(random, values) {
  return values[Math.floor(random() * values.length)];
}
