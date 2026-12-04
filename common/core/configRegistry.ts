import { ref } from 'vue';

export interface Config {
  // State
  current: any;
  permissions?: any[];
  oms: string;
  // The app version this deployment is pinned to (mirrors the app's useUserStore().appVersion via a
  // getter/setter). undefined = not resolved yet, "" = no version configured, "vX.Y.Z" = pinned.
  appVersion?: string;

  // Actions
  $reset?: () => void;
  postLogout: () => Promise<void>;
  preLogout: () => Promise<void>; // runs only in case when its manual logout and not unauth or invalid app context
  postLogin: () => Promise<void>;
  resolveShopifyShopConfig?: (shop: string) => Promise<{ apiKey: string; maarg: string } | undefined>;
  router: any;
}

export const accxuiConfig = ref<Config>({
  postLogin: () => Promise.resolve(),
  postLogout: () => Promise.resolve(),
  preLogout: () => Promise.resolve(),
  oms: "",
  current: {},
  router: ref(null)
});

export const initialiseConfig = (params: any) => {
  accxuiConfig.value = params
}
