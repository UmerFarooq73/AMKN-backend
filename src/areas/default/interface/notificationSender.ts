export interface INotificationSender {
  notificationSenderId: number;
  notificationId: number;
  customerId?: number;
  consultantId?: number;
  isRead?: boolean;
}

export interface IQueryNotificationSender {
  page: number;
  pageSize: number;
}
