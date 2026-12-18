// src/services/payment/paymentService.js - ✅ MEGASOFT C2P + P2C + DI + CI
import axios from 'axios';
import { API_URL } from '../../utils/config';

// ============================================================
// ✅ CONFIGURACIÓN DE TIMEOUTS DIFERENCIADOS
// ============================================================
const TIMEOUTS = {
  DEFAULT: 60000, // 60 segundos - operaciones normales
  PAYMENT: 120000, // 120 segundos - pagos con tarjeta / DI / CI
};

// ============================================================
// INSTANCIAS AXIOS
// ============================================================
const axiosInstance = axios.create({
  baseURL: API_URL,
  timeout: TIMEOUTS.DEFAULT,
  headers: { 'Content-Type': 'application/json' },
});

const axiosPaymentInstance = axios.create({
  baseURL: API_URL,
  timeout: TIMEOUTS.PAYMENT,
  headers: { 'Content-Type': 'application/json' },
});

// ============================================================
// INTERCEPTORES
// ============================================================
const requestInterceptor = (config) => {
  const token = localStorage.getItem('authToken');
  const userId = localStorage.getItem('userId');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.url === '/Addresses/user-addresses' && userId) {
    config.data = { ...config.data, ClientId: parseInt(userId) };
  }

  return config;
};

const errorInterceptor = (error) => {
  if (error.code === 'ECONNABORTED') {
    console.error('⏱️ TIMEOUT:', error.config?.url);
    const customError = new Error(
      'La operación tardó demasiado. Por favor, intenta nuevamente.'
    );
    customError.code = 'TIMEOUT';
    customError.isTimeout = true;
    return Promise.reject(customError);
  }
  return Promise.reject(error);
};

axiosInstance.interceptors.request.use(requestInterceptor, errorInterceptor);
axiosInstance.interceptors.response.use(null, errorInterceptor);
axiosPaymentInstance.interceptors.request.use(requestInterceptor, errorInterceptor);
axiosPaymentInstance.interceptors.response.use(null, errorInterceptor);

// ============================================================
// 🐙 MEGASOFT C2P
// ============================================================
export const processMegasoftC2PPayment = async (paymentData) => {
  try {
    console.log('🐙 [Megasoft C2P] Enviando pago:', {
      ...paymentData,
      codigoC2P: paymentData.codigoC2P
        ? `${paymentData.codigoC2P.substring(0, 2)}******`
        : '',
    });

    const response = await axiosInstance.post(
      '/Payment/megasoft/c2p/comprar',
      paymentData
    );

    console.log('✅ [Megasoft C2P] Respuesta:', response.data);

    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Pago procesado exitosamente',
      paymentId: response.data?.paymentId,
      guiasPagadas: response.data?.guiasPagadas,
      montoTotal: response.data?.montoTotal,
      factura: response.data?.factura,
    };
  } catch (error) {
    console.error('❌ [Megasoft C2P] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'Pago rechazado por el servicio de pagos',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión al procesar el pago',
      error: error.message,
    };
  }
};

// ============================================================
// 🐙 MEGASOFT P2C
// ============================================================
export const processMegasoftP2CPayment = async (paymentData) => {
  try {
    console.log('🐙 [Megasoft P2C] Enviando pago:', {
      ...paymentData,
      referencia: paymentData.referencia
        ? `***${paymentData.referencia.slice(-4)}`
        : '',
    });

    const response = await axiosInstance.post(
      '/Payment/megasoft/p2c/comprar',
      paymentData
    );

    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Pago procesado exitosamente',
      paymentId: response.data?.paymentId,
      guiasPagadas: response.data?.guiasPagadas,
      montoTotal: response.data?.montoTotal,
      factura: response.data?.factura,
    };
  } catch (error) {
    console.error('❌ [Megasoft P2C] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'Pago rechazado por el servicio de pagos',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión al procesar el pago',
      error: error.message,
    };
  }
};

// ============================================================
// 🐙 MEGASOFT DÉBITO INMEDIATO — FASE 1 (Autorizar)
// ============================================================
/**
 * Solicita la autorización del pago. Megasoft envía un OTP por SMS al cliente.
 * @returns {Promise<{ success, data: { control, pagoId, requiereOtp, montoTotal } }>}
 */
export const processMegasoftDIAutorizar = async (paymentData) => {
  try {
    console.log('🐙 [Megasoft DI Fase 1] Autorizando:', {
      ...paymentData,
      cuentaCliente: paymentData.cuentaCliente
        ? `***${paymentData.cuentaCliente.slice(-4)}`
        : null,
    });

    const response = await axiosPaymentInstance.post(
      '/Payment/megasoft/debito-inmediato/autorizar',
      paymentData
    );

    console.log('✅ [Megasoft DI Fase 1] Respuesta:', response.data);

    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Autorización enviada',
    };
  } catch (error) {
    console.error('❌ [Megasoft DI Autorizar] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'No pudimos autorizar el pago',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión',
    };
  }
};

