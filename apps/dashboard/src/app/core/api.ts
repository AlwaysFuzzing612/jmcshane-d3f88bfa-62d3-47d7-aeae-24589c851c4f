/**
 * All requests target a relative /api path. In development the dev-server
 * proxy forwards it to the NestJS backend; in production a platform rewrite
 * points it at the deployed API, so the client never hardcodes a host.
 */
export const API_BASE = '/api';

export const TOKEN_STORAGE_KEY = 'taskhive.token';
