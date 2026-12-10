/**
 * Everything you are likely to tweak about the Shoal lives here.
 * Words: the first is formed by the intro; clicking the formed text
 * swirls the school into the next one (cycling). The school then lives
 * in the band at the foot of the page and keeps cycling on click.
 */
export const SHOAL_WORDS = ['NERO SAMA', 'SENSE AQUA'] as const;

export const SHOAL_TIMING = {
  vortexSeconds: 3.4, // fish spiral in behind the scene
  waitForClickSeconds: 4, // formed text waits this long for a click, then moves on by itself
  secondWordHoldSeconds: 3.2, // intro only: how long a clicked-into word stays before settling
  swirlSeconds: 1.1, // whirlpool when the text is clicked
} as const;
