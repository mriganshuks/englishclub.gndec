const supabase = require('../config/supabase');
const { logAuditEvent } = require('../utils/auditLogger');
const {
  isPlainString,
  isPositiveIntId,
  isSafeHttpUrl,
  isSafeStorageKey,
  sendSafeError,
} = require('../utils/security');

const eventController = {
  // POST /api/events/createEvent
  createEvent: async (req, res) => {
    try {
      const {
        event_name,
        event_short_description,
        event_long_description,
        event_venue,
        event_date,
        event_time,
        event_poster_key,
        event_rulebook_pdf_key,
        event_type,
        min_team_size,
        max_team_size,
        whatsapp_group_link,
        form_questions,
        is_registration_open,
      } = req.body;

      // Always attribute creation to authenticated session user
      const creatorId = req.user?.user_id;

      if (!isPlainString(event_name, { min: 1, max: 200 }) || !isPlainString(event_short_description, { min: 1, max: 1000 }) || !creatorId) {
        return res.status(400).json({ error: 'Name and short description are required' });
      }

      if (event_poster_key && !isSafeStorageKey(event_poster_key)) {
        return res.status(400).json({ error: 'Invalid event poster key' });
      }

      if (event_rulebook_pdf_key && !isSafeStorageKey(event_rulebook_pdf_key)) {
        return res.status(400).json({ error: 'Invalid event rulebook PDF key' });
      }

      if (whatsapp_group_link && !isSafeHttpUrl(whatsapp_group_link)) {
        return res.status(400).json({ error: 'whatsapp_group_link must be a valid http(s) URL' });
      }

      const normalizedEventType = String(event_type || 'INDIVIDUAL').trim().toUpperCase();
      if (normalizedEventType !== 'INDIVIDUAL' && normalizedEventType !== 'TEAM') {
        return res.status(400).json({ error: 'event_type must be either INDIVIDUAL or TEAM' });
      }

      if (normalizedEventType === 'TEAM') {
        const parsedMinTeamSize = Number(min_team_size);
        const parsedMaxTeamSize = Number(max_team_size);
        if (!Number.isInteger(parsedMinTeamSize) || parsedMinTeamSize < 1 || parsedMinTeamSize > 50) {
          return res.status(400).json({ error: 'min_team_size must be an integer between 1 and 50 for team events' });
        }
        if (!Number.isInteger(parsedMaxTeamSize) || parsedMaxTeamSize < 1 || parsedMaxTeamSize > 50) {
          return res.status(400).json({ error: 'max_team_size must be an integer between 1 and 50 for team events' });
        }
        if (parsedMinTeamSize > parsedMaxTeamSize) {
          return res.status(400).json({ error: 'min_team_size cannot be greater than max_team_size' });
        }
      }

      const insertPayload = {
        event_name: event_name.trim(),
        event_short_description: event_short_description.trim(),
        event_long_description: typeof event_long_description === 'string' ? event_long_description.slice(0, 20000) : null,
        event_venue: typeof event_venue === 'string' ? event_venue.trim().slice(0, 250) : null,
        event_date,
        event_time,
        event_poster_key: event_poster_key || null,
        event_rulebook_pdf_key: event_rulebook_pdf_key || null,
        event_type: normalizedEventType,
        min_team_size: normalizedEventType === 'TEAM' && min_team_size ? parseInt(min_team_size, 10) : null,
        max_team_size: normalizedEventType === 'TEAM' ? parseInt(max_team_size, 10) : null,
        whatsapp_group_link: whatsapp_group_link ? String(whatsapp_group_link).trim() : null,
        is_registration_open: is_registration_open !== undefined ? Boolean(is_registration_open) : true,
        created_by: creatorId,
      };
      if (form_questions !== undefined) {
        insertPayload.form_questions = form_questions;
      }

      const { data, error } = await supabase
        .from('events')
        .insert([insertPayload])
        .select(`
          *,
          users (
            user_name,
            members:members!users_member_id_fkey (
              member_name
            )
          )
        `);

      if (error) throw error;

      const eventWithCreator = {
        ...data[0],
        creater_name: data[0].users?.members?.member_name || data[0].users?.user_name,
      };
      delete eventWithCreator.users;

      res.status(201).json({ message: 'Event created successfully', event: eventWithCreator });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to create event');
    }
  },

  // GET /api/events/getAllEvents
  getAllEvents: async (req, res) => {
    try {
      const { data, error } = await supabase
        .from('events')
        .select(`
          *,
          users (
            user_name,
            members:members!users_member_id_fkey (
              member_name
            )
          )
        `)
        .order('event_date', { ascending: false })
        .order('event_time', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const eventsWithCreator = data.map((event) => ({
        ...event,
        creater_name: event.users?.members?.member_name || event.users?.user_name,
        users: undefined,
      }));

      res.json(eventsWithCreator);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch events');
    }
  },

  // GET /api/events/:event_id
  getEventById: async (req, res) => {
    try {
      const { event_id } = req.params;
      if (!isPositiveIntId(event_id)) {
        return res.status(400).json({ error: 'Invalid event_id format' });
      }

      const { data, error } = await supabase
        .from('events')
        .select(`
          *,
          users (
            user_name,
            members:members!users_member_id_fkey (
              member_name
            )
          )
        `)
        .eq('event_id', event_id)
        .single();

      if (error || !data) {
        return res.status(404).json({ error: 'Event not found' });
      }

      const eventWithCreator = {
        ...data,
        creater_name: data.users?.members?.member_name || data.users?.user_name,
      };
      delete eventWithCreator.users;

      res.json(eventWithCreator);
    } catch (err) {
      return sendSafeError(res, err, 'Failed to fetch event');
    }
  },

  // PATCH /api/events/:event_id/updateEvent
  updateEvent: async (req, res) => {
    try {
      const { event_id } = req.params;
      if (!isPositiveIntId(event_id)) {
        return res.status(400).json({ error: 'Invalid event_id format' });
      }

      const {
        event_name,
        event_short_description,
        event_long_description,
        event_venue,
        event_date,
        event_time,
        event_poster_key,
        event_rulebook_pdf_key,
        event_type,
        min_team_size,
        max_team_size,
        whatsapp_group_link,
        form_questions,
        is_registration_open,
      } = req.body;

      if (event_poster_key && !isSafeStorageKey(event_poster_key)) {
        return res.status(400).json({ error: 'Invalid event poster key' });
      }

      if (event_rulebook_pdf_key && !isSafeStorageKey(event_rulebook_pdf_key)) {
        return res.status(400).json({ error: 'Invalid event rulebook PDF key' });
      }

      if (whatsapp_group_link && !isSafeHttpUrl(whatsapp_group_link)) {
        return res.status(400).json({ error: 'whatsapp_group_link must be a valid http(s) URL' });
      }

      if (event_type !== undefined) {
        const normalizedEventType = String(event_type).trim().toUpperCase();
        if (normalizedEventType !== 'INDIVIDUAL' && normalizedEventType !== 'TEAM') {
          return res.status(400).json({ error: 'event_type must be either INDIVIDUAL or TEAM' });
        }
      }

      if (event_type !== undefined && String(event_type).trim().toUpperCase() === 'TEAM') {
        const parsedMinTeamSize = Number(min_team_size ?? 0);
        const parsedMaxTeamSize = Number(max_team_size ?? 0);
        if (!Number.isInteger(parsedMinTeamSize) || parsedMinTeamSize < 1 || parsedMinTeamSize > 50) {
          return res.status(400).json({ error: 'min_team_size must be an integer between 1 and 50 for team events' });
        }
        if (!Number.isInteger(parsedMaxTeamSize) || parsedMaxTeamSize < 1 || parsedMaxTeamSize > 50) {
          return res.status(400).json({ error: 'max_team_size must be an integer between 1 and 50 for team events' });
        }
        if (parsedMinTeamSize > parsedMaxTeamSize) {
          return res.status(400).json({ error: 'min_team_size cannot be greater than max_team_size' });
        }
      }

      const { data: existingEvent } = await supabase
        .from('events')
        .select('*')
        .eq('event_id', event_id)
        .maybeSingle();

      const updateData = {};
      if (event_name !== undefined) updateData.event_name = String(event_name).trim().slice(0, 200);
      if (event_short_description !== undefined) updateData.event_short_description = String(event_short_description).trim().slice(0, 1000);
      if (event_long_description !== undefined) updateData.event_long_description = typeof event_long_description === 'string' ? event_long_description.slice(0, 20000) : null;
      if (event_venue !== undefined) updateData.event_venue = typeof event_venue === 'string' ? event_venue.trim().slice(0, 250) : null;
      if (event_date !== undefined) updateData.event_date = event_date;
      if (event_time !== undefined) updateData.event_time = event_time;
      if (event_poster_key !== undefined) updateData.event_poster_key = event_poster_key || null;
      if (event_rulebook_pdf_key !== undefined) updateData.event_rulebook_pdf_key = event_rulebook_pdf_key || null;
      if (event_type !== undefined) updateData.event_type = String(event_type).trim().toUpperCase();
      if (min_team_size !== undefined) {
        updateData.min_team_size =
          String(event_type || existingEvent?.event_type || 'INDIVIDUAL').trim().toUpperCase() === 'TEAM' && min_team_size
            ? parseInt(min_team_size, 10)
            : null;
      }
      if (max_team_size !== undefined) {
        updateData.max_team_size =
          String(event_type || existingEvent?.event_type || 'INDIVIDUAL').trim().toUpperCase() === 'TEAM'
            ? parseInt(max_team_size, 10)
            : null;
      }
      if (whatsapp_group_link !== undefined) updateData.whatsapp_group_link = whatsapp_group_link ? String(whatsapp_group_link).trim() : null;
      if (form_questions !== undefined) updateData.form_questions = form_questions;
      if (is_registration_open !== undefined) updateData.is_registration_open = Boolean(is_registration_open);

      updateData.updated_at = new Date().toISOString();

      if (Object.keys(updateData).length <= 1) {
        return res.status(400).json({ error: 'No update data provided' });
      }

      const { data, error } = await supabase
        .from('events')
        .update(updateData)
        .eq('event_id', event_id)
        .select(`
          *,
          users (
            user_name,
            members:members!users_member_id_fkey (
              member_name
            )
          )
        `);

      if (error) throw error;
      if (!data || data.length === 0) {
        return res.status(404).json({ error: 'Event not found' });
      }

      const eventWithCreator = {
        ...data[0],
        creater_name: data[0].users?.members?.member_name || data[0].users?.user_name,
      };
      delete eventWithCreator.users;

      logAuditEvent({
        serviceName: 'event_service',
        tableName: 'events',
        tablePrimaryKeyId: event_id,
        eventName: 'EVENT_UPDATED',
        performedBy: req.user?.user_id,
        oldValue: existingEvent,
        newValue: eventWithCreator,
      });

      res.json({ message: 'Event updated successfully', event: eventWithCreator });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to update event');
    }
  },

  // DELETE /api/events/:event_id
  deleteEvent: async (req, res) => {
    try {
      const { event_id } = req.params;
      if (!isPositiveIntId(event_id)) {
        return res.status(400).json({ error: 'Invalid event_id format' });
      }

      const { data: event, error: fetchError } = await supabase
        .from('events')
        .select('*')
        .eq('event_id', event_id)
        .single();

      if (fetchError || !event) {
        return res.status(404).json({ error: 'Event not found' });
      }

      if (event.event_poster_key && isSafeStorageKey(event.event_poster_key)) {
        const { error: storageError } = await supabase
          .storage
          .from('event_posters')
          .remove([event.event_poster_key]);

        if (storageError) {
          console.error('Failed to delete event poster from storage:', storageError.message);
        }
      }

      if (event.event_rulebook_pdf_key && isSafeStorageKey(event.event_rulebook_pdf_key)) {
        const { error: pdfStorageError } = await supabase
          .storage
          .from('event_pdfs')
          .remove([event.event_rulebook_pdf_key]);

        if (pdfStorageError) {
          console.error('Failed to delete event rulebook PDF from storage:', pdfStorageError.message);
        }
      }

      const { error: participantsError } = await supabase
        .from('participants')
        .delete()
        .eq('registered_event', event_id);

      if (participantsError) {
        throw participantsError;
      }

      const { error } = await supabase
        .from('events')
        .delete()
        .eq('event_id', event_id)
        .select();

      if (error) throw error;

      logAuditEvent({
        serviceName: 'event_service',
        tableName: 'events',
        tablePrimaryKeyId: event_id,
        eventName: 'EVENT_DELETED',
        performedBy: req.user?.user_id,
        oldValue: event,
        newValue: null,
      });

      res.json({ message: 'Event deleted successfully' });
    } catch (err) {
      return sendSafeError(res, err, 'Failed to delete event');
    }
  },
};

module.exports = eventController;
