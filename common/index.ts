import { defineAsyncComponent } from "vue"
import imagePreview from './directives/imagePreview'
import segmentHeight from './directives/segmentHeight'
import DxpShopifyImg from "./components/DxpShopifyImg.vue"
import DxpOmsInstanceFooter from "./components/DxpOmsInstanceFooter.vue"
import RadioFacetGroup from "./components/RadioFacetGroup.vue"
import StatCard from "./components/StatCard.vue"
import Sparkline from "./components/Sparkline.vue"
import Login from "./components/Login.vue"
import ShopifyLogin from "./components/ShopifyLogin.vue"
import ShopifyAppInstall from "./components/ShopifyAppInstall.vue"
import FastTravel from "./components/FastTravel.vue"
import { useFastTravel } from './composables/useFastTravel'
import { getFastTravelApps, getFastTravelApp, buildAppUrl } from './utils/fastTravelRegistry'
import emitter from './core/emitter'
import { commonUtil } from './utils/commonUtil'
import { faroUtil } from './utils/faroUtil'
import { useSolrSearch } from './composables/useSolrSearch'
import { useProducts } from './composables/useProducts'
import { useShopify } from './composables/useShopify'
import logger from './core/logger'
import { logStore } from './core/logStore'
import { cookieHelper } from './helpers/cookieHelper'
import { moduleFederationUtil } from './utils/moduleFederationUtil'

import api, { client, axios } from './core/remoteApi'

import { createDxpI18n, i18n, translate } from './core/i18n'

import { firebaseMessaging } from './core/firebaseMessaging'
import { useNotificationStore } from './store/notification'
import { useEmbeddedAppStore } from './store/embeddedApp'
import { initialiseConfig } from './core/configRegistry'
import { onSessionCleared, clearSessionScopedState } from './core/sessionScope'
import { useAuth, isMoquiOmsRef } from './composables/useAuth'

const DxpLogsModal = defineAsyncComponent(() => import("./components/DxpLogsModal.vue"))

// ✅ These are pure types (erased during build)
export { api, client, axios }

export {
  commonUtil,
  cookieHelper,
  createDxpI18n,
  DxpLogsModal,
  DxpOmsInstanceFooter,
  DxpShopifyImg,
  emitter,
  faroUtil,
  firebaseMessaging,
  i18n,
  imagePreview,
  segmentHeight,
  initialiseConfig,
  onSessionCleared,
  clearSessionScopedState,
  logger,
  logStore,
  Login,
  RadioFacetGroup,
  Sparkline,
  StatCard,
  ShopifyLogin,
  ShopifyAppInstall,
  FastTravel,
  useFastTravel,
  getFastTravelApps,
  getFastTravelApp,
  buildAppUrl,
  moduleFederationUtil,
  isMoquiOmsRef,
  useSolrSearch,
  useProducts,
  useShopify,
  translate,
  useNotificationStore,
  useEmbeddedAppStore,
  useAuth
}

export * from './db';
export type { LogRecord, LogStoreOptions } from './core/logStore';
export type { FaroOptions } from './utils/faroUtil';
export { useAppUpdate } from './composables/useAppUpdate';
export type { AppUpdateOptions } from './composables/useAppUpdate';
export { useIosKeyboardScroll } from './composables/useIosKeyboardScroll';
export type { IosKeyboardScrollOptions } from './composables/useIosKeyboardScroll';
export { supportsIosKeyboardScroll } from './utils/keyboardScroll';
export { useSessionChangeAlert } from './composables/useSessionChangeAlert';
export { SESSION_CHANGED } from './core/sessionChange';
export type { SessionChange } from './core/sessionChange';

export { default as FindResultsHeader } from './components/FindResultsHeader.vue';
export { default as ResultSortPopover } from './components/ResultSortPopover.vue';
export { default as BulkSelectionFooter } from './components/BulkSelectionFooter.vue';
export { useFindSelection } from './composables/useFindSelection';
export { default as MenuRouteItem } from './components/MenuRouteItem.vue';
