export interface IUserLanguage {
  userLanguageId: number;
  userId: number;
  languageId: number;
  level?: string;
}

export interface IQueryUserLanguage {
  page: number;
  pageSize: number;
}
