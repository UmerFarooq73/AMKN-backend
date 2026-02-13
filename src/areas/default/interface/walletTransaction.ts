export interface IWalletTransaction {
  walletTransactionId: number;
  action: string;
  customerId?: number;
  bookingId?: number;
  consultantId?: number;
  comment?: string;
  status?: string;
  amount: number;
}

export interface IQueryWalletTransaction {
  sortOrder?: string;
  sortDirection?: string;
  consultantId?: number;
  status?: string;
  action?: string;
  page: number;
  pageSize: number;
}

export interface IWithdrawRequest {
  sortOrder?: string;
  sortDirection?: string;
  consultantId?: number;
  status?: string;
  action?: string;
  page: number;
  pageSize: number;
}
