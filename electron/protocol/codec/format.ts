/** How the body of a transport frame is compressed and scrambled. */
export const Format = {
  /** The first byte of the body names one of the other formats. */
  DYNAMIC: 0,
  PLAINTEXT: 1,
  PLAINTEXT_SCRAMBLE: 2,
  ZLIB: 3,
  ZLIB_SCRAMBLE: 4,
  BZIP2: 5,
  BZIP2_SCRAMBLE: 6,
} as const;
export type Format = (typeof Format)[keyof typeof Format];
