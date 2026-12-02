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

        let validationErrors = {};
        if (!cleanUser) validationErrors.user = 'Usuario es requerido';
        if (!cleanPassword) validationErrors.password = 'Contraseña es requerida';

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);
            return;
        }

        setIsLoading(true);
        setErrors({});

        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ usuario: cleanUser, contrasena: cleanPassword })
            });

            if (!res.ok) {
                if (res.status === 502 || res.status === 503) {
                    Swal.fire(
                        'Servidor iniciando',
                        'El servidor está despertando. Por favor, reintentá en 10 segundos.',
                        'info'
                    );
                    return;
                }

                if (res.status === 401 || res.status === 403) {
                    Swal.fire({
                        icon: 'error',
                        title: 'Acceso denegado',
                        text: 'Usuario o contraseña incorrectos.',
                        confirmButtonColor: 'var(--bs-primary)'
                    });
                    return;
                }

                const errorMessage = await res.text();
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: errorMessage || 'Credenciales incorrectas o error en la autenticación',
                    confirmButtonColor: 'var(--bs-primary)'
                });
                return;
            }

            const responseData = await res.json();
            const tokenRecibido = responseData?.token || responseData?.accessToken || responseData?.jwt;

            if (tokenRecibido) {
                const cleanToken = String(tokenRecibido).replace(/^Bearer\s+/i, '').trim();
                const userData = construirUserData({
                    ...responseData,
                    usuario: responseData.usuario || cleanUser
                });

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
            } else {
                console.error('El backend respondió 200 OK pero no vino el campo token:', responseData);
                Swal.fire('Error', 'La respuesta del servidor no incluyó el token de sesión.', 'error');
            }

        } catch (err) {
            console.error("Error crítico en el login:", err);
            Swal.fire(
                'Servidor iniciando',
                'El servidor está despertando. Por favor, reintentá en 10 segundos.',
                'info'
            );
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