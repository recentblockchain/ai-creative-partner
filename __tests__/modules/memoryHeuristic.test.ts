import DeviceInfo from 'react-native-device-info';
import { checkMemoryForModel } from '../../src/modules/inference/memoryHeuristic';

describe('checkMemoryForModel', () => {
  it('flags a model as likely insufficient when it clearly will not fit', async () => {
    jest.spyOn(DeviceInfo, 'getTotalMemory').mockResolvedValue(2 * 1024 * 1024 * 1024);
    jest.spyOn(DeviceInfo, 'getUsedMemory').mockResolvedValue(1.5 * 1024 * 1024 * 1024);

    const result = await checkMemoryForModel(4 * 1024 * 1024 * 1024, 4096);
    expect(result.likelyInsufficient).toBe(true);
    expect(result.availableMemoryBytes).toBeCloseTo(0.5 * 1024 * 1024 * 1024, -6);
  });

  it('does not flag a small model on a device with plenty of free memory', async () => {
    jest.spyOn(DeviceInfo, 'getTotalMemory').mockResolvedValue(8 * 1024 * 1024 * 1024);
    jest.spyOn(DeviceInfo, 'getUsedMemory').mockResolvedValue(2 * 1024 * 1024 * 1024);

    const result = await checkMemoryForModel(800 * 1024 * 1024, 4096);
    expect(result.likelyInsufficient).toBe(false);
  });
});
