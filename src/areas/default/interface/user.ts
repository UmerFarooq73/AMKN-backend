export interface IUser {
  userId: number;
  status?: boolean;
  userName?: string;
  password: string;
  new_password: string;
  phoneNumber?: string;
  firstName: string;
  lastName: string;
  roleId?: number;
  isLogin?: boolean;
  isNotification?: boolean;
  lastLogin: string;
}

export interface IQueryUser {
  page: number;
  pageSize: number;
}
