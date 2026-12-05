import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oryveka.marketplace',
  appName: 'Oryveka',
  webDir: 'dist',
  // This first APK is an online wrapper for the existing production app.
  // It keeps Firebase and Vercel API routes working without duplicating backend logic.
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
