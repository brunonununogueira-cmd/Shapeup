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
    const lifetime = await getLifetimePackage();
    status.price = lifetime.product?.priceString || '';
    status.readyForSale = Boolean(status.price);
  } catch (error) {
    status.readyForSale = false;
    status.offerError = error?.message || 'Oferta de compra única indisponível.';
  }
  return status;
}

async function getLifetimePackage() {
  const offerings = await Purchases.getOfferings();
  const current = offerings.current;
  if (!current) {
    throw new Error('Nenhuma oferta ativa foi encontrada. Configure uma oferta chamada default no RevenueCat e associe o produto Lifetime (pagamento único).');
  }
  const lifetime = current.lifetime || current.availablePackages?.find((item) => item.packageType === 'LIFETIME');
  if (!lifetime) {
    throw new Error('A oferta atual não contém um pacote Lifetime (pagamento único). Adicione o produto não recorrente à oferta no RevenueCat.');
  }
  return lifetime;
}

async function buyLifetime() {
  if (!configured || !currentUserId) {
    throw new Error('Entre na sua conta ShapeUp antes de assinar.');
  }
  const lifetime = await getLifetimePackage();
  const result = await Purchases.purchasePackage({ aPackage: lifetime });
  return {
    isPremium: hasPremium(result.customerInfo),
    price: lifetime.product?.priceString || '',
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
  buyLifetime,
  restore,
  refresh,
  logout,
};

window.dispatchEvent(new Event('shapeup-billing-ready'));
