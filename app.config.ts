import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Фразомер',
  slug: 'matryoshka-vault',
  version: '0.3.0',
  orientation: 'portrait',
  extra: {
    eas: {
      projectId: '0d7455dc-b917-4193-90a4-d108f55672f2',
    },
  },
  android: {
    package: 'com.gleb.matryoshkavault',
    versionCode: 6,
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
