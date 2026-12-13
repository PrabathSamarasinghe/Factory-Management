import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiBaseUrl } from '../src/storage/appStorage';

describe('monitor API base URL', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('uses the deployed gateway when no server override is saved', async () => {
    await expect(getApiBaseUrl()).resolves.toBe(
      'https://galatura-dev-gateway.onrender.com/api/v1',
    );
  });
});
