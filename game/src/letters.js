// Letters: their point values, how often the rain drops them, and the word search the hint
// and the screenshot autopilot share. Nothing here touches the screen.
import { WORDS, WORD_SET } from './words.js';

/** Scrabble-style values: rare letters pay. The value is printed on each tile. */
export const LETTER_VALUE = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

/** How often each letter falls, by English frequency (percent). Vowels rain often, so a word
 *  is almost always waiting in the tray; J, Q, X and Z are rare on purpose, worth the chase. */
const DROP_WEIGHTS = [
  ['E', 12.0], ['T', 9.1], ['A', 8.2], ['O', 7.5], ['I', 7.0], ['N', 6.7], ['S', 6.3],
  ['H', 6.1], ['R', 6.0], ['D', 4.3], ['L', 4.0], ['C', 2.8], ['U', 2.8], ['M', 2.4],
  ['W', 2.4], ['F', 2.2], ['G', 2.0], ['Y', 2.0], ['P', 1.9], ['B', 1.5], ['V', 1.0],
  ['K', 0.8], ['J', 0.15], ['X', 0.15], ['Q', 0.10], ['Z', 0.07],
];

const DROP_TABLE = [];
{
  let total = 0;
  for (const [letter, weight] of DROP_WEIGHTS) total += weight;
  let acc = 0;
  for (const [letter, weight] of DROP_WEIGHTS) {
    acc += weight / total;
    DROP_TABLE.push([letter, acc]);
  }
}

/** One random letter, weighted as the rain drops them. */
export function randomLetter(random) {
  const roll = random();
  for (const [letter, edge] of DROP_TABLE) {
    if (roll <= edge) return letter;
  }
  return 'E';
}

/** Count the letters in `letters` (an array of single letters) into a plain object. */
export function countLetters(letters) {
  const counts = Object.create(null);
  for (const letter of letters) counts[letter] = (counts[letter] || 0) + 1;
  return counts;
}

/** True when `word` can be spelled from the letters in `counts` (each used once). */
export function canForm(word, counts) {
  const need = Object.create(null);
  for (let i = 0; i < word.length; i += 1) {
    const letter = word[i];
    need[letter] = (need[letter] || 0) + 1;
    if (need[letter] > (counts[letter] || 0)) return false;
  }
  return true;
}

/**
 * The longest word in the list that the letters in `counts` can spell, of at least
 * `minLen` letters; null when none can. WORDS is frequency order, so among words of the
 * same length the commoner one wins.
 */
export function findWord(counts, minLen = 3) {
  let best = null;
  for (let i = 0; i < WORDS.length; i += 1) {
    const word = WORDS[i];
    if (word.length < minLen) continue;
    if (best !== null && word.length < best.length) continue;
    if (canForm(word.toUpperCase(), counts)) {
      if (best === null || word.length > best.length) best = word.toUpperCase();
    }
  }
  return best;
}

/** True when the submitted word counts: long enough and in the word list. */
export function isWord(word) {
  return word.length >= 3 && WORD_SET.has(word.toLowerCase());
}
