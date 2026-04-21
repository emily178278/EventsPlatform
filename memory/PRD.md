# Dashboard de Eventos Sin Papel - PRD

## Problema Original
Crear un dashboard de eventos sin papel para gestionar invitaciones digitales con:
- Lista de invitados (nombre, email, notas)
- Subir diseño de invitación personalizado
- Generar link único para cada invitado
- RSVP (Sí/No) con número de invitados
- Limitar máximo de invitados por guest
- Permitir cambiar respuesta después de confirmar
- Exportar/importar CSV
- Mesa de regalos (registry)
- Ubicación con título y subtítulo
- Editar evento después de creado
- Contraseña para proteger el evento
- Soporte múltiples eventos
- Todo en español
- Estilo elegante minimalista

## Arquitectura
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI + Python
- **Base de datos**: MongoDB
- **Diseño**: Elegante minimalista (Playfair Display + Manrope)

## User Personas
1. **Organizador de eventos/bodas**: Crea eventos, gestiona invitados, ve estadísticas
2. **Invitado**: Recibe link único, confirma asistencia, ve detalles del evento

## Funcionalidades Implementadas
- [x] CRUD completo de eventos (crear, editar, eliminar)
- [x] Contraseña OPCIONAL para proteger acceso al panel de evento
- [x] URLs amigables con slugs (/event/john-carolyn en vez de /evento/uuid)
- [x] Favicon personalizado
- [x] Ruta de invitación cambiada a /invitation/ (en vez de /invitacion/)
- [x] Página pública /create para crear eventos sin acceder al panel principal
- [x] Campo de teléfono para invitados
- [x] Botón de WhatsApp para enviar invitación via wa.me
- [x] CSV export/import incluye teléfono
- [x] Sistema de tokens únicos para compras WooCommerce (1 compra = 1 evento)
- [x] CRUD de invitados con max_guests personalizable
- [x] Generación de links únicos por invitado
- [x] Página pública de invitación con RSVP
- [x] Selección de número de invitados (limitado por max_guests)
- [x] Posibilidad de cambiar respuesta RSVP
- [x] Mensajes personalizados al confirmar/declinar
- [x] Mesa de regalos (registry) con links
- [x] Ubicación con título y subtítulo
- [x] Estadísticas en tiempo real
- [x] Filtros por estado (todos, confirmados, pendientes, declinados)
- [x] Búsqueda de invitados
- [x] Importar lista CSV
- [x] Exportar lista CSV
- [x] Subir imagen de invitación personalizada
- [x] Soporte múltiples eventos
- [x] Interfaz 100% en inglés
- [x] Diseño elegante minimalista
- [x] Música de fondo en invitaciones
- [x] Preguntas personalizadas en RSVP
- [x] Envío de emails individual via Resend
- [x] Envío masivo de emails (Send All) via Resend

## Backlog - Próximas Mejoras
### P0 (Crítico)
- Ninguno pendiente

### P1 (Alta prioridad)
- [ ] Mejorar robustez del envío masivo de emails para listas grandes

### P2 (Media prioridad)
- [ ] QR code para cada invitación
- [ ] Recordatorios automáticos para pendientes
- [ ] Galería de plantillas de invitación
- [ ] Exportar a PDF

## Última actualización: Febrero 2026
