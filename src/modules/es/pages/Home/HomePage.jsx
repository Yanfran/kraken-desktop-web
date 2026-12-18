// src/modules/es/pages/HomePage/HomePage.jsx  (o tu ruta equivalente de KE)
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../../contexts/AuthContext';
import axiosInstance from '../../../../services/axiosInstance';
import { getSaldoNotaCredito } from '../../../../services/notaCreditoService';
import './HomePage.scss';

// ── Helpers ───────────────────────────────────────────────────────────────────
const getStatusColor = (estatus = '') => {
  const s = estatus.toLowerCase();
  if (s.includes('entregad')) return 'green';
  if (s.includes('tránsito') || s.includes('transito') || s.includes('proceso')) return 'orange';
  if (s.includes('registrad') || s.includes('recibid')) return 'blue';
  return 'gray';
};

const HomePage = () => {
  const navigate  = useNavigate();
  const { user }  = useAuth();

  const [shipments, setShipments]   = useState([]);
  const [loading,   setLoading]     = useState(true);
  const [saldoSinNC, setSaldoSinNC] = useState(0);
  const [saldoNC,    setSaldoNC]    = useState(0);

  // Direcciones guardadas — puedes conectarlas también si quieres
  const savedAddresses = [
    { id: 1, name: 'Oficina Central', icon: '🏢' },
    { id: 2, name: 'Hogar',           icon: '🏠' },
  ];

  useEffect(() => {
    axiosInstance.get('/spain/guia/my-shipments')
      .then(res => {
        if (res.data?.success) setShipments(res.data.data ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    getSaldoNotaCredito('EUR', 24).then(res => {
      if (res.success && res.data) {
        setSaldoSinNC(res.data.saldoSinNC ?? 0);
        setSaldoNC(res.data.saldoNC ?? 0);
      }
    });
  }, []);

  // ── Stats calculadas desde los datos reales ──────────────────────────────
  const activos     = shipments.filter(s => !s.estatus?.toLowerCase().includes('entregad')).length;
  const entregados  = shipments.filter(s =>  s.estatus?.toLowerCase().includes('entregad')).length;
  const estemMes    = shipments.filter(s => {
    if (!s.fecha) return false;
    const f = new Date(s.fecha);
    const now = new Date();
    return f.getMonth() === now.getMonth() && f.getFullYear() === now.getFullYear();
  }).length;

  const stats = [
    { label: 'Envíos Activos',    value: activos },
    { label: 'Total Entregados',  value: entregados },
    { label: 'Envíos Este Mes',   value: estemMes },
    { label: 'Total Registrados', value: shipments.length },
  ];

  return (
    <div className="container">
      <div className="us-home__header" style={{ marginLeft: '20px' }}>
        <h1 className="us-home__title">¡Hola, {user?.nombre ?? 'Bienvenido'}!</h1>
        <p className="us-home__subtitle">Gestiona tus envíos España → Venezuela</p>
      </div>

      <div className="us-home">
        {/* Botón Nueva Recogida */}
        <button className="us-home__pickup-btn"  onClick={() => navigate('/pickup')}>
          <span className="us-home__pickup-icon">📦</span>
          <span className="us-home__pickup-text">Nueva Recogida</span>
        </button>

        {/* Saldos separados EUR (Sin NC / Nota de Crédito) */}
        {(saldoSinNC > 0 || saldoNC > 0) && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderRadius: '12px',
            padding: '14px 18px',
            marginBottom: '20px',
          }}>
            {saldoSinNC > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#1D4ED8', fontWeight: 600, fontSize: '0.95rem' }}>
                  Saldo a favor (Sin NC)
                </span>
                <strong style={{ color: '#1E3A8A', fontSize: '1.05rem' }}>
                  €{saldoSinNC.toFixed(2)} EUR
                </strong>
              </div>
            )}
            {saldoNC > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: '#1D4ED8', fontWeight: 600, fontSize: '0.95rem' }}>
                  Nota de Crédito
                </span>
                <strong style={{ color: '#1E3A8A', fontSize: '1.05rem' }}>
                  €{saldoNC.toFixed(2)} EUR
                </strong>
              </div>
            )}
          </div>
        )}

        {/* Grid Principal */}
        <div className="us-home__grid">
          {/* Columna Izquierda — Envíos Recientes */}
          <div className="us-home__left">
            <section className="us-home__section">
              <h2 className="us-home__section-title">Envíos Recientes</h2>

              {loading && (
                <p style={{ color: '#999', fontSize: '0.9rem' }}>Cargando envíos...</p>
              )}

              {!loading && shipments.length === 0 && (
                <p style={{ color: '#999', fontSize: '0.9rem' }}>
                  Aún no tienes envíos registrados.
                </p>
              )}

              <div className="us-home__shipments">
                {shipments.slice(0, 5).map((s) => (
                  <div
                    key={s.guiaId}
                    className="us-home__shipment-item"
                    onClick={() => navigate(`/guide/detail/${s.guiaId}`)}
                  >
                    <div className="us-home__shipment-info">
                      <span className="us-home__shipment-id">{s.nGuia}</span>
                      <span className={`us-home__shipment-status us-home__shipment-status--${getStatusColor(s.estatus)}`}>
                        {s.estatus}
                      </span>
                    </div>
                    <div className="us-home__shipment-action">
                      <span className="us-home__shipment-label">{s.fechaFormato}</span>
                      <span className="us-home__shipment-arrow">›</span>
                    </div>
                  </div>
                ))}
              </div>

              {shipments.length > 5 && (
                <button
                  className="us-home__view-all"
                  onClick={() => navigate('/ke/shipments')}
                >
                  Ver todos ({shipments.length}) →
                </button>
              )}
            </section>
          </div>

          {/* Columna Derecha */}
          <div className="us-home__right">
            <section className="us-home__section">
              <h2 className="us-home__section-title">Direcciones Guardadas</h2>
              <div className="us-home__addresses">
                {savedAddresses.map((a) => (
                  <div key={a.id} className="us-home__address-card">
                    <span className="us-home__address-icon">{a.icon}</span>
                    <span className="us-home__address-name">{a.name}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="us-home__section">
              <h2 className="us-home__section-title">Ruta Frecuente</h2>
              <div className="us-home__route">
                <span className="us-home__route-flag">🇪🇸</span>
                <span className="us-home__route-text">España → Venezuela</span>
                <span className="us-home__route-flag">🇻🇪</span>
              </div>
            </section>
          </div>
        </div>

        {/* Estadísticas */}
        <div className="us-home__stats">
          {stats.map((stat, i) => (
            <div key={i} className="us-home__stat-card">
              <h3 className="us-home__stat-label">{stat.label}</h3>
              <p className="us-home__stat-value">{stat.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HomePage;