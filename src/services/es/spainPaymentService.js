// src/services/es/spainPaymentService.js
import axiosInstance from '../axiosInstance';

const BASE = '/spain/payment';

// Genera parámetros firmados para el TPV
export const iniciarPagoRedsys = async (importeEuros, referenciaPedido, montoSaldoSinNC = 0) => {
  try {
    const res = await axiosInstance.post(`${BASE}/iniciar`, {
      importeEuros: Number(importeEuros), // ✅ Forzamos a que sea Número
      referenciaPedido,
      ...(Number(montoSaldoSinNC) > 0 && { montoSaldoSinNC: Number(montoSaldoSinNC) }),
    });
    return { success: true, data: res.data };
  } catch (err) {
    return {
      success: false,
      message: err.response?.data?.message ?? 'No pudimos iniciar el pago',
    };
  }
};

// Pre-registra la sesión ANTES de redirigir a Redsys. datosEnvio es el wizardData
// completo (origen, destino, paquete, courier) — si el cliente paga pero nunca
// vuelve a darle "Continuar" en Redsys, esto permite reenviar el pedido manualmente
// desde el admin sin pedirle los datos de nuevo.
export const preRegistrarSesion = async (numeroPedido, importeEuros, datosEnvio = null, montoSaldoSinNC = 0) => {
  try {
    const res = await axiosInstance.post(`${BASE}/pre-registrar`, {
      numeroPedido,
      importeEuros: Number(importeEuros), // ✅ Forzamos a que sea Número
      datosEnvioJson: datosEnvio ? JSON.stringify(datosEnvio) : null,
      ...(Number(montoSaldoSinNC) > 0 && { montoSaldoSinNC: Number(montoSaldoSinNC) }),
    });
    return { success: true, data: res.data };
  } catch (err) {
    return { success: false, message: err.response?.data?.message ?? 'No pudimos pre-registrar la sesión' };
  }
};

// Pago 100% cubierto por Saldo a favor - Sin NC (EUR), sin ir a Redsys
export const pagarConSaldoSinNC = async (totalEuros, referenciaPedido, datosEnvio = null) => {
  try {
    const res = await axiosInstance.post(`${BASE}/pagar-saldo`, {
      totalEuros: Number(totalEuros),
      referenciaPedido,
      datosEnvioJson: datosEnvio ? JSON.stringify(datosEnvio) : null,
    });
    return { success: true, data: res.data };
  } catch (err) {
    return {
      success: false,
      message: err.response?.data?.message ?? 'No pudimos procesar el pago con saldo a favor',
    };
  }
};

// Vincula NGuia+GuiaId a la sesión después de crear la guía
export const vincularGuiaASesion = async (numeroPedido, nGuia, guiaId) => {
  try {
    const res = await axiosInstance.put(`${BASE}/vincular-guia`, {
      numeroPedido,
      nGuia,
      guiaId,
    });
    return { success: true, data: res.data };
  } catch (err) {
    return { success: false, message: 'No pudimos vincular la guía' };
  }
};

// Polling — consulta si Redsys ya notificó el resultado
export const consultarEstadoPago = async (numeroPedido) => {
  try {
    const res = await axiosInstance.get(`${BASE}/estado/${numeroPedido}`);
    return { success: true, data: res.data };
  } catch (err) {
    return { success: false, message: 'Error consultando estado del pago.' };
  }
};