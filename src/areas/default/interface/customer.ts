export interface ICustomer {
  customerId: number;
  accountType: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  userId?: number;
  isNotification?: boolean;
  image?: string;
  dob?: Date;
  country?: string;
  email?: string;
  firebaseKey?: string;
  interests?: number[];
  languages?: number[];
  currentLanguage?: string;
  countryCode?: string | number | any;
}

export interface IQueryCustomer {
  page: number;
  pageSize: number;
}