// ============================================================
// 🐙 MEGASOFT DÉBITO INMEDIATO — FASE 2 (Confirmar con OTP)
// ============================================================
/**
 * Confirma el pago con el código OTP que el cliente recibió por SMS.
 */
export const processMegasoftDIConfirmar = async ({
  control,
  pagoId,
  codigoOtp,
  customerId,
  telefonoCliente,
  montoNotaCredito,
  montoSaldoSinNC,
}) => {
  try {
    console.log('🐙 [Megasoft DI Fase 2] Confirmando OTP');

    const response = await axiosPaymentInstance.post(
      '/Payment/megasoft/debito-inmediato/confirmar',
      { control, pagoId, codigoOtp, customerId, telefonoCliente, montoNotaCredito, montoSaldoSinNC }
    );

    console.log('✅ [Megasoft DI Fase 2] Respuesta:', response.data);

    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Pago confirmado',
      factura: response.data?.factura,
    };
  } catch (error) {
    console.error('❌ [Megasoft DI Confirmar] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'No pudimos confirmar el OTP',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión',
    };
  }
};

// ============================================================
// 🐙 MEGASOFT CRÉDITO INMEDIATO
// ============================================================
export const processMegasoftCreditoInmediato = async (paymentData) => {
  try {
    console.log('🐙 [Megasoft CI] Enviando pago:', {
      ...paymentData,
      cuentaCliente: paymentData.cuentaCliente
        ? `***${paymentData.cuentaCliente.slice(-4)}`
        : null,
    });

    const response = await axiosPaymentInstance.post(
      '/Payment/megasoft/credito-inmediato/comprar',
      paymentData
    );

    console.log('✅ [Megasoft CI] Respuesta:', response.data);

    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Pago procesado exitosamente',
      paymentId: response.data?.paymentId,
      guiasPagadas: response.data?.guiasPagadas,
      montoTotal: response.data?.montoTotal,
      factura: response.data?.factura,
    };
  } catch (error) {
    console.error('❌ [Megasoft CI] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'Pago rechazado por el servicio de pagos',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión al procesar el pago',
    };
  }
};

// ============================================================
// MÉTODOS DE PAGO DISPONIBLES
// ============================================================
export const getMetodosDisponibles = async () => {
  try {
    const response = await axiosInstance.get('/Payment/metodos-disponibles');
    return response.data?.metodos ?? [];
  } catch {
    return [];
  }
};

// ============================================================
// CHECK GUIA YA PAGADA
// ============================================================
export const checkGuiaPaid = async (guiaId) => {
  try {
    const response = await axiosPaymentInstance.get(`/Payment/${guiaId}/check-paid`);
    return response.data?.isPaid ?? false;
  } catch {
    return false;
  }
};

// ============================================================
// 🐙 MEGASOFT P2C — BANCOS DESTINO DISPONIBLES
// ============================================================
export const getMegasoftP2CBancosDestino = async () => {
  try {
    const response = await axiosPaymentInstance.get('/Payment/megasoft/p2c/bancos-destino');
    return response.data?.bancos ?? [];
  } catch {
    return [];
  }
};

// ============================================================
// 🐙 MEGASOFT TARJETA DE CRÉDITO — CREAR TOKEN (Paso 2)
// ============================================================
export const megasoftTCCrearToken = async (data) => {
  try {
    const response = await axiosPaymentInstance.post(
      '/Payment/megasoft/tarjeta-credito/crear-token',
      data
    );
    return {
      success: response.data?.success ?? false,
      token: response.data?.token || '',
      message: response.data?.message || 'Token creado exitosamente',
      yaVerificado: response.data?.yaVerificado ?? false,
    };
  } catch (error) {
    console.error('❌ [TC CrearToken] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        message: backendData.message || 'No se pudo tokenizar la tarjeta. Verifica los datos.',
        yaVerificado: false,
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión al tokenizar la tarjeta',
      yaVerificado: false,
    };
  }
};

// ============================================================
// 🐙 MEGASOFT TARJETA DE CRÉDITO — VERIFICAR TOKEN (Paso 3)
// ============================================================
export const megasoftTCVerificarToken = async (token, { montoverificacion1, montoverificacion2 }) => {
  try {
    const response = await axiosPaymentInstance.post(
      `/Payment/megasoft/tarjeta-credito/verificar-token/${token}`,
      { montoverificacion1, montoverificacion2 }
    );
    return {
      success: response.data?.success ?? false,
      message: response.data?.message || 'Token verificado',
      yaVerificado: response.data?.yaVerificado ?? false,
    };
  } catch (error) {
    console.error('❌ [TC VerificarToken] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        errorCode: backendData.errorCode || '',
        intentosRestantes: backendData.intentosRestantes ?? null,
        message: backendData.message || 'Montos de verificación incorrectos',
      };
    }
    return {
      success: false,
      message: error.message || 'No pudimos verificar la tarjeta',
    };
  }
};

