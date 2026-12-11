export interface CharInfo {
  /** The queried character. */
  char: string;
  /** All readings, in lowercase pinyin with tone marks. */
  pinyin: string[];
  /** SVG path `d` values, in writing order. */
  strokes: string[];
  /** Stroke animation centerlines in the Hanzi Writer coordinate system. */
  medians: [number, number][][];
  /** Equal to strokes.length. */
  strokeCount: number;
  /** For example: 左右结构、上下结构、独体结构. */
  structure: string;
  /** Words containing the character, without duplicates. */
  words: string[];
  /** The custom radical table takes precedence over cnchar. */
  radical: string;
  /** The definition of this single character, not its associated words. */
  explanation: string;
}

/**
 * Look up one character. Returns null when the character is not in the dataset.
 * Throws TypeError or RangeError for invalid input.
 */
export declare function getCharInfo(char: string): Promise<CharInfo | null>;

export interface CharacterAnimationOptions {
  width?: number;
  height?: number;
  padding?: number;
  strokeColor?: string;
  outlineColor?: string;
  showOutline?: boolean;
  /** Higher values play faster. Must be greater than zero. */
  strokeAnimationSpeed?: number;
  /** Delay between strokes in milliseconds. */
  delayBetweenStrokes?: number;
}

export interface CharacterAnimator {
  readonly svg: SVGSVGElement;
  animateCharacter(): Promise<void>;
  loopCharacterAnimation(): void;
  pauseAnimation(): void;
  resumeAnimation(): void;
  showCharacter(): void;
  hideCharacter(): void;
  destroy(): void;
}

/** Create a dependency-free SVG stroke animation in a browser. */
export declare function createCharacterAnimation(
  target: string | Element,
  char: string,
  options?: CharacterAnimationOptions,
): Promise<CharacterAnimator>;
