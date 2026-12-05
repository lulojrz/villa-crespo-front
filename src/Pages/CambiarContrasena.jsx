import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import { NumerosContext } from '../context/NumerosContext';
import { useAuth } from '../context/AuthContext';
import { obtenerNombreRol, obtenerNombreAsignacion } from '../utils/permisos';

const CambiarContrasena = () => {
    const { authFetch } = useContext(NumerosContext);
    const { currentUser, setCurrentUser } = useAuth();

    const [formData, setFormData] = useState({
        contrasenaActual: '',
        nuevaContrasena: '',
        confirmarContrasena: ''
    });
    const [loading, setLoading] = useState(false);
    const [userData, setUserData] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [loadingInventario, setLoadingInventario] = useState(false);

    const api = import.meta.env.VITE_API_URL;
    const usuarioLogueado = currentUser?.usuario || localStorage.getItem('usuario') || '';

    const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true,
        didOpen: (toast) => {
            toast.onmouseenter = Swal.stopTimer;
            toast.onmouseleave = Swal.resumeTimer;
        }
    });

    useEffect(() => {
        const fetchUserData = async () => {
            if (!usuarioLogueado) {
                setLoadingUser(false);
                return;
            }
            try {
                const response = await authFetch(`${api}/usuarios`);
                if (response.ok) {
                    const data = await response.json();
                    const loggedIn = (Array.isArray(data) ? data : []).find(
                        u => u.usuario?.toLowerCase() === usuarioLogueado.toLowerCase()
                    );
                    if (loggedIn) {
                        setUserData(loggedIn);
                    }
                }
            } catch (error) {
                console.error('Error al cargar datos del perfil:', error);
            } finally {
                setLoadingUser(false);
            }
        };
        fetchUserData();
    }, [api, authFetch, usuarioLogueado]);

    const handleGuardarInventario = async (e) => {
        e.preventDefault();
        if (!userData) return;

        setLoadingInventario(true);
        try {
            const response = await authFetch(`${api}/usuarios/mi-inventario`, {
                method: 'PUT',
                body: JSON.stringify({
                    carrito: Boolean(userData.carrito),
                    banner: Boolean(userData.banner)
                })
            });

            if (response.ok) {
                const actualizado = await response.json();
                setUserData(actualizado);

                // Sincronizar contexto y localStorage
                localStorage.setItem('carrito', String(Boolean(actualizado.carrito)));
                localStorage.setItem('banner', String(Boolean(actualizado.banner)));
                if (typeof setCurrentUser === 'function' && currentUser) {
                    setCurrentUser({
                        ...currentUser,
                        carrito: Boolean(actualizado.carrito),
                        banner: Boolean(actualizado.banner)
                    });
                }

                Swal.fire({
                    icon: 'success',
                    title: '¡Éxito!',
                    text: 'Tu inventario ha sido actualizado.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
            } else {
                Swal.fire('Error', 'No se pudo actualizar el inventario.', 'error');
            }
        } catch (error) {
            Swal.fire('Error', error.message || 'Error de conexión con el servidor.', 'error');
        } finally {
            setLoadingInventario(false);
        }
    };

    const handleInputChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (formData.nuevaContrasena.length < 6) {
            Swal.fire({
                icon: 'error',
                title: 'Contraseña muy corta',
                text: 'La nueva contraseña debe tener al menos 6 caracteres.',
                confirmButtonColor: 'var(--bs-primary)'
            });
            return;
        }

        if (formData.nuevaContrasena !== formData.confirmarContrasena) {
            Swal.fire({
                icon: 'error',
                title: 'Las contraseñas no coinciden',
                text: 'Asegúrate de escribir la misma contraseña en ambos campos nuevos.',
                confirmButtonColor: 'var(--bs-primary)'
            });
            return;
        }

        if (formData.contrasenaActual === formData.nuevaContrasena) {
            Swal.fire({
                icon: 'error',
                title: 'Sin cambios',
                text: 'La nueva contraseña debe ser diferente a la actual.',
                confirmButtonColor: 'var(--bs-primary)'
            });
            return;
        }

        setLoading(true);

        try {
            const response = await authFetch(`${api}/usuarios/cambiar-contrasena`, {
                method: 'PUT',
                body: JSON.stringify({
                    contrasenaActual: formData.contrasenaActual,
                    nuevaContrasena: formData.nuevaContrasena
                })
            });

            if (response.ok) {
                const responseText = await response.text();

                if (responseText.toLowerCase().includes('incorrecta') || responseText.toLowerCase().includes('error')) {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error',
                        text: responseText || 'La contraseña actual es incorrecta.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                } else {
                    Swal.fire({
                        icon: 'success',
                        title: '¡Éxito!',
                        text: 'Tu contraseña ha sido actualizada correctamente.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    setFormData({ contrasenaActual: '', nuevaContrasena: '', confirmarContrasena: '' });
                }
            } else {
                const errorMessage = await response.text();
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: errorMessage || 'Hubo un error al intentar cambiar la contraseña.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
            }
        } catch (error) {
            Toast.fire({
                icon: 'error',
                title: error.message || 'Error de conexión con el servidor'
            });
        } finally {
            setLoading(false);
        }
    };

    const grupoNumero = String(
        userData?.grupoServicio ?? userData?.grupo_servicio ?? userData?.grupo ?? ''
    ).replace(/\D/g, '');

    return (
        <div className='container my-4 my-md-5 px-2 px-sm-3'>
            <div className='row justify-content-center'>
                <div className='col-12 col-sm-10 col-md-8 col-lg-6 col-xl-5'>
                    <div className='card shadow-lg p-3 p-sm-4'>
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                            <h2 className="h4 mb-0">Mi Perfil</h2>
                            <Link to="/admin" className='btn btn-outline-secondary btn-sm'>
                                Volver
                            </Link>
                        </div>

                        <hr />

                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                            <p className="text-muted mb-0">
                                Usuario: <strong>{usuarioLogueado}</strong>
                                {userData && (
                                    <span className="ms-1">({userData.nombre} {userData.apellido})</span>
                                )}
                            </p>
                            {grupoNumero && grupoNumero !== '0' && (
                                <span className="badge border border-primary text-primary">
                                    Grupo {grupoNumero}
                                </span>
                            )}
                        </div>

                        {/* Bloque de Información de Cuenta (Solo lectura) */}
                        <div className="card bg-body-tertiary border-0 rounded-3 p-3 mb-4">
                            <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-2">
                                <h6 className="fw-bold mb-0 text-body">
                                    <i className="bi bi-shield-lock-fill text-primary me-2"></i>
                                    Tu Asignación y Privilegio
                                </h6>
                                <span className="badge bg-secondary-subtle text-secondary border border-secondary-subtle small">
                                    <i className="bi bi-lock-fill me-1"></i> Solo lectura
                                </span>
                            </div>
                            <p className="small text-body-secondary mb-3">
                                Tu rol y asignación son administrados por el cuerpo de ancianos y no pueden modificarse desde aquí.
                            </p>

                            <div className="row g-2">
                                <div className="col-12 col-sm-6">
                                    <div className="bg-body border rounded-2 p-2 h-100">
                                        <small className="text-muted d-block fw-semibold mb-1">Rol / Privilegio</small>
                                        <div className="fw-bold text-primary d-flex align-items-center gap-1">
                                            <i className="bi bi-person-badge"></i>
                                            {obtenerNombreRol(userData?.privilegio || currentUser?.privilegio || localStorage.getItem('privilegio'))}
                                        </div>
                                    </div>
                                </div>
                                <div className="col-12 col-sm-6">
                                    <div className="bg-body border rounded-2 p-2 h-100">
                                        <small className="text-muted d-block fw-semibold mb-1">Asignación</small>
                                        <div className="fw-bold text-info d-flex align-items-center gap-1">
                                            <i className="bi bi-briefcase"></i>
                                            {obtenerNombreAsignacion(userData?.asignacion || currentUser?.asignacion || localStorage.getItem('asignacion'))}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {(userData?.habilitacionPublica || currentUser?.habilitacionPublica || localStorage.getItem('habilitacionPublica') === 'true') && (
                                <div className="mt-2 text-success small fw-semibold d-flex align-items-center gap-1">
                                    <i className="bi bi-check-circle-fill"></i> Habilitado para Predicación Pública (Carritos)
                                </div>
                            )}
                        </div>

                        {/* Inventario */}
                        {loadingUser ? (
                            <div className="text-center py-3">
                                <div className="spinner-border spinner-border-sm text-primary" role="status">
                                    <span className="visually-hidden">Cargando...</span>
                                </div>
                            </div>
                        ) : userData && (
                            <>
                                <form onSubmit={handleGuardarInventario} className="mb-4">
                                    <h5 className="mb-3">Mi Inventario de Predicación</h5>
                                    <div className="mb-3 d-flex flex-column flex-sm-row gap-3 gap-sm-4">
                                        <div className="form-check form-switch">
                                            <input
                                                className="form-check-input"
                                                type="checkbox"
                                                id="checkCarritoUser"
                                                checked={Boolean(userData.carrito)}
                                                onChange={(e) => setUserData({ ...userData, carrito: e.target.checked })}
                                            />
                                            <label className="form-check-label" htmlFor="checkCarritoUser">Tengo Carrito 🛒</label>
                                        </div>
                                        <div className="form-check form-switch">
                                            <input
                                                className="form-check-input"
                                                type="checkbox"
                                                id="checkBannerUser"
                                                checked={Boolean(userData.banner)}
                                                onChange={(e) => setUserData({ ...userData, banner: e.target.checked })}
                                            />
                                            <label className="form-check-label" htmlFor="checkBannerUser">Tengo Banner 🏳️</label>
                                        </div>
                                    </div>
                                    <div className="d-grid">
                                        <button type="submit" className="btn btn-success" disabled={loadingInventario}>
                                            {loadingInventario ? (
                                                <><span className="spinner-border spinner-border-sm me-2"></span>Guardando...</>
                                            ) : 'Guardar Inventario'}
                                        </button>
                                    </div>
                                </form>

                                <hr className="mb-4" />
                            </>
                        )}

                        {/* Formulario Cambiar Contraseña */}
                        <form onSubmit={handleSubmit}>
                            <h5 className="mb-3">Cambiar Contraseña</h5>

                            <div className="mb-3">
                                <label className="form-label">Contraseña Actual</label>
                                <input
                                    type="password"
                                    className="form-control"
                                    name="contrasenaActual"
                                    value={formData.contrasenaActual}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="Ingresa tu contraseña actual"
                                />
                            </div>

                            <div className="mb-3">
                                <label className="form-label">Nueva Contraseña</label>
                                <input
                                    type="password"
                                    className="form-control"
                                    name="nuevaContrasena"
                                    value={formData.nuevaContrasena}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="Mínimo 6 caracteres"
                                />
                            </div>

                            <div className="mb-4">
                                <label className="form-label">Confirmar Nueva Contraseña</label>
                                <input
                                    type="password"
                                    className="form-control"
                                    name="confirmarContrasena"
                                    value={formData.confirmarContrasena}
                                    onChange={handleInputChange}
                                    required
                                    placeholder="Repite la nueva contraseña"
                                />
                            </div>

                            <div className="d-grid">
                                <button type="submit" className="btn btn-primary" disabled={loading}>
                                    {loading ? (
                                        <><span className="spinner-border spinner-border-sm me-2"></span>Procesando...</>
                                    ) : 'Actualizar Contraseña'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CambiarContrasena;