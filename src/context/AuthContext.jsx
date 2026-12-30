import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router'
import { NumerosContext } from './NumerosContext.jsx'
import Swal from 'sweetalert2'
import { normalizarRol, normalizarAsignacion } from '../utils/permisos'

export const AuthContext = createContext()

const isTokenValid = (rawToken) => {
    if (!rawToken) return false;
    const token = String(rawToken).replace(/^Bearer\s+/i, '').trim();
    const parts = token.split('.');
    if (parts.length !== 3) return Boolean(token);

    try {
        // Soporta Base64URL estándar de JWT (- y _)
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(atob(base64));
        if (!payload.exp) return true;
        return payload.exp * 1000 > Date.now();
    } catch {
        return false;
    }
};

const construirUserData = (data) => {
    if (!data) return null;

    const rawPrivilegio = typeof data.privilegio === 'object' && data.privilegio !== null
        ? (data.privilegio.nombre || data.privilegio.tipo || '')
        : (data.privilegio ?? data.rol ?? '');

    const rawAsignacion = typeof data.asignacion === 'object' && data.asignacion !== null
        ? (data.asignacion.nombre || '')
        : (data.asignacion ?? '');

    return {
        id: data.id ?? null,
        usuario: data.usuario ?? '',
        nombre: data.nombre ?? '',
        apellido: data.apellido ?? '',
        privilegio: normalizarRol(rawPrivilegio),
        asignacion: normalizarAsignacion(rawAsignacion),
        grupoServicio: data.grupoServicio ?? data.grupo_servicio ?? data.grupo ?? '',
        habilitacionPublica: data.habilitacionPublica === true || data.habilitacionPublica === 'true'
    };
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState('')
    const [password, setPassword] = useState('')
    const [currentUser, setCurrentUser] = useState(() => {
        try {
            const saved = localStorage.getItem('userData');
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });

    const { setIsAuth } = useContext(NumerosContext)
    const navigate = useNavigate()
    const [isLoading, setIsLoading] = useState(false)
    const [errors, setErrors] = useState({})
    const [isDoorOpening, setIsDoorOpening] = useState(false)

    const logout = useCallback(() => {
        [
            'token', 'userData', 'isAuth', 'usuario', 'nombre', 'apellido',
            'usuarioId', 'asignacion', 'privilegio', 'grupo_servicio', 'habilitacionPublica'
        ].forEach(key => localStorage.removeItem(key));

        setCurrentUser(null);
        setIsAuth(false);
        navigate('/login');
    }, [navigate, setIsAuth]);

    const sincronizarUsuario = useCallback(async (token) => {
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.ok) {
                const freshData = await res.json();
                const userData = construirUserData(freshData);
                localStorage.setItem('userData', JSON.stringify(userData));
                setCurrentUser(userData);
            } else if (res.status === 401) {
                logout();
            }
        } catch {
            // Si /auth/me todavía no existe en el backend, mantiene el userData actual
        }
    }, [logout]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (isTokenValid(token)) {
            setIsAuth(true);
            sincronizarUsuario(token);
            if (window.location.pathname === '/login') {
                navigate('/');
            }
        } else if (token || localStorage.getItem('userData') || localStorage.getItem('isAuth') === 'true') {
            logout();
        }
    }, [navigate, setIsAuth, logout, sincronizarUsuario]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        const cleanUser = user.trim().toLowerCase();
        const cleanPassword = password.trim();

        const validationErrors = {};
        if (!cleanUser) validationErrors.user = 'Usuario es requerido';
        if (!cleanPassword) validationErrors.password = 'Contraseña es requerida';

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        const apiBase = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
        if (!apiBase) {
            Swal.fire({
                icon: 'error',
                title: 'Error de configuración',
                text: 'No está configurada la URL del servidor.',
                confirmButtonColor: 'var(--bs-primary)'
            });
            return;
        }

        setIsLoading(true);
        setErrors({});

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);

        // Extrae un mensaje legible ya sea texto plano o JSON de Spring Boot
        const obtenerMensajeError = async (response) => {
            try {
                const contentType = response.headers.get('content-type') || '';
                if (contentType.includes('application/json')) {
                    const json = await response.json();
                    return json?.message || json?.error || json?.mensaje || '';
                }
                const text = await response.text();
                return text && text.length < 200 ? text : '';
            } catch {
                return '';
            }
        };

        try {
            const res = await fetch(`${apiBase}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ usuario: cleanUser, contrasena: cleanPassword }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!res.ok) {
                const serverMsg = await obtenerMensajeError(res);

                if (res.status === 502 || res.status === 503 || res.status === 504) {
                    Swal.fire({
                        icon: 'info',
                        title: 'Servidor iniciando',
                        text: 'El servidor está despertando. Por favor, reintentá en 10 segundos.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    return;
                }

                if (res.status === 401 || res.status === 403) {
                    setErrors({ password: 'Usuario o contraseña incorrectos' });
                    Swal.fire({
                        icon: 'error',
                        title: 'Acceso denegado',
                        text: serverMsg || 'Usuario o contraseña incorrectos.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    return;
                }

                if (res.status === 429) {
                    Swal.fire({
                        icon: 'warning',
                        title: 'Demasiados intentos',
                        text: 'Realizaste demasiados intentos. Esperá un momento antes de volver a probar.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    return;
                }

                if (res.status >= 500) {
                    Swal.fire({
                        icon: 'error',
                        title: 'Error del servidor',
                        text: 'Ocurrió un problema interno en el servidor. Intentá nuevamente más tarde.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    return;
                }

                Swal.fire({
                    icon: 'error',
                    title: 'No se pudo iniciar sesión',
                    text: serverMsg || 'Verificá tus datos e intentá nuevamente.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
                return;
            }

            let responseData;
            try {
                responseData = await res.json();
            } catch {
                Swal.fire({
                    icon: 'error',
                    title: 'Respuesta inválida',
                    text: 'El servidor respondió de forma inesperada. Intentá nuevamente.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
                return;
            }

            const tokenRecibido = responseData?.token || responseData?.accessToken || responseData?.jwt;

            if (!tokenRecibido) {
                console.error('El backend respondió 200 OK pero no vino el campo token:', responseData);
                Swal.fire({
                    icon: 'error',
                    title: 'Error de sesión',
                    text: 'La respuesta del servidor no incluyó el token de sesión.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
                return;
            }

            const cleanToken = String(tokenRecibido).replace(/^Bearer\s+/i, '').trim();
            const userData = {
                ...construirUserData({
                    ...responseData,
                    usuario: responseData.usuario || cleanUser
                }),
                conductor: Boolean(
                    responseData?.conductor ??
                    responseData?.esConductor ??
                    responseData?.user?.conductor ??
                    false
                )
            };

            setErrors({});
            setIsAuth(true);
            setCurrentUser(userData);

            localStorage.setItem('token', cleanToken);
            localStorage.setItem('userData', JSON.stringify(userData));

            setIsDoorOpening(true);
            setTimeout(() => {
                setIsDoorOpening(false);
                navigate('/');
            }, 2500);

        } catch (err) {
            clearTimeout(timeoutId);
            console.error('Error crítico en el login:', err);

            if (err.name === 'AbortError') {
                Swal.fire({
                    icon: 'warning',
                    title: 'Tiempo de espera agotado',
                    text: 'El servidor tardó demasiado en responder. Verificá tu conexión o reintentá en unos segundos.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
            } else if (!navigator.onLine) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Sin conexión',
                    text: 'Parece que no tenés conexión a internet. Verificá tu red y volvé a intentar.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'No se pudo conectar',
                    text: 'No se pudo establecer conexión con el servidor. Puede que esté iniciando; reintentá en unos segundos.',
                    confirmButtonColor: 'var(--bs-primary)'
                });
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <AuthContext.Provider value={{
            user, setUser,
            password, setPassword,
            currentUser,
            errors, setErrors,
            isLoading,
            isDoorOpening,
            handleSubmit,
            logout
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    return useContext(AuthContext);
};