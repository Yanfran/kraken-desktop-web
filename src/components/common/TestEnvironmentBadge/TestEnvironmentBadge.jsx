import React, { useEffect, useState } from 'react';
import { isBackupApi } from '../../../utils/config';
import axiosInstance from '../../../services/axiosInstance';

export default function TestEnvironmentBadge() {
  const [isPruebas, setIsPruebas] = useState(() => isBackupApi());

  useEffect(() => {
    if (isBackupApi()) {
      setIsPruebas(true);
      return;
    }

    let cancelled = false;
    axiosInstance.get('/buildinfo')
      .then((res) => {
        if (!cancelled && res.data?.swAmbientePruebas === true) {
          setIsPruebas(true);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (!isPruebas) return null;

  return (
    <div
      aria-label="Ambiente de pruebas"
      style={{
        position: 'fixed',
        bottom: '16px',
        right: '16px',
        zIndex: 99999,
        pointerEvents: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '6px 14px',
        borderRadius: '9999px',
        background: 'rgba(15, 23, 42, 0.92)',
        border: '1px solid rgba(245, 158, 11, 0.75)',
        boxShadow: '0 6px 18px rgba(15, 23, 42, 0.22)',
        color: '#FDE68A',
        fontSize: '12px',
        fontWeight: 700,
        letterSpacing: '0.6px',
        backdropFilter: 'blur(6px)',
      }}
    >
      <span
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: '#F59E0B',
          boxShadow: '0 0 8px #F59E0B',
          flexShrink: 0,
        }}
      />
      <span>AMBIENTE DE PRUEBAS</span>
    </div>
  );
}
