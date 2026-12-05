import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oryveka.marketplace',
  appName: 'Oryveka',
  webDir: 'dist',
  // Android wrapper points to the live production site; the APK needs internet.
  server: {
    url: 'https://getrich1.vercel.app',
    cleartext: false,
    allowNavigation: ['getrich1.vercel.app']
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
