import { Capacitor } from '@capacitor/core';
import { Purchases, LOG_LEVEL } from '@revenuecat/purchases-capacitor';

const ENTITLEMENT_ID = 'shapeup_premium';
const APPLE_API_KEY = import.meta.env.VITE_RC_APPLE_API_KEY || '';
const GOOGLE_API_KEY = import.meta.env.VITE_RC_GOOGLE_API_KEY || '';

let configured = false;
let currentUserId = null;
let configuringPromise = null;

function platformKey() {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios') return { platform, apiKey: APPLE_API_KEY };
  if (platform === 'android') return { platform, apiKey: GOOGLE_API_KEY };
  return { platform, apiKey: '' };
}

function hasPremium(customerInfo) {
  return Boolean(customerInfo?.entitlements?.active?.[ENTITLEMENT_ID]);
}

function ensureNative() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Pagamentos disponíveis somente na versão instalada do ShapeUp para Android ou iPhone.');
  }
}

async function ensureConfigured(userId) {
  ensureNative();
  if (!userId) throw new Error('Entre na sua conta ShapeUp para continuar.');
  if (configuringPromise) await configuringPromise;

  const { apiKey } = platformKey();
  if (!apiKey || apiKey.startsWith('COLE_')) {
    throw new Error('Falta configurar a chave pública do RevenueCat para esta loja no arquivo .env.local.');
  }

  const state = await Purchases.isConfigured();
  if (!state.isConfigured) {
    configuringPromise = (async () => {
      if (import.meta.env.DEV) {
        await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
      }
      await Purchases.configure({ apiKey, appUserID: userId });
      configured = true;
      currentUserId = userId;
    })();
    try {
      await configuringPromise;
    } finally {
      configuringPromise = null;
    }
  } else {
    configured = true;
    const identity = await Purchases.getAppUserID();
    if (identity.appUserID !== userId) {
      await Purchases.logIn({ appUserID: userId });
    }
    currentUserId = userId;
  }
}
async function customerStatus() {
  const { customerInfo } = await Purchases.getCustomerInfo();
  return {
    isPremium: hasPremium(customerInfo),
    customerInfo,
    managementURL: customerInfo?.managementURL || null,
  };
}

async function initForUser(userId) {
  await ensureConfigured(userId);
  const status = await customerStatus();
  try {
    const monthly = await getMonthlyPackage();
    status.price = monthly.product?.priceString || '';
    status.readyForSale = Boolean(status.price);
  } catch (error) {
    status.readyForSale = false;
    status.offerError = error?.message || 'Oferta mensal indisponível.';
  }
  return status;
}

async function getMonthlyPackage() {
  const offerings = await Purchases.getOfferings();
  const current = offerings.current;
  if (!current) {
    throw new Error('Nenhuma oferta ativa foi encontrada. Configure uma oferta chamada default no painel RevenueCat e associe o produto mensal.');
  }
  const monthly = current.monthly || current.availablePackages?.find((item) => item.packageType === 'MONTHLY');
  if (!monthly) {
    throw new Error('A oferta atual não contém um pacote mensal. Adicione o produto mensal à oferta no RevenueCat.');
  }
  return monthly;
}

async function buyMonthly() {
  if (!configured || !currentUserId) {
    throw new Error('Entre na sua conta ShapeUp antes de assinar.');
  }
  const monthly = await getMonthlyPackage();
  const result = await Purchases.purchasePackage({ aPackage: monthly });
  return {
    isPremium: hasPremium(result.customerInfo),
    price: monthly.product?.priceString || '',
    customerInfo: result.customerInfo,
  };
}

async function restore() {
  if (!configured || !currentUserId) {
    throw new Error('Entre na sua conta ShapeUp antes de restaurar compras.');
  }
  const { customerInfo } = await Purchases.restorePurchases();
  return { isPremium: hasPremium(customerInfo), customerInfo };
}

async function refresh() {
  if (!configured) throw new Error('A conta ainda não foi conectada ao serviço de assinaturas.');
  return customerStatus();
}

async function logout() {
  if (!configured) return;
  await Purchases.logOut();
  configured = false;
  currentUserId = null;
}

window.ShapeUpBilling = {
  supported: Capacitor.isNativePlatform(),
  initForUser,
  buyMonthly,
  restore,
  refresh,
  logout,
};

window.dispatchEvent(new Event('shapeup-billing-ready'));
