import React, { useContext } from 'react';
import { NumerosContext } from '../context/NumerosContext';
import { useAuth } from '../context/AuthContext';

const PantallaNumero = ({ objeto }) => {
    const { actualizarNumero } = useContext(NumerosContext);
    const { currentUser } = useAuth();

    const getLocalIsoDate = () => {
        const d = new Date();
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');
        return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
    };

    // Obtiene el username de AuthContext, localStorage o directamente del JWT
    const obtenerUsuarioActual = () => {
    if (currentUser?.usuario) return currentUser.usuario;

    try {
        const userData = JSON.parse(localStorage.getItem('userData'));
        if (userData?.usuario) return userData.usuario;
    } catch {
        // ignorar si no es JSON válido
    }

    return localStorage.getItem('usuario') || null;
};

    const actualizarEstado = (cambios) => {
        if (!objeto) return;
        const usuarioActual = obtenerUsuarioActual();
        actualizarNumero({
            ...objeto,
            ...cambios,
            ultimaFecha: getLocalIsoDate(),
            ultUsuario: usuarioActual ? { usuario: usuarioActual } : null
        });
    };

    const handleContestaClick = () => actualizarEstado({ contesta: true });
    const handleNoContestaClick = () => actualizarEstado({ contesta: false });
    const handleFueraDeServicioClick = () => actualizarEstado({ tocar: false });

    const formatearUltimaFecha = (fecha) => {
        if (!fecha) return 'No registrado';
        const fechaStr = String(fecha).split('T')[0];
        const partes = fechaStr.split('-');
        return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
    };

    return (
        <div className="container p-3">
            <div
                className="card p-4 mb-4 bg-body"
                style={{
                    maxWidth: '450px',
                    margin: '0 auto',
                    minHeight: '200px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                    borderRadius: '12px'
                }}
            >
                <div className="card-body text-center p-0">
                    {objeto ? (
                        <>
                            <a
                                href={objeto.numero ? `tel:${String(objeto.numero).replace(/\s+/g, '')}` : '#'}
                                className="card-title text-primary text-decoration-none mb-3 fw-bold d-inline-flex align-items-center justify-content-center gap-2"
                                style={{ fontSize: '2.5rem', letterSpacing: '-0.5px' }}
                                title="Tocar para llamar directamente"
                            >
                                <i className="bi bi-telephone-outbound-fill fs-3"></i>
                                {objeto.numero}
                            </a>

                            <hr className="my-3" style={{ opacity: 0.1 }} />

                            <div className="text-start">
                                <p className="mb-2 text-body" style={{ fontSize: '1.1rem' }}>
                                    <span className="text-muted fw-semibold me-2">Dirección:</span>
                                    {objeto.direccion}
                                </p>
                                {objeto.edificio && (
                                    <p className="mb-2 text-body" style={{ fontSize: '1.1rem' }}>
                                        <span className="text-muted fw-semibold me-2">Edificio:</span>
                                        {objeto.edificio}
                                    </p>
                                )}
                                <p className="mb-2 text-body" style={{ fontSize: '1.1rem' }}>
                                    <span className="text-muted fw-semibold me-2">Territorio:</span>
                                    {objeto.territorio}
                                </p>
                                <p className="mb-0 text-body" style={{ fontSize: '1.1rem' }}>
                                    <span className="text-muted fw-semibold me-2">Último llamado:</span>
                                    {formatearUltimaFecha(objeto.ultimaFecha)}
                                </p>
                            </div>
                        </>
                    ) : (
                        <h5 className="text-danger my-auto">No hay número para llamar</h5>
                    )}
                </div>
            </div>

            {objeto && (
                <div className="d-grid gap-3 col-10 mx-auto d-md-flex justify-content-md-center mt-4">
                    <button
                        type="button"
                        className="btn btn-success px-4 py-2 fw-semibold shadow-sm"
                        onClick={handleContestaClick}
                    >
                        Contesta
                    </button>
                    <button
                        type="button"
                        className="btn btn-warning px-4 py-2 fw-semibold text-body shadow-sm"
                        onClick={handleNoContestaClick}
                    >
                        No Contesta
                    </button>
                    <button
                        type="button"
                        className="btn btn-danger px-4 py-2 fw-semibold shadow-sm"
                        onClick={handleFueraDeServicioClick}
                    >
                        Fuera de Servicio / No tocar
                    </button>
                </div>
            )}
        </div>
    );
};

export default PantallaNumero;