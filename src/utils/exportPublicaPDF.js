import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import Swal from 'sweetalert2';
import { ROLES, normalizarRol, obtenerNombreRol } from './permisos';

const ORDEN_ROLES = {
    [ROLES.ANCIANO]: 1,
    [ROLES.SIERVO_MINISTERIAL]: 2,
    [ROLES.PRECURSOR_REGULAR]: 3,
    [ROLES.PUBLICADOR]: 4
};

/**
 * Genera y descarga un informe en PDF con los puntos de predicación de la congregación
 * y los hermanos aptos para predicación pública ordenados por privilegio.
 */
export const exportarInformePublicaPDF = async (apiUrl) => {
    const api = apiUrl || import.meta.env.VITE_API_URL;
    const token = localStorage.getItem('token');

    if (!token) {
        Swal.fire({
            icon: 'warning',
            title: 'Sesión expirada',
            text: 'Iniciá sesión nuevamente para descargar el informe.',
            confirmButtonColor: 'var(--bs-primary)'
        });
        return;
    }

    const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
    };

    Swal.fire({
        title: 'Generando informe...',
        text: 'Obteniendo puntos de la congregación y publicadores habilitados...',
        allowOutsideClick: false,
        didOpen: () => {
            Swal.showLoading();
        }
    });

    try {
        // 1. Obtener usuarios y puntos en paralelo con JWT
        const [resUsuarios, resPuntos] = await Promise.all([
            fetch(`${api}/usuarios`, { headers: authHeaders }),
            fetch(`${api}/api/turnos/puntos`, { headers: authHeaders }).catch(() => ({ ok: false }))
        ]);

        if (resUsuarios.status === 401) {
            throw new Error('Tu sesión expiró. Volvé a iniciar sesión.');
        }

        if (!resUsuarios.ok) {
            throw new Error('No se pudo obtener la lista de usuarios.');
        }

        const usuarios = await resUsuarios.json();
        const puntosRaw = resPuntos.ok ? await resPuntos.json() : [];
        const puntos = Array.isArray(puntosRaw) ? puntosRaw : [];

        // 2. Filtrar publicadores aptos
        const publicadoresAptos = (Array.isArray(usuarios) ? usuarios : []).filter(u => {
            return u.habilitacionPublica === true || u.aptoPredicacionPublica === true;
        });

        if (publicadoresAptos.length === 0 && puntos.length === 0) {
            Swal.fire({
                icon: 'info',
                title: 'Sin datos para exportar',
                text: 'No hay puntos ni publicadores habilitados registrados actualmente en el sistema.',
                confirmButtonColor: 'var(--bs-primary)'
            });
            return;
        }

        // Ordenar por rol (Anciano -> Siervo Ministerial -> Precursor Regular -> Publicador)
        // y luego alfabéticamente por apellido y nombre
        publicadoresAptos.sort((a, b) => {
            const pesoA = ORDEN_ROLES[normalizarRol(a.privilegio)] ?? 99;
            const pesoB = ORDEN_ROLES[normalizarRol(b.privilegio)] ?? 99;
            if (pesoA !== pesoB) return pesoA - pesoB;

            const apeA = (a.apellido || '').trim().toLowerCase();
            const apeB = (b.apellido || '').trim().toLowerCase();
            if (apeA !== apeB) return apeA.localeCompare(apeB);

            return (a.nombre || '').trim().toLowerCase().localeCompare((b.nombre || '').trim().toLowerCase());
        });

        // Ordenar puntos alfabéticamente por nombre
        puntos.sort((a, b) => (a.nombre || '').trim().localeCompare((b.nombre || '').trim()));

        const hoy = new Date();
        const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

        // 3. Crear Documento PDF (A4 Apaisado / Landscape: 841.89 x 595.28 pt)
        const pdfDoc = await PDFDocument.create();
        const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

        const PAGE_WIDTH = 841.89;
        const PAGE_HEIGHT = 595.28;
        const MARGIN = 36;
        const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // ~770 pt

        const colorPrimario = rgb(0.05, 0.43, 0.99);
        const colorVerde = rgb(0.1, 0.55, 0.3);
        const colorSecundario = rgb(0.3, 0.35, 0.4);
        const colorGrisFondo = rgb(0.96, 0.97, 0.98);
        const colorGrisBorde = rgb(0.85, 0.88, 0.92);
        const colorTexto = rgb(0.12, 0.14, 0.17);
        const colorBlanco = rgb(1, 1, 1);

        // Columnas tabla de Puntos (suma = 770 pt)
        const colsPuntos = [
            { id: 'nombre', header: 'Nombre del Punto', width: 250 },
            { id: 'direccion', header: 'Ubicación / Referencia', width: 410 },
            { id: 'estado', header: 'Estado', width: 110 }
        ];

        // Columnas tabla de Hermanos (suma = 770 pt)
        const colsHermanos = [
            { id: 'nombre', header: 'Publicador / Hermano', width: 280 },
            { id: 'rol', header: 'Rol / Privilegio', width: 175 },
            { id: 'grupo', header: 'Grupo', width: 75 },
            { id: 'telefono', header: 'Teléfono', width: 135 },
            { id: 'inventario', header: 'Inventario', width: 105 }
        ];

        const ROW_HEIGHT = 22;
        const cantPuntosActivos = puntos.filter(p => p.activo !== false).length;
        const cantConCarrito = publicadoresAptos.filter(u => u.carrito).length;
        const cantConBanner = publicadoresAptos.filter(u => u.banner).length;

        const dibujarCabeceraTabla = (page, startY, columnas, colorFondo) => {
            page.drawRectangle({
                x: MARGIN,
                y: startY - ROW_HEIGHT,
                width: CONTENT_WIDTH,
                height: ROW_HEIGHT,
                color: colorFondo
            });

            let currentX = MARGIN;
            columnas.forEach(col => {
                page.drawText(col.header, {
                    x: currentX + 8,
                    y: startY - ROW_HEIGHT + 7,
                    size: 8.5,
                    font: fontBold,
                    color: colorBlanco
                });
                currentX += col.width;
            });

            return startY - ROW_HEIGHT;
        };

        const crearNuevaPagina = (pageNumber) => {
            const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);

            page.drawRectangle({
                x: 0,
                y: PAGE_HEIGHT - 6,
                width: PAGE_WIDTH,
                height: 6,
                color: colorPrimario
            });

            page.drawText('CONGREGACIÓN VILLA CRESPO — PREDICACIÓN PÚBLICA', {
                x: MARGIN,
                y: PAGE_HEIGHT - 32,
                size: 14,
                font: fontBold,
                color: colorPrimario
            });

            page.drawText('Informe de Puntos de la Congregación y Hermanos Habilitados', {
                x: MARGIN,
                y: PAGE_HEIGHT - 48,
                size: 11,
                font: fontBold,
                color: colorTexto
            });

            const fechaHora = hoy.toLocaleDateString('es-AR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            }) + ' ' + hoy.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

            page.drawText(`Generado: ${fechaHora} hs | Villa Crespo, CABA`, {
                x: PAGE_WIDTH - MARGIN - 230,
                y: PAGE_HEIGHT - 32,
                size: 8.5,
                font: fontRegular,
                color: colorSecundario
            });

            let nextY = PAGE_HEIGHT - 74;

            if (pageNumber === 1) {
                const cardY = PAGE_HEIGHT - 102;
                const cardHeight = 36;
                const cardWidth = (CONTENT_WIDTH - 20) / 3;

                // Card 1: Puntos de la Congregación
                page.drawRectangle({
                    x: MARGIN,
                    y: cardY,
                    width: cardWidth,
                    height: cardHeight,
                    color: rgb(0.93, 0.98, 0.94),
                    borderColor: rgb(0.75, 0.92, 0.8),
                    borderWidth: 1
                });
                page.drawText('PUNTOS DE LA CONGREGACIÓN', {
                    x: MARGIN + 10,
                    y: cardY + 22,
                    size: 7.5,
                    font: fontBold,
                    color: colorVerde
                });
                page.drawText(`${cantPuntosActivos} activos (${puntos.length} totales)`, {
                    x: MARGIN + 10,
                    y: cardY + 8,
                    size: 12,
                    font: fontBold,
                    color: colorTexto
                });

                // Card 2: Hermanos Aptos
                page.drawRectangle({
                    x: MARGIN + cardWidth + 10,
                    y: cardY,
                    width: cardWidth,
                    height: cardHeight,
                    color: rgb(0.93, 0.96, 1),
                    borderColor: rgb(0.75, 0.85, 1),
                    borderWidth: 1
                });
                page.drawText('PUBLICADORES HABILITADOS', {
                    x: MARGIN + cardWidth + 20,
                    y: cardY + 22,
                    size: 7.5,
                    font: fontBold,
                    color: colorPrimario
                });
                page.drawText(`${publicadoresAptos.length} hermanos`, {
                    x: MARGIN + cardWidth + 20,
                    y: cardY + 8,
                    size: 12,
                    font: fontBold,
                    color: colorTexto
                });

                // Card 3: Equipamiento
                page.drawRectangle({
                    x: MARGIN + (cardWidth + 10) * 2,
                    y: cardY,
                    width: cardWidth,
                    height: cardHeight,
                    color: rgb(0.98, 0.96, 0.92),
                    borderColor: rgb(0.92, 0.85, 0.7),
                    borderWidth: 1
                });
                page.drawText('EQUIPAMIENTO ASIGNADO', {
                    x: MARGIN + (cardWidth + 10) * 2 + 10,
                    y: cardY + 22,
                    size: 7.5,
                    font: fontBold,
                    color: rgb(0.8, 0.5, 0.1)
                });
                page.drawText(`${cantConCarrito} con carrito | ${cantConBanner} con banner`, {
                    x: MARGIN + (cardWidth + 10) * 2 + 10,
                    y: cardY + 8,
                    size: 11,
                    font: fontBold,
                    color: colorTexto
                });

                nextY = cardY - 22;
            }

            return { page, nextY };
        };

        let pageCount = 1;
        let setup = crearNuevaPagina(pageCount);
        let currentPage = setup.page;
        let y = setup.nextY;

        // 4. PRIMERO: Sección de Puntos de la Congregación
        if (puntos.length > 0) {
            currentPage.drawText('PUNTOS DE PREDICACIÓN PÚBLICA DE LA CONGREGACIÓN', {
                x: MARGIN,
                y: y,
                size: 10.5,
                font: fontBold,
                color: colorVerde
            });

            y -= 8;
            y = dibujarCabeceraTabla(currentPage, y, colsPuntos, colorVerde) - ROW_HEIGHT;

            puntos.forEach((p, index) => {
                if (y < 45) {
                    pageCount++;
                    setup = crearNuevaPagina(pageCount);
                    currentPage = setup.page;
                    y = dibujarCabeceraTabla(currentPage, setup.nextY, colsPuntos, colorVerde) - ROW_HEIGHT;
                }

                if (index % 2 === 0) {
                    currentPage.drawRectangle({
                        x: MARGIN,
                        y: y,
                        width: CONTENT_WIDTH,
                        height: ROW_HEIGHT,
                        color: colorGrisFondo
                    });
                }

                currentPage.drawLine({
                    start: { x: MARGIN, y: y },
                    end: { x: MARGIN + CONTENT_WIDTH, y: y },
                    thickness: 0.5,
                    color: colorGrisBorde
                });

                const nombrePunto = p.nombre || 'Punto sin nombre';
                const direccionPunto = p.direccion || p.ubicacion || p.descripcion || '—';
                const activo = p.activo !== false;

                let currentX = MARGIN;

                currentPage.drawText(truncarTexto(nombrePunto, 38), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8.5,
                    font: fontBold,
                    color: colorTexto
                });
                currentX += colsPuntos[0].width;

                currentPage.drawText(truncarTexto(direccionPunto, 68), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontRegular,
                    color: colorSecundario
                });
                currentX += colsPuntos[1].width;

                currentPage.drawText(activo ? 'Activo' : 'Inactivo', {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontBold,
                    color: activo ? colorVerde : colorSecundario
                });

                y -= ROW_HEIGHT;
            });
        }

        // 5. SEGUNDO: Sección de Hermanos Habilitados
        if (publicadoresAptos.length > 0) {
            if (puntos.length > 0) {
                if (y < 110) {
                    pageCount++;
                    setup = crearNuevaPagina(pageCount);
                    currentPage = setup.page;
                    y = setup.nextY;
                } else {
                    y -= 14;
                }
            }

            currentPage.drawText('PUBLICADORES HABILITADOS PARA PREDICACIÓN PÚBLICA', {
                x: MARGIN,
                y: y,
                size: 10.5,
                font: fontBold,
                color: colorPrimario
            });

            y -= 8;
            y = dibujarCabeceraTabla(currentPage, y, colsHermanos, colorPrimario) - ROW_HEIGHT;

            publicadoresAptos.forEach((u, index) => {
                if (y < 45) {
                    pageCount++;
                    setup = crearNuevaPagina(pageCount);
                    currentPage = setup.page;
                    y = dibujarCabeceraTabla(currentPage, setup.nextY, colsHermanos, colorPrimario) - ROW_HEIGHT;
                }

                if (index % 2 === 0) {
                    currentPage.drawRectangle({
                        x: MARGIN,
                        y: y,
                        width: CONTENT_WIDTH,
                        height: ROW_HEIGHT,
                        color: colorGrisFondo
                    });
                }

                currentPage.drawLine({
                    start: { x: MARGIN, y: y },
                    end: { x: MARGIN + CONTENT_WIDTH, y: y },
                    thickness: 0.5,
                    color: colorGrisBorde
                });

                const nombreCompleto = `${u.apellido || ''}, ${u.nombre || ''}`.trim() || u.usuario;
                const rolTexto = obtenerNombreRol(u.privilegio);
                const grupoRaw = u.grupoServicio ?? u.grupo_servicio ?? u.grupo;
                const grupoNum = String(grupoRaw || '').replace(/\D/g, '');
                const grupoTexto = grupoNum && grupoNum !== '0' ? `G${grupoNum}` : '—';
                const telTexto = (u.telefono || '').trim() || '—';

                let invTexto = '';
                if (u.carrito) invTexto += 'Carrito ';
                if (u.banner) invTexto += 'Banner';
                if (!invTexto) invTexto = '—';

                let currentX = MARGIN;

                // Nombre
                currentPage.drawText(truncarTexto(nombreCompleto, 44), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8.5,
                    font: fontBold,
                    color: colorTexto
                });
                currentX += colsHermanos[0].width;

                // Rol
                currentPage.drawText(truncarTexto(rolTexto, 28), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontRegular,
                    color: colorSecundario
                });
                currentX += colsHermanos[1].width;

                // Grupo
                currentPage.drawText(grupoTexto, {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontRegular,
                    color: colorTexto
                });
                currentX += colsHermanos[2].width;

                // Teléfono
                currentPage.drawText(truncarTexto(telTexto, 22), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontRegular,
                    color: colorTexto
                });
                currentX += colsHermanos[3].width;

                // Inventario
                currentPage.drawText(truncarTexto(invTexto, 18), {
                    x: currentX + 8,
                    y: y + 6.5,
                    size: 8,
                    font: fontRegular,
                    color: colorSecundario
                });

                y -= ROW_HEIGHT;
            });
        }

        // 6. Pie de página en todas las hojas
        const allPages = pdfDoc.getPages();
        allPages.forEach((page, idx) => {
            page.drawLine({
                start: { x: MARGIN, y: 26 },
                end: { x: PAGE_WIDTH - MARGIN, y: 26 },
                thickness: 0.5,
                color: colorGrisBorde
            });

            page.drawText('Villa Crespo CRM — Sistema de Organización de la Predicación', {
                x: MARGIN,
                y: 14,
                size: 7.5,
                font: fontRegular,
                color: colorSecundario
            });

            page.drawText(`Página ${idx + 1} de ${allPages.length}`, {
                x: PAGE_WIDTH - MARGIN - 70,
                y: 14,
                size: 7.5,
                font: fontRegular,
                color: colorSecundario
            });
        });

        // 7. Descargar archivo
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const urlBlob = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = urlBlob;
        a.download = `Puntos_y_Hermanos_Aptos_Publica_${hoyStr}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(urlBlob);

        Swal.fire({
            icon: 'success',
            title: '¡Informe descargado!',
            text: `Se descargó el PDF con ${puntos.length} puntos de la congregación y ${publicadoresAptos.length} hermanos habilitados.`,
            confirmButtonColor: 'var(--bs-primary)'
        });

    } catch (error) {
        console.error('Error al generar PDF de Predicación Pública:', error);
        Swal.fire({
            icon: 'error',
            title: 'Error al generar el informe',
            text: error.message || 'Ocurrió un problema de red o procesando los datos.',
            confirmButtonColor: 'var(--bs-primary)'
        });
    }
};

function truncarTexto(str, maxLen) {
    if (!str) return '';
    const limpio = String(str).trim();
    if (limpio.length <= maxLen) return limpio;
    return limpio.slice(0, maxLen - 1) + '…';
}