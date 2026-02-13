import { DecimalDataType } from 'sequelize';

export interface IBanner {
  bookingId: number;
  imageurl: string;
  language: string;
  title: string;
}

export interface IQueryBanner {
  page: number;
  pageSize: number;
}