// ============================================================
// 🐙 MEGASOFT TARJETA DE CRÉDITO — PREREGISTRO (Paso 4)
// ============================================================
export const megasoftTCPreregistro = async () => {
  try {
    const response = await axiosPaymentInstance.get(
      '/Payment/megasoft/tarjeta-credito/preregistro'
    );
    return {
      success: response.data?.success ?? false,
      control: response.data?.control || '',
      message: response.data?.message || 'Preregistro exitoso',
    };
  } catch (error) {
    console.error('❌ [TC Preregistro] Error:', error);
    return {
      success: false,
      message: error.response?.data?.message || error.message || 'No pudimos iniciar la transacción',
    };
  }
};

// ============================================================
// 🐙 MEGASOFT TARJETA DE CRÉDITO — COBRAR (Paso 5)
// ============================================================
export const megasoftTCCobrar = async (data) => {
  try {
    const response = await axiosPaymentInstance.post(
      '/Payment/megasoft/tarjeta-credito/cobrar',
      data
    );
    return {
      success: response.data?.success ?? false,
      data: response.data?.data || response.data,
      message: response.data?.message || 'Pago con tarjeta aprobado',
      paymentId: response.data?.paymentId,
    };
  } catch (error) {
    console.error('❌ [TC Cobrar] Error:', error);
    const backendData = error.response?.data;
    if (backendData) {
      return {
        success: false,
        data: backendData.data || null,
        message: backendData.message || 'Pago rechazado',
      };
    }
    return {
      success: false,
      message: error.message || 'Sin conexión. Intenta de nuevo.',
    };
  }
};

// ============================================================
// 💳 NOTA DE CRÉDITO — PAGAR COMPLETAMENTE CON SALDO A FAVOR
// ============================================================
export const pagarConNotaCredito = async (idGuiaOrPayload) => {
  try {
    const payload = typeof idGuiaOrPayload === 'object' && idGuiaOrPayload !== null
      ? idGuiaOrPayload
      : { idGuia: idGuiaOrPayload };
    const response = await axiosPaymentInstance.post('/Payment/nota-credito/pagar', payload);
    return {
      success: response.data?.success ?? false,
      pagadoCompleto: response.data?.pagadoCompleto ?? false,
      montoAplicado: response.data?.montoAplicado ?? 0,
      montoAplicadoSinNC: response.data?.montoAplicadoSinNC ?? 0,
      montoAplicadoNC: response.data?.montoAplicadoNC ?? 0,
      restante: response.data?.restante ?? 0,
      idPago: response.data?.idPago,
      message: response.data?.message || '',
    };
  } catch (error) {
    const backendData = error.response?.data;
    return {
      success: false,
      pagadoCompleto: false,
      message: backendData?.message || 'Error al procesar el saldo a favor',
    };
  }
};

// ============================================================
// ⚠️ MERCANTIL - DEPRECADO (mantener por rollback)
// ============================================================
export const processMercantilPayment = async (paymentData) => {
  console.warn('⚠️ processMercantilPayment está deprecada.');
  try {
    const response = await axiosInstance.post(
      '/Payment/mercantil/comprar',
      paymentData
    );
    return {
      success: true,
      data: response.data.data || response.data,
      message: response.data.message || 'Pago procesado exitosamente',
    };
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || 'No pudimos procesar el pago',
      error: error.message,
    };
  }
};

export const processMercantilDebitCardPayment = async (paymentData) => {
  try {
    const response = await axiosPaymentInstance.post(
      '/PaymentTDD/mercantil/card/pay',
      {
        customerId: paymentData.customerId,
        cardNumber: paymentData.cardNumber.replace(/\s/g, ''),
        expirationDate: paymentData.expirationDate,
        cvv: paymentData.cvv,
        amount: parseFloat(paymentData.amount),
        paymentMethod: 'tdd',
        tasa: paymentData.tasa,
        idGuia: paymentData.idGuia,
        guiasIds: paymentData.guiasIds,
        isMultiplePayment: paymentData.isMultiplePayment || false,
      }
    );
    return {
      success: true,
      data: response.data.data || response.data,
      message: response.data.message || 'Pago procesado exitosamente',
    };
  } catch (error) {
    if (error.isTimeout || error.code === 'TIMEOUT') {
      return {
        success: false,
        message:
          'El pago tardó demasiado. Verifica el estado de tu pago en "Mis Guías" antes de reintentar.',
        error: 'TIMEOUT',
        isTimeout: true,
      };
    }
    return {
      success: false,
      message:
        error.response?.data?.message || 'No pudimos procesar el pago con tarjeta',
      error: error.message,
    };
  }
};

