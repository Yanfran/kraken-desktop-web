import axiosInstance from './axiosInstance';

export const getSaldoNotaCredito = async (moneda = 'VES', idPais = null) => {
  try {
    const params = { moneda };
    if (idPais !== null && idPais !== undefined) {
      params.idPais = idPais;
    }
    const response = await axiosInstance.get('/NotaCredito/saldo-ves', { params });
    return { success: true, data: response.data.data };
  } catch (error) {
    return { success: false, data: null };
  }
};
