import { Request, ResponseToolkit, Lifecycle } from '@hapi/hapi';
import loadLocale, { Localization } from '../util/localization';

declare module '@hapi/hapi' {
  interface Request {
    i18n: Localization;
  }
}

export const localizationMiddleware = {
  method: async (request: Request, h: ResponseToolkit): Promise<Lifecycle.ReturnValue> => {
    const locale = (request.headers.locale as string) || 'en';
    request.i18n = loadLocale(locale);
    return h.continue;
  },
  type: 'onRequest' as const,
};
