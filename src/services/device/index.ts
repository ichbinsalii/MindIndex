import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import type { DeviceInfo } from '@/core/assessment-engine/types';

const INSTALL_KEY = 'mindindex.installId.v1';
let cached: DeviceInfo | null = null;

/**
 * Coarse device description for timing-bias tracking. `installId` is a random per-install
 * UUID — never a hardware identifier or advertising id.
 */
export async function getDeviceInfo(): Promise<DeviceInfo> {
  if (cached) return cached;
  let installId: string | null;
  if (Platform.OS === 'web') {
    installId = await Storage.getItem(INSTALL_KEY);
    if (!installId) {
      installId = Crypto.randomUUID();
      await Storage.setItem(INSTALL_KEY, installId);
    }
  } else {
    installId = await SecureStore.getItemAsync(INSTALL_KEY);
    if (!installId) {
      installId = Crypto.randomUUID();
      await SecureStore.setItemAsync(INSTALL_KEY, installId);
    }
  }
  const type = Device.deviceType;
  cached = {
    platform: Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'unknown',
    osVersion: Device.osVersion ?? null,
    model: Device.modelName ?? null,
    deviceClass:
      type === Device.DeviceType.PHONE
        ? 'phone'
        : type === Device.DeviceType.TABLET
          ? 'tablet'
          : type === Device.DeviceType.DESKTOP
            ? 'desktop'
            : 'unknown',
    installId,
  };
  return cached;
}

/** 31-bit random seed for stimulus generation. */
export function randomSeed(): number {
  const b = Crypto.getRandomBytes(4);
  return ((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 1;
}

export function newId(): string {
  return Crypto.randomUUID();
}
