import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "org.songant.newsshorts",
  appName: "신문쇼츠",
  webDir: "mobile-shell",
  server: {
    cleartext: true,
    allowNavigation: ["*"],
  },
  android: {
    allowMixedContent: true,
    backgroundColor: "#09090b",
  },
};

export default config;
