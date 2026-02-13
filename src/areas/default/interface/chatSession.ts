export interface IChatSession {
  chatSessionId: number;
  customerId: number;
  consultantId: number;
  startedAt: string;
  endedAt: string;
}

export interface IQueryChatSession {
  page: number;
  pageSize: number;
}
