export interface IMessage {
  messageId: number;
  messageId: number;
  senderId: number;
  sessionId: number;
  messageText: string;
  type?: string;
}

export interface IQueryMessage {
  page: number;
  pageSize: number;
}
