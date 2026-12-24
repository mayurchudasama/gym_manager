jest.mock('react-native-config', () => ({
  ENVIRONMENT: 'development',
  API_BASE_URL: 'https://api.test.example.com',
  LOGGING_ENABLED: 'true',
}));

import {ApiError} from '../http-client';

describe('ApiError', () => {
  it('preserves normalized status and code', () => {
    const error = new ApiError('Request failed', 422, 'INVALID');
    expect(error.name).toBe('ApiError');
    expect(error.status).toBe(422);
    expect(error.code).toBe('INVALID');
  });
});
