// Optional Capacitor config if wrapping this PWA as a native Android APK
const config = {
  appId: 'com.cafenirvana.chef',
  appName: 'Cafe Nirvana Chef',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#3B6FD8',
      sound: 'kitchen_bell.wav',
    },
  },
};

export default config;
