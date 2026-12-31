import { setupServer } from 'msw/node';

/** Every test declares the API it needs. An undeclared request fails the test. */
export const server = setupServer();