export const processCardPaymentUnified = processMercantilDebitCardPayment;
export const getMercantilCardAuth = async () => {
  console.warn('⚠️ getMercantilCardAuth deprecada.');
};

// ============================================================
// FUNCIONES DE INFORMACIÓN
// ============================================================
export const getPaymentInfo = async (guiaId) => {
  try {
    const response = await axiosInstance.get(
      `/Payment/getPaymentInfo/${guiaId}`
    );
    return {
      success: true,
      data: response.data.data || response.data,
      message: 'Información de pago obtenida',
    };
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || 'No pudimos obtener la información',
      error: error.message,
    };
  }
};

export const calculateMultiplePayment = async (guiaIds) => {
  try {
    const response = await axiosInstance.post('/Guias/calculateMultiplePrice', {
      guiaIds,
    });
    return {
      success: true,
      data: response.data.data || response.data,
      message: 'Cálculo realizado exitosamente',
    };
  } catch (error) {
    return {
      success: false,
      message: error.response?.data?.message || 'No pudimos calcular el precio',
      error: error.message,
    };
  }
};

// ============================================================
// VALIDACIONES
// ============================================================
export const validateCardNumber = (cardNumber) => {
  const clean = cardNumber.replace(/\s/g, '');
  if (!/^\d{13,19}$/.test(clean)) return false;
  let sum = 0;
  let isEven = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let digit = parseInt(clean[i]);
    if (isEven) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    isEven = !isEven;
  }
  return sum % 10 === 0;
};

export const validateCVV = (cvv) => /^\d{3,4}$/.test(cvv);

export const validateExpirationDate = (expDate) => {
  if (!/^\d{2}\/\d{2}$/.test(expDate)) return false;
  const [month, year] = expDate.split('/').map(Number);
  if (month < 1 || month > 12) return false;
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear() % 100;
  const currentMonth = currentDate.getMonth() + 1;
  return !(year < currentYear || (year === currentYear && month < currentMonth));
};

export const validateCustomerId = (customerId) =>
  /^[VEJPGvejpg]\d{7,9}$/.test(customerId);

export const getCardType = (cardNumber) => {
  const cleanNumber = cardNumber.replace(/[\s-]/g, '');
  const patterns = {
    Visa: /^4/,
    Mastercard: /^5[1-5]|^2[2-7]/,
    'American Express': /^3[47]/,
    Discover: /^6(?:011|5)/,
    'Diners Club': /^3[068]/,
    JCB: /^35/,
  };
  for (const [type, pattern] of Object.entries(patterns)) {
    if (pattern.test(cleanNumber)) return type;
  }
  return 'Desconocida';
};

export const formatCardNumber = (cardNumber, hideMiddle = false) => {
  const clean = cardNumber.replace(/\s/g, '');
  if (hideMiddle && clean.length >= 8) {
    const first = clean.slice(0, 4);
    const last = clean.slice(-4);
    const middle = '*'.repeat(Math.max(0, clean.length - 8));
    return `${first} ${middle.match(/.{1,4}/g)?.join(' ') || ''} ${last}`.trim();
  }
  return clean.replace(/(.{4})/g, '$1 ').trim();
};

export const formatExpirationDate = (value) => {
  const clean = value.replace(/\D/g, '');
  if (clean.length >= 2) {
    return clean.slice(0, 2) + '/' + clean.slice(2, 4);
  }
  return clean;
};

// ============================================================
// ALIAS Y EXPORTACIÓN POR DEFECTO
// ============================================================
export const processMobilPayment = processMegasoftC2PPayment;
export const processMercantilCardPayment = processMercantilDebitCardPayment;

export default {
  processMegasoftC2PPayment,
  processMegasoftP2CPayment,
  processMegasoftDIAutorizar,
  processMegasoftDIConfirmar,
  processMegasoftCreditoInmediato,
  megasoftTCCrearToken,
  megasoftTCVerificarToken,
  megasoftTCPreregistro,
  megasoftTCCobrar,
  processMercantilDebitCardPayment,
  processMercantilPayment,
  getMercantilCardAuth,
  processCardPaymentUnified,
  getPaymentInfo,
  calculateMultiplePayment,
  validateCardNumber,
  validateCVV,
  validateExpirationDate,
  validateCustomerId,
  getCardType,
  formatCardNumber,
  formatExpirationDate,
  processMobilPayment,
  processMercantilCardPayment,
};