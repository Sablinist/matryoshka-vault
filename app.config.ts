import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Фразомер',
  slug: 'matryoshka-vault',
  version: '0.1.0',
  orientation: 'portrait',
  android: {
    package: 'com.gleb.matryoshkavault',
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.RECORD_AUDIO',
    ],
    adaptiveIcon: {
      backgroundColor: '#F4F1EA',
    },
  },
  plugins: [
    ['expo-sqlite', { useSQLCipher: true }],
    ['expo-secure-store', { configureAndroidBackup: false }],
    [
      'expo-image-picker',
      {
        photosPermission: 'Фразомер использует выбранные вами изображения только внутри приложения.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    './plugins/withAndroidPrivacy.js',
  ],
};

export default config;
