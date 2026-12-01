import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { appConfig, APP_HEADER } from '../constants/appConfig';
import { getToken } from '../auth/token';
import { Platform } from 'react-native';
import { APP_VERSION } from '../utils/appVersion';

/**
 * alfa's base query, plus the app header.
 *
 * Built per request rather than once at import, because the base URL comes
 * from `configureApp`, which the app calls after this module has loaded.
 */
export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = (args, api, extra) =>
  fetchBaseQuery({
    baseUrl: appConfig().API_BASE_URL,
    prepareHeaders: async (headers) => {
      const token = await getToken();
      if (token) headers.set('authorization', `Bearer ${token}`);
      headers.set(APP_HEADER, appConfig().app);
      // Which build this is, so the server can tell who hasn't updated
      // (analytics › Versions). The platform rides along for the web-less case.
      if (APP_VERSION) headers.set('x-app-version', APP_VERSION);
      headers.set('x-app-platform', Platform.OS);
      return headers;
    },
    timeout: 60000,
  })(args, api, extra);
