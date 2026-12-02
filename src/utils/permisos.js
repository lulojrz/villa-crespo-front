/**
 * Gestión centralizada de Roles y Asignaciones según los requerimientos:
 * - Roles: ANCIANO, SIERVO_MINISTERIAL, PRECURSOR_REGULAR, PUBLICADOR.
 * - Solo ANCIANO y SIERVO_MINISTERIAL con campo asignación pueden tener opciones de administración.
 * - Asignaciones disponibles: publica, soporte, territorios, servicio.
 * - Permisos por asignación:
 *    * publica: solo administra predicación pública.
 *    * soporte: administra todo.
 *    * territorios: solo telefónica y edificios.
 *    * servicio: administra todo.
 */

export const ROLES = {
  ANCIANO: 'ANCIANO',
  SIERVO_MINISTERIAL: 'SIERVO_MINISTERIAL',
  PRECURSOR_REGULAR: 'PRECURSOR_REGULAR',
  PUBLICADOR: 'PUBLICADOR'
};

export const ASIGNACIONES = {
  PUBLICA: 'publica',
  SOPORTE: 'soporte',
  TERRITORIOS: 'territorios',
  SERVICIO: 'servicio'
};

/**
 * Normaliza cualquier variante de rol (con espacios, tildes, minúsculas o abreviaturas) al estándar actual.
 */
export const normalizarRol = (rol) => {
  if (!rol || rol === 'undefined' || rol === 'null') return ROLES.PUBLICADOR;

  const r = String(rol)
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s-]+/g, '_');

  if (r === 'ANCIANO' || r === 'ANC') return ROLES.ANCIANO;
  if (r === 'SIERVO_MINISTERIAL' || r === 'SIERVO' || r === 'SM') return ROLES.SIERVO_MINISTERIAL;
  if (r === 'PRECURSOR_REGULAR' || r === 'PRECURSOR' || r === 'PR') return ROLES.PRECURSOR_REGULAR;
  if (r === 'PUBLICADOR' || r === 'PUB') return ROLES.PUBLICADOR;

  return ROLES.PUBLICADOR;
};

export const esAnciano = (rol) => normalizarRol(rol) === ROLES.ANCIANO;
export const esSiervoMinisterial = (rol) => normalizarRol(rol) === ROLES.SIERVO_MINISTERIAL;
export const esPrecursorRegular = (rol) => normalizarRol(rol) === ROLES.PRECURSOR_REGULAR;
export const esPublicador = (rol) => normalizarRol(rol) === ROLES.PUBLICADOR;

/**
 * Normaliza cualquier variante de asignación.
 */
export const normalizarAsignacion = (asig) => {
  if (!asig || asig === 'undefined' || asig === 'null') return '';

  const a = String(asig)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (a === 'ninguna' || a === 'ninguno' || a === 'sin asignacion' || a === 'sin_asignacion' || a === '-') {
    return '';
  }

  if (a.includes('publica')) return ASIGNACIONES.PUBLICA;
  if (a.includes('soporte')) return ASIGNACIONES.SOPORTE;
  if (a.startsWith('territorio')) return ASIGNACIONES.TERRITORIOS;
  if (a.startsWith('servicio')) return ASIGNACIONES.SERVICIO;

  return a;
};

/**
 * Helper interno: permite llamar a los permisos tanto con (rol, asignacion) como con ({ privilegio, asignacion })
 */
const extraerCredenciales = (rolOUsuario, asignacion) => {
  if (rolOUsuario && typeof rolOUsuario === 'object') {
    return {
      rol: rolOUsuario.privilegio ?? rolOUsuario.rol ?? '',
      asig: rolOUsuario.asignacion ?? ''
    };
  }
  return { rol: rolOUsuario, asig: asignacion };
};

/**
 * Solo los ANCIANO y SIERVO_MINISTERIAL con campo asignación válido pueden tener opciones de administración.
 */
