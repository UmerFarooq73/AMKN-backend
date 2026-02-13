export interface IBookingStatusHistory {
  bookingStatusHistoryId?: number;
  bookingId?: number;
  comment?: string;
  status: string;
}

export interface IQueryBookingStatusHistory {
  page: number;
  pageSize: number;
}
