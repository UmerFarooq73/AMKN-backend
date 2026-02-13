export interface INotification {
  notificationId: number;
  title?: string;
  body?: string;
  imgUrl?: string;
  icon?: string;
}

export interface RNotification {
  notificationSenderId: number;
  customerId: number;
  consultatntId: number;
}

export interface IQueryNotification {
  page: number;
  pageSize: number;
  customerId: number;
  consultantId: number;
}