export const puedeAdministrar = (rolOUsuario, asignacion) => {
  const { rol, asig } = extraerCredenciales(rolOUsuario, asignacion);
  const r = normalizarRol(rol);
  const esLider = r === ROLES.ANCIANO || r === ROLES.SIERVO_MINISTERIAL;
  if (!esLider) return false;

  const a = normalizarAsignacion(asig);
  return [
    ASIGNACIONES.PUBLICA,
    ASIGNACIONES.SOPORTE,
    ASIGNACIONES.TERRITORIOS,
    ASIGNACIONES.SERVICIO
  ].includes(a);
};

/**
 * Rol publica solo podrá administrar predicación pública. Soporte y Servicio administran todo.
 */
export const puedeAdministrarPublica = (rolOUsuario, asignacion) => {
  if (!puedeAdministrar(rolOUsuario, asignacion)) return false;
  const { asig } = extraerCredenciales(rolOUsuario, asignacion);
  const a = normalizarAsignacion(asig);
  return a === ASIGNACIONES.PUBLICA || a === ASIGNACIONES.SOPORTE || a === ASIGNACIONES.SERVICIO;
};

/**
 * Territorios solo telefónica y edificios. Soporte y Servicio administran todo.
 */
export const puedeAdministrarTelefonica = (rolOUsuario, asignacion) => {
  if (!puedeAdministrar(rolOUsuario, asignacion)) return false;
  const { asig } = extraerCredenciales(rolOUsuario, asignacion);
  const a = normalizarAsignacion(asig);
  return a === ASIGNACIONES.TERRITORIOS || a === ASIGNACIONES.SOPORTE || a === ASIGNACIONES.SERVICIO;
};

/**
 * Territorios solo telefónica y edificios. Soporte y Servicio administran todo.
 */
export const puedeAdministrarEdificios = (rolOUsuario, asignacion) => {
  if (!puedeAdministrar(rolOUsuario, asignacion)) return false;
  const { asig } = extraerCredenciales(rolOUsuario, asignacion);
  const a = normalizarAsignacion(asig);
  return a === ASIGNACIONES.TERRITORIOS || a === ASIGNACIONES.SOPORTE || a === ASIGNACIONES.SERVICIO;
};

/**
 * Soporte y Servicio administran todo (salidas, estadísticas, etc.)
 */
export const puedeAdministrarTodo = (rolOUsuario, asignacion) => {
  if (!puedeAdministrar(rolOUsuario, asignacion)) return false;
  const { asig } = extraerCredenciales(rolOUsuario, asignacion);
  const a = normalizarAsignacion(asig);
  return a === ASIGNACIONES.SOPORTE || a === ASIGNACIONES.SERVICIO;
};

/**
 * Gestión de usuarios: Soporte y Servicio (o Anciano con asignación de soporte/servicio).
 */
export const puedeAdministrarUsuarios = (rolOUsuario, asignacion) => {
  return puedeAdministrarTodo(rolOUsuario, asignacion);
};

export const obtenerNombreRol = (rol) => {
  const r = normalizarRol(rol);
  switch (r) {
    case ROLES.ANCIANO: return 'Anciano';
    case ROLES.SIERVO_MINISTERIAL: return 'Siervo Ministerial';
    case ROLES.PRECURSOR_REGULAR: return 'Precursor Regular';
    case ROLES.PUBLICADOR: default: return 'Publicador';
  }
};

export const obtenerNombreAsignacion = (asig) => {
  const a = normalizarAsignacion(asig);
  switch (a) {
    case ASIGNACIONES.PUBLICA: return 'Predicación Pública';
    case ASIGNACIONES.SOPORTE: return 'Soporte';
    case ASIGNACIONES.TERRITORIOS: return 'Territorios';
    case ASIGNACIONES.SERVICIO: return 'Servicio';
    default: return 'Sin Asignación';
  }
};