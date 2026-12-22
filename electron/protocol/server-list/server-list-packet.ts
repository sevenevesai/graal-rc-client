/** Packets the client sends to the list server. */
export const ServerListRequest = {
  LOGIN: 1,
} as const;

/** Packets the list server sends. */
export const ServerListReply = {
  SERVERS: 0,
  ADDSERVER: 1,
  ACCOUNTINFO: 2,
  SHOWMORE: 3,
  ERROR: 4,
  CREDITCARDURL: 5,
  PHONEURL: 6,
} as const;
