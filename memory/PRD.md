# Dashboard de Eventos Sin Papel - PRD

## Problema Original
Crear un dashboard de eventos sin papel para gestionar invitaciones digitales con:
- Lista de invitados (nombre, email, teléfono, notas)
- Subir diseño de invitación personalizado
- Generar link único para cada invitado
- RSVP (Sí/No) con número de invitados
- Limitar máximo de invitados por guest
- Permitir cambiar respuesta después de confirmar
- Exportar/importar CSV
- Mesa de regalos (registry)
- Ubicación con título y subtítulo
- Editar evento después de creado
- Contraseña opcional para proteger el evento
- Soporte múltiples eventos
- Multi-idioma (English / Español) seleccionable por evento
- Estilo elegante minimalista
- Integración WooCommerce con tokens de un solo uso
- Open Graph tags dinámicos para links compartidos (WhatsApp/iMessage)

## Arquitectura
- **Frontend**: React + Tailwind CSS + Shadcn/UI
- **Backend**: FastAPI + Python
- **Base de datos**: MongoDB
- **Email**: Resend SDK
- **Diseño**: Elegante minimalista (stone palette)

## User Personas
1. **Organizador de eventos/bodas**: Crea eventos, gestiona invitados, ve estadísticas
2. **Invitado**: Recibe link único, confirma asistencia, ve detalles del evento
3. **Comprador WooCommerce**: Compra y recibe un token para crear su evento

## Funcionalidades Implementadas
- [x] CRUD completo de eventos (crear, editar, eliminar)
- [x] Contraseña OPCIONAL para proteger acceso al panel de evento
- [x] URLs amigables con slugs (/event/john-carolyn)
- [x] Favicon personalizado y logo en emails
- [x] Página pública /create para crear eventos vía token WooCommerce
- [x] Campo de teléfono para invitados
- [x] WhatsApp sharing (wa.me) con mensajes pre-llenados
- [x] CSV export/import (incluye teléfono)
- [x] Sistema de tokens únicos WooCommerce (1 compra = 1 evento)
- [x] CRUD de invitados con max_guests personalizable
- [x] Links únicos por invitado
- [x] Página de invitación con RSVP
- [x] Número de invitados seleccionable (limitado por max_guests)
- [x] Cambiar respuesta RSVP
- [x] Mensajes personalizados al confirmar/declinar
- [x] Mesa de regalos (registry) con links
- [x] Ubicación con título y subtítulo
- [x] Estadísticas en tiempo real (total, confirmados, pendientes, unsent)
- [x] Filtros por estado (all, confirmed, pending, declined, unsent)
- [x] Búsqueda de invitados
- [x] Música de fondo en invitaciones
- [x] Preguntas personalizadas en RSVP
- [x] Envío de emails individual vía Resend
- [x] Envío masivo de emails (Send All) vía Resend
- [x] Modales de confirmación para emails y WhatsApp (AlertDialog)
- [x] Estado "Unsent" para invitados nuevos
- [x] Open Graph dinámico (/api/i/{link}) para previews en WhatsApp/iMessage
- [x] Email automático al creador con link del dashboard
- [x] **Multi-idioma (English/Español)** seleccionable por evento
  - Dropdown en formularios de creación (EventFormPage y PublicCreatePage)
  - Página de invitación completamente traducida (diccionario TRANSLATIONS)
  - Toasts de RSVP traducidos
  - Fecha formateada con locale correcto (es-ES / en-US)
  - Mensajes de WhatsApp traducidos según idioma del evento
  - Plantillas de email traducidas (invitación, dashboard, bulk)

## DB Schema
- `events`: {id, slug, name, date, time, location, password_hash, has_password, creator_email, language, registry, invitation_image, couple_names, congratulations_message, decline_message, background_music, custom_questions, created_at}
- `guests`: {id, event_id, name, email, phone, notes, max_guests, unique_link, rsvp_status, confirmed_guests, congratulations_response, question_answers, responded_at}
- `tokens`: {token, order_id, customer_email, customer_name, used, used_at, event_id, expires_at, created_at}

## Key API Endpoints
- POST /api/events (create)
- PUT /api/events/{id} (update)
- GET /api/events/{id} (get)
- GET /api/events/by-slug/{slug}
- POST /api/events/{id}/guests (add guest)
- POST /api/events/{id}/send-invitation (single email)
- POST /api/events/{id}/send-all-invitations (bulk email)
- POST /api/events/{id}/send-dashboard-email (creator email)
- GET /api/invitation/{unique_link} (guest invitation data)
- POST /api/invitation/{unique_link}/rsvp
- GET /api/i/{unique_link} (OG tags + redirect)
- POST /api/tokens/generate (WooCommerce webhook)
- GET /api/tokens/{token}/validate

## Backlog - Próximas Mejoras
### P1 (Alta prioridad)
- [ ] Verificar CSV Export/Import incluye campo phone y respuestas custom

### P2 (Media prioridad)
- [ ] Recordatorios automáticos para invitados pendientes
- [ ] Galería de plantillas de invitación
- [ ] Exportar a PDF

### Refactoring
- [ ] Separar server.py (1000+ líneas) en módulos: routes, models, email_templates

## Última actualización: Febrero 2026
