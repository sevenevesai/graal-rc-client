/** The package ships without types. It decompresses only. */
declare module 'seek-bzip' {
  const seekBzip: {
    /** Throws when the input is not a complete bzip2 stream. */
    decode(input: Buffer): Buffer;
  };
  export default seekBzip;
}
