import React, { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import Swal from 'sweetalert2';
import Header from '../Components/Header';
import { AuthContext } from '../context/AuthContext';
import { NumerosContext } from '../context/NumerosContext';

const MisRevisitas = () => {
    const [revisitas, setRevisitas] = useState([]);
    const [loading, setLoading] = useState(true);

    const { currentUser } = useContext(AuthContext);
    const { authFetch } = useContext(NumerosContext);

    const api = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
    const usuarioId = currentUser?.id ?? null;

    const Toast = useMemo(() => Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2000,
        timerProgressBar: true
    }), []);

    const fetchData = useCallback(async () => {
        if (!usuarioId) {
            setRevisitas([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const res = await authFetch(`${api}/departamentos/publicador/${usuarioId}?estado=Revisita`);
            if (!res.ok) throw new Error('Error al cargar revisitas');
            const data = await res.json();
            setRevisitas(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error(error);
            Toast.fire({ icon: 'error', title: 'No se pudieron cargar tus revisitas' });
        } finally {
            setLoading(false);
        }
    }, [api, authFetch, usuarioId, Toast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const editarObservaciones = async (dpto) => {
        const { value: observaciones } = await Swal.fire({
            title: 'Editar Observaciones',
            input: 'textarea',
            inputValue: dpto.observaciones || '',
            inputPlaceholder: 'Ej: Se llama Juan, prefiere que pasen a la tarde...',
            showCancelButton: true,
            confirmButtonText: 'Guardar',
            cancelButtonText: 'Cancelar'
        });

        if (observaciones !== undefined && observaciones.trim() !== (dpto.observaciones || '')) {
            try {
                const payload = {
                    estado: dpto.estado,
                    tocar: dpto.tocar,
                    observaciones: observaciones.trim(),
                    publicador: { id: usuarioId },
                    ...(dpto.edificio?.id && { edificio: { id: dpto.edificio.id } })
                };

                const res = await authFetch(`${api}/departamentos/editar/${dpto.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                if (!res.ok) throw new Error('Error al guardar');
                const actualizado = await res.json();

                // Actualización local en memoria: 0 requests extra
                setRevisitas(prev =>
                    prev.map(r =>
                        r.id === dpto.id
                            ? {
                                ...r,
                                observaciones: payload.observaciones,
                                ultimaFechaTrabajada: actualizado.ultimaFechaTrabajada || r.ultimaFechaTrabajada
                            }
                            : r
                    )
                );
                Toast.fire({ icon: 'success', title: 'Guardado' });
            } catch (e) {
                console.error(e);
                Swal.fire('Error', 'No se pudo guardar', 'error');
            }
        }
    };

    const quitarRevisita = async (dpto) => {
        const confirm = await Swal.fire({
            title: '¿Ya no es revisita?',
            text: 'Pasará al estado "Contesta" y dejará de verse en esta lista.',
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Sí, quitar',
            cancelButtonText: 'Cancelar'
        });

        if (confirm.isConfirmed) {
            try {
                const payload = {
                    estado: 'Contesta',
                    tocar: true,
                    observaciones: '',
                    publicador: { id: usuarioId },
                    ...(dpto.edificio?.id && { edificio: { id: dpto.edificio.id } })
                };

                const res = await authFetch(`${api}/departamentos/editar/${dpto.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload)
                });
                if (!res.ok) throw new Error('Error al actualizar');

                // Lo saca de la lista local al instante
                setRevisitas(prev => prev.filter(r => r.id !== dpto.id));
                Toast.fire({ icon: 'success', title: 'Actualizado' });
            } catch (e) {
                console.error(e);
                Swal.fire('Error', 'No se pudo actualizar', 'error');
            }
        }
    };

    return (
        <>
            <Header />
            <div className="container mt-4 mb-5">
                <h2 className="h4 text-primary fw-bold mb-4">
                    <i className="bi bi-star-fill text-warning me-2"></i>Mis Revisitas
                </h2>

                {loading ? (
                    <div className="text-center mt-5">
                        <div className="spinner-border text-primary" role="status"></div>
                    </div>
                ) : !usuarioId ? (
                    <div className="alert alert-warning">
                        Por favor cierra sesión y vuelve a iniciarla para que el sistema reconozca tu usuario y pueda mostrarte tus revisitas.
                    </div>
                ) : revisitas.length === 0 ? (
                    <div className="alert alert-light text-center border py-5 text-muted shadow-sm rounded-4">
                        <i className="bi bi-journal-x fs-1 d-block mb-3 opacity-50"></i>
                        No tienes revisitas anotadas actualmente.
                        <br />
                        <small>Cuando estés predicando, marca un timbre como "Revisita" para que aparezca aquí.</small>
                    </div>
                ) : (
                    <div className="row g-3">
                        {revisitas.map(r => (
                            <div className="col-12 col-md-6 col-lg-4" key={r.id}>
                                <div className="card h-100 border-0 shadow-sm rounded-4">
                                    <div className="card-header bg-info bg-opacity-10 border-bottom-0 pt-3 pb-2 d-flex justify-content-between align-items-center rounded-top-4">
                                        <div>
                                            <h5 className="fw-bold m-0 text-body">
                                                <i className="bi bi-building me-2"></i>
                                                {r.edificio?.direccion || r.direccionEdificio || 'Edificio'}
                                            </h5>
                                            <div className="text-muted small mt-1">
                                                <i className="bi bi-door-closed me-1"></i> Piso {r.piso} - Dpto {r.letra}
                                            </div>
                                        </div>
                                        {r.ultimaFechaTrabajada && (
                                            <span className="badge bg-body text-body border shadow-sm">
                                                {new Date(r.ultimaFechaTrabajada).toLocaleDateString('es-AR')}
                                            </span>
                                        )}
                                    </div>
                                    <div className="card-body">
                                        <p className="text-muted small mb-3">
                                            <em>"{r.observaciones || 'Sin observaciones'}"</em>
                                        </p>
                                        <div className="d-flex gap-2">
                                            <button
                                                className="btn btn-sm btn-outline-primary w-100 rounded-pill fw-bold"
                                                onClick={() => editarObservaciones(r)}
                                            >
                                                <i className="bi bi-pencil me-1"></i> Editar Notas
                                            </button>
                                            <button
                                                className="btn btn-sm btn-outline-secondary w-100 rounded-pill fw-bold"
                                                onClick={() => quitarRevisita(r)}
                                            >
                                                <i className="bi bi-check2-all me-1"></i> Quitar
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
};

export default MisRevisitas;