/** First byte of a login packet: what kind of client is connecting. */
export const ClientType = {
  CLIENTPLAYER: 0,
  CLIENTRC: 1,
  CLIENTNPCSERVER: 2,
  CLIENTNPCCONTROL: 3,
  CLIENTPLAYER2: 4,
  CLIENTPLAYER3: 5,
  CLIENTRC2: 6,
  CLIENTPLAYER4: 7,
} as const;
